import {existsSync} from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
import {randomUUID} from 'node:crypto';
import {mkdir, mkdtemp, rm, writeFile, readFile, readdir, lstat, rename, statfs} from 'node:fs/promises';
import {join} from 'node:path';
import {createGlobalJobs} from '../audio-production/jobs.mjs';
import {snapshotRecords,selectRecords,captureBrowser,contentIdentityTokens} from './records.mjs';
import {MODULE_IDS,workspacePolicy,inspectTables,holdsContent} from './registry.mjs';
import {TransferError,portablePath,PACKAGE_LIMIT,RECORDS_LIMIT} from './package.mjs';
import {sha256,copyChecked,writePackage,readPackage} from './archive.mjs';

import {inspectWorkspace} from './inspection.mjs';
import {validateRecords, rootsFor, conflicts, scopeData, reuseExisting, trialImport, mergeImport, restoreWorkspace, rollbackJournal, RecoveryRequiredError} from './import.mjs';

export function createContentTransfers({store,dir,publish=()=>{},isWriting=()=>false,verify=()=>{},fault=()=>{}}){
  // Set while a failed import still has files to put back. The journal on disk carries it across restarts.
  let recoveryRequired=false;
  store.exec(`CREATE TABLE IF NOT EXISTS transfer_packages(job_id TEXT PRIMARY KEY REFERENCES jobs(id), direction TEXT NOT NULL, kind TEXT NOT NULL, result TEXT, created INTEGER NOT NULL)`);
  store.exec(`CREATE TABLE IF NOT EXISTS transfer_uploads(id TEXT PRIMARY KEY REFERENCES jobs(id), manifest TEXT NOT NULL, created INTEGER NOT NULL); CREATE TABLE IF NOT EXISTS transfer_commits(job_id TEXT PRIMARY KEY, created INTEGER NOT NULL)`);
  store.exec('CREATE TABLE IF NOT EXISTS transfer_retained_files(path TEXT PRIMARY KEY, bytes INTEGER NOT NULL, sha256 TEXT NOT NULL)');
  const base=join(dir,'transfers'), jobs=createGlobalJobs({store,publish}),active=new Map(),pendingUploads=new Map();let closed=false, needsRestart=false;
  const note=(id,title,detail)=>store.run('INSERT INTO notices VALUES (?,?,?,?,?,0)',randomUUID(),id,title,detail,Date.now());
  function busy(){return [...active.keys()].some(id=>store.get('SELECT state FROM jobs WHERE id=?',id)?.state==='running');}
  function ensureIdle(){if(recoveryRequired)throw new RecoveryRequiredError();if(needsRestart)throw new TransferError(409,'Restart WanderHub to use the restored workspace.');if(closed)throw new TransferError(503,'Transfers are shutting down.');if(isWriting()||busy()||['jobs','creative_jobs','export_jobs','discovery_jobs','dna_jobs','autopilot_runs','shot_fixes'].some(t=>store.get("SELECT 1 FROM sqlite_master WHERE name=?",t)&&store.get('SELECT 1 FROM "'+t+'" WHERE state IN (\'running\',\'queued\') LIMIT 1')))throw new TransferError(409,'Wait for running or queued jobs to finish before transferring content.');}
  const stage=(id,label,done=0,total=1)=>jobs.stageJob(id,label,done,total);
  function launch(name,kind,direction,work){
    ensureIdle();const id=jobs.startJob(name,'Preparing transfer',1),controller=new AbortController(),task={controller,promise:null};active.set(id,task);
    store.run('INSERT INTO transfer_packages VALUES (?,?,?,?,?)',id,direction,kind,null,Date.now());
    task.promise=(async()=>{let temp;
      try{await mkdir(base,{recursive:true,mode:0o700});temp=await mkdtemp(join(base,'.work-'));await new Promise(r=>setImmediate(r));controller.signal.throwIfAborted();
        const result=await work({id,temp,signal:controller.signal});if(!result.committed)controller.signal.throwIfAborted();
        store.run('UPDATE transfer_packages SET result=? WHERE job_id=?',JSON.stringify(result),id);jobs.endJob(id,'completed','Transfer completed',null,1);note(id,'Content '+direction+' completed',result.message??'Open Settings → Import & Export for the result.');
      }catch(e){const locked=e instanceof RecoveryRequiredError,cancelled=controller.signal.aborted&&!locked;if(locked)recoveryRequired=true;
        jobs.endJob(id,cancelled?'cancelled':'failed',cancelled?'Cancelled':locked?'Recovery needed':'Transfer failed',cancelled?null:e instanceof TransferError?e.message:'Transfer failed. Original content was kept.');note(id,locked?'Recovery is incomplete':'Content transfer '+(cancelled?'cancelled':'failed'),locked?e.message:'Open Jobs for details.');}
      finally{if(temp)await rm(temp,{recursive:true,force:true});active.delete(id);publish();}
    })();return {jobId:id};
  }
  function exportContent(body){
    if(!body||!['projects','discovery','workspace'].includes(body.kind))throw new TransferError(400,'Choose a transfer section.');
    // Validate capture synchronously before allocating a job. The worker filters the captured keys to its actual closure.
    captureBrowser(body.browser,body,[]);
    return launch(body.kind==='projects'?'Exporting Video Projects':body.kind==='discovery'?'Exporting Story Discovery':'Backing up WanderHub',body.kind,'export',async({id,temp,signal})=>{
      stage(id,'Taking a consistent database snapshot');const snapshot=join(temp,'snapshot.sqlite');await store.backup(snapshot);signal.throwIfAborted();
      const db=new DatabaseSync(snapshot,{readOnly:true});let selected;
      try{const s={all:(sql,...args)=>db.prepare(sql).all(...args),get:(sql,...args)=>db.prepare(sql).get(...args)},records=snapshotRecords(s);
        // This export's own job is still running in the snapshot. It is not content.
        for(const [table,key]of [['jobs','id'],['transfer_packages','job_id']])if(records.tables[table])records.tables[table].rows=records.tables[table].rows.filter(row=>row[key]!==id);
        selected=selectRecords(records,body);}finally{db.close();}
      const projects=selected.data.tables.projects?.rows??[];
      if(body.kind==='projects'&&body.selection==='specific'&&projects.some(p=>!body.ids.includes(p.id)))throw new TransferError(409,'A required asset belongs to another project. Include that project explicitly to export its dependency.');
      const browser=captureBrowser(body.browser,body,projects.map(p=>p.id)),root=join(temp,'payload');await mkdir(join(root,'data'),{recursive:true});
      const needed=new Set(),tables=selected.data.tables;let foreign=[];
      if(body.kind==='workspace'){const coverage=await inspectWorkspace({store,dir,signal}),lost=[...coverage.unknown.map(x=>x.path).filter(holdsContent),...coverage.schema.unknown];if(lost.length)throw new TransferError(409,'A complete backup cannot include these: '+shortList(lost)+'.');foreign=coverage.unknown.map(x=>x.path);for(const file of coverage.files)if(file.policy==='preserve'&&(body.selection==='all'||body.modules?.includes(file.module)))needed.add(file.path);}
      for(const name of ['assets','project_music','media_candidates','audio_sources'])for(const row of tables[name]?.rows??[])if(row.id)needed.add('media/'+row.id);
      // Candidate source/video/thumb names and external recordings are not always asset rows.
      const tokens=contentIdentityTokens(selected.data);
      for(const name of await readdir(join(dir,'media')).catch(e=>{if(e.code==='ENOENT')return [];throw e;}))if(workspacePolicy('media/'+name).policy!=='os-file'&&(tokens.has(name)||tokens.has(name.split('.')[0])))needed.add('media/'+name);
      for(const row of tables.transfer_retained_files?.rows??[])needed.add(row.path);
      for(const row of tables.dna_media?.rows??[])if(row.has_file)needed.add('story-dna/'+row.sha256);
      for(const row of tables.export_jobs?.rows??[])for(const suffix of ['.mp4','.srt'])if(await lstat(join(dir,'exports',row.id+suffix)).catch(()=>null))needed.add('exports/'+row.id+suffix);
      // A file that is already gone should not stop everything else from being backed up. Say which one it was.
      const missingFiles=[];for(const path of needed)if(!await lstat(join(dir,path)).catch(e=>{if(e.code==='ENOENT')return null;throw e;})){missingFiles.push(path);needed.delete(path);}
      const metadata={...selected.data,selection:{kind:body.kind,selection:body.selection,ids:body.ids??[],modules:body.modules??[]},browser,roots:selected.roots,...(missingFiles.length?{missingFiles}:{}),
        exclusions:['Connection credentials and installed software/model binaries stay on their device.','Working render files, previous transfer packages and emergency database copies are not nested in portable backups.']};
      let payload;try{payload=Buffer.from(JSON.stringify(metadata));}catch(e){if(!(e instanceof RangeError))throw e;}
      if(!payload||payload.length>RECORDS_LIMIT||selected.nodes.length>100_000)throw new TransferError(413,'This is too much for one package (up to 400 MB of records, or 100,000 of them). Export fewer projects at a time.');await writeFile(join(root,'data','records.json'),payload,{mode:0o600});
      const files=[{path:'data/records.json',bytes:payload.length,sha256:sha256(payload),module:'system'}];
      let done=0;for(const path of needed){signal.throwIfAborted();portablePath(path);stage(id,'Copying content',done,needed.size||1);
        const space=await statfs(dir),size=(await lstat(join(dir,path))).size;if(size+1024**2>space.bavail*space.bsize)throw new TransferError(413,'Not enough disk space to stage this export.');const info=await copyChecked(join(dir,path),join(root,path),{signal});files.push({path,...info,module:workspacePolicy(path).module});done++;}
      const modules=body.kind==='workspace'&&body.selection==='all'?[...MODULE_IDS]:[...new Set(['system',...(body.kind==='workspace'?body.modules??[]:[]),...selected.nodes.map(n=>n.module),...files.map(f=>f.module)])];
      const manifest={format:'wanderhub',version:1,registryVersion:1,kind:body.kind,selection:body.selection,createdAt:new Date().toISOString(),modules,files,records:selected.nodes,approvals:[]};
      stage(id,'Writing portable package');const pending=join(temp,'package.part');await writePackage(pending,manifest,root,{signal});signal.throwIfAborted();
      await rename(pending,join(base,id+'.wanderhub'));return {file:id+'.wanderhub',kind:body.kind,projects:projects.length,records:manifest.records.length,files:files.length,bytes:files.reduce((n,f)=>n+f.bytes,0),exclusions:metadata.exclusions,message:'Portable package is ready to download.'+missingNote(missingFiles,tables)+(foreign.length?' Not made by WanderHub, so not included: '+shortList(foreign)+'.':'')};
    });
  }
  function shortList(items){return items.slice(0,5).join(', ')+(items.length>5?' and '+(items.length-5)+' more':'');}
  function missingNote(paths,tables){
    if(!paths.length)return '';
    const titles=new Map((tables.projects?.rows??[]).map(p=>[p.id,p.title]));
    const name=path=>{const id=path.split('/')[1];for(const table of ['assets','project_music','media_candidates','audio_sources']){const row=(tables[table]?.rows??[]).find(r=>r.id===id);if(row?.name)return row.name+(titles.has(row.project_id)?' ('+titles.get(row.project_id)+')':'');}return path;};
    return ' '+paths.length+(paths.length===1?' file was':' files were')+' already missing from this computer and '+(paths.length===1?'is':'are')+' not included: '+shortList(paths.map(name))+'.';
  }
  async function inspectUpload(req,{id,temp,signal}){
    const onAborted=()=>active.get(id)?.controller.abort(),abort=()=>req.destroy();
    let saved=null,recorded=false;
    await sweepUploads();
    req.once('aborted',onAborted);signal.addEventListener('abort',abort,{once:true});
    try{
      if(req.aborted)onAborted();
      signal.throwIfAborted();
      const file=join(temp,'incoming.wanderhub'),handle=await import('node:fs/promises').then(fs=>fs.open(file,'wx',0o600));let received=0;
      try{const limit=PACKAGE_LIMIT,available=await statfs(dir);for await(const chunk of req){signal.throwIfAborted();received+=chunk.length;if(received>limit||received>available.bavail*available.bsize/2)throw new TransferError(413,'Package exceeds the upload limit or available disk space.');await handle.writeFile(chunk);stage(id,'Receiving package',received,Number(req.headers['content-length'])||null);}await handle.sync();}finally{await handle.close();}
      stage(id,'Checking package checksums');signal.throwIfAborted();const unpacked=join(temp,'unpacked');await mkdir(unpacked);const manifest=await readPackage(file,unpacked,{signal});
      const entry=manifest.files.find(f=>f.path==='data/records.json');if(!entry||entry.bytes>RECORDS_LIMIT)throw new TransferError(422,'Package record payload is missing or too large.');
      let data;try{data=JSON.parse(await readFile(join(unpacked,'data','records.json'),'utf8'));}catch{throw new TransferError(422,'Invalid package records.');}validateRecords(store,data,manifest);signal.throwIfAborted();
      if(!['projects','discovery','workspace'].includes(manifest.kind))throw new TransferError(422,'Unsupported content package.');
      saved=join(base,'upload-'+id);await rename(unpacked,saved);signal.throwIfAborted();store.run('INSERT INTO transfer_uploads VALUES (?,?,?)',id,JSON.stringify(manifest),Date.now());recorded=true;
      return {uploadId:id,kind:manifest.kind,items:manifest.kind==='workspace'?catalog('workspace').items.filter(i=>manifest.modules.includes(i.id)):rootsFor(data,manifest.kind),conflicts:conflicts(store,data).length,message:'Package verified. Choose content to import; nothing has been imported yet.'};
    }finally{req.removeListener('aborted',onAborted);signal.removeEventListener('abort',abort);if(saved&&!recorded)await rm(saved,{recursive:true,force:true});}
  }
  // An unpacked package is only needed between choosing a file and importing from it.
  async function sweepUploads(){
    for(const name of await readdir(base).catch(()=>[])){const match=/^upload-([a-f0-9-]{36})$/.exec(name);if(!match||active.has(match[1]))continue;
      const info=await lstat(join(base,name)).catch(()=>null);if(!info?.isDirectory()||Date.now()-info.mtimeMs<86400_000)continue;
      // Housekeeping. A folder that will not go away must not stop startup or the next import.
      try{await rm(join(base,name),{recursive:true,force:true});store.run('DELETE FROM transfer_uploads WHERE id=?',match[1]);}
      catch(error){console.error('[WanderHub] An old import folder could not be removed:',name,error.code??error.message);}}
  }
  // An export or upload that was killed never reached its own cleanup. Nothing is running yet when this is called.
  async function sweepWork(){
    for(const name of await readdir(base).catch(()=>[])){if(!name.startsWith('.work-'))continue;
      try{await rm(join(base,name),{recursive:true,force:true});}
      catch(error){console.error('[WanderHub] An unfinished transfer folder could not be removed:',name,error.code??error.message);}}
  }
  async function savedExports(){
    const saved=[];
    for(const name of await readdir(base).catch(()=>[])){const match=/^([a-f0-9-]{36})\.wanderhub$/.exec(name);if(!match)continue;
      const info=await lstat(join(base,name)).catch(()=>null);if(!info?.isFile())continue;
      const row=store.get('SELECT kind,created FROM transfer_packages WHERE job_id=?',match[1]);
      saved.push({id:match[1],kind:row?.kind??null,created:row?.created??Math.round(info.mtimeMs),bytes:info.size});}
    return saved.sort((a,b)=>b.created-a.created);
  }
  async function deleteSavedExport(body){
    const id=body?.id;if(typeof id!=='string'||!/^[a-f0-9-]{36}$/.test(id))throw new TransferError(400,'Choose a saved backup.');
    if(active.size)throw new TransferError(409,'Wait for the current transfer to finish.');
    const path=join(base,id+'.wanderhub');if(!(await lstat(path).catch(()=>null))?.isFile())throw new TransferError(404,'That backup file is no longer here.');
    await rm(path,{force:true});return {deleted:id};
  }
  async function sizeOf(path){const info=await lstat(path).catch(()=>null);if(!info)return 0;if(!info.isDirectory())return info.isFile()?info.size:0;
    let total=0;for(const name of await readdir(path))total+=await sizeOf(join(path,name));return total;}
  async function safetyCopies(){
    const copies=[];
    for(const name of await readdir(base).catch(()=>[])){const match=/^safety-([a-f0-9-]{36})$/.exec(name);if(!match||active.has(match[1]))continue;
      const info=await lstat(join(base,name)).catch(()=>null);if(!info?.isDirectory())continue;
      copies.push({id:match[1],created:Math.round(info.birthtimeMs||info.mtimeMs),bytes:await sizeOf(join(base,name))+await sizeOf(join(base,'before-'+match[1]+'.sqlite'))});}
    return copies.sort((a,b)=>b.created-a.created);
  }
  async function deleteSafetyCopy(body){
    const id=body?.id;if(typeof id!=='string'||!/^[a-f0-9-]{36}$/.test(id))throw new TransferError(400,'Choose a safety copy.');
    if(recoveryRequired||existsSync(join(base,'journal-'+id+'.json')))throw new TransferError(409,'This safety copy is still needed to finish a recovery.');
    if(active.size)throw new TransferError(409,'Wait for the current transfer to finish.');
    if(!(await lstat(join(base,'safety-'+id)).catch(()=>null))?.isDirectory())throw new TransferError(404,'That safety copy is no longer here.');
    await rm(join(base,'safety-'+id),{recursive:true,force:true});await rm(join(base,'before-'+id+'.sqlite'),{force:true});return {deleted:id};
  }
  // Reserve the job before sending bytes, so verification can always be cancelled by ID.
  function reserveUpload(body){
    if(!body||!['projects','discovery','workspace'].includes(body.kind))throw new TransferError(400,'Choose a transfer section.');
    const slot={request:null,receive:null,taken:false};
    const started=launch('Inspecting imported package',body.kind,'inspect',async context=>{
      stage(context.id,'Waiting for package upload');
      const req=await new Promise((resolve,reject)=>{
        let timer;const cleanup=()=>{clearTimeout(timer);context.signal.removeEventListener('abort',abort);};
        const abort=()=>{cleanup();reject(context.signal.reason);};
        slot.receive=req=>{cleanup();resolve(req);};
        timer=setTimeout(()=>{cleanup();reject(new TransferError(408,'No package was received. Choose the file again.'));},120_000);timer.unref?.();
        context.signal.addEventListener('abort',abort,{once:true});
        if(context.signal.aborted)abort();else if(slot.request)slot.receive(slot.request);
      });
      return inspectUpload(req,context);
    });
    pendingUploads.set(started.jobId,slot);
    const clean=()=>pendingUploads.delete(started.jobId);active.get(started.jobId).promise.then(clean,clean);
    return started;
  }
  async function upload(req,reservedId){
    let started;
    if(reservedId!==undefined){
      const slot=pendingUploads.get(reservedId),task=active.get(reservedId);
      if(!slot||!task||task.controller.signal.aborted)throw new TransferError(404,'Upload job is no longer available. Choose the file again.');
      if(slot.taken)throw new TransferError(409,'This upload job already received a file.');
      slot.taken=true;slot.request=req;slot.receive?.(req);started={jobId:reservedId};
    }else started=launch('Inspecting imported package','projects','inspect',context=>inspectUpload(req,context));
    const task=active.get(started.jobId),abort=()=>req.destroy();task.controller.signal.addEventListener('abort',abort,{once:true});
    try{await task.promise;const job=store.get('SELECT * FROM jobs WHERE id=?',started.jobId);if(job.state!=='completed')throw new TransferError(422,job.detail??'Upload did not finish.');return started;}
    finally{task.controller.signal.removeEventListener('abort',abort);}
  }
  function previewImport(body){
    if(!body||typeof body.uploadId!=='string'||!/^[a-f0-9-]{36}$/.test(body.uploadId))throw new TransferError(400,'Choose a verified package.');
    return launch('Reviewing content import',body.kind,'preview',async()=>{const upload=store.get('SELECT * FROM transfer_uploads WHERE id=?',body.uploadId);if(!upload)throw new TransferError(404,'Package no longer exists.');const manifest=JSON.parse(upload.manifest);if(body.kind!==manifest.kind)throw new TransferError(400,'Package type does not match this section.');const raw=await readFile(join(base,'upload-'+body.uploadId,'data','records.json'));if(sha256(raw)!==manifest.files.find(f=>f.path==='data/records.json')?.sha256)throw new TransferError(422,'Package records changed.');const data=JSON.parse(raw);validateRecords(store,data,manifest);const full=body.kind==='workspace'&&body.selection==='all'&&manifest.selection==='all';
      let scoped=scopeData(data,body);if(!full)scoped=reuseExisting(store,scoped).data;
      const different=full?[]:conflicts(store,scoped);let blocked=different.length?'Some selected IDs already contain different content. Keep those items and choose other content.':null;
      if(!full&&!blocked)try{trialImport(store,scoped);}catch(error){if(!(error instanceof TransferError))throw error;blocked=error.message;}
      return {records:Object.values(scoped.tables).reduce((n,s)=>n+s.rows.length,0),conflicts:different.length,canImport:!blocked,replaceWorkspace:full,browserKeys:Object.keys(scoped.browser),message:full?'Replace all workspace records. A safety database and original media copy will be retained. Restart is required.':blocked??'Original IDs and saved approval data will be retained; identical existing records will be reused.'};});
  }
  function importContent(body){
    if(!body||typeof body.uploadId!=='string'||!/^[a-f0-9-]{36}$/.test(body.uploadId))throw new TransferError(400,'Choose a verified package.');
    const upload=store.get('SELECT * FROM transfer_uploads WHERE id=?',body.uploadId);if(!upload)throw new TransferError(404,'Upload no longer exists.');const manifest=JSON.parse(upload.manifest);if(body.kind!==manifest.kind)throw new TransferError(400,'Package type does not match this section.');
    return launch('Importing content',manifest.kind,'import',async({id,signal})=>{
      const path=join(base,'upload-'+body.uploadId),raw=await readFile(join(path,'data','records.json'));if(sha256(raw)!==manifest.files.find(f=>f.path==='data/records.json')?.sha256)throw new TransferError(422,'Staged records changed after inspection.');const data=JSON.parse(raw);validateRecords(store,data,manifest);
      const chosen=scopeData(data,body);stage(id,'Checking selected dependencies and conflicts');
      const full=body.kind==='workspace'&&body.selection==='all'&&manifest.selection==='all';if(full&&body.confirmReplace!==true)throw new TransferError(400,'Review and confirm complete workspace replacement.');
      // Kept after a completed restore, and while a recovery is unfinished. Otherwise nothing changed that they could undo.
      let keepSafety=false;
      try{
        await store.backup(join(base,'before-'+id+'.sqlite'));
        const result=await (full?restoreWorkspace:mergeImport)({store,dir,stage:path,manifest,data:chosen,jobId:id,signal,verify,fault,replaceSettings:body.replaceSettings===true,progress:(done,total)=>stage(id,'Restoring files',done,total)});
        if(result.needsRestart){needsRestart=true;keepSafety=true;await rm(path,{recursive:true,force:true}).catch(()=>{});}
        return result;
      }catch(e){keepSafety=e instanceof RecoveryRequiredError;throw e;}
      finally{if(!keepSafety){await rm(join(base,'before-'+id+'.sqlite'),{force:true}).catch(()=>{});await rm(join(base,'safety-'+id),{recursive:true,force:true}).catch(()=>{});}}
    });
  }
  function catalog(kind){
    if(kind==='projects')return {items:store.all('SELECT id,title FROM projects ORDER BY updated DESC').map(r=>({...r,type:'Video Project'}))};
    if(kind==='discovery'){const data={tables:Object.fromEntries(['discovery_saved','discovery_conversations','dna_profiles'].map(t=>[t,{rows:store.all('SELECT * FROM '+t)}]))};return {items:rootsFor(data,kind)};}
    if(kind==='workspace')return {items:MODULE_IDS.map(id=>({id,title:({'video-projects':'Video Projects','references-artwork':'Reference Artwork','audio-production':'Audio Production','story-discovery':'Story Discovery','story-dna':'Story DNA','asset-library':'Asset Library',series:'Series',settings:'Settings',activity:'Jobs, Notifications & Transfer History',system:'Workspace Metadata'})[id],type:'Workspace Module'}))};
    throw new TransferError(400,'Unknown transfer section.');
  }
  function result(id){const row=store.get('SELECT * FROM transfer_packages WHERE job_id=?',id);if(!row)throw new TransferError(404,'Transfer not found.');return {...row,result:row.result?JSON.parse(row.result):null};}
  async function recover(){await mkdir(base,{recursive:true,mode:0o700});for(const name of await readdir(base)){if(!/^journal-[a-f0-9-]{36}\.json$/.test(name))continue;const journal=join(base,name);
    try{const value=JSON.parse(await readFile(journal,'utf8'));if(name!=='journal-'+value.jobId+'.json')throw new TransferError(409,'Recovery journal identity mismatch.');if(!Array.isArray(value.created)||value.created.length>20_000)throw new TransferError(409,'Transfer recovery journal needs inspection.');await rollbackJournal(store,dir,value);await rm(journal,{force:true});}
    catch(error){recoveryRequired=true;console.error('[WanderHub] Import recovery is incomplete:',error.code??error.message);}}
    await sweepWork();
    if(!recoveryRequired)await sweepUploads();}
  return {busy,needsRestart:()=>needsRestart,recoveryRequired:()=>recoveryRequired,recover,safetyCopies,deleteSafetyCopy,savedExports,deleteSavedExport,catalog,export:exportContent,reserveUpload,upload,preview:previewImport,import:importContent,result,history:()=>store.all('SELECT p.*,j.state,j.stage,j.done,j.total,j.detail FROM transfer_packages p JOIN jobs j ON j.id=p.job_id ORDER BY p.created DESC LIMIT 100').map(r=>({...r,result:r.result?JSON.parse(r.result):null,downloadAvailable:r.direction==='export'&&!!r.result&&existsSync(join(base,r.job_id+'.wanderhub'))})),
    file(id){const item=result(id);if(item.direction!=='export'||!item.result?.file||!existsSync(join(base,id+'.wanderhub')))throw new TransferError(404,'Package is not ready.');return join(base,id+'.wanderhub');},
    cancel(id){const task=active.get(id);if(!task||store.get('SELECT state FROM jobs WHERE id=?',id)?.state!=='running')return false;task.controller.abort();return true;},async close(){closed=true;for(const task of active.values())task.controller.abort();await Promise.all([...active.values()].map(t=>t.promise));},
  };
}

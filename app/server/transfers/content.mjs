import {existsSync} from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
import {randomUUID} from 'node:crypto';
import {mkdir, mkdtemp, rm, writeFile, readFile, readdir, lstat, rename, statfs} from 'node:fs/promises';
import {join} from 'node:path';
import {createGlobalJobs} from '../audio-production/jobs.mjs';
import {snapshotRecords,selectRecords,captureBrowser,contentIdentityTokens} from './records.mjs';
import {MODULE_IDS,workspacePolicy,inspectTables} from './registry.mjs';
import {TransferError,portablePath,PACKAGE_LIMIT} from './package.mjs';
import {sha256,copyChecked,writePackage,readPackage} from './archive.mjs';

import {inspectWorkspace} from './inspection.mjs';
import {validateRecords, rootsFor, conflicts, scopeData, mergeImport, restoreWorkspace, rollbackJournal} from './import.mjs';

export function createContentTransfers({store,dir,publish=()=>{}}){
  store.exec(`CREATE TABLE IF NOT EXISTS transfer_packages(job_id TEXT PRIMARY KEY REFERENCES jobs(id), direction TEXT NOT NULL, kind TEXT NOT NULL, result TEXT, created INTEGER NOT NULL)`);
  store.exec(`CREATE TABLE IF NOT EXISTS transfer_uploads(id TEXT PRIMARY KEY REFERENCES jobs(id), manifest TEXT NOT NULL, created INTEGER NOT NULL); CREATE TABLE IF NOT EXISTS transfer_commits(job_id TEXT PRIMARY KEY, created INTEGER NOT NULL)`);
  const base=join(dir,'transfers'), jobs=createGlobalJobs({store,publish}),active=new Map();let closed=false, needsRestart=false;
  const note=(id,title,detail)=>store.run('INSERT INTO notices VALUES (?,?,?,?,?,0)',randomUUID(),id,title,detail,Date.now());
  function busy(){return [...active.keys()].some(id=>store.get('SELECT state FROM jobs WHERE id=?',id)?.state==='running');}
  function ensureIdle(){if(needsRestart)throw new TransferError(409,'Restart WanderHub to use the restored workspace.');if(closed)throw new TransferError(503,'Transfers are shutting down.');if(busy()||['jobs','creative_jobs','export_jobs','discovery_jobs','dna_jobs'].some(t=>store.get("SELECT 1 FROM sqlite_master WHERE name=?",t)&&store.get('SELECT 1 FROM "'+t+'" WHERE state IN (\'running\',\'queued\') LIMIT 1')))throw new TransferError(409,'Wait for running or queued jobs to finish before transferring content.');}
  const stage=(id,label,done=0,total=1)=>jobs.stageJob(id,label,done,total);
  function launch(name,kind,direction,work){
    ensureIdle();const id=jobs.startJob(name,'Preparing transfer',1),controller=new AbortController(),task={controller,promise:null};active.set(id,task);
    store.run('INSERT INTO transfer_packages VALUES (?,?,?,?,?)',id,direction,kind,null,Date.now());
    task.promise=(async()=>{let temp;
      try{await mkdir(base,{recursive:true,mode:0o700});temp=await mkdtemp(join(base,'.work-'));await new Promise(r=>setImmediate(r));controller.signal.throwIfAborted();
        const result=await work({id,temp,signal:controller.signal});if(!result.committed)controller.signal.throwIfAborted();
        store.run('UPDATE transfer_packages SET result=? WHERE job_id=?',JSON.stringify(result),id);jobs.endJob(id,'completed','Transfer completed',null,1);note(id,'Content '+direction+' completed',result.message??'Open Settings → Import & Export for the result.');
      }catch(e){jobs.endJob(id,controller.signal.aborted?'cancelled':'failed',controller.signal.aborted?'Cancelled':'Transfer failed',controller.signal.aborted?null:e instanceof TransferError?e.message:'Transfer failed. Original content was kept.');note(id,'Content transfer '+(controller.signal.aborted?'cancelled':'failed'),'Open Jobs for details.');}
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
      try{const s={all:(sql,...args)=>db.prepare(sql).all(...args),get:(sql,...args)=>db.prepare(sql).get(...args)};selected=selectRecords(snapshotRecords(s),body);}finally{db.close();}
      const projects=selected.data.tables.projects?.rows??[];
      if(body.kind==='projects'&&body.selection==='specific'&&projects.some(p=>!body.ids.includes(p.id)))throw new TransferError(409,'A required asset belongs to another project. Include that project explicitly to export its dependency.');
      const browser=captureBrowser(body.browser,body,projects.map(p=>p.id)),root=join(temp,'payload');await mkdir(join(root,'data'),{recursive:true});
      const metadata={...selected.data,selection:{kind:body.kind,selection:body.selection,ids:body.ids??[],modules:body.modules??[]},browser,roots:selected.roots,
        exclusions:['Connection credentials and installed software/model binaries stay on their device.','Working render files, previous transfer packages and emergency database copies are not nested in portable backups.']};
      const payload=Buffer.from(JSON.stringify(metadata));if(payload.length>128*1024**2)throw new TransferError(413,'Records and browser state exceed the 128 MiB payload limit.');await writeFile(join(root,'data','records.json'),payload,{mode:0o600});
      const files=[{path:'data/records.json',bytes:payload.length,sha256:sha256(payload),module:'system'}],needed=new Set();
      const tables=selected.data.tables;
      if(body.kind==='workspace'){const coverage=await inspectWorkspace({store,dir,signal});if(coverage.unknown.length||coverage.schema.unknown.length)throw new TransferError(409,'Complete backup found unclassified or non-portable workspace content. Run coverage inspection for details.');for(const file of coverage.files)if(file.policy==='preserve'&&(body.selection==='all'||body.modules?.includes(file.module)))needed.add(file.path);}
      for(const name of ['assets','project_music','media_candidates','audio_sources'])for(const row of tables[name]?.rows??[])if(row.id)needed.add('media/'+row.id);
      // Candidate source/video/thumb names and external recordings are not always asset rows.
      const tokens=contentIdentityTokens(selected.data);
      for(const name of await readdir(join(dir,'media')).catch(e=>{if(e.code==='ENOENT')return [];throw e;}))if(tokens.has(name)||tokens.has(name.split('.')[0]))needed.add('media/'+name);
      for(const row of tables.dna_media?.rows??[])if(row.has_file)needed.add('story-dna/'+row.sha256);
      for(const row of tables.export_jobs?.rows??[])for(const suffix of ['.mp4','.srt'])if(await lstat(join(dir,'exports',row.id+suffix)).catch(()=>null))needed.add('exports/'+row.id+suffix);
      let done=0;for(const path of needed){signal.throwIfAborted();portablePath(path);stage(id,'Copying content',done,needed.size||1);
        const space=await statfs(dir),size=(await lstat(join(dir,path))).size;if(size+1024**2>space.bavail*space.bsize)throw new TransferError(413,'Not enough disk space to stage this export.');const info=await copyChecked(join(dir,path),join(root,path),{signal});files.push({path,...info,module:workspacePolicy(path).module});done++;}
      const modules=body.kind==='workspace'&&body.selection==='all'?[...MODULE_IDS]:[...new Set(['system',...selected.nodes.map(n=>n.module),...files.map(f=>f.module)])];
      const manifest={format:'wanderhub',version:1,registryVersion:1,kind:body.kind,selection:body.selection,createdAt:new Date().toISOString(),modules,files,records:selected.nodes,approvals:[]};
      stage(id,'Writing portable package');const pending=join(temp,'package.part');await writePackage(pending,manifest,root,{signal});signal.throwIfAborted();
      await rename(pending,join(base,id+'.wanderhub'));return {file:id+'.wanderhub',kind:body.kind,projects:projects.length,records:manifest.records.length,files:files.length,bytes:files.reduce((n,f)=>n+f.bytes,0),exclusions:metadata.exclusions,message:'Portable package is ready to download.'};
    });
  }
  async function upload(req){
    const started=launch('Inspecting imported package','projects','inspect',async({id,temp,signal})=>{
      const file=join(temp,'incoming.wanderhub'),handle=await import('node:fs/promises').then(fs=>fs.open(file,'wx',0o600));let received=0;
      const onAborted=()=>active.get(id)?.controller.abort();req.once('aborted',onAborted);const abort=()=>req.destroy();signal.addEventListener('abort',abort,{once:true});
      try{const limit=PACKAGE_LIMIT,available=await statfs(dir);for await(const chunk of req){signal.throwIfAborted();received+=chunk.length;if(received>limit||received>available.bavail*available.bsize/2)throw new TransferError(413,'Package exceeds the upload limit or available disk space.');await handle.writeFile(chunk);stage(id,'Receiving package',received,Number(req.headers['content-length'])||null);}await handle.sync();}finally{signal.removeEventListener('abort',abort);req.removeListener('aborted',onAborted);await handle.close();}
      stage(id,'Checking package checksums');const unpacked=join(temp,'unpacked');await mkdir(unpacked);const manifest=await readPackage(file,unpacked,{signal});
      const entry=manifest.files.find(f=>f.path==='data/records.json');if(!entry||entry.bytes>128*1024**2)throw new TransferError(422,'Package record payload is missing or too large.');
      let data;try{data=JSON.parse(await readFile(join(unpacked,'data','records.json'),'utf8'));}catch{throw new TransferError(422,'Invalid package records.');}validateRecords(store,data,manifest);
      if(!['projects','discovery','workspace'].includes(manifest.kind))throw new TransferError(422,'Unsupported content package.');
      const saved=join(base,'upload-'+id);await rename(unpacked,saved);store.run('INSERT INTO transfer_uploads VALUES (?,?,?)',id,JSON.stringify(manifest),Date.now());
      return {uploadId:id,kind:manifest.kind,items:manifest.kind==='workspace'?catalog('workspace').items.filter(i=>manifest.modules.includes(i.id)):rootsFor(data,manifest.kind),conflicts:conflicts(store,data).length,message:'Package verified. Choose content to import; nothing has been imported yet.'};
    });const task=active.get(started.jobId);await task.promise;const job=store.get('SELECT * FROM jobs WHERE id=?',started.jobId);if(job.state!=='completed')throw new TransferError(422,job.detail??'Upload did not finish.');return started;
  }
  function previewImport(body){
    if(!body||typeof body.uploadId!=='string'||!/^[a-f0-9-]{36}$/.test(body.uploadId))throw new TransferError(400,'Choose a verified package.');
    return launch('Reviewing content import',body.kind,'preview',async()=>{const upload=store.get('SELECT * FROM transfer_uploads WHERE id=?',body.uploadId);if(!upload)throw new TransferError(404,'Package no longer exists.');const manifest=JSON.parse(upload.manifest);if(body.kind!==manifest.kind)throw new TransferError(400,'Package type does not match this section.');const raw=await readFile(join(base,'upload-'+body.uploadId,'data','records.json'));if(sha256(raw)!==manifest.files.find(f=>f.path==='data/records.json')?.sha256)throw new TransferError(422,'Package records changed.');const data=JSON.parse(raw);validateRecords(store,data,manifest);const scoped=scopeData(data,body),different=conflicts(store,scoped),full=body.kind==='workspace'&&body.selection==='all'&&manifest.selection==='all';return {records:Object.values(scoped.tables).reduce((n,s)=>n+s.rows.length,0),conflicts:different.length,canImport:full||!different.length,replaceWorkspace:full,browserKeys:Object.keys(scoped.browser),message:full?'Replace all workspace records. A safety database and original media copy will be retained. Restart is required.':different.length?'Some selected IDs already contain different content. Keep those items and choose other content.':'Original IDs and saved approval data will be retained; identical existing records will be reused.'};});
  }
  function importContent(body){
    if(!body||typeof body.uploadId!=='string'||!/^[a-f0-9-]{36}$/.test(body.uploadId))throw new TransferError(400,'Choose a verified package.');
    const upload=store.get('SELECT * FROM transfer_uploads WHERE id=?',body.uploadId);if(!upload)throw new TransferError(404,'Upload no longer exists.');const manifest=JSON.parse(upload.manifest);if(body.kind!==manifest.kind)throw new TransferError(400,'Package type does not match this section.');
    return launch('Importing content',manifest.kind,'import',async({id,signal})=>{
      const path=join(base,'upload-'+body.uploadId),raw=await readFile(join(path,'data','records.json'));if(sha256(raw)!==manifest.files.find(f=>f.path==='data/records.json')?.sha256)throw new TransferError(422,'Staged records changed after inspection.');const data=JSON.parse(raw);validateRecords(store,data,manifest);
      const chosen=scopeData(data,body);stage(id,'Checking selected dependencies and conflicts');
      await store.backup(join(base,'before-'+id+'.sqlite'));
      const full=body.kind==='workspace'&&body.selection==='all'&&manifest.selection==='all';if(full&&body.confirmReplace!==true)throw new TransferError(400,'Review and confirm complete workspace replacement.');
      const result=await (full?restoreWorkspace:mergeImport)({store,dir,stage:path,manifest,data:chosen,jobId:id,signal,progress:(done,total)=>stage(id,'Restoring files',done,total)});
      if(result.needsRestart)needsRestart=true;return result;
    });
  }
  function catalog(kind){
    if(kind==='projects')return {items:store.all('SELECT id,title FROM projects ORDER BY updated DESC').map(r=>({...r,type:'Video Project'}))};
    if(kind==='discovery'){const data={tables:Object.fromEntries(['discovery_saved','discovery_conversations','dna_profiles'].map(t=>[t,{rows:store.all('SELECT * FROM '+t)}]))};return {items:rootsFor(data,kind)};}
    if(kind==='workspace')return {items:MODULE_IDS.map(id=>({id,title:({'video-projects':'Video Projects','references-artwork':'Reference Artwork','audio-production':'Audio Production','story-discovery':'Story Discovery','story-dna':'Story DNA','asset-library':'Asset Library',series:'Series',settings:'Settings',activity:'Jobs, Notifications & Transfer History',system:'Workspace Metadata'})[id],type:'Workspace Module'}))};
    throw new TransferError(400,'Unknown transfer section.');
  }
  function result(id){const row=store.get('SELECT * FROM transfer_packages WHERE job_id=?',id);if(!row)throw new TransferError(404,'Transfer not found.');return {...row,result:row.result?JSON.parse(row.result):null};}
  async function recover(){await mkdir(base,{recursive:true,mode:0o700});for(const name of await readdir(base)){if(!/^journal-[a-f0-9-]{36}\.json$/.test(name))continue;const journal=join(base,name),value=JSON.parse(await readFile(journal,'utf8'));if(name!=='journal-'+value.jobId+'.json')throw new TransferError(409,'Recovery journal identity mismatch.');if(!Array.isArray(value.created)||value.created.length>20_000)throw new TransferError(409,'Transfer recovery journal needs inspection.');await rollbackJournal(store,dir,value);await rm(journal,{force:true});}}
  return {busy,needsRestart:()=>needsRestart,recover,catalog,export:exportContent,upload,preview:previewImport,import:importContent,result,history:()=>store.all('SELECT p.*,j.state,j.stage,j.done,j.total,j.detail FROM transfer_packages p JOIN jobs j ON j.id=p.job_id ORDER BY p.created DESC LIMIT 100').map(r=>({...r,result:r.result?JSON.parse(r.result):null,downloadAvailable:r.direction==='export'&&!!r.result&&existsSync(join(base,r.job_id+'.wanderhub'))})),
    file(id){const item=result(id);if(item.direction!=='export'||!item.result?.file||!existsSync(join(base,id+'.wanderhub')))throw new TransferError(404,'Package is not ready.');return join(base,id+'.wanderhub');},
    cancel(id){const task=active.get(id);if(!task||store.get('SELECT state FROM jobs WHERE id=?',id)?.state!=='running')return false;task.controller.abort();return true;},async close(){closed=true;for(const task of active.values())task.controller.abort();await Promise.all([...active.values()].map(t=>t.promise));},
  };
}

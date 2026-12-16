import {DatabaseSync} from 'node:sqlite';
import {randomUUID} from 'node:crypto';
import {mkdir, mkdtemp, rm, writeFile, readFile, readdir, lstat, rename, statfs} from 'node:fs/promises';
import {join} from 'node:path';
import {createGlobalJobs} from '../audio-production/jobs.mjs';
import {snapshotRecords,selectRecords,captureBrowser} from './records.mjs';
import {MODULE_IDS,workspacePolicy,inspectTables} from './registry.mjs';
import {TransferError,portablePath} from './package.mjs';
import {sha256,copyChecked,writePackage} from './archive.mjs';

export function createContentTransfers({store,dir,publish=()=>{}}){
  store.exec(`CREATE TABLE IF NOT EXISTS transfer_packages(job_id TEXT PRIMARY KEY REFERENCES jobs(id), direction TEXT NOT NULL, kind TEXT NOT NULL, result TEXT, created INTEGER NOT NULL)`);
  const base=join(dir,'transfers'), jobs=createGlobalJobs({store,publish}),active=new Map();let closed=false;
  const note=(id,title,detail)=>store.run('INSERT INTO notices VALUES (?,?,?,?,?,0)',randomUUID(),id,title,detail,Date.now());
  function busy(){return active.size>0;}
  function ensureIdle(){if(closed)throw new TransferError(503,'Transfers are shutting down.');if(busy()||['jobs','creative_jobs','export_jobs','discovery_jobs','dna_jobs'].some(t=>store.get("SELECT 1 FROM sqlite_master WHERE name=?",t)&&store.get('SELECT 1 FROM "'+t+'" WHERE state IN (\'running\',\'queued\') LIMIT 1')))throw new TransferError(409,'Wait for running or queued jobs to finish before transferring content.');}
  const stage=(id,label,done=0,total=1)=>jobs.stageJob(id,label,done,total);
  function launch(name,kind,direction,work){
    ensureIdle();const id=jobs.startJob(name,'Preparing transfer',1),controller=new AbortController(),task={controller,promise:null};active.set(id,task);
    store.run('INSERT INTO transfer_packages VALUES (?,?,?,?,?)',id,direction,kind,null,Date.now());
    task.promise=(async()=>{let temp;
      try{await mkdir(base,{recursive:true,mode:0o700});temp=await mkdtemp(join(base,'.work-'));await new Promise(r=>setImmediate(r));controller.signal.throwIfAborted();
        const result=await work({id,temp,signal:controller.signal});controller.signal.throwIfAborted();
        store.run('UPDATE transfer_packages SET result=? WHERE job_id=?',JSON.stringify(result),id);jobs.endJob(id,'completed','Transfer completed',null,1);note(id,'Content '+direction+' completed',result.message??'Open Settings → Import & Export for the result.');
      }catch(e){jobs.endJob(id,controller.signal.aborted?'cancelled':'failed',controller.signal.aborted?'Cancelled':'Transfer failed',controller.signal.aborted?null:e instanceof TransferError?e.message:'Transfer failed. Original content was kept.');note(id,'Content transfer '+(controller.signal.aborted?'cancelled':'failed'),'Open Jobs for details.');}
      finally{if(temp)await rm(temp,{recursive:true,force:true});active.delete(id);publish();}
    })();return {jobId:id};
  }
  function exportContent(body){
    if(!body||body.kind!=='projects')throw new TransferError(400,'Choose a project export.');
    // Validate capture synchronously before allocating a job. The worker filters the captured keys to its actual closure.
    captureBrowser(body.browser,body,[]);
    return launch('Exporting Video Projects',body.kind,'export',async({id,temp,signal})=>{
      stage(id,'Taking a consistent database snapshot');const snapshot=join(temp,'snapshot.sqlite');await store.backup(snapshot);signal.throwIfAborted();
      const db=new DatabaseSync(snapshot,{readOnly:true});let selected;
      try{const s={all:(sql,...args)=>db.prepare(sql).all(...args),get:(sql,...args)=>db.prepare(sql).get(...args)};selected=selectRecords(snapshotRecords(s),body);}finally{db.close();}
      const projects=selected.data.tables.projects?.rows??[];
      if(body.kind==='projects'&&body.selection==='specific'&&projects.some(p=>!body.ids.includes(p.id)))throw new TransferError(409,'A required asset belongs to another project. Include that project explicitly to export its dependency.');
      const browser=captureBrowser(body.browser,body,projects.map(p=>p.id)),root=join(temp,'payload');await mkdir(join(root,'data'),{recursive:true});
      const metadata={...selected.data,selection:{kind:body.kind,selection:body.selection,ids:body.ids??[],modules:body.modules??[]},browser,roots:selected.roots,
        exclusions:['Connection credentials and installed software/model binaries stay on their device.','Working render files, previous transfer packages and emergency database copies are not nested in portable backups.']};
      const payload=Buffer.from(JSON.stringify(metadata));await writeFile(join(root,'data','records.json'),payload,{mode:0o600});
      const files=[{path:'data/records.json',bytes:payload.length,sha256:sha256(payload),module:'system'}],needed=new Set();
      const tables=selected.data.tables;
      for(const name of ['assets','project_music','media_candidates','audio_sources'])for(const row of tables[name]?.rows??[])if(row.id)needed.add('media/'+row.id);
      // Candidate source/video/thumb names and external recordings are not always asset rows.
      const tokens=new Set();for(const spec of Object.values(tables))for(const row of spec.rows)for(const value of Object.values(row))if(typeof value==='string'){tokens.add(value);for(const m of value.matchAll(/[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}/gi))tokens.add(m[0]);}
      for(const name of await readdir(join(dir,'media')).catch(e=>{if(e.code==='ENOENT')return [];throw e;}))if([...tokens].some(v=>name===v||name.startsWith(v+'.')))needed.add('media/'+name);
      for(const row of tables.dna_media?.rows??[])if(row.has_file)needed.add('story-dna/'+row.sha256);
      for(const row of tables.export_jobs?.rows??[])for(const suffix of ['.mp4','.srt'])if(await lstat(join(dir,'exports',row.id+suffix)).catch(()=>null))needed.add('exports/'+row.id+suffix);
      let done=0;for(const path of needed){signal.throwIfAborted();portablePath(path);stage(id,'Copying content',done,needed.size||1);
        const info=await copyChecked(join(dir,path),join(root,path),{signal});files.push({path,...info,module:workspacePolicy(path).module});done++;}
      const modules=body.kind==='workspace'&&body.selection==='all'?[...MODULE_IDS]:[...new Set(['system',...selected.nodes.map(n=>n.module),...files.map(f=>f.module)])];
      const manifest={format:'wanderhub',version:1,registryVersion:1,kind:body.kind,selection:body.selection,createdAt:new Date().toISOString(),modules,files,records:selected.nodes,approvals:[]};
      stage(id,'Writing portable package');const pending=join(temp,'package.part');await writePackage(pending,manifest,root,{signal});signal.throwIfAborted();
      await rename(pending,join(base,id+'.wanderhub'));return {file:id+'.wanderhub',kind:body.kind,projects:projects.length,records:manifest.records.length,files:files.length,bytes:files.reduce((n,f)=>n+f.bytes,0),exclusions:metadata.exclusions,message:'Portable package is ready to download.'};
    });
  }
  function result(id){const row=store.get('SELECT * FROM transfer_packages WHERE job_id=?',id);if(!row)throw new TransferError(404,'Transfer not found.');return {...row,result:row.result?JSON.parse(row.result):null};}
  return {busy,export:exportContent,result,history:()=>store.all('SELECT p.*,j.state,j.stage,j.done,j.total,j.detail FROM transfer_packages p JOIN jobs j ON j.id=p.job_id ORDER BY p.created DESC LIMIT 100').map(r=>({...r,result:r.result?JSON.parse(r.result):null})),
    file(id){const item=result(id);if(item.direction!=='export'||!item.result?.file)throw new TransferError(404,'Package is not ready.');return join(base,id+'.wanderhub');},
    cancel(id){const task=active.get(id);if(!task)return false;task.controller.abort();return true;},async close(){closed=true;for(const task of active.values())task.controller.abort();await Promise.all([...active.values()].map(t=>t.promise));},
  };
}

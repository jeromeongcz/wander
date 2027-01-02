import {createHash,randomUUID} from 'node:crypto';
import {Worker} from 'node:worker_threads';
import {open,rename,rm} from 'node:fs/promises';
import {join} from 'node:path';
import {compileObject,objectSettings,scultaTemplates,suggestedTemplate} from './templates.mjs';

const fail=(status,message)=>Object.assign(new Error(message),{status});
const digest=x=>createHash('sha256').update(x).digest('hex');
const basis=p=>digest(JSON.stringify([p.name,p.description,p.fields??{}]));
const version='sculta-0.6.0/templates-1';
function build(code,signal){
  return new Promise((resolve,reject)=>{
    const worker=new Worker(new URL('./worker.mjs',import.meta.url),{workerData:{code},execArgv:[],resourceLimits:{maxOldGenerationSizeMb:128}});
    let done=false;
    const finish=(error,value)=>{if(done)return;done=true;clearTimeout(timer);signal.removeEventListener('abort',abort);void worker.terminate();error?reject(error):resolve(value);};
    const abort=()=>finish(fail(409,'Object generation cancelled.'));
    const timer=setTimeout(()=>finish(fail(408,'Sculta exceeded the generation time limit.')),30000);
    signal.addEventListener('abort',abort,{once:true});if(signal.aborted)abort();
    worker.on('message',m=>m.error?finish(fail(422,m.error)):finish(null,m));
    worker.on('error',e=>finish(e));
    worker.on('exit',code=>{if(!done)finish(fail(500,'Sculta worker stopped ('+code+').'));});
  });
}

export function createScultaObjects({store,media,creative,publish}){
  const {get,all,run,tx}=store,active=new Map();
  store.exec(`CREATE TABLE IF NOT EXISTS sculta_models(
    id TEXT PRIMARY KEY, project_id TEXT NOT NULL REFERENCES projects(id), object_id TEXT NOT NULL,
    revision INTEGER NOT NULL, basis TEXT NOT NULL, engine TEXT NOT NULL, settings TEXT NOT NULL,
    script TEXT NOT NULL, files TEXT NOT NULL, checks TEXT NOT NULL, library_id TEXT REFERENCES library_entries(id),
    approved INTEGER, automatic INTEGER NOT NULL DEFAULT 0, created INTEGER NOT NULL,
    UNIQUE(project_id,object_id,revision));
    CREATE TABLE IF NOT EXISTS sculta_jobs(
      id TEXT PRIMARY KEY REFERENCES jobs(id), project_id TEXT NOT NULL REFERENCES projects(id), object_id TEXT NOT NULL);
    CREATE INDEX IF NOT EXISTS sculta_object_history ON sculta_models(project_id,object_id,revision);`);
  // A worker cannot survive a server restart. Preserve the job and the last completed model.
  run(`UPDATE jobs SET state='interrupted',stage='Interrupted',detail='Generate this object again to retry.',updated=?
    WHERE state='running' AND id IN (SELECT id FROM sculta_jobs)`,Date.now());
  const object=(projectId,id)=>{
    if(!get('SELECT id FROM projects WHERE id=?',projectId))throw fail(404,'Project not found.');
    const p=creative.read(projectId).draft?.props?.find(p=>p.id===id);
    if(!p)throw fail(404,'Story object not found.');
    return p;
  };
  const row=r=>r?{...r,settings:JSON.parse(r.settings),files:JSON.parse(r.files),checks:JSON.parse(r.checks)}:null;
  const latest=(p,id)=>row(get('SELECT * FROM sculta_models WHERE project_id=? AND object_id=? ORDER BY revision DESC LIMIT 1',p,id));
  function list(p){
    const draft=creative.read(p).draft;
    return {templates:scultaTemplates,objects:(draft?.props??[]).map(o=>{
      const model=latest(p,o.id);
      const job=get(`SELECT j.id,j.state,j.stage,j.detail FROM sculta_jobs s JOIN jobs j ON j.id=s.id
        WHERE s.project_id=? AND s.object_id=? ORDER BY j.created DESC LIMIT 1`,p,o.id);
      return {id:o.id,suggestion:suggestedTemplate(o.name),model:model?{...model,stale:model.basis!==basis(o),linked:!!model.library_id&&(o.referenceIds??[]).includes(model.library_id)}:null,job:job??null};
    })};
  }
  function start(p,id,input){
    const o=object(p,id),settings=objectSettings(input),code=compileObject(settings),source=basis(o);
    const prior=latest(p,id);
    if(prior?.basis===source&&JSON.stringify(prior.settings)===JSON.stringify(settings)&&input.regenerate!==true)return {model:prior,jobId:null};
    if(get(`SELECT 1 FROM sculta_jobs s JOIN jobs j ON j.id=s.id WHERE s.project_id=? AND s.object_id=? AND j.state='running'`,p,id))
      throw fail(409,'This object is already being generated.');
    if(active.size>=2)throw fail(409,'Two object generations are running. Try again when one finishes.');
    const jobId=randomUUID(),controller=new AbortController(),now=Date.now();
    tx(()=>{
      run("INSERT INTO jobs(id,scene_id,name,state,stage,created,updated,scope) VALUES (?,NULL,?,'running','Building Sculta model',?,?,'global')",jobId,'Sculta · '+o.name,now,now);
      run('INSERT INTO sculta_jobs VALUES (?,?,?)',jobId,p,id);
    });
    const task={controller,promise:null};active.set(jobId,task);publish();
    task.promise=(async()=>{
      const written=[];
      try{
        const result=await build(code,controller.signal);
        controller.signal.throwIfAborted();
        run("UPDATE jobs SET stage='Saving reference views',updated=? WHERE id=?",Date.now(),jobId);publish();
        const files={};
        for(const [view,bytes] of Object.entries(result.files)){
          controller.signal.throwIfAborted();
          const asset=randomUUID(),data=Buffer.from(bytes),tmp=join(media,asset+'.part'),dest=join(media,asset);
          const fd=await open(tmp,'wx',0o600);written.push(tmp);
          try{await fd.writeFile(data);await fd.sync();}finally{await fd.close();}
          await rename(tmp,dest);written.push(dest);
          files[view]={id:asset,bytes:data.length,mime:view==='glb'?'model/gltf-binary':'image/png',digest:digest(data)};
        }
        controller.signal.throwIfAborted();
        object(p,id); // Project and object must still exist.
        const modelId=randomUUID(),revision=(latest(p,id)?.revision??0)+1;
        tx(()=>{
          for(const [view,f] of Object.entries(files))run(
            "INSERT INTO assets(id,scene_id,project_id,name,mime,bytes,created,owner) VALUES (?,NULL,NULL,?,?,?,?,'global')",
            f.id,o.name+' · '+view,f.mime,f.bytes,Date.now());
          run('INSERT INTO sculta_models(id,project_id,object_id,revision,basis,engine,settings,script,files,checks,created) VALUES (?,?,?,?,?,?,?,?,?,?,?)',
            modelId,p,id,revision,source,version,JSON.stringify(settings),code,JSON.stringify(files),JSON.stringify(result.parts),Date.now());
          run("UPDATE jobs SET state='completed',stage='Reference views ready',done=1,total=1,updated=? WHERE id=?",Date.now(),jobId);
          run('INSERT INTO notices VALUES (?,?,?,?,?,0)',randomUUID(),jobId,'Object reference ready',o.name+' reference views and GLB are ready.',Date.now());
        });
        written.length=0;return latest(p,id);
      }catch(e){
        const cancelled=controller.signal.aborted;
        tx(()=>{
          run('UPDATE jobs SET state=?,stage=?,detail=?,updated=? WHERE id=?',cancelled?'cancelled':'failed',cancelled?'Cancelled':'Generation failed',String(e.message??e).slice(0,1500),Date.now(),jobId);
          run('INSERT INTO notices VALUES (?,?,?,?,?,0)',randomUUID(),jobId,'Object generation '+(cancelled?'cancelled':'failed'),String(e.message??e).slice(0,1500),Date.now());
        });
        throw e;
      }finally{await Promise.all(written.map(f=>rm(f,{force:true}).catch(()=>{})));active.delete(jobId);publish();}
    })();
    // HTTP callers observe the persisted job; the runner may also await this promise.
    task.promise.catch(()=>{});
    return {jobId};
  }
  function approve(p,id,modelId,automatic=false){
    const o=object(p,id),m=latest(p,id);
    if(!m||m.id!==modelId||m.basis!==basis(o))throw fail(409,'The object changed. Generate its current reference first.');
    const c=creative.read(p);
    if(o.locked)throw fail(409,'Unlock this object in Creative Studio before linking a reference.');
    const image=m.files.iso;
    let lib=get('SELECT id,approved FROM library_entries WHERE digest=? AND role=?',image.digest,'Object');
    if(lib&&!lib.approved)
      throw fail(409,'The matching library image needs approval first.');
    const created=!lib;if(created)lib={id:randomUUID()};
    const old=all('SELECT library_id FROM sculta_models WHERE project_id=? AND object_id=? AND library_id IS NOT NULL',p,id).map(x=>x.library_id);
    const refs=[...new Set([...(o.referenceIds??[]).filter(x=>!old.includes(x)),lib.id])];
    if(refs.length>16)throw fail(409,'Remove a reference before linking the Sculta image.');
    if(created)run('INSERT INTO library_entries VALUES (?,?,?,?,?,?,?,?,?,?)',
      lib.id,image.id,image.digest,'Object',o.name+' · Sculta','Generated locally with Sculta',JSON.stringify(['sculta']),Date.now(),null,Date.now());
    // Use the same validated identity link as the Storyboard reference picker.
    try{creative.directorReferences(p,{version:c.version,kind:'prop',identityId:id,referenceIds:refs});}
    catch(e){if(created)run('DELETE FROM library_entries WHERE id=?',lib.id);throw e;}
    run('UPDATE sculta_models SET library_id=?,approved=?,automatic=? WHERE id=?',lib.id,Date.now(),automatic?1:0,m.id);
    publish();return {libraryId:lib.id};
  }
  async function automatic(p,log,signal){
    const props=creative.read(p).draft?.props??[];
    for(const o of props){
      signal?.throwIfAborted();
      if(o.locked||(o.referenceIds??[]).length)continue;
      const template=suggestedTemplate(o.name);if(!template)continue;
      try{
        const started=start(p,o.id,{template});
        let model=started.model;
        if(started.jobId){
          const task=active.get(started.jobId),abort=()=>task.controller.abort();
          signal?.addEventListener('abort',abort,{once:true});
          try{if(signal?.aborted)abort();model=await task.promise;}
          finally{signal?.removeEventListener('abort',abort);}
        }
        signal?.throwIfAborted();
        approve(p,o.id,model.id,true);log(o.name+' · Sculta reference linked');
      }catch(e){if(signal?.aborted)throw e;log(o.name+' · Sculta reference unavailable: '+e.message);}
    }
  }
  return {list,start,approve,automatic,cancelIfActive(id){if(!active.has(id))return false;active.get(id).controller.abort();return true;},cancel(jobId){
    const task=active.get(jobId);if(!task)throw fail(409,'This object job has already stopped.');
    task.controller.abort();return {cancelled:true};
  },isAsset(id){return !!get('SELECT 1 FROM sculta_models WHERE instr(files,?)>0 LIMIT 1',JSON.stringify(id));},
  async close(){for(const t of active.values())t.controller.abort();await Promise.allSettled([...active.values()].map(t=>t.promise));}};
}

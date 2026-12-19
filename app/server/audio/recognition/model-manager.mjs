import { createHash, randomUUID } from 'node:crypto';
import { createReadStream, createWriteStream } from 'node:fs';
import { copyFile, mkdir, readFile, rename, rm, stat, lstat, realpath, statfs, writeFile } from 'node:fs/promises';
import { basename, dirname, isAbsolute, join, resolve, sep } from 'node:path';
import { Transform, Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { createGlobalJobs } from '../../audio-production/jobs.mjs';
import { WHISPER_MODELS } from './catalog.mjs';

const SAFE_REDIRECT_HOSTS = new Set(['huggingface.co','www.huggingface.co','cdn-lfs.huggingface.co','cas-bridge.xethub.hf.co','us.aws.cdn.hf.co']);
const contained = (root,path) => { const r=resolve(root),p=resolve(path); return p===r||p.startsWith(r+sep); };
const digestFile = async path => { const digest=createHash('sha256'); for await(const chunk of createReadStream(path))digest.update(chunk); return digest.digest('hex'); };
async function fetchPinned(url,fetchFile,signal){
  let current=new URL(url);
  for(let hop=0;hop<=5;hop++){
    if(current.protocol!=='https:'||!SAFE_REDIRECT_HOSTS.has(current.hostname)||current.username||current.password)throw new Error('The model source redirected to an unapproved host.');
    const response=await fetchFile(current.href,{signal,redirect:'manual'});
    if([301,302,303,307,308].includes(response.status)){
      const location=response.headers.get('location');if(!location||hop===5)throw new Error('The model source returned an invalid or excessive redirect.');
      current=new URL(location,current);continue;
    }
    if(response.url){const final=new URL(response.url);if(final.protocol!=='https:'||!SAFE_REDIRECT_HOSTS.has(final.hostname)||final.username||final.password)throw new Error('The model source redirected to an unapproved host.');}
    return response;
  }
  throw new Error('The model source returned an excessive redirect.');
}

/** Local Whisper weight lifecycle. Catalog is code-pinned; install records and active preference are separate. */
export function createWhisperModelManager({ store, dir, fetchFile=fetch, publish=()=>{}, resourceManager=null, externalModelPath=null, platform=process.platform, architecture=process.arch, memoryBytes=null, catalog=WHISPER_MODELS, now=()=>Date.now() }) {
  store.exec('CREATE TABLE IF NOT EXISTS audio_production_settings(key TEXT PRIMARY KEY,value TEXT NOT NULL)');
  const defaultRoot=join(dir,'models','whisper');
  const storedRoot=store.get("SELECT value FROM audio_production_settings WHERE key='whisperModelStorageRoot'");
  let root=defaultRoot;
  try { const selectedRoot=storedRoot?JSON.parse(storedRoot.value):null;if(typeof selectedRoot==='string'&&isAbsolute(selectedRoot))root=resolve(selectedRoot); } catch { /* a damaged machine-local preference falls back to the default root */ }
  const jobs=createGlobalJobs({store,publish,now});
  store.exec(`CREATE TABLE IF NOT EXISTS speech_recognition_installations(
    model_id TEXT PRIMARY KEY, installed_version TEXT NOT NULL, actual_path TEXT, installed_bytes INTEGER NOT NULL,
    integrity_status TEXT NOT NULL, installed_at INTEGER NOT NULL, last_error TEXT, state TEXT NOT NULL, updated_at INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS speech_recognition_operations(
    id TEXT PRIMARY KEY, job_id TEXT, model_id TEXT NOT NULL, action TEXT NOT NULL, state TEXT NOT NULL,
    stage TEXT NOT NULL, done INTEGER, total INTEGER, detail TEXT, created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS audio_production_settings(key TEXT PRIMARY KEY,value TEXT NOT NULL);`);
  const operations=new Map(), verified=new Map();
  const installRow=id=>store.get('SELECT * FROM speech_recognition_installations WHERE model_id=?',id);
  store.run("UPDATE speech_recognition_operations SET state='interrupted',stage='Interrupted',detail='WanderHub stopped during the model operation.',updated_at=? WHERE state='running'",now());
  store.run("UPDATE jobs SET state='interrupted',stage='Interrupted',detail='WanderHub stopped during the model operation.',updated=? WHERE state='running' AND id IN (SELECT job_id FROM speech_recognition_operations WHERE state='interrupted' AND job_id IS NOT NULL)",now());
  const legacyAdoption=(async()=>{
    const small=catalog.find(item=>item.id==='whisper-small'),path=small?join(root,small.file):null;
    if(!small)return;
    if(installRow(small.id))return;
    const info=await stat(path).catch(()=>null);if(!info?.isFile()||info.size!==small.bytes)return;
    if(await digestFile(path)!==small.sha256)return;
    store.run(`INSERT OR IGNORE INTO speech_recognition_installations(model_id,installed_version,actual_path,installed_bytes,integrity_status,installed_at,last_error,state,updated_at)
      VALUES (?,?,?,?, 'verified',?,NULL,'installed-unvalidated',?)`,small.id,small.revision,path,info.size,now(),now());
    verified.set(small.id,`${info.size}:${info.mtimeMs}:${info.ctimeMs}`);
  })();
  void mkdir(root,{recursive:true,mode:0o700}).then(async()=>{
    for(const item of catalog)await rm(join(root,item.file+'.part'),{force:true}).catch(()=>{});
  }).catch(()=>{});

  const selected=()=>{
    const row=store.get("SELECT value FROM audio_production_settings WHERE key='whisperActiveModel'");
    try{return row?JSON.parse(row.value):'whisper-small';}catch{return 'whisper-small';}
  };
  const saveSelected=id=>store.run("INSERT INTO audio_production_settings(key,value) VALUES ('whisperActiveModel',?) ON CONFLICT(key) DO UPDATE SET value=excluded.value",JSON.stringify(id));
  const modelPath=item=>join(root,item.file);
  const statusOf=async(item,activeId)=>{
    const path=modelPath(item),record=installRow(item.id),file=await stat(path).catch(()=>null);
    const external=item.id==='whisper-small'&&externalModelPath&&externalModelPath!==path?externalModelPath:null;
    const externalInfo=external?await stat(external).catch(()=>null):null;
    const good=!!file?.isFile()&&file.size===item.bytes&&record?.integrity_status==='verified';
    const userFile=!!externalInfo?.isFile()&&externalInfo.size>1_000_000;
    const registered=good||userFile;
    return {...item,downloadBytes:item.bytes,installed:registered,managed:good,external:userFile,installedBytes:good?file.size:userFile?externalInfo.size:null,
      integrity:good?'verified-at-install':userFile?'verify-before-use':record?'missing-or-damaged':'not-installed',state:good?'installed':record?(file?'repair-required':'missing-files'):'available',active:activeId===item.id,
      compatibility:{label:'Benchmark required',reason:`${platform}/${architecture} runtime and memory suitability have not been validated for this model.`,hostCompatible:['darwin','win32','linux'].includes(platform)&&['arm64','x64'].includes(architecture)},
      minimumRamBytes:null,temporaryBytes:item.bytes,installLocation:root};
  };
  async function list(){
    await legacyAdoption.catch(()=>{});
    const activeId=selected();
    return Promise.all(catalog.map(item=>statusOf(item,activeId)));
  }
  async function status(){
    const models=await list(),activeId=selected(),active=models.find(item=>item.id===activeId);
    const latest=[...operations.values()].sort((a,b)=>b.created_at-a.created_at)[0]??store.get("SELECT model_id,job_id,state,done,total,detail,action FROM speech_recognition_operations ORDER BY created_at DESC LIMIT 1");
    const download=latest?{state:latest.state==='running'?'downloading':latest.state==='completed'?'done':latest.state,done:latest.done??0,total:latest.total??0,detail:latest.detail??null,modelId:latest.model_id,jobId:latest.job_id}
      :{state:'idle',done:0,total:0,detail:null};
    const storageInfo=await statfs(root).catch(()=>null);
    return {models,activeModelId:activeId,storage:{root,availableBytes:storageInfo?Number(storageInfo.bavail)*Number(storageInfo.bsize):null,relocationSupported:true},engine:{name:'whisper.cpp',found:false,hint:'Install whisper.cpp so the “whisper-cli” command is available, or set WANDERHUB_WHISPER_PATH.'},
      model:{...(active??catalog.find(x=>x.id===activeId)??catalog.find(x=>x.id==='whisper-small')??catalog[0]),installed:!!active?.installed,usesOwnFile:!!active?.external},
      download,languages:Object.keys(catalog.find(x=>x.id==='whisper-small')?.languages??{}),ready:false};
  }
  function plan(modelId,action){
    const item=catalog.find(candidate=>candidate.id===modelId);if(!item)throw Object.assign(new Error('Choose a catalog speech model.'),{status:404});
    if(!['install','remove'].includes(action))throw Object.assign(new Error('Choose install or uninstall.'),{status:400});
    const record=installRow(modelId),file=modelPath(item),selectedId=selected();
    const activeJob=store.get("SELECT id FROM jobs WHERE state IN ('running','queued') AND name LIKE 'Recognizing audio with %' LIMIT 1");
    const material={modelId,action,revision:item.revision,source:item.source,bytes:item.bytes,sha256:item.sha256,activeModelId:selectedId,target:'local'};
    const planId=createHash('sha256').update(JSON.stringify(material)).digest('hex');
    const hasWordTable=store.get("SELECT 1 FROM sqlite_master WHERE type='table' AND name='audio_source_words'");
    const refs=hasWordTable?store.get('SELECT count(*) AS n FROM audio_source_words WHERE model=?',modelId)?.n??0:0;
    const consequence=action==='remove'
      ?'Remove only the managed model file. Recorded transcripts, audio, caption timing, projects and approvals are preserved. The model stays in the catalog and can be downloaded again.'
      :'Download this exact pinned artifact, verify its SHA-256, and register it locally. It will not be selected automatically.';
    return {planId,modelId,action,name:item.name,version:item.revision,source:item.source,filename:item.file,downloadBytes:action==='install'?item.bytes:0,
      installedBytes:record?.installed_bytes??null,sha256:item.sha256,license:item.license,commercialEligibility:item.commercialEligibility,
      minimumRamBytes:null,temporaryBytes:action==='install'?item.bytes:0,requiredFreeBytes:action==='install'?item.bytes*2:0,
      installLocation:file,compatibility:{label:'Benchmark required',reason:`No physical ${platform}/${architecture} inference benchmark is available.`,hostCompatible:['darwin','win32','linux'].includes(platform)&&['arm64','x64'].includes(architecture)},
      active:selectedId===modelId,activeJob:!!activeJob,recordedTranscripts:refs,consequence};
  }
  async function freeBytes(path){const info=await statfs(path);return Number(info.bavail)*Number(info.bsize);}
  const saveOperation=(id,jobId,item,action,state,stage,done,total,detail=null)=>{
    const at=now();
    store.run(`INSERT INTO speech_recognition_operations(id,job_id,model_id,action,state,stage,done,total,detail,created_at,updated_at)
      VALUES (?,?,?,?,?,?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET job_id=excluded.job_id,state=excluded.state,stage=excluded.stage,done=excluded.done,total=excluded.total,detail=excluded.detail,updated_at=excluded.updated_at`,
      id,jobId,item.id,action,state,stage,done,total,detail,at,at);
    if(operations.has(id))Object.assign(operations.get(id),{job_id:jobId,model_id:item.id,action,state,stage,done,total,detail,updated_at:at});
  };
  async function install({modelId,planId,confirm,licenseAcknowledged=false}={}){
    if(confirm!==true)throw Object.assign(new Error('Confirm the current model installation plan first.'),{status:400});
    const p=plan(modelId,'install'),item=catalog.find(candidate=>candidate.id===modelId);
    if(planId!==p.planId)throw Object.assign(new Error('Model details changed. Review the current installation plan.'),{status:409,plan:p});
    if(!licenseAcknowledged)throw Object.assign(new Error('Review the model license disclosure before downloading.'),{status:400});
    if(p.compatibility.hostCompatible!==true)throw Object.assign(new Error('This operating system or processor architecture is not supported by the verified catalog.'),{status:409});
    if(operations.size)throw Object.assign(new Error('Another speech model operation is already running.'),{status:409});
    await mkdir(root,{recursive:true,mode:0o700});
    const realRoot=await realpath(root),needed=await freeBytes(realRoot).catch(()=>null);
    if(!Number.isFinite(needed))throw Object.assign(new Error('Available disk space could not be checked; installation is paused.'),{status:409});
    if(needed<p.requiredFreeBytes)throw Object.assign(new Error('There is not enough free disk space for the verified download and temporary copy.'),{status:409});
    const target=modelPath(item);if(!contained(realRoot,target))throw new Error('The model path escaped the managed model directory.');
    const existing=await lstat(target).catch(e=>e.code==='ENOENT'?null:Promise.reject(e));
    if(existing?.isSymbolicLink()||existing&&!existing.isFile())throw Object.assign(new Error('The existing model path is not a regular file; it was left untouched.'),{status:409});
    const opId=randomUUID(),controller=new AbortController();
    const lease=resourceManager?.acquire('model-installation',opId,{estimatedMemoryBytes:0})??{acquired:true};
    if(!lease.acquired)throw Object.assign(new Error('Wait for the active inference or media job to finish before installing a model.'),{status:409});
    const jobId=jobs.startJob(`Install ${item.name}`,'Checking requirements',item.bytes);
    const op={id:opId,job_id:jobId,model_id:item.id,action:'install',state:'running',stage:'Queued',done:0,total:item.bytes,created_at:now(),controller,promise:null};operations.set(opId,op);
    saveOperation(opId,jobId,item,'install','running','Queued',0,item.bytes);publish();
    op.promise=(async()=>{
      const part=target+'.part',backup=target+'.previous-'+opId;let backed=false,promoted=false;
      try{
        const response=await fetchPinned(item.source,fetchFile,controller.signal);
        if(!response.ok||!response.body)throw new Error(`The verified source answered ${response.status}.`);
        const length=Number(response.headers.get('content-length'));
        if(Number.isFinite(length)&&length!==item.bytes)throw new Error('The source announced an unexpected size.');
        let done=0;const digest=createHash('sha256');
        const meter=new Transform({transform(chunk,_enc,callback){done+=chunk.length;if(done>item.bytes){callback(new Error('The download exceeded the verified artifact size.'));return;}digest.update(chunk);op.done=done;op.stage='Downloading';jobs.stageJob(jobId,'Downloading',done,item.bytes);saveOperation(opId,jobId,item,'install','running','Downloading',done,item.bytes);callback(null,chunk);}});
        await pipeline(Readable.fromWeb(response.body),meter,createWriteStream(part,{flags:'wx',mode:0o600}),{signal:controller.signal});
        op.stage='Verifying';jobs.stageJob(jobId,'Verifying',done,item.bytes);saveOperation(opId,jobId,item,'install','running','Verifying',done,item.bytes);
        if(done!==item.bytes||digest.digest('hex')!==item.sha256)throw new Error('The downloaded model failed its pinned size or SHA-256 check. It was not installed.');
        if(existing){await rename(target,backup);backed=true;}
        await rename(part,target);promoted=true;
        const info=await stat(target);
        store.tx(()=>{
          store.run(`INSERT INTO speech_recognition_installations(model_id,installed_version,actual_path,installed_bytes,integrity_status,installed_at,last_error,state,updated_at)
            VALUES (?,?,?,?, 'verified',?,NULL,'installed-unvalidated',?) ON CONFLICT(model_id) DO UPDATE SET installed_version=excluded.installed_version,actual_path=excluded.actual_path,installed_bytes=excluded.installed_bytes,integrity_status='verified',last_error=NULL,state='installed-unvalidated',updated_at=excluded.updated_at`,item.id,item.revision,target,info.size,now(),now());
          saveOperation(opId,jobId,item,'install','completed','Installed — Unvalidated',info.size,item.bytes);
          jobs.endJob(jobId,'completed','Installed — Unvalidated',null,info.size);
        });
        await rm(backup,{force:true}).catch(()=>{});
        op.state='completed';op.stage='Installed — Unvalidated';op.done=info.size;
      }catch(error){
        await rm(part,{force:true}).catch(()=>{});if(promoted)await rm(target,{force:true}).catch(()=>{});if(backed)await rename(backup,target).catch(()=>{});
        const state=controller.signal.aborted?'cancelled':'failed',detail=String(error.message??'Model installation failed.').slice(0,240);
        saveOperation(opId,jobId,item,'install',state,state==='cancelled'?'Cancelled':'Failed',null,null,detail);
        jobs.endJob(jobId,state,state==='cancelled'?'Cancelled':'Model installation failed',detail);
        op.state=state;op.stage=state==='cancelled'?'Cancelled':'Failed';op.detail=detail;
      }finally{operations.delete(opId);if(resourceManager)resourceManager.release(opId);publish();}
    })();
    return {operationId:opId,jobId,modelId:item.id,state:'downloading'};
  }
  async function activate(modelId){
    if(modelId===null){saveSelected(null);publish();return {activeModelId:null};}
    const item=catalog.find(candidate=>candidate.id===modelId);if(!item)throw Object.assign(new Error('Choose a listed recognition model.'),{status:404});
    const record=installRow(modelId),path=modelPath(item),info=await stat(path).catch(()=>null);
    if(!info?.isFile()||info.size!==item.bytes||record?.integrity_status!=='verified')throw Object.assign(new Error('This model is not installed and verified on this computer.'),{status:409});
    const fingerprint=`${info.size}:${info.mtimeMs}:${info.ctimeMs}`;
    if(verified.get(modelId)!==fingerprint){
      const digest=await digestFile(path);if(digest!==item.sha256){store.run("UPDATE speech_recognition_installations SET integrity_status='failed',state='repair-required',last_error='SHA-256 verification failed.',updated_at=? WHERE model_id=?",now(),modelId);throw Object.assign(new Error('This model no longer matches its verified SHA-256. Reinstall it before use.'),{status:409});}
      verified.set(modelId,fingerprint);
    }
    saveSelected(modelId);publish();return {activeModelId:modelId};
  }
  async function remove({modelId,planId,confirm}={}){
    if(confirm!==true)throw Object.assign(new Error('Confirm the current removal plan first.'),{status:400});
    const p=plan(modelId,'remove'),item=catalog.find(candidate=>candidate.id===modelId);
    if(planId!==p.planId)throw Object.assign(new Error('The removal plan changed. Review the current consequences.'),{status:409,plan:p});
    if(p.active)throw Object.assign(new Error('Select another model or deactivate recognition before removing the active model.'),{status:409,plan:p});
    if(p.activeJob||operations.size)throw Object.assign(new Error('A recognition or model operation is active. Wait for it to finish before removal.'),{status:409});
    const record=installRow(modelId);if(!record?.actual_path||record.actual_path!==modelPath(item))throw Object.assign(new Error('This model is not owned by WanderHub; its files were not changed.'),{status:409});
    const owner=randomUUID(),lease=resourceManager?.acquire('model-removal',owner,{estimatedMemoryBytes:0})??{acquired:true};
    if(!lease.acquired)throw Object.assign(new Error('A heavy inference or media job is active. Wait before removing a speech model.'),{status:409});
    try{
      const path=resolve(record.actual_path);if(!contained(await realpath(root),path))throw new Error('The model path escaped the managed directory.');
      const info=await lstat(path).catch(e=>e.code==='ENOENT'?null:Promise.reject(e));
      if(info?.isSymbolicLink()||info&&!info.isFile())throw Object.assign(new Error('The managed model path is not a regular file; it was left untouched.'),{status:409});
      if(info)await rm(path,{force:true});
      store.run('DELETE FROM speech_recognition_installations WHERE model_id=?',modelId);verified.delete(modelId);publish();
      return {modelId,removed:true,preservedRecordedTranscripts:p.recordedTranscripts};
    }finally{if(resourceManager)resourceManager.release(owner);}
  }
  function cancel(modelId){const op=[...operations.values()].find(value=>value.model_id===modelId&&value.action==='install');if(!op)return {cancelled:false};op.controller.abort();return {cancelled:true,jobId:op.job_id};}
  async function wait(modelId){await Promise.all([...operations.values()].filter(op=>op.model_id===modelId).map(op=>op.promise));}
  async function file(modelId,{verify=true}={}){
    const item=catalog.find(candidate=>candidate.id===modelId);if(!item)throw Object.assign(new Error('Unknown Whisper model.'),{status:404});
    const record=installRow(modelId),path=modelPath(item),info=await stat(path).catch(()=>null);
    if(!record?.actual_path||!info?.isFile()||info.size!==item.bytes||record.integrity_status!=='verified')throw Object.assign(new Error('The selected speech model is not installed and verified.'),{status:409});
    const fingerprint=`${info.size}:${info.mtimeMs}:${info.ctimeMs}`;
    if(verify&&verified.get(modelId)!==fingerprint){
      const digest=await digestFile(path);
      if(digest!==item.sha256){
        verified.delete(modelId);
        store.run("UPDATE speech_recognition_installations SET integrity_status='failed',state='repair-required',last_error='SHA-256 verification failed.',updated_at=? WHERE model_id=?",now(),modelId);
        publish();
        throw Object.assign(new Error('The selected speech model failed its SHA-256 check. Reinstall it before use.'),{status:409});
      }
      verified.set(modelId,fingerprint);
    }
    return {path,bytes:info.size,model:item};
  }
  async function storagePlan(destination){
    if(typeof destination!=='string'||!isAbsolute(destination))throw Object.assign(new Error('Enter an absolute folder path on the WanderHub computer.'),{status:400});
    let target=resolve(destination);
    if(target===resolve(root)||contained(root,target)||contained(target,root))throw Object.assign(new Error('Choose a separate folder outside the current Whisper model directory.'),{status:400});
    const parent=dirname(target),parentInfo=await stat(parent).catch(()=>null);
    if(!parentInfo?.isDirectory())throw Object.assign(new Error('The destination’s parent folder does not exist or is not available.'),{status:409});
    target=join(await realpath(parent),basename(target));
    if(target===resolve(root)||contained(root,target)||contained(target,root))throw Object.assign(new Error('Choose a separate folder outside the current Whisper model directory.'),{status:400});
    const destinationInfo=await lstat(target).catch(error=>error.code==='ENOENT'?null:Promise.reject(error));
    if(destinationInfo)throw Object.assign(new Error('The destination folder already exists. Choose a new, unused folder so WanderHub cannot overwrite files.'),{status:409});
    const files=[];
    for(const item of catalog){
      const record=installRow(item.id);if(!record?.actual_path)continue;
      if(record.actual_path!==modelPath(item))throw Object.assign(new Error(`${item.name} is registered outside the current managed folder; it cannot be moved as WanderHub-owned storage.`),{status:409});
      const info=await lstat(record.actual_path).catch(()=>null);
      if(!info?.isFile()||info.isSymbolicLink()||info.size!==item.bytes)throw Object.assign(new Error(`${item.name} is missing or is not a regular verified file. Repair it before relocating storage.`),{status:409});
      const digest=await digestFile(record.actual_path);if(digest!==item.sha256)throw Object.assign(new Error(`${item.name} failed SHA-256 verification. Repair it before relocating storage.`),{status:409});
      files.push({modelId:item.id,name:item.name,file:item.file,bytes:info.size,sha256:digest,source:record.actual_path});
    }
    if(!files.length)throw Object.assign(new Error('There are no managed Whisper model files to relocate.'),{status:409});
    const availableBytes=await freeBytes(parent).catch(()=>null),requiredBytes=files.reduce((sum,file)=>sum+file.bytes,0);
    if(availableBytes===null)throw Object.assign(new Error('Free space on the destination volume could not be checked.'),{status:409});
    if(availableBytes<requiredBytes)throw Object.assign(new Error('The destination volume does not have enough free space for the verified model files.'),{status:409});
    const activeRecognition=store.get("SELECT id FROM jobs WHERE state IN ('running','queued') AND name LIKE 'Recognizing audio with %' LIMIT 1");
    const material={source:resolve(root),destination:target,files:files.map(({modelId,bytes,sha256})=>({modelId,bytes,sha256})),activeRecognition:activeRecognition?.id??null};
    const planId=createHash('sha256').update(JSON.stringify(material)).digest('hex');
    return {planId,sourceRoot:root,destination:target,files,bytes:requiredBytes,availableBytes,active:!!activeRecognition,
      consequence:`Copy and verify ${files.length} managed model file${files.length===1?'':'s'} at the destination, switch WanderHub’s local model directory, then remove only the verified source model files. The permanent catalog, active-model preference, transcripts, captions, projects, voices and approvals are preserved.`};
  }
  async function relocateStorage({destination,planId,confirm}={}){
    if(confirm!==true)throw Object.assign(new Error('Confirm the current storage relocation plan first.'),{status:400});
    const p=await storagePlan(destination);
    if(p.planId!==planId)throw Object.assign(new Error('The storage plan changed. Review the current source, destination and file list.'),{status:409,plan:p});
    if(p.active||operations.size)throw Object.assign(new Error('A recognition or model operation is active. Wait for it to finish before relocating model storage.'),{status:409});
    const owner=randomUUID(),lease=resourceManager?.acquire('model-installation',owner,{estimatedMemoryBytes:0})??{acquired:true};
    if(!lease.acquired)throw Object.assign(new Error('Wait for active inference or media work before relocating model storage.'),{status:409});
    const jobId=jobs.startJob('Relocate Whisper models','Checking model files',p.bytes),staging=p.destination+'.wanderhub-'+owner+'.partial',marker=join(p.destination,'.wanderhub-relocation-owner');let destinationCreated=false,committed=false;
    try{
      await mkdir(staging,{recursive:false,mode:0o700});
      let done=0;const fingerprints=new Map();
      for(const file of p.files){
        const output=join(staging,file.file);await copyFile(file.source,output);const info=await lstat(output);
        if(!info.isFile()||info.size!==file.bytes||await digestFile(output)!==file.sha256)throw new Error(`${file.name} did not match its verified size and SHA-256 after copying.`);
        fingerprints.set(file.modelId,`${info.size}:${info.mtimeMs}:${info.ctimeMs}`);
        done+=file.bytes;jobs.stageJob(jobId,'Verifying copied models',done,p.bytes);
      }
      // Exclusive mkdir claims the final path without replacing a folder another process created after the plan was reviewed.
      await mkdir(p.destination,{recursive:false,mode:0o700});destinationCreated=true;
      await writeFile(marker,owner,{flag:'wx',mode:0o600});
      for(const file of p.files)await rename(join(staging,file.file),join(p.destination,file.file));
      for(const file of p.files){const info=await lstat(join(p.destination,file.file));if(!info.isFile()||info.size!==file.bytes||await digestFile(join(p.destination,file.file))!==file.sha256)throw new Error(`${file.name} failed final destination verification.`);}
      store.tx(()=>{
        for(const file of p.files)store.run('UPDATE speech_recognition_installations SET actual_path=?,updated_at=? WHERE model_id=? AND actual_path=?',join(p.destination,file.file),now(),file.modelId,file.source);
        store.run("INSERT INTO audio_production_settings(key,value) VALUES ('whisperModelStorageRoot',?) ON CONFLICT(key) DO UPDATE SET value=excluded.value",JSON.stringify(p.destination));
      });
      committed=true;const previousRoot=root;root=p.destination;verified.clear();for(const [modelId,fingerprint]of fingerprints)verified.set(modelId,fingerprint);
      await rm(marker,{force:true}).catch(()=>{});await rm(staging,{recursive:true,force:true}).catch(()=>{});
      jobs.stageJob(jobId,'Removing verified source copies',p.bytes,p.bytes);
      let sourceCleanupComplete=true;
      for(const file of p.files)try{await rm(file.source,{force:true});}catch{sourceCleanupComplete=false;}
      jobs.endJob(jobId,'completed',sourceCleanupComplete?'Storage relocated and verified':'Models relocated; some old source copies remain',sourceCleanupComplete?null:'The verified destination is active, but one or more old source files could not be removed.',p.bytes);
      publish();return {destination:root,files:p.files.length,bytes:p.bytes,sourceCleanupComplete,previousRoot:sourceCleanupComplete?previousRoot:null};
    }catch(error){
      await rm(staging,{recursive:true,force:true}).catch(()=>{});
      if(destinationCreated&&!committed){const ownsDestination=await readFile(marker,'utf8').then(value=>value===owner,()=>false);if(ownsDestination)await rm(p.destination,{recursive:true,force:true}).catch(()=>{});}
      jobs.endJob(jobId,'failed','Storage relocation failed',String(error.message??'Relocation failed.').slice(0,300));throw Object.assign(new Error(String(error.message??'Storage relocation failed.')),{status:409});
    }
    finally{if(resourceManager)resourceManager.release(owner);}
  }
  return { get root(){return root;}, list, status, plan, install, remove, activate, cancel, wait, file, selected, storagePlan, relocateStorage, active:()=>[...operations.values()].map(({controller,promise,...op})=>op) };
}

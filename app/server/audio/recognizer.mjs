// Optional local speech recognition (external audio Phase 3): whisper.cpp running on this computer, CPU only.
// Nothing is installed or downloaded automatically. The model is fetched only after the person confirms the exact file, source and size.
import {spawn} from 'node:child_process';
import {stat,readFile,mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {cleanEnvironment} from '../platform.mjs';
import {createWhisperModelManager} from './recognition/model-manager.mjs';
import {WHISPER_MODELS,whisperModel} from './recognition/catalog.mjs';
import {createStore} from '../store.mjs';

const small=whisperModel('whisper-small');
export const MODEL={...small,url:small.source,approxBytes:small.bytes,minBytes:small.bytes,maxBytes:small.bytes,licence:small.license};
export class RecognizerError extends Error{constructor(status,message){super(message);this.status=status;}}
const fail=(status,message)=>{throw new RecognizerError(status,message);};
const managerError=error=>error instanceof RecognizerError?error:Number.isInteger(error?.status)?new RecognizerError(error.status,error.message):error;
const ffmpegPath=()=>process.env.HYPERFRAMES_FFMPEG_PATH||'ffmpeg';

const exec=(command,args,{signal,timeout=0,onError}={})=>new Promise((resolve,reject)=>{
  const child=spawn(command,args,{env:cleanEnvironment(process.env,process.platform,['WANDERHUB_WHISPER_PATH']),windowsHide:true,stdio:['ignore','pipe','pipe'],signal});
  let out='',err='';
  child.stdout.on('data',d=>{if(out.length<200_000)out+=d;});child.stderr.on('data',d=>{if(err.length<200_000)err+=d;onError?.(String(d));});
  const timer=timeout?setTimeout(()=>child.kill(),timeout):null;
  child.once('error',reject);
  child.once('close',code=>{clearTimeout(timer);code===0?resolve({out,err}):reject(Object.assign(new Error('The command failed.'),{code,err:err.slice(-300)}));});
});

/** Parse whisper.cpp's full JSON (one word per segment with -ml 1 -sow) into timed words. */
export function parseWords(json){
  const rows=Array.isArray(json?.transcription)?json.transcription:[];
  return rows.map(r=>({text:String(r.text??'').trim(),start:Number(r.offsets?.from)/1000,end:Number(r.offsets?.to)/1000}))
    .filter(w=>w.text&&!/^\[.*\]$/.test(w.text)&&Number.isFinite(w.start)&&Number.isFinite(w.end)&&w.end>=w.start);
}

export function createRecognizer({dir,store:providedStore,exec:runCommand=exec,fetchFile=fetch,publish=()=>{},env=process.env,resourceManager=null}={}){
  const ownedStore=providedStore?null:createStore(':memory:'),store=providedStore??ownedStore;
  let binary=undefined;
  const manager=createWhisperModelManager({store,dir,fetchFile,publish,resourceManager,externalModelPath:env.WANDERHUB_WHISPER_MODEL,platform:process.platform,architecture:process.arch,memoryBytes:null});
  async function findBinary(){
    if(binary!==undefined)return binary;
    const names=env.WANDERHUB_WHISPER_PATH?[env.WANDERHUB_WHISPER_PATH]:process.platform==='win32'?['whisper-cli.exe','whisper-cli']:['whisper-cli','whisper-cpp'];
    for(const name of names){
      try{await runCommand(name,['--help'],{timeout:8000});binary=name;return binary;}
      catch(e){if(e.code===1||e.code===0){binary=name;return binary;}}
    }
    return binary=null;
  }
  async function status(){
    const [found,modelState]=await Promise.all([findBinary(),manager.status()]);
    const selected=modelState.models.find(item=>item.id===modelState.activeModelId);
    const model=selected??{...MODEL,installed:false};
    const engine={name:'whisper.cpp',found:!!found,hint:found?null:'Install whisper.cpp so the “whisper-cli” command is available, or set WANDERHUB_WHISPER_PATH on the WanderHub computer, then recheck the runtime.'};
    return {...modelState,engine,model:{...model,file:model.file,source:model.source??model.url,bytes:model.bytes??model.approxBytes,licence:model.license??model.licence,usesOwnFile:!!model.external},
      languages:Object.keys(MODEL.languages),ready:!!found&&!!model.installed};
  }
  /** The legacy Small-only UI remains supported; modern manager calls confirm a planId for any catalog model. */
  async function install(options={}){
    try{
      if(options.modelId)return await manager.install(options);
      if(options.confirm!==MODEL.file)fail(400,'Confirm the model file to download.');
      if(options.licenseAcknowledged!==true)fail(400,'Review the model license disclosure before downloading.');
      const plan=manager.plan(MODEL.id,'install');
      if(options.planId!==plan.planId)fail(409,'Model details changed. Review the current installation plan.');
      return await manager.install({modelId:MODEL.id,planId:plan.planId,confirm:true,licenseAcknowledged:true});
    }catch(error){throw managerError(error);}
  }
  const cancelInstall=modelId=>{const id=modelId??manager.active()[0]?.model_id??MODEL.id;return manager.cancel(id);};
  /** Words with times for one audio file. Converts to 16 kHz mono first; the file given is only read. */
  async function recognize(path,{language,signal,onProgress}={}){
    const code=MODEL.languages[language];
    if(!code)fail(422,'Local recognition supports English and Filipino. This project is in '+language+'.');
    const command=await findBinary();if(!command)fail(409,'Speech recognition is not installed. Install whisper.cpp first.');
    const selected=manager.selected();if(!selected)fail(409,'Choose an active speech-recognition model first.');
    const item=whisperModel(selected);if(!item)fail(409,'The selected speech model is no longer in the catalog.');
    const external=selected==='whisper-small'&&env.WANDERHUB_WHISPER_MODEL&&env.WANDERHUB_WHISPER_MODEL!==join(manager.root,item.file)?env.WANDERHUB_WHISPER_MODEL:null;
    let model;
    if(external){const info=await stat(external).catch(()=>null);if(!info?.isFile()||info.size<1_000_000)fail(409,'The configured external Whisper model is missing or unreadable.');model={path:external};}
    else model=await manager.file(selected,{verify:true});
    const work=await mkdtemp(join(tmpdir(),'wanderhub-asr-'));
    try{
      const wav=join(work,'in.wav'),base=join(work,'out');
      await exec(ffmpegPath(),['-nostdin','-v','error','-i',path,'-vn','-ac','1','-ar','16000','-c:a','pcm_s16le','-y',wav],{signal});
      // -pp prints "progress = N%" on stderr; it is the only output, so a long recording shows real progress.
      await runCommand(command,['-m',model.path,'-f',wav,'-l',code,'-ojf','-ml','1','-sow','-ng','-np','-pp','-of',base],{signal,onError:text=>{for(const m of text.matchAll(/progress\s*=\s*(\d+)%/g))onProgress?.(Math.min(100,Number(m[1]))/100);}});
      const json=JSON.parse(await readFile(base+'.json','utf8'));
      return {engine:'whisper.cpp',model:item.id,modelVersion:item.revision,language,words:parseWords(json),acceleration:'cpu'};
    }catch(e){
      if(signal?.aborted)throw e;
      if(e instanceof RecognizerError)throw e;
      fail(422,'Speech recognition could not read this recording.'+(e.err?' '+e.err.split('\n').filter(Boolean).pop():''));
    }finally{await rm(work,{recursive:true,force:true}).catch(()=>{});}
  }
  const modelPlan=(...args)=>{try{return manager.plan(...args);}catch(error){throw managerError(error);}};
  const removeModel=async options=>{try{return await manager.remove(options);}catch(error){throw managerError(error);}};
  const activateModel=async modelId=>{try{return await manager.activate(modelId);}catch(error){throw managerError(error);}};
  const storagePlan=async destination=>{try{return await manager.storagePlan(destination);}catch(error){throw managerError(error);}};
  const relocateStorage=async options=>{try{return await manager.relocateStorage(options);}catch(error){throw managerError(error);}};
  async function recheckRuntime(){binary=undefined;return status();}
  return {status,recheckRuntime,install,cancelInstall,recognize,models:manager.list,modelPlan,removeModel,activateModel,storagePlan,relocateStorage,cancelModel:manager.cancel,waitModel:manager.wait,close(){for(const op of manager.active())manager.cancel(op.model_id);ownedStore?.close();}};
}

// Optional local speech recognition (external audio Phase 3): whisper.cpp running on this computer, CPU only.
// Nothing is installed or downloaded automatically. The model is fetched only after the person confirms the exact file, source and size.
import {spawn} from 'node:child_process';
import {createWriteStream} from 'node:fs';
import {mkdir,rename,rm,stat,readFile,mkdtemp} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,delimiter} from 'node:path';
import {Readable} from 'node:stream';
import {pipeline} from 'node:stream/promises';
import {cleanEnvironment} from '../platform.mjs';

export const MODEL={id:'whisper-small',name:'Whisper small (multilingual)',file:'ggml-small.bin',
  url:'https://huggingface.co/ggerganov/whisper.cpp/resolve/main/ggml-small.bin',approxBytes:487_601_967,minBytes:450_000_000,maxBytes:520_000_000,
  licence:'MIT (whisper.cpp and the OpenAI Whisper weights)',languages:{English:'en',Filipino:'tl',Tagalog:'tl'}};
export class RecognizerError extends Error{constructor(status,message){super(message);this.status=status;}}
const fail=(status,message)=>{throw new RecognizerError(status,message);};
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

export function createRecognizer({dir,exec:runCommand=exec,fetchFile=fetch,publish=()=>{},env=process.env}={}){
  const modelDir=join(dir,'models','whisper'),managed=join(modelDir,MODEL.file);
  let binary=undefined,download={state:'idle',done:0,total:0,detail:null},controller=null;
  async function findBinary(){
    if(binary!==undefined)return binary;
    const names=env.WANDERHUB_WHISPER_PATH?[env.WANDERHUB_WHISPER_PATH]:process.platform==='win32'?['whisper-cli.exe','whisper-cli']:['whisper-cli','whisper-cpp'];
    for(const name of names){
      try{await runCommand(name,['--help'],{timeout:8000});binary=name;return binary;}
      catch(e){if(e.code===1||e.code===0){binary=name;return binary;}}
    }
    return binary=null;
  }
  async function modelFile(){
    for(const path of [env.WANDERHUB_WHISPER_MODEL,managed].filter(Boolean)){
      const info=await stat(path).catch(()=>null);
      if(info?.isFile()&&info.size>1_000_000)return {path,bytes:info.size,own:path===managed};
    }
    return null;
  }
  async function status(){
    const [found,model]=await Promise.all([findBinary(),modelFile()]);
    return {engine:{name:'whisper.cpp',found:!!found,hint:found?null:'Install whisper.cpp so the “whisper-cli” command is available, or set WANDERHUB_WHISPER_PATH.'},
      model:{id:MODEL.id,name:MODEL.name,file:MODEL.file,source:MODEL.url,bytes:MODEL.approxBytes,licence:MODEL.licence,installed:!!model,usesOwnFile:!!model&&!model.own},
      download:{...download},languages:Object.keys(MODEL.languages),ready:!!found&&!!model};
  }
  /** The model download. The caller must repeat the file name it was shown, so a download never starts without that consent. */
  async function install({confirm}={}){
    if(confirm!==MODEL.file)fail(400,'Confirm the model file to download.');
    if(download.state==='downloading')fail(409,'The model is already downloading.');
    if(await modelFile())fail(409,'A speech model is already available.');
    controller=new AbortController();download={state:'downloading',done:0,total:MODEL.approxBytes,detail:null};publish();
    const part=managed+'.part';
    void (async()=>{
      try{
        await mkdir(modelDir,{recursive:true});
        const response=await fetchFile(MODEL.url,{signal:controller.signal,redirect:'follow'});
        if(!response.ok||!response.body)throw new Error('The model server answered '+response.status+'.');
        download.total=Number(response.headers.get('content-length'))||MODEL.approxBytes;
        let done=0;
        const counted=Readable.fromWeb(response.body);counted.on('data',chunk=>{done+=chunk.length;download.done=done;});
        await pipeline(counted,createWriteStream(part,{flags:'w',mode:0o600}),{signal:controller.signal});
        const info=await stat(part);
        if(info.size<MODEL.minBytes||info.size>MODEL.maxBytes)throw new Error('The downloaded file has an unexpected size, so it was not kept.');
        await rename(part,managed);
        download={state:'done',done:info.size,total:info.size,detail:null};
      }catch(e){
        await rm(part,{force:true}).catch(()=>{});
        download={state:controller?.signal.aborted?'cancelled':'failed',done:0,total:0,detail:controller?.signal.aborted?'Download cancelled.':String(e.message??'Download failed.').slice(0,200)};
      }finally{controller=null;publish();}
    })();
    return status();
  }
  const cancelInstall=()=>{controller?.abort();return {cancelled:!!controller};};
  /** Words with times for one audio file. Converts to 16 kHz mono first; the file given is only read. */
  async function recognize(path,{language,signal,onProgress}={}){
    const code=MODEL.languages[language];
    if(!code)fail(422,'Local recognition supports English and Filipino. This project is in '+language+'.');
    const command=await findBinary();if(!command)fail(409,'Speech recognition is not installed. Install whisper.cpp first.');
    const model=await modelFile();if(!model)fail(409,'The speech model is not installed yet.');
    const work=await mkdtemp(join(tmpdir(),'wanderhub-asr-'));
    try{
      const wav=join(work,'in.wav'),base=join(work,'out');
      await exec(ffmpegPath(),['-nostdin','-v','error','-i',path,'-vn','-ac','1','-ar','16000','-c:a','pcm_s16le','-y',wav],{signal});
      // -pp prints "progress = N%" on stderr; it is the only output, so a long recording shows real progress.
      await runCommand(command,['-m',model.path,'-f',wav,'-l',code,'-ojf','-ml','1','-sow','-ng','-np','-pp','-of',base],{signal,onError:text=>{for(const m of text.matchAll(/progress\s*=\s*(\d+)%/g))onProgress?.(Math.min(100,Number(m[1]))/100);}});
      const json=JSON.parse(await readFile(base+'.json','utf8'));
      return {engine:'whisper.cpp',model:MODEL.id,language,words:parseWords(json)};
    }catch(e){
      if(signal?.aborted)throw e;
      if(e instanceof RecognizerError)throw e;
      fail(422,'Speech recognition could not read this recording.'+(e.err?' '+e.err.split('\n').filter(Boolean).pop():''));
    }finally{await rm(work,{recursive:true,force:true}).catch(()=>{});}
  }
  return {status,install,cancelInstall,recognize,close(){controller?.abort();}};
}

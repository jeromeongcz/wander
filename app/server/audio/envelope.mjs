/** How loud a recording is, 20 times a second (0 to 1), for moving the speaker's mouth. */
import {execFile,execFileSync} from 'node:child_process';
import {existsSync} from 'node:fs';
import {readFile,writeFile} from 'node:fs/promises';
import {promisify} from 'node:util';
import {basename} from 'node:path';
import {cleanEnvironment} from '../platform.mjs';

const RATE=8000,STEP=RATE/20,cache=new Map();
const keyOf=(path,trimStart,duration)=>`${path}|${trimStart}|${duration}`;
const command=(path,trimStart,duration)=>[process.env.HYPERFRAMES_FFMPEG_PATH||'ffmpeg',['-v','error','-ss',String(trimStart),'-t',String(duration),'-i',path,'-ac','1','-ar',String(RATE),'-f','s16le','-']];
const options=()=>({env:cleanEnvironment(),windowsHide:true,maxBuffer:64*1024*1024});
function keep(key,pcm){
  const out=Array.from({length:Math.ceil(pcm.length/2/STEP)},(_,i)=>{
    const end=Math.min(pcm.length/2,(i+1)*STEP);let sum=0;
    for(let s=i*STEP;s<end;s++)sum+=(pcm.readInt16LE(s*2)/32768)**2;
    return Math.round(Math.sqrt(sum/(end-i*STEP))*1000)/1000;
  });
  // Every line of every project is asked for on each refresh; room for fewer meant decoding all of them again and again.
  if(cache.size>=5000)cache.delete(cache.keys().next().value);
  cache.set(key,out);return out;
}
/** Measures saved recordings at a start, so the first page does not wait for all of them one by one. A recording never changes, so what was measured is kept in `file`.
 * What fails here is asked for again when it is needed. */
export async function warmLoudness(recordings,file,signal){
  const name=r=>keyOf(basename(r.path),r.trimStart,r.duration);
  const saved=new Map(Object.entries(await readFile(file,'utf8').then(JSON.parse).catch(()=>({})))),present=recordings.filter(r=>existsSync(r.path));
  for(const r of present)if(saved.has(name(r)))cache.set(keyOf(r.path,r.trimStart,r.duration),saved.get(name(r)));
  const todo=present.filter(r=>!cache.has(keyOf(r.path,r.trimStart,r.duration)));
  if(!todo.length)return;
  await Promise.all(Array.from({length:4},async()=>{
    for(let r;!signal.aborted&&(r=todo.shift());)try{
      const {stdout}=await promisify(execFile)(...command(r.path,r.trimStart,r.duration),{...options(),encoding:'buffer',signal});
      keep(keyOf(r.path,r.trimStart,r.duration),stdout);
    }catch{/* unreadable: reported where it is used */}
  }));
  const known=present.flatMap(r=>{const out=cache.get(keyOf(r.path,r.trimStart,r.duration));return out?[[name(r),out]]:[];});
  await writeFile(file,JSON.stringify(Object.fromEntries(known)),{mode:0o600}).catch(()=>{});
}
// Synchronous because shots are compiled synchronously; a short line decodes in milliseconds and is kept.
export function loudness(path,{trimStart=0,duration}){
  const key=keyOf(path,trimStart,duration);
  if(cache.has(key))return cache.get(key);
  let pcm;
  try{pcm=execFileSync(...command(path,trimStart,duration),{...options(),stdio:['ignore','pipe','ignore']})}
  catch{throw Object.assign(new Error(`Could not read the recording ${basename(path)} for mouth movement.`),{status:422})}
  return keep(key,pcm);
}

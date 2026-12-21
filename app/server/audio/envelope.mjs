/** How loud a recording is, 20 times a second (0 to 1), for moving the speaker's mouth. */
import {execFileSync} from 'node:child_process';
import {basename} from 'node:path';
import {cleanEnvironment} from '../platform.mjs';

const RATE=8000,STEP=RATE/20,cache=new Map();
// Synchronous because shots are compiled synchronously; a short line decodes in milliseconds and is kept.
export function loudness(path,{trimStart=0,duration}){
  const key=`${path}|${trimStart}|${duration}`;
  if(cache.has(key))return cache.get(key);
  let pcm;
  try{pcm=execFileSync(process.env.HYPERFRAMES_FFMPEG_PATH||'ffmpeg',['-v','error','-ss',String(trimStart),'-t',String(duration),'-i',path,'-ac','1','-ar',String(RATE),'-f','s16le','-'],{env:cleanEnvironment(),windowsHide:true,maxBuffer:64*1024*1024,stdio:['ignore','pipe','ignore']})}
  catch{throw Object.assign(new Error(`Could not read the recording ${basename(path)} for mouth movement.`),{status:422})}
  const out=Array.from({length:Math.ceil(pcm.length/2/STEP)},(_,i)=>{
    const end=Math.min(pcm.length/2,(i+1)*STEP);let sum=0;
    for(let s=i*STEP;s<end;s++)sum+=(pcm.readInt16LE(s*2)/32768)**2;
    return Math.round(Math.sqrt(sum/(end-i*STEP))*1000)/1000;
  });
  if(cache.size>200)cache.clear();
  cache.set(key,out);return out;
}

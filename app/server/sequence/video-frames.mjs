import {execFile} from 'node:child_process';
import {mkdir,readdir} from 'node:fs/promises';
import {join} from 'node:path';

/** Extract a bounded, shot-relative JPEG sequence for SAM 2's fixed local video predictor worker. */
export async function extractTrackingFrames({path,destination,trimStartSeconds=0,seconds,ffmpeg=process.env.HYPERFRAMES_FFMPEG_PATH||'ffmpeg'}={}){
  if(typeof path!=='string'||typeof destination!=='string'||!Number.isFinite(trimStartSeconds)||trimStartSeconds<0||!Number.isFinite(seconds)||seconds<=0)
    throw new Error('Tracking video range is invalid.');
  await mkdir(destination,{recursive:true,mode:0o700});
  const rate=Math.min(2,48/seconds),pattern=join(destination,'%05d.jpg');
  await new Promise((resolve,reject)=>execFile(ffmpeg,[
    '-nostdin','-v','error','-ss',String(trimStartSeconds),'-i',path,'-t',String(seconds),
    '-vf',`fps=${rate},scale=1024:-2`,'-frames:v','48','-q:v','2','-start_number','0','-y',pattern
  ],{timeout:120_000,maxBuffer:32_000,windowsHide:true},error=>error?reject(new Error('FFmpeg could not extract tracking frames from this approved shot video.')):resolve()));
  const files=(await readdir(destination)).filter(name=>/^\d{5}\.jpg$/.test(name)).sort();
  if(files.length<2)throw new Error('The approved shot video is too short to track across multiple frames.');
  if(files.length>48)throw new Error('FFmpeg returned more than the 48-frame tracking limit.');
  return {frames:files.map(name=>join(destination,name)),rate};
}

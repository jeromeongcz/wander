// FFmpeg-only analysis of an uploaded recording: silences, levels and a waveform outline. Deterministic, no model, no network.
import {spawn} from 'node:child_process';
import {cleanEnvironment,ended} from '../platform.mjs';

const ffmpeg=()=>process.env.HYPERFRAMES_FFMPEG_PATH||'ffmpeg';
export const SILENCE_DB=-35,SILENCE_SECONDS=0.25,PEAK_BUCKETS=1200;

/** silence_start / silence_end lines from silencedetect. A silence that runs to the end of the file has no end line. */
export function parseSilences(log,duration){
  const out=[];let open=null;
  for(const line of log.split('\n')){
    const start=/silence_start:\s*(-?[\d.]+)/.exec(line),end=/silence_end:\s*(-?[\d.]+)/.exec(line);
    if(start)open=Math.max(0,Number(start[1]));
    else if(end&&open!==null){out.push({start:round(open),end:round(Math.min(duration,Number(end[1])))});open=null;}
  }
  if(open!==null&&duration-open>=SILENCE_SECONDS)out.push({start:round(open),end:round(duration)});
  return out.filter(s=>s.end>s.start);
}
const round=value=>Math.round(value*1000)/1000;

export function parseLevels(log){
  const mean=/mean_volume:\s*(-?[\d.]+|-inf) dB/.exec(log),max=/max_volume:\s*(-?[\d.]+|-inf) dB/.exec(log);
  const value=m=>m&&m[1]!=='-inf'?Number(m[1]):null;
  return {meanDb:value(mean),peakDb:value(max)};
}

export async function run(args,{signal,collect}){
  const child=spawn(ffmpeg(),args,{env:cleanEnvironment(),windowsHide:true,stdio:['ignore',collect==='stdout'?'pipe':'ignore','pipe'],signal});
  let log='';const chunks=[];
  child.stderr.on('data',d=>{if(log.length<2_000_000)log+=d;});
  if(collect==='stdout')child.stdout.on('data',d=>chunks.push(d));
  if(await ended(child)!==0)throw Object.assign(new Error('FFmpeg could not analyse this recording.'),{status:422,log:log.slice(-400)});
  return {log,data:collect==='stdout'?Buffer.concat(chunks):null};
}

/** Peak outline: the loudest sample in each of `buckets` equal slices, 0..1, from a 4 kHz mono decode. */
export function peaksFrom(pcm,buckets=PEAK_BUCKETS){
  const samples=Math.floor(pcm.length/2),out=new Array(Math.min(buckets,Math.max(1,samples))).fill(0);
  for(let i=0;i<samples;i++){
    const bucket=Math.min(out.length-1,Math.floor(i*out.length/samples)),value=Math.abs(pcm.readInt16LE(i*2))/32768;
    if(value>out[bucket])out[bucket]=value;
  }
  return out.map(v=>Math.round(v*100)/100);
}

export async function analyseFile(path,{duration,signal}={}){
  const pass=await run(['-nostdin','-nostats','-i',path,'-vn','-af',`silencedetect=noise=${SILENCE_DB}dB:d=${SILENCE_SECONDS},volumedetect`,'-f','null','-'],{signal});
  const decode=await run(['-nostdin','-v','error','-i',path,'-vn','-ac','1','-ar','4000','-f','s16le','-'],{signal,collect:'stdout'});
  const levels=parseLevels(pass.log);
  return {silences:parseSilences(pass.log,duration),...levels,
    // A peak at (or within a hair of) full scale is a sign of clipping, not proof of it.
    clipping:levels.peakDb!==null&&levels.peakDb>=-0.1,
    peaks:peaksFrom(decode.data),silenceDb:SILENCE_DB,silenceSeconds:SILENCE_SECONDS};
}

/** Cut one window out of a recording into a new 16-bit WAV. The recording itself is only read. */
export async function cutWindow(source,destination,{start,end,signal,mp3=false}={}){
  await run(['-nostdin','-v','error','-ss',String(start),'-t',String(end-start),'-i',source,'-vn',...(mp3?['-c:a','libmp3lame','-q:a','2','-map_metadata','-1','-f','mp3']:['-c:a','pcm_s16le','-f','wav']),'-y',destination],{signal});
}

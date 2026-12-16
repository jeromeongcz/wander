// Trim and speed for a spoken take. The original recording is only read: every adjustment is rendered from it into a new file.
import {run,parseSilences} from '../audio/source-analysis.mjs';

export const PAD=0.08,MAX_AUTO_SPEED=1.15,MIN_SPEED=0.9,MAX_SPEED=1.3,MIN_SECONDS=0.2;
const round=value=>Math.round(value*1000)/1000;

/** Where the voice starts and ends in a file, from measured silence at its two edges. */
export async function measureSpeech(path,duration,signal){
  const {log}=await run(['-nostdin','-nostats','-i',path,'-vn','-af','silencedetect=noise=-40dB:d=0.05','-f','null','-'],{signal});
  const silences=parseSilences(log,duration);
  const lead=silences.find(s=>s.start<=0.03),tail=silences.findLast(s=>s.end>=duration-0.06);
  const speechStart=lead?lead.end:0,speechEnd=tail&&tail!==lead?tail.start:duration;
  return speechEnd-speechStart<MIN_SECONDS?{speechStart:0,speechEnd:duration}:{speechStart:round(speechStart),speechEnd:round(speechEnd)};
}
/** The cut with all the dead air gone, leaving a short breath on each side. */
export const withoutDeadAir=({speechStart,speechEnd},duration)=>({trimStart:round(Math.max(0,speechStart-PAD)),trimEnd:round(Math.min(duration,speechEnd+PAD))});

/** The gentlest fit for a slot: dead air first (from the front, then the back), then speed. Null when it would need more than 1.15x. */
export function planFit(speech,duration,slot){
  const most=withoutDeadAir(speech,duration),target=slot-0.01;
  let need=Math.max(0,duration-target);
  const fromStart=Math.min(most.trimStart,need);need-=fromStart;
  const fromEnd=Math.min(duration-most.trimEnd,need);need-=fromEnd;
  const trimStart=round(fromStart),trimEnd=round(duration-fromEnd),length=trimEnd-trimStart;
  if(need<=1e-6)return {trimStart,trimEnd,speed:1};
  const speed=Math.ceil(length/target*100)/100;
  return speed<=MAX_AUTO_SPEED?{trimStart,trimEnd,speed}:null;
}

export async function renderFit(source,destination,{trimStart,trimEnd,speed},signal){
  const filters=[`atrim=start=${trimStart}:end=${trimEnd}`,'asetpts=PTS-STARTPTS',...(speed!==1?[`atempo=${speed}`]:[])];
  await run(['-nostdin','-v','error','-i',source,'-vn','-af',filters.join(','),'-c:a','pcm_s16le','-f','wav','-y',destination],{signal});
}

/** Move every time a take carries (captions, word times, mouth shapes) through a change of trim and speed. */
export function retime(metadata,{trimStart,speed},duration){
  const at=t=>round(Math.min(duration,Math.max(0,(t-trimStart)/speed)));
  const out={...metadata};
  for(const key of ['captions','words'])if(Array.isArray(metadata[key]))out[key]=metadata[key].map(x=>({...x,start:at(x.start),end:at(x.end)}));
  for(const key of ['phones','visemes'])if(Array.isArray(metadata[key]))out[key]=metadata[key].map(([a,b,...rest])=>[at(a),at(b),...rest]).filter(([a,b])=>b>a);
  return out;
}

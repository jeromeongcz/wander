// Audio Mixing: MP3s placed over the whole video, one scene or one shot. One set of rules for the editor, the server, the preview and the export.
import type {CueFade} from './cue-envelope.ts';

export type PlacementScope='all'|'scene'|'shot';
export type Placement={id:string;scope:PlacementScope;sceneId:string|null;shotId:string|null;assetId:string;
  /** Seconds after its scene, shot or the video begins. */start:number;
  /** The part of the MP3 that plays. */sourceStart:number;sourceEnd:number;gain:number;fadeIn:number;fadeOut:number};
export type PlanShot={id:string;sceneId:string;seconds:number};
/** A piece of the picture on the output clock. A shot split by clips has several. */
export type MixEntry={start:number;seconds:number;sceneId?:string;shotId?:string};
export type MixCue={placementId:string;assetId:string;start:number;duration:number;mediaStart:number;volume:number;fade:CueFade};

export const MIN_PLACEMENT=.1;
const EPS=1e-3,round=(n:number)=>+n.toFixed(4);
const inScope=(shots:readonly PlanShot[],p:Pick<Placement,'scope'|'sceneId'|'shotId'>)=>p.scope==='all'?shots:shots.filter(q=>p.scope==='scene'?q.sceneId===p.sceneId:q.id===p.shotId);
/** How long the scene, the shot or the whole video is; null when it is no longer in the plan. */
export function scopeSeconds(shots:readonly PlanShot[],p:Pick<Placement,'scope'|'sceneId'|'shotId'>){
  const own=inScope(shots,p);return own.length?own.reduce((n,q)=>n+q.seconds,0):null;
}
/** What is wrong with a placement, in words. Empty when it can play as it is. */
export function placementProblems(p:Placement,shots:readonly PlanShot[],assetSeconds:number|null):string[]{
  const room=scopeSeconds(shots,p),where=p.scope==='all'?'the video':p.scope==='scene'?'its scene':'its shot',length=p.sourceEnd-p.sourceStart,s=(n:number)=>+n.toFixed(2)+'s';
  if(![p.start,p.sourceStart,p.sourceEnd,p.gain,p.fadeIn,p.fadeOut].every(Number.isFinite))return ['Every time and level must be a number.'];
  const out:string[]=[];
  if(assetSeconds===null)out.push('Its audio file is gone. Choose another.');
  if(room===null)out.push(p.scope==='scene'?'Its scene is no longer in the plan. Choose another place.':p.scope==='shot'?'Its shot is no longer in the plan. Choose another place.':'There are no scenes yet.');
  if(p.start<0||p.sourceStart<0)out.push('Times cannot be before 0.');
  if(length<MIN_PLACEMENT-1e-9)out.push(`Select at least ${MIN_PLACEMENT}s of the audio.`);
  if(assetSeconds!==null&&p.sourceEnd>assetSeconds+EPS)out.push(`The selection ends after the audio does (${s(assetSeconds)}).`);
  if(room!==null&&p.start>=room-EPS)out.push(`It starts after ${where} ends (${s(room)}).`);
  else if(room!==null&&p.start+length>room+EPS)out.push(`It runs ${s(p.start+length-room)} past the end of ${where} (${s(room)}).`);
  if(p.fadeIn<0||p.fadeOut<0||p.fadeIn+p.fadeOut>length+EPS)out.push(`The fades are longer than the ${s(Math.max(0,length))} selection.`);
  if(p.gain<0||p.gain>1)out.push('Volume must be from 0% to 100%.');
  return out;
}

/** Where every placement plays on the output clock. `entries` are the shots being shown, in order; `whole` is the complete video,
 * otherwise it is a scene or a shot and only the parts that fall inside it are heard. One that no longer fits is cut where its scene or shot ends. */
export function mixCues({placements,shots,entries,whole}:{placements:readonly Placement[];shots:readonly PlanShot[];entries:readonly MixEntry[];whole:boolean}):MixCue[]{
  if(!entries.length)return [];
  const planned=new Map<string,number>();let at=0;for(const q of shots){planned.set(q.id,at);at+=q.seconds;}
  const from=Math.min(...entries.map(e=>e.start)),to=Math.max(...entries.map(e=>e.start+e.seconds)),out:MixCue[]=[];
  for(const p of placements){
    const own=inScope(shots,p);if(!own.length)continue;
    const shown=p.scope==='all'?entries:entries.filter(e=>p.scope==='scene'?e.sceneId===p.sceneId:e.shotId===p.shotId);if(!shown.length)continue;
    const first=shown.reduce((a,b)=>b.start<a.start?b:a);
    // Part of the video: the scope may have begun before what is shown.
    const origin=whole?(p.scope==='all'?from:first.start):first.start-((planned.get(first.shotId??'')??0)-planned.get(own[0]!.id)!);
    const room=whole?Math.max(...shown.map(e=>e.start+e.seconds))-origin:own.reduce((n,q)=>n+q.seconds,0);
    const length=Math.min(p.sourceEnd-p.sourceStart,room-p.start);if(!(length>EPS)||p.start<0||!(p.gain>0))continue;
    const a=Math.max(from,origin+p.start),b=Math.min(to,origin+p.start+length);if(b-a<=EPS)continue;
    // The fades belong to what is heard of the selection, so one that is cut short still ends softly.
    const begin=round(p.sourceStart),end=round(p.sourceStart+length),fadeIn=round(Math.min(p.fadeIn,end-begin)),fadeOut=Math.floor(Math.min(p.fadeOut,Math.max(0,end-begin-fadeIn))*1e4+1e-6)/1e4;
    out.push({placementId:p.id,assetId:p.assetId,start:round(a),duration:round(b-a),mediaStart:round(p.sourceStart+a-origin-p.start),volume:p.gain,fade:{start:begin,end,fadeIn,fadeOut}});
  }
  return out;
}

/** 83.456 → "1:23.46" */
export function timeText(seconds:number){const t=Math.max(0,Math.round(seconds*100)/100),m=Math.floor(t/60);return m+':'+(t-m*60).toFixed(2).padStart(5,'0');}
/** Reads "1:23.45", "1:02:03" or "83.45"; null when it is not a time. */
export function parseTime(text:string):number|null{
  const parts=text.trim().replace(',','.').split(':');
  if(parts.length>3||!parts.every((p,i)=>(i===parts.length-1?/^\d+(\.\d*)?$|^\.\d+$/:/^\d+$/).test(p)))return null;
  if(parts.slice(1).some(p=>Number(p)>=60))return null;
  return parts.reduce((n,p)=>n*60+Number(p),0);
}

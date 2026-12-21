/** When a shot makes a noise, read from the same actions that move it. No sounds ship with the app. */
import {footfalls} from './motion.mjs';
import {effectFor} from './effects.mjs';

export const soundKinds=['footstep','engine','rain'];
const base={footstep:.4,engine:.3,rain:.3},STEP=.3;

export function soundEvents(stage,designs,seconds){
  const events=[],actors=new Map((stage.actors??[]).map(a=>[a.id,{x:a.x,scale:a.scale||1}]));
  const objects=new Map((stage.objects??[]).map(o=>[o.id,designs?.models?.find(m=>m.id===o.model)?.category]));
  const add=(kind,start,duration,subject)=>{if(start<seconds)events.push({id:`${kind}-${events.length}`,kind,start,duration:Math.min(duration,seconds-start),...(subject?{subject}:{})})};
  for(const action of [...(stage.actions??[])].sort((a,b)=>a.start-b.start)){
    const actor=actors.get(action.subject);
    if(actor&&(action.kind==='walk'||action.kind==='run')){
      for(const at of footfalls(action.duration,action.targetX-actor.x,action.kind,actor.scale))add('footstep',action.start+at,STEP,action.subject);
      actor.x=action.targetX;
    }else if(actor&&(action.kind==='fly'||action.kind==='jump'))actor.x=action.targetX??actor.x;
    // A plain object carried along a path has no motor.
    else if(['land','water','air'].includes(objects.get(action.subject)))add('engine',action.start,action.duration,action.subject);
  }
  if(effectFor(stage.effect,designs)?.kind==='rain')add('rain',0,seconds);
  return events;
}
/** The events that have a chosen, audible sound, as ordinary sound tracks. */
export function soundTracks(events,choices,level,shotId){
  // shortcut: a recording shorter than its event simply ends early; loop it if long engine or rain shots need that.
  return events.flatMap(e=>{
    const choice=choices[e.kind],gain=base[e.kind]*(choice?.gain??0)*level;
    return choice&&gain>0?[{id:`${shotId}-${e.id}`,kind:'sound',subjectId:'',src:choice.assetId,start:e.start,duration:e.duration,gain,offset:0}]:[];
  });
}

/** When a shot makes a noise, read from the same actions that move it. A kind is silent until a sound is chosen for it. */
import {footfalls,stepOf} from './motion.mjs';
import {effectFor} from './effects.mjs';
import {naturalMoves,typesOf} from './natural.mjs';
import {spaced} from './placement.mjs';
import {handKinds} from './hands.mjs';
import {floors} from './kinds.mjs';

export const soundKinds=['footstep','door','paper','phone','room','outside','rain','engine'];
const base={footstep:.4,engine:.3,rain:.3,door:.4,paper:.35,phone:.4,room:.22,outside:.24},STEP=.3;
/** A floor's file holds several different steps, one every half second, so a walk is not one step repeated. */
export const STEP_SLOT=.5;
const paper=/paper|notice|slip|receipt|statement|letter|ledger|notebook|\bbooks?\b|schedule|\bbills?\b|envelope|document|\bnotes?\b/i,indoors=['room','school'],outdoors=['village','forest'];

export function soundEvents(planned,designs,seconds,style){
  const stage=spaced(planned);
  const events=[],actors=new Map((stage.actors??[]).map(a=>[a.id,{x:a.x,scale:a.scale||1}]));
  const objects=new Map((stage.objects??[]).map(o=>[o.id,designs?.models?.find(m=>m.id===o.model)?.category]));
  const add=(kind,start,duration,subject)=>{if(start<seconds)events.push({id:`${kind}-${events.length}`,kind,start,duration:Math.min(duration,seconds-start),...(subject?{subject}:{}),...(kind==='footstep'?{floor:stage.floor??floors[0]}:{})})};
  for(const action of [...naturalMoves(stage,typesOf(designs),seconds)].sort((a,b)=>a.start-b.start)){
    const actor=actors.get(action.subject);
    if(handKinds.includes(action.kind)){
      const name=designs?.models?.find(m=>m.id===action.object)?.name??action.object??'';
      if(paper.test(name))add('paper',action.start+action.duration*(action.kind==='write'?.3:.45),.6,action.subject);
    }
    if(actor&&action.kind==='step'){
      for(const at of footfalls(action.duration,action.targetX-actor.x,action.run?'run':'walk',actor.scale,stepOf(style)))add('footstep',action.start+at,STEP,action.subject);
      actor.x=action.targetX;
    }else if(actor&&(action.kind==='walk'||action.kind==='run')){
      for(const at of footfalls(action.duration,action.targetX-actor.x,action.kind,actor.scale,stepOf(style)))add('footstep',action.start+at,STEP,action.subject);
      // Someone who walks in from the edge of a room, or out past it, uses a door.
      if(indoors.includes(stage.environment)&&action.start<1&&Math.abs(actor.x)>=3.5&&Math.abs(action.targetX)<Math.abs(actor.x))add('door',action.start,1.1);
      else if(indoors.includes(stage.environment)&&Math.abs(action.targetX)>=5)add('door',Math.max(0,action.start+action.duration-.5),1.1);
      actor.x=action.targetX;
    }else if(actor&&(action.kind==='fly'||action.kind==='jump'))actor.x=action.targetX??actor.x;
    // A plain object carried along a path has no motor.
    else if(['land','water','air'].includes(objects.get(action.subject)))add('engine',action.start,action.duration,action.subject);
  }
  if(['rain','storm'].includes(effectFor(stage.effect,designs)?.kind))add('rain',0,seconds);
  for(const o of stage.inserts??[]){if(o.preset==='document')add('paper',o.start,.6);if(o.preset==='phone')add('phone',o.start+.15,.7);}
  if(indoors.includes(stage.environment))add('room',0,seconds);
  if(outdoors.includes(stage.environment))add('outside',0,seconds);
  return events;
}
/** The events that have a chosen, audible sound, as ordinary sound tracks. */
export function soundTracks(events,choices,level,shotId,before=0){
  // A steady sound shorter than its moment is played again until the moment is over. Rain goes on where the shot before it in the scene stopped: `before` is the time those shots took.
  let steps=0;
  return events.flatMap(e=>{
    const own=choices[e.kind],gain=base[e.kind]*(own?.gain??0)*level;
    if(!own||!(gain>0))return [];
    // The app's own footsteps come with a file for every floor; a sound the person chose is used on all of them.
    const floor=e.kind==='footstep'&&choices['footstep-'+e.floor],choice=floor||own,variant=floor?steps++%Math.max(1,Math.floor(floor.seconds/STEP_SLOT))*STEP_SLOT:0;
    const steady=['room','outside','rain','engine'].includes(e.kind)&&choice.seconds>=1,length=steady?choice.seconds:e.duration,skip=steady&&e.kind==='rain'?Math.round(before%length*1000)/1000:0;
    return Array.from({length:steady?Math.ceil((skip+e.duration)/length-1e-6):1},(_,i)=>{const from=Math.max(0,i*length-skip),offset=i?0:skip||variant;return {id:`${shotId}-${e.id}${i?'-'+i:''}`,kind:'sound',subjectId:'',src:choice.assetId,start:e.start+from,duration:Math.min(i?length:length-skip,e.duration-from),gain,offset};});
  });
}

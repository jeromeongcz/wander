/** When a shot makes a noise, read from the same actions that move it. A kind is silent until a sound is chosen for it. */
import {footfalls} from './motion.mjs';
import {effectFor} from './effects.mjs';
import {naturalMoves,typesOf} from './natural.mjs';
import {spaced} from './placement.mjs';
import {handKinds} from './hands.mjs';

export const soundKinds=['footstep','door','paper','phone','room','outside','rain','engine'];
const base={footstep:.4,engine:.3,rain:.3,door:.4,paper:.35,phone:.4,room:.22,outside:.24},STEP=.3;
const paper=/paper|notice|slip|receipt|statement|letter|ledger|notebook|\bbooks?\b|schedule|\bbills?\b|envelope|document|\bnotes?\b/i,indoors=['room','school'],outdoors=['village','forest'];

export function soundEvents(planned,designs,seconds){
  const stage=spaced(planned);
  const events=[],actors=new Map((stage.actors??[]).map(a=>[a.id,{x:a.x,scale:a.scale||1}]));
  const objects=new Map((stage.objects??[]).map(o=>[o.id,designs?.models?.find(m=>m.id===o.model)?.category]));
  const add=(kind,start,duration,subject)=>{if(start<seconds)events.push({id:`${kind}-${events.length}`,kind,start,duration:Math.min(duration,seconds-start),...(subject?{subject}:{})})};
  for(const action of [...naturalMoves(stage,typesOf(designs),seconds)].sort((a,b)=>a.start-b.start)){
    const actor=actors.get(action.subject);
    if(handKinds.includes(action.kind)){
      const name=designs?.models?.find(m=>m.id===action.object)?.name??action.object??'';
      if(paper.test(name))add('paper',action.start+action.duration*(action.kind==='write'?.3:.45),.6,action.subject);
    }
    if(actor&&action.kind==='step'){
      for(const at of footfalls(action.duration,action.targetX-actor.x,action.run?'run':'walk',actor.scale))add('footstep',action.start+at,STEP,action.subject);
      actor.x=action.targetX;
    }else if(actor&&(action.kind==='walk'||action.kind==='run')){
      for(const at of footfalls(action.duration,action.targetX-actor.x,action.kind,actor.scale))add('footstep',action.start+at,STEP,action.subject);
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
export function soundTracks(events,choices,level,shotId){
  // A steady sound shorter than its moment is played again until the moment is over.
  return events.flatMap(e=>{
    const choice=choices[e.kind],gain=base[e.kind]*(choice?.gain??0)*level;
    if(!choice||!(gain>0))return [];
    const steady=['room','outside','rain','engine'].includes(e.kind)&&choice.seconds>=1,length=steady?choice.seconds:e.duration;
    return Array.from({length:steady?Math.ceil(e.duration/length-1e-6):1},(_,i)=>({id:`${shotId}-${e.id}${i?'-'+i:''}`,kind:'sound',subjectId:'',src:choice.assetId,start:e.start+i*length,duration:Math.min(length,e.duration-i*length),gain,offset:0}));
  });
}

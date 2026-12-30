/** Makes a shot's planned movement one a body can do: people stand up before they walk, take steps to reach each other, and never cross the stage in a blink.
 * Applied while drawing, so saved shots and their approvals are untouched. */
import {clamp} from './motion.mjs';
import {handKinds as handling} from './hands.mjs';

/** World units a second for an adult. A plan is only corrected above these. */
const fastest={walk:2.6,run:4.8},STROLL=1.8,RISE=.4,REACH=.8;
const touching=['give','hug','holdhands','push'],travels=['walk','run','fly','jump'];
const bodily=new Set([...travels,...touching,...handling,'step','sit','stand','lie','kneel','custom']);
/** How close two people come for each action, between two adults. */
export const gaps={hug:1.35,holdhands:2.2,give:2.3,push:1.9};
/** A hug in a drawn place brings the two body to body. Not with something in the hands, which would cover a face. */
const CLOSE=1;
/** How close somebody comes to a person who only stands in between. */
const BYSTANDER=2;
/** How far beside the middle of somebody lying down a visitor stands. */
const BEDSIDE=.95;
/** Where on the stage somebody stands who touches a person lying at `x`. */
export const bedsideOf=(flat,x,visitor)=>x+(flat.face<0?-1:1)*BEDSIDE*((flat.scale||1)+(visitor.scale||1))/2;

const end=a=>a.start+a.duration,byStart=(a,b)=>a.start-b.start;
const own=(actions,id)=>actions.filter(a=>bodily.has(a.kind)&&(a.subject===id||a.with===id&&touching.includes(a.kind))).sort(byStart);
/** Where someone is at a moment: wherever their last movement took them. */
function whereAt(actor,actions,t){
  let x=actor.x;
  for(const a of actions.filter(a=>a.subject===actor.id&&(a.kind==='step'||travels.includes(a.kind))&&end(a)<=t+1e-6).sort(byStart))x=a.targetX??x;
  return x;
}
export function seatedAt(actor,actions,t){
  const last=actions.filter(a=>a.subject===actor.id&&['sit','stand','lie','kneel'].includes(a.kind)&&a.start<=t+1e-6).sort(byStart).at(-1);
  return !!actor.seated||!!actor.riding||!!last&&last.kind!=='stand';
}
const speed=(d,seconds)=>Math.abs(d)/Math.max(.01,seconds);
const step=(actor,from,targetX,start,stop,face,more)=>({subject:actor.id,kind:'step',start,duration:stop-start,targetX,face,...(speed(targetX-from,stop-start)>fastest.walk*actor.scale?{run:true}:{}),...more});

function standFirst(actions,actor){
  const mine=own(actions,actor.id),added=[],moved=new Map();
  let down=null;
  for(const a of mine){
    if(a.subject!==actor.id)continue;
    if(['sit','lie','kneel'].includes(a.kind))down=a;
    else if(a.kind==='stand')down=null;
    else if(down&&travels.includes(a.kind)){
      const start=Math.max(end(down),a.start-RISE),late=clamp(start+RISE-a.start,0,Math.max(0,a.duration-RISE));
      added.push({subject:actor.id,kind:'stand',start,duration:RISE});
      if(late)moved.set(a,{...a,start:a.start+late,duration:a.duration-late});
      down=null;
    }
  }
  return added.length?[...actions.map(a=>moved.get(a)??a),...added]:actions;
}

/** A rushed walk takes the free time around it, then becomes a run, and at last goes only as far as legs can. */
function unhurried(actions,actor,seconds){
  for(const planned of own(actions,actor.id).filter(a=>a.kind==='walk'||a.kind==='run')){
    const from=whereAt(actor,actions,planned.start),d=planned.targetX-from,limit=kind=>fastest[kind]*actor.scale;
    if(speed(d,planned.duration)<=limit(planned.kind)+1e-6)continue;
    const others=own(actions,actor.id).filter(a=>a!==planned),lo=Math.max(0,...others.filter(a=>a.start<planned.start).map(end).filter(t=>t<=planned.start+1e-6)),hi=Math.max(end(planned),Math.min(seconds,...others.filter(a=>a.start>planned.start).map(a=>a.start)));
    const kind=planned.kind==='walk'&&Math.abs(d)/limit('walk')<=hi-lo?'walk':'run',duration=Math.min(hi-lo,Math.abs(d)/limit(kind)),start=Math.max(lo,Math.min(planned.start,hi-duration));
    actions=actions.map(a=>a===planned?{...a,kind,start,duration,targetX:from+Math.sign(d)*Math.min(Math.abs(d),limit(kind)*duration)}:a);
  }
  return actions;
}

/** Taking, putting down and handing over need time to be seen. A shorter one takes the free time after it, then before it. */
const SEEN=1.4,passed=['pickup','putdown','give'];
function unrushed(actions,seconds){
  for(const planned of actions.filter(a=>passed.includes(a.kind)&&a.duration<SEEN)){
    const others=[planned.subject,planned.with].flatMap(id=>id?own(actions,id):[]).filter(a=>a!==planned);
    const lo=Math.max(0,...others.filter(a=>end(a)<=planned.start+1e-6).map(end)),hi=Math.min(seconds,...others.filter(a=>a.start>=end(planned)-1e-6).map(a=>a.start));
    const stop=Math.max(end(planned),Math.min(hi,planned.start+SEEN)),start=Math.min(planned.start,Math.max(lo,stop-SEEN));
    actions=actions.map(a=>a===planned?{...a,start,duration:stop-start}:a);
  }
  return actions;
}

/** Steps to a place in time for an action, begun early when there is time for it, and back again afterwards. */
function approach(actions,actor,action,targetX,face,ready,back=true){
  const mine=own(actions,actor.id).filter(a=>a!==action),busy=mine.filter(a=>a.start<=action.start+1e-6).map(end),free=Math.max(0,...busy),from=whereAt(actor,actions,Math.max(free,action.start)),d=targetX-from;
  const next=Math.min(Infinity,...mine.filter(a=>a.start>action.start+1e-6).map(a=>a.start)),half=action.start+action.duration*.5;
  if(Math.abs(d)<.12||seatedAt(actor,actions,action.start)||free>half-.2)return actions;
  const ideal=Math.max(free+.2,action.start+action.duration*ready),start=Math.max(free,Math.min(action.start,ideal-Math.abs(d)/(STROLL*actor.scale)));
  const there=Math.min(next,clamp(start+Math.abs(d)/(fastest.walk*actor.scale),ideal,Math.max(ideal,half)));
  if(there-start<.1)return actions;
  // Several things in a row are done from the same spot; only then does one go back to where the plan put them.
  const before=actions.filter(a=>a.kind==='step'&&a.subject===actor.id&&a.start<start).sort(byStart).at(-1),home=before&&before.home!==undefined&&!mine.some(a=>travels.includes(a.kind)&&a.start>before.start&&a.start<start)?before.home:from;
  const out=[...actions,step(actor,from,targetX,start,there,face,{home})],leave=action.start+action.duration*.72,stop=Math.min(next,Math.max(end(action),leave+Math.abs(home-targetX)/(STROLL*actor.scale)));
  // With more to do right away there is no stepping back in between.
  if(back&&next>=end(action)+.8&&Math.abs(home-targetX)>=.12&&stop-leave>=.3&&speed(home-targetX,stop-leave)<=fastest.run*actor.scale)out.push(step(actor,targetX,home,leave,stop,face));
  return out;
}

/** Where somebody on their way to a place stops: there, or beside a person in between, wherever that person goes meanwhile. */
function beside(actions,action,actor,from,targetX,others){
  const side=Math.sign(targetX-from);
  return others.reduce((to,third)=>{
    const room=BYSTANDER*(actor.scale+third.scale)/2,spots=[action.start+action.duration*.3,end(action)].map(t=>whereAt(third,actions,t));
    return spots.every(x=>Math.sign(x-from)===side)&&spots.some(x=>(x-to)*side<room)?(side>0?Math.min(...spots):Math.max(...spots))-side*room:to;
  },targetX);
}

/** Lying down takes a moment, however long the plan says somebody lies. Indoors, whoever lies from the start of a shot is in bed already. */
const LIE=1.4;
const settled=(stage,actions)=>!actions.some(a=>a.kind==='lie')?actions:actions.map(a=>a.kind!=='lie'?a:a.start<=.5&&(stage.environment==='room'||stage.matchView)?{...a,start:0,duration:.5}:a.duration>LIE?{...a,duration:LIE}:a);
const liesAt=(actor,actions,t)=>actions.filter(a=>a.subject===actor.id&&['sit','stand','lie','kneel'].includes(a.kind)&&a.start<=t+1e-6).sort(byStart).at(-1)?.kind==='lie';

function meet(actions,action,actors){
  const [one,other]=[action.subject,action.with].map(id=>actors.find(a=>a.id===id));
  if(!one||!other||one===other)return actions;
  // A visitor comes to the chest of whoever lies down, on the side of the feet, so the face stays free.
  const flat=action.kind!=='push'&&[one,other].find(a=>liesAt(a,actions,action.start));
  if(flat){const visitor=flat===one?other:one,side=flat.face<0?-1:1;return approach(actions,visitor,action,bedsideOf(flat,whereAt(flat,actions,action.start),visitor),-side,.3);}
  const busy=actor=>Math.max(action.start,...own(actions,actor.id).filter(a=>a!==action&&a.start<=action.start).map(end));
  // Somebody still busy with another person stays where they are, and is met there.
  const during=action.start+action.duration*.3,held=actor=>busy(actor)>action.start+action.duration*.5-.2,place=actor=>whereAt(actor,actions,held(actor)?during:busy(actor));
  const x=place(one),y=place(other),toward=Math.sign(y-x)||1,far=Math.abs(y-x)-(action.close?CLOSE:gaps[action.kind])*(one.scale+other.scale)/2;
  // Whoever sits stays seated, and the other comes to them.
  const able=[one,other].filter(a=>!seatedAt(a,actions,action.start)&&!held(a)&&!(action.kind==='push'&&a===other)),share=able.length?far/able.length:0;
  const others=actors.filter(a=>a!==one&&a!==other);
  if(able.includes(one))actions=approach(actions,one,action,beside(actions,action,one,x,x+toward*share,others),toward,action.kind==='push'?.4:.3,action.kind!=='push');
  if(able.includes(other))actions=approach(actions,other,action,beside(actions,action,other,y,y-toward*share,others),-toward,.3);
  if(action.kind!=='push'||seatedAt(other,actions,action.start))return actions;
  // The one pushed stumbles back, the one pushing follows, and both stay where that leaves them.
  const distance=action.distance??1,came=actions.filter(a=>a.kind==='step'&&a.subject===one.id).map(end).filter(t=>t<=end(action)),start=Math.max(action.start+action.duration*.4,...came);
  if(!(distance>0))return actions;
  for(const [actor,face] of [[one,toward],[other,-toward]]){
    const next=Math.min(end(action),...own(actions,actor.id).filter(a=>a!==action&&a.start>action.start&&a.kind!=='step').map(a=>a.start)),stop=Math.min(next,action.start+action.duration*.9),from=whereAt(actor,actions,start);
    if(!seatedAt(actor,actions,start)&&!own(actions,actor.id).some(a=>a!==action&&a.start<start-1e-6&&end(a)>start+1e-6)&&stop-start>=.1)actions=[...actions,step(actor,from,from+toward*distance,start,stop,face)];
  }
  return actions;
}

/** `types` are the body types of the characters; animals keep the speed they were given. */
export function naturalMoves(stage,types={},seconds=Infinity){
  const planned=stage.actions??[],riders=new Set((stage.objects??[]).flatMap(o=>(o.riders??[]).map(r=>r.actor))),actors=(stage.actors??[]).filter(a=>!riders.has(a.id)).map(a=>({...a,scale:a.scale||1}));
  // Two people who each hug the other are one hug; counted twice, each would wait for the other and neither would step closer.
  const mutual=(a,i)=>['hug','holdhands'].includes(a.kind)&&planned.slice(0,i).some(b=>b.kind===a.kind&&b.subject===a.with&&b.with===a.subject&&a.start<end(b)&&b.start<end(a));
  let actions=settled(stage,planned.some(mutual)?planned.filter((a,i)=>!mutual(a,i)):planned);
  for(const actor of actors)actions=standFirst(actions,actor);
  const people=actors.filter(a=>(types[a.id]??'human')==='human');
  for(const actor of people)actions=unhurried(actions,actor,seconds);
  actions=unrushed(actions,seconds);
  const full=new Set((stage.props??[]).map(p=>p.holder));
  if(stage.matchView)actions=actions.map(a=>a.kind==='hug'&&!full.has(a.subject)&&!full.has(a.with)?{...a,close:true}:a);
  for(const action of actions.filter(a=>touching.includes(a.kind)).sort(byStart))actions=meet(actions,action,people);
  return actions;
}
/** Steps to the things people take, put down, open or write in. `at` tells where each thing lies. */
export function stepsToThings(actions,actors,at){
  for(const action of actions.filter(a=>handling.includes(a.kind)).sort(byStart)){
    const actor=actors.find(a=>a.id===action.subject),thing=at(action.object);
    if(!actor||!Number.isFinite(thing))continue;
    const x=whereAt(actor,actions,Math.max(action.start,...own(actions,actor.id).filter(a=>a!==action&&a.start<=action.start).map(end))),d=thing-x,far=clamp(Math.abs(d)-REACH*actor.scale,0,1.8);
    actions=approach(actions,actor,action,beside(actions,action,actor,x,x+Math.sign(d)*far,actors.filter(a=>a!==actor)),Math.sign(d)||1,.3);
  }
  return actions;
}
export const typesOf=designs=>Object.fromEntries((designs?.characters??[]).map(c=>[c.id,c.type]));

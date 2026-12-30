import {isBook} from './treatment.mjs';
import {sampleMovement} from './movements.mjs';
import {mouthAt} from './mouth-shapes.mjs';
// The contact schedule is world-space; a grounded foot has invariant world X.
export const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
export const mix=(a,b,t)=>a+(b-a)*t;
export const ease=t=>{t=clamp(t);return t*t*t*(t*(t*6-15)+10)};
export const smooth=t=>{t=clamp(t);return t*t*(3-2*t)};
export const envelope=(t,d,edge=.22)=>Math.min(ease(t/Math.min(edge,d/2)),ease((d-t)/Math.min(edge,d/2)));
export function kneeFor(hip,ankle,len1=.72,len2=.69,bend=1){
 const dx=ankle[0]-hip[0],dy=ankle[1]-hip[1],raw=Math.hypot(dx,dy),d=clamp(raw,.031,len1+len2-.002),ux=raw>0?dx/raw:0,uy=raw>0?dy/raw:-1;
 const a=(len1*len1-len2*len2+d*d)/(2*d),b=Math.sqrt(Math.max(0,len1*len1-a*a));
 return [hip[0]+ux*a-uy*b*bend,hip[1]+uy*a+ux*b*bend];
}
const idleFoot=leg=>({x:leg===0?-.20:.20,y:.17,rotation:0,grounded:true});
export function rootFraction(p){ // integrated trapezoidal velocity; smooth ease at both ends
 p=clamp(p);const a=.14,b=1-a;
 if(p<a)return (p*p/(2*a))/b;
 if(p<=1-a)return (p-a/2)/b;
 return 1-((1-p)*(1-p)/(2*a))/b;
}
/** How long the steps of a style's people are, against those of the short-legged figures. Those of Cinematic Cartoon 3D have shorter legs than the storybook family. */
export const stepOf=style=>isBook(style)?style==='Cinematic Cartoon 3D'?1.05:1.6:1;
/** Seconds into a walk or run at which each foot comes down, on the same clock as locomotion(). */
export function footfalls(duration,distance,kind='walk',scale=1,step=1){
 if(!(duration>0)||!Number.isFinite(distance)||Math.abs(distance)<1e-6)return [];
 const running=kind==='run',count=Math.max(2,Math.ceil(Math.abs(distance)/scale/(running?.87:.56)/step)+1),period=duration/count,air=step>1?1.2:1.12;
 return [...new Set(Array.from({length:count},(_,i)=>Math.min(duration,(i+(running?air:1))*period)))];
}
export function locomotion(t,duration,distance,kind='walk',scale=1,step=1){
 if(!Number.isFinite(duration)||duration<=0||!Number.isFinite(distance)||!Number.isFinite(scale)||scale<.1)throw Error('Invalid locomotion');
 if(Math.abs(distance)<1e-6)return {root:0,feet:[idleFoot(0),idleFoot(1)],stride:0,phase:0,running:false,face:1,period:duration};
 const p=clamp(t/duration),dir=distance>=0?1:-1,len=Math.abs(distance)/scale,running=kind==='run',stepMax=(running?.87:.56)*step,reachAhead=step>1?.46:.28,air=step>1?1.2:1.12;
 const count=Math.max(2,Math.ceil(len/stepMax)+1);const period=duration/count;
 let root=rootFraction(p)*len;
 const positions=[-.20,.20],feet=[];
 for(let leg=0;leg<2;leg++){
  let prev=positions[leg],foot=null;
  for(let i=0;i<count;i++){
   if(i%2===0?leg!==1:leg!==0)continue;
   const a=(i+(running?0:.08))*period,b=Math.min(duration,(i+(running?air:1))*period);
   // Last placement for each leg settles symmetrically about the destination.
   const last=i+2>=count,land=last?len+positions[leg]:rootFraction(Math.min(1,b/duration))*len+Math.min(stepMax*reachAhead,len/count*(reachAhead+.02));
   if(t<a)break;
   if(t<b&&t<duration){
    const q=clamp((t-a)/(b-a)),lift=(running?.47:.30)*Math.pow(Math.sin(Math.PI*q),1.22);
    const rot=-.31*Math.sin(2*Math.PI*q)*Math.sin(Math.PI*q);
    foot={x:mix(prev,land,ease(q))-root,y:.17+lift+.08*Math.abs(rot),rotation:rot,grounded:false};break;
   }
   prev=land;
  }
  if(t>=duration){foot={x:positions[leg],y:.17,rotation:0,grounded:true};}else if(!foot)foot={x:prev-root,y:.17,rotation:0,grounded:true};
  feet.push({...foot,x:foot.x*dir,rotation:foot.rotation*dir});
 }
 // Reversing changes facing and stride direction, not the character image.
 const stride=envelope(t,duration,Math.min(.32,period)),phase=Math.PI*(t/period-.9);
 return {root:root*dir*scale,feet:dir<0?feet.reverse():feet,stride,phase,running,face:dir,period};
}
const gestureKinds=new Set(['wave','point','nod','shrug','talk','blink','smile','sad','fear','angry','surprised','cry','laugh','think','confused','tired','worried','proud','idle','sit','stand','turn']);
const feelings=new Set(['smile','sad','fear','angry','surprised','cry','laugh','think','confused','tired','worried','proud']);
// These stay on the face, weaker, until the person feels something else. A laugh, a start or a thought passes.
const lasting=new Set(['smile','sad','fear','angry','cry','tired','worried','proud']),STAY=.6,EASE=.22;
export function actorPose(actor,scene,t,movements){
 let x=actor.x,face=actor.face??1,movement=null,altitude=0,flap=0,hop=0,stoop=0,leap=false,turning=1;const a=scene.actions.filter(a=>a.subject===actor.id).sort((a,b)=>a.start-b.start);
 for(const action of a){
  if(action.kind==='walk'||action.kind==='run'||action.kind==='step'){
   if(t<action.start)continue;
   const dist=action.targetX-x;
   // A step keeps its eyes on someone, also while backing away.
   const ahead=action.face??(Math.sign(dist)||face);
   if(t>=action.start+action.duration){x=action.targetX;face=ahead;continue;}
   const state=locomotion(t-action.start,action.duration,dist,action.kind==='run'||action.run?'run':'walk',actor.scale||1,actor.step);
   if(action.kind==='step'){const size=Math.min(1,Math.abs(dist)/(.9*(actor.scale||1)));state.stride*=size;state.feet=state.feet.map(f=>({...f,y:mix(.17,f.y,size)}));}
   x+=state.root;movement=state;face=mix(face,ahead,ease((t-action.start)/Math.min(.25,action.duration/2)));break;
  }
  // Flight holds its height until an action says to land; a jump is one arc.
  // A person bends the knees, leaves the ground, and lands on bent knees; a long jump on the spot is several.
  if(action.kind==='jump'&&!actor.head&&t>=action.start){
   const from=x,dist=(action.targetX??from)-from,n=dist?1:Math.max(1,Math.round(action.duration)),span=dist?Math.min(action.duration,1.2):action.duration,p=clamp((t-action.start)/span),u=p<1?p*n%1:1,air=clamp((u-.25)/.5);
   x=from+dist*air;if(dist)face=mix(face,Math.sign(dist),ease((t-action.start)/.25));
   altitude=Math.min(.9,action.height??.7)*4*air*(1-air);hop=Math.min(1,altitude/.3);stoop=.4*Math.sin(Math.PI*clamp(u<.5?u/.25:(u-.75)/.25));leap=true;continue;
  }
  if((action.kind==='fly'||action.kind==='jump')&&t>=action.start){
   const p=clamp((t-action.start)/action.duration),from=x,dist=(action.targetX??from)-from,height=action.height??1;
   x=from+dist*ease(p);face=mix(face,Math.sign(dist)||face,ease((t-action.start)/.25));
   if(action.kind==='jump')altitude=height*4*p*(1-p);
   else altitude=height*ease(p/.3)*(action.land?ease((1-p)/.3):1);
   flap=action.kind==='fly'&&altitude>0?Math.sin(t*14):0;
  }
  if(action.kind==='turn'&&t>=action.start){const dest=turning=action.direction==='left'?-1:action.direction==='right'?1:-(Math.sign(face)||1);face=mix(face,dest,ease((t-action.start)/action.duration));}
 }
 const directions={};const active={wave:0,point:0,nod:0,shrug:0,talk:0,blink:0,smile:0,sad:0,fear:0,angry:0,surprised:0,cry:0,laugh:0,think:0,confused:0,tired:0,worried:0,proud:0,sit:0,stand:0,turn:0};
 for(const g of a){
  if(!gestureKinds.has(g.kind)||t<g.start)continue;
  const local=t-g.start,next=a.find(o=>o.start>g.start&&feelings.has(o.kind))?.start??Infinity;
  const stays=lasting.has(g.kind)?STAY*ease(local/EASE)*ease((next+EASE-t)/EASE):0;
  const weight=Math.max(local<g.duration?envelope(local,g.duration,EASE):0,stays)*(g.intensity??1);
  if(!weight)continue;
  if(g.kind==='idle')continue;
  if(weight>active[g.kind]){active[g.kind]=weight;directions[g.kind]=g.kind==='turn'?turning:g.direction==='left'?-1:1;}
 }
 // A sitting pose persists until a stand action; walking plans cannot overlap it.
 // A short one that begins with the shot says how somebody already is: they do not stand up at every cut to sit down again.
 let sitting=0,lying=0,kneeling=0;
 for(const g of a.filter(i=>['sit','stand','lie','kneel'].includes(i.kind))){
  if(t<g.start)break;
  const q=g.start<=.05&&g.duration<=.75?1:ease((t-g.start)/g.duration);sitting=mix(sitting,g.kind==='sit'?1:0,q);lying=mix(lying,g.kind==='lie'?1:0,q);kneeling=mix(kneeling,g.kind==='kneel'?1:0,q);
 }
 // Mouth opens only for an active dialogue cue. Once a shot's lines are known, a planned talk action moves nobody's lips.
 if(scene.heard)active.talk=0;
 const cue=scene.cues.find(c=>(c.speakerId??c.speaker)===actor.id&&t>=c.start&&t<c.start+c.duration);
 if(cue){
  const local=t-cue.start;
  if(cue.envelope?.length){let a=Math.min(cue.envelope.length-1,Math.floor(local*20));active.talk=clamp(cue.envelope[a]*3);}
  else active.talk=envelope(local,cue.duration,.1);
  if(cue.words?.length&&active.talk>.065)active.mouth=mouthAt(cue.words,t);
 }
 const phase=(t+actor.seed*.71)%2.7;
 const blink=Math.max(active.blink*(1-Math.abs(Math.sin(t*8))),Math.max(0,1-Math.abs(phase-1.8)/.105),active.laugh>.5?1:0);
 // The face between the planned feelings: that of the moment, which gives way to a feeling as it comes up.
 const {mood}=actor;if(mood)active.resting={from:mood.from,to:mood.to??mood.from,p:mood.to?ease((t-mood.at)/.6):0,on:1-clamp(Math.max(...[...feelings].map(k=>active[k]))/.4)};
 // The newer expressions reuse the face's smile, fear and mouth; their own marks are added when drawing.
 const {angry,surprised,cry,laugh,confused,tired,worried,smile,sad,fear}=active;
 active.smile=smile+laugh+.6*active.proud;active.sad=sad+angry*.8+cry+confused*.25+worried*.4+tired*.25;active.fear=fear+surprised*.9;
 if(scene.heard){
  // Without a voice a laughing or startled mouth is held open; moving it would look like silent words.
  const held=Math.max(surprised*.55,laugh*.6,cry*.2);
  active.hush=active.talk<=.065&&held>0?1:0;active.talk=Math.max(active.talk,held);
 }else active.talk=Math.max(active.talk,surprised*.55,laugh*(.5+.5*Math.abs(Math.sin(t*9))),cry*.2);
 // An added movement blends in over the built-in pose.
 let custom=null;const added=a.find(g=>g.kind==='custom'&&t>=g.start&&t<g.start+g.duration),definition=added&&movements?.find(m=>m.id===added.movement);
 if(definition){custom={weight:envelope(t-added.start,added.duration,.25),...sampleMovement(definition,t-added.start)};x+=custom.shift*custom.weight;}
 return {custom,x,face,movement,feet:movement?.feet??[idleFoot(0),idleFoot(1)],stride:movement?.stride??0,gait:movement?.phase??0,running:movement?.running??false,blink,gesture:active,directions,sitting,lying,kneeling,altitude,flap,hop,stoop,leap,t,actor};
}

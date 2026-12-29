import {actorPose,ease} from './motion.mjs';
import {worldPoint} from './rig.mjs';
const together=['give','hug','holdhands','push'];
/** Seconds the camera takes to go over to two people who touch, and to come back. */
const GO=1.5;
/** People who touch are one picture: who else belongs in it, since when, and how far the camera has gone over to them (0 to 1). `scene` comes from framing(). */
export function touching(scene,id,t){
 if(!scene.auto||scene.shot==='shoulder')return [];
 const from=scene.from??0,to=from+(scene.span??scene.duration);
 return scene.actions.flatMap(a=>{
  const end=a.start+a.duration,partner=together.includes(a.kind)&&[a.subject,a.with].includes(id)&&scene.actors.find(o=>o.id===(a.subject===id?a.with:a.subject)&&!o.riding);
  // No move that the next cut would throw away.
  if(!partner||from>=end||to<scene.duration&&a.start>to-.6)return [];
  const k=(a.start-GO<from?1:ease((t-a.start+GO)/GO))*(end+GO>to?1:1-ease((t-end)/GO));
  return k>0?[{partner,k,start:a.start}]:[];
 });
}
/** Calculate safe bounds for all actor routes, not just the current root. A locked camera stays locked. */
export function sceneBounds(scene){
 let lo=Infinity,hi=-Infinity,top=0;
 for(const a of scene.actors.filter(a=>!a.riding)){const positions=[a.x,...scene.actions.filter(m=>m.subject===a.id&&['walk','run','step'].includes(m.kind)).map(m=>m.targetX)];
  const air=scene.actions.filter(m=>m.subject===a.id&&['fly','jump'].includes(m.kind));
  positions.push(...air.map(m=>m.targetX??a.x));
  for(const m of air)top=Math.max(top,(m.height??1)+2.5*a.scale);
  const margin=(scene.actions.some(m=>m.subject===a.id&&m.kind==='lie')&&!a.head?2.75:1.55)*a.scale+.28;lo=Math.min(lo,...positions.map(x=>x-margin));hi=Math.max(hi,...positions.map(x=>x+margin));top=Math.max(top,4.5*a.scale+.4);}
 for(const o of scene.objects??[]){lo=Math.min(lo,o.lo);hi=Math.max(hi,o.hi);top=Math.max(top,o.top);}
 return Number.isFinite(lo)?{lo,hi,top}:{lo:-2.9,hi:2.9,top:4.9};
}
/** The framed character or object at this time: where it is and where its head is. */
function focused(scene,t){
 const object=scene.objects?.find(o=>o.id===scene.focus);
 if(object){const {x,margin}=object.at(t);return {x,top:object.top,head:[x,object.top*.7],size:Math.max(margin,object.top/3),half:margin}}
 const actor=scene.actors.find(a=>a.id===scene.focus)??scene.actors[0];if(!actor)return null;
 // A `sized` picture is as far away from a child as from a grown-up, so it shows who is taller.
 const pose=actorPose(actor,scene,t),[dx,dy]=actor.head??[0,3.35],s=scene.sized?1:actor.scale,seat=actor.seatAt?.(t),x=seat?.[0]??pose.x,lying=actor.head?0:pose.lying??0,lift=seat?seat[1]-s:(actor.y??0)+pose.altitude;
 const head=lying?worldPoint(pose,[dx,dy]):[x+dx*s*(pose.face<0?-1:1),lift+dy*s];
 return {id:actor.id,frame:actor.frame,riding:actor.riding,x,head,lying,size:s,top:lift+4.5*s};
}
/** Conversations are cut the way people watch them: whoever speaks, and in a long line of a medium shot a look at the listener. */
function follow(scene,t){
 const {lines=[],actors,duration}=scene,close=scene.shot==='close',seen=actors.find(a=>a.id===scene.focus)?.id??(close&&!scene.objects?.some(o=>o.id===scene.focus)?actors[0]?.id:null);
 // A close shot of a thing stays on it.
 if(!scene.auto||actors.length<2||!close&&scene.shot!=='medium'||close&&!seen)return null;
 // Somebody who speaks outside the picture is shown, also for a short line; whoever is in it already needs no cut for one.
 const away=l=>!!seen&&l.id!==seen;
 // Short pauses belong to the line before, so the picture never flashes back between two lines.
 let cuts=lines.filter(l=>l.duration>=(close||away(l)?.8:1.2)).map((l,i,all)=>{const next=all[i+1]?.start??duration,end=l.start+l.duration;return {id:l.id,from:i===0&&l.start<.6?0:l.start,to:next-end<.6?next:end};});
 // A drifting picture opens on everyone and closes in only once the talk goes on.
 if(scene.drift&&cuts[0]&&!away(cuts[0]))cuts.shift();
 if(close||duration<2.5)cuts=cuts.filter(away);
 const cut=cuts.find(c=>t>=c.from&&t<c.to)??(t>=duration?cuts.find(c=>c.to>=duration):null);if(!cut)return null;
 const long=cut.to-cut.from,p=(t-cut.from)/long,listener=!close&&long>=5&&p>=.55&&p<.8&&actors.find(a=>a.id!==cut.id&&!a.riding);
 return {shot:close?'close':'tight',focus:listener?listener.id:cut.id,from:cut.from,span:long};
}
// Too low in the picture for a close shot of a face, which would cut off the hands and the thing.
const handwork=['pickup','putdown','give','open','write','stir','wipe','fix','tap'];
const closeUp=(scene,own,shot)=>shot==='close'&&(own?[own]:scene.actions).some(a=>handwork.includes(a.kind)&&[a.subject,a.with].includes(own?own.subject:scene.focus??scene.actors[0]?.id))?'tight':shot;
/** Everybody in one picture: what a pull back ends on, and where the focus goes from one to another. */
const everybody=scene=>({focus:undefined,shot:scene.shot==='wide'||!scene.shot?scene.shot:'medium'});
/** An action may bring its own camera and shot size, used while it runs and aimed at whoever does it. */
export function framing(scene,t){
 const moment=momentOf(scene,t);
 // In the storybook styles a zoom on somebody is the same slow move in as a camera that leans by itself.
 return moment.book&&moment.drift&&moment.camera==='zoom'&&moment.shot&&moment.shot!=='wide'?{...moment,camera:'static'}:moment;
}
function momentOf(scene,t){
 const own=scene.actions.filter(a=>(a.shot||a.camera&&!scene.refocus)&&t>=a.start&&t<a.start+a.duration).sort((a,b)=>a.start-b.start).at(-1);
 const first=scene.focus??scene.actors[0]?.id;
 // The picture has to stay for these two, so it does not cut to whoever speaks.
 if(!own&&(scene.refocus||scene.camera==='reveal'))return {...scene,...everybody(scene),from:0,span:scene.duration,first};
 if(!own)return {...scene,shot:closeUp(scene,null,scene.shot),from:0,span:scene.duration,...follow(scene,t)};
 const moment={...scene,shot:own.shot?closeUp(scene,own,own.shot):closeUp(scene,null,scene.shot),camera:own.camera??scene.camera,focus:own.shot&&own.shot!=='wide'?own.subject:scene.focus,from:own.start,span:own.duration,refocus:undefined};
 return own.camera==='reveal'?{...moment,...everybody(moment),first:own.subject}:moment;
}
/** How far a camera that pulls back has come (0 to 1): it rests on one person for a moment, then goes back quickly. */
export const pulled=(scene,t)=>ease((t-scene.from-Math.min(.6,.15*scene.span))/Math.min(1.3,.4*scene.span));
/** Feelings the camera goes towards by itself. */
const strong=['angry','cry','fear','surprised'];
/** How far a strong move in has come (0 to 1): asked for, or, in the storybook styles, towards somebody seen close who feels something strongly. Null when there is none. */
export function surge(scene,t){
 const from=scene.from??0,to=from+(scene.span??scene.duration),camera=scene.camera??'static';let start=from;
 if(camera!=='push'){
  if(!scene.book||!scene.auto||!['static','zoom'].includes(camera)||!scene.shot||scene.shot==='wide')return null;
  const id=scene.focus??(scene.actors.length===1?scene.actors[0].id:null),felt=scene.actions.find(a=>a.subject===id&&strong.includes(a.kind)&&(a.intensity??1)>=.5&&a.start<to-.6&&a.start+a.duration>from);
  if(!felt)return null;
  start=Math.max(from,felt.start);
 }
 return ease((t-start)/Math.min(2.5,to-start));
}
/** What is out of focus in the storybook styles, from 0 (sharp) to 1: `soft` is the place behind the people, `people` whoever is not looked at. Null when all of it is sharp. */
export function lensOf(scene,t){
 if(!scene.book)return null;
 if(scene.refocus){
  const {to,start}=scene.refocus,line=(scene.lines??[]).find(l=>l.id===to&&Math.abs(l.start-start)<1),k=ease((t-(line?.start??start))/.3);
  const from=scene.first!==to?scene.first:scene.actors.find(a=>a.id!==to)?.id;
  return {soft:.7,people:Object.fromEntries(scene.actors.map(a=>[a.id,a.id===to?1-k:a.id===from?k:1]))};
 }
 if(!scene.auto)return null;
 const single=scene.focus||scene.actors.length===1,depth={close:1,tight:.8,shoulder:.9,medium:single?.45:0}[scene.shot]??0,soft=scene.camera==='reveal'?1+(depth-1)*pulled(scene,t):depth;
 return soft>0?{soft,people:{}}:null;
}
const drifting=(scene,t)=>Math.max(0,Math.min(1,(t-scene.from)/scene.span));
/** How much nearer the camera has come: a slow lean, twice as quick in the storybook styles, and a strong one on a big feeling. */
export function pushIn(scene,t){
 const still=(scene.camera??'static')==='static',felt=surge(scene,t),[most,rate]=scene.book&&felt===null?[.16,.04]:[.14,.02];
 const lean=still&&scene.drift?1+Math.min(most,rate*scene.span)*drifting(scene,t):still&&scene.auto&&scene.span>=4?1+Math.min(.07,.012*scene.span)*drifting(scene,t):1;
 // A close face has less room around it.
 return lean*(1+(scene.shot==='close'?.15:.2)*(felt??0));
}
/** Which way the picture drifts: it changes from one cut to the next. */
const side=scene=>Math.round(scene.from*7+scene.duration*3)%2?1:-1;
export function cameraPose(full,t,width,height){
 const scene=framing(full,t);if(scene.camera!=='reveal')return poseOf(scene,t,width,height);
 const still={...scene,camera:'static',auto:false},a=poseOf({...still,shot:'close',focus:scene.first},t,width,height),b=poseOf(still,t,width,height),k=pulled(scene,t),zoom=a.zoom*(b.zoom/a.zoom)**k;
 return {x:a.x+(b.x-a.x)*k,y:a.y+(b.y-a.y)*k,zoom,visibleWidth:width/zoom,visibleHeight:height/zoom};
}
function poseOf(scene,t,width,height){
 const moved=ease((t-scene.from)/scene.span);
 // A camera left still leans in slowly on a longer moment.
 const push=pushIn(scene,t);
 // A medium shot with nobody singled out keeps the whole group in frame.
 const group=scene.shot==='medium'&&scene.actors.length>1&&![...scene.actors,...scene.objects??[]].some(a=>a.id===scene.focus);
 const target=scene.shot&&scene.shot!=='wide'&&!group?focused(scene,t):null;
 if(target){
  const {size,frame}=target,close=scene.shot==='close',tight=scene.shot==='tight'||scene.shot==='shoulder'&&Array.isArray(frame?.close),progress=moved,head=frame&&close?[target.head[0],target.head[1]+(frame.head-3.35)*size*(1-(target.lying??0))]:target.head;
  // Medium shows the whole figure; over-the-shoulder stays tighter.
  const medium=scene.shot==='medium',upright=medium&&width<height&&frame?.medium;
  let zoom=height/(size*(close?[frame?.close??3].flat().at(width<height?-1:0):medium?upright||5.6:tight?(frame?.tight??[4.7,4])[width<height?0:1]:4.2)),x=close?head[0]:target.x,y=close?head[1]:head[1]-(medium?size:.8*size);
  // Two or more standing together are one picture: a medium shot centres them, not whichever one has the focus.
  const xs=scene.actors.filter(q=>!q.riding).map(q=>actorPose(q,scene,t).x),lo=Math.min(...xs),hi=Math.max(...xs);
  if(medium&&!target.riding&&xs.length>1&&hi-lo<=4&&hi-lo+3.6*size<=width/zoom&&!scene.objects?.some(o=>o.id===scene.focus))x=(lo+hi)/2;
  // A wide prop must fit the frame's width too: in a portrait frame the height alone would crop it.
  if(target.half)zoom=Math.min(zoom,width/(target.half*2.4));
  // Somebody lying down takes the width of the picture.
  if(target.lying&&!close)zoom+=(Math.min(zoom,width/(5.8*size))-zoom)*target.lying;
  zoom*=push;
  // Hands at work bring what they work on into the picture.
  const work=scene.auto&&!close&&scene.actions.find(a=>a.subject===target.id&&scene.things?.[a.object]!==undefined&&t>=a.start&&t<a.start+a.duration);
  if(work){const p=(t-work.start)/work.duration,reach=scene.things[work.object]-x;x+=Math.max(-1.6,Math.min(1.6,reach))*.7*ease(p/.3)*ease((1-p)/.3);}
  // Two people who touch are one picture: both faces stay in it, whoever has the focus.
  const pairs=target.riding?[]:touching(scene,target.id,t),k=Math.max(0,...pairs.map(q=>q.k));
  if(k){
   const me=[...target.head,size],face=(id,at)=>{const a=scene.actors.find(o=>o.id===id),p=actorPose(a,scene,at),s=a.scale,[px,py]=a.head??[0,3.35];return [p.x+px*s*(p.face<0?-1:1),(a.y??0)+p.altitude+py*s,s];};
   // Where they stood a little earlier counts too, so the picture closes in more slowly than they step together.
   const spots=[me,...pairs.flatMap(q=>{const late=t>q.start?(q.start+t)/2:t;return [face(target.id,late),face(q.partner.id,t),face(q.partner.id,late)].map(f=>f.map((v,i)=>me[i]+(v-me[i])*q.k/k));})];
   const [x1,x2,y1,y2]=[Math.min(...spots.map(q=>q[0]-1.3*q[2])),Math.max(...spots.map(q=>q[0]+1.3*q[2])),Math.min(...spots.map(q=>q[1]-1.9*q[2])),Math.max(...spots.map(q=>q[1]+1.45*q[2]))],both=Math.min(zoom,width/(x2-x1),height/(y2-y1)),half=height/both/2;
   x+=((x1+x2)/2-x)*k;y+=(Math.max(y2-half,Math.min(y1+half,y))-y)*k;zoom*=(both/zoom)**k;
  }
  if(scene.camera==='zoom')zoom*=1+.1*progress;
  // It moves in up to its size, not past it, or the close shot after it would hardly be closer.
  if(upright)zoom/=pushIn(scene,scene.from+scene.span)*(scene.camera==='zoom'?1.1:1);
  if(scene.camera==='pan')x+=(progress-.5)*.6*size;
  if(scene.drift&&(scene.camera??'static')==='static')x+=side(scene)*(drifting(scene,t)-.5)*.3*size;
  return {x,y,zoom,visibleWidth:width/zoom,visibleHeight:height/zoom};
 }
 const b=sceneBounds(scene),center=(b.lo+b.hi)/2,span=Math.max(5.8,b.hi-b.lo);
 const aspect=width/height,viewHeight=Math.max(7.1,b.top+2.7,span/aspect),base=height/viewHeight;
 const current=[...scene.actors.filter(a=>!a.riding).map(a=>({...actorPose(a,scene,t),margin:1.55*a.scale+.28})),...(scene.objects??[]).map(o=>o.at(t))];
 const lo=current.length?Math.min(...current.map(a=>a.x-a.margin)):b.lo,hi=current.length?Math.max(...current.map(a=>a.x+a.margin)):b.hi;
 if(group){
  const size=Math.max(...scene.actors.map(a=>a.scale)),zoom=Math.min(height/(5.6*size),width/(hi-lo))*push,x=(lo+hi)/2+(scene.drift?side(scene)*(drifting(scene,t)-.5)*.35:0);
  // Tall painted pictures look a little higher, at the wall rather than the floor.
  return {x,y:(scene.drift&&width<height?3:2.35)*size,zoom,visibleWidth:width/zoom,visibleHeight:height/zoom};
 }
 let zoom=push===1?base:Math.min(base*push,width/Math.max(5.8,hi-lo)),x=center;
 if(scene.camera==='track'&&current.length)x=(lo+hi)/2;
 if(scene.camera==='pan')x=center+(moved-.5)*1.2;
 if(scene.camera==='zoom')zoom=Math.min(base*(1+.10*moved),width/Math.max(5.8,hi-lo),height/Math.max(7.1,b.top+2.7));
 // Clamp the moving camera so all current character silhouettes remain inside the viewport.
 if(scene.camera!=='static'){const half=width/(2*zoom);x=Math.max(hi-half,Math.min(lo+half,x));}
 const y=scene.drift&&width<height?Math.max(3,b.top/2):Math.max(1.4,b.top/2-.35);
 return {x,y,zoom,visibleWidth:width/zoom,visibleHeight:height/zoom};
}

import {actorPose,ease} from './motion.mjs';
/** Calculate safe bounds for all actor routes, not just the current root. A locked camera stays locked. */
export function sceneBounds(scene){
 let lo=Infinity,hi=-Infinity,top=0;
 for(const a of scene.actors.filter(a=>!a.riding)){const positions=[a.x,...scene.actions.filter(m=>m.subject===a.id&&['walk','run'].includes(m.kind)).map(m=>m.targetX)];
  const air=scene.actions.filter(m=>m.subject===a.id&&['fly','jump'].includes(m.kind));
  positions.push(...air.map(m=>m.targetX??a.x));
  for(const m of air)top=Math.max(top,(m.height??1)+2.5*a.scale);
  const margin=1.55*a.scale+.28;lo=Math.min(lo,...positions.map(x=>x-margin));hi=Math.max(hi,...positions.map(x=>x+margin));top=Math.max(top,4.5*a.scale+.4);}
 for(const o of scene.objects??[]){lo=Math.min(lo,o.lo);hi=Math.max(hi,o.hi);top=Math.max(top,o.top);}
 return Number.isFinite(lo)?{lo,hi,top}:{lo:-2.9,hi:2.9,top:4.9};
}
/** The framed character or object at this time: where it is and where its head is. */
function focused(scene,t){
 const object=scene.objects?.find(o=>o.id===scene.focus);
 if(object){const {x,margin}=object.at(t);return {x,top:object.top,head:[x,object.top*.7],size:Math.max(margin,object.top/3),half:margin}}
 const actor=scene.actors.find(a=>a.id===scene.focus)??scene.actors[0];if(!actor)return null;
 const pose=actorPose(actor,scene,t),[dx,dy]=actor.head??[0,3.35],s=actor.scale,lift=(actor.y??0)+pose.altitude;
 return {x:pose.x,head:[pose.x+dx*s*(pose.face<0?-1:1),lift+dy*s],size:s,top:lift+4.5*s};
}
/** An action may bring its own camera and shot size, used while it runs and aimed at whoever does it. */
export function framing(scene,t){
 const own=scene.actions.filter(a=>(a.shot||a.camera)&&t>=a.start&&t<a.start+a.duration).sort((a,b)=>a.start-b.start).at(-1);
 if(!own)return {...scene,from:0,span:scene.duration};
 return {...scene,shot:own.shot??scene.shot,camera:own.camera??scene.camera,focus:own.shot&&own.shot!=='wide'?own.subject:scene.focus,from:own.start,span:own.duration};
}
export function cameraPose(full,t,width,height){
 const scene=framing(full,t),moved=ease((t-scene.from)/scene.span);
 // A medium shot with nobody singled out keeps the whole group in frame.
 const group=scene.shot==='medium'&&scene.actors.length>1&&![...scene.actors,...scene.objects??[]].some(a=>a.id===scene.focus);
 const target=scene.shot&&scene.shot!=='wide'&&!group?focused(scene,t):null;
 if(target){
  const close=scene.shot==='close',{size,head}=target,progress=moved;
  // Medium shows the whole figure; over-the-shoulder stays tighter.
  const medium=scene.shot==='medium';
  let zoom=height/(size*(close?3:medium?5.6:4.2)),x=close?head[0]:target.x,y=close?head[1]:head[1]-(medium?size:.8*size);
  // Two or more standing together are one picture: a medium shot centres them, not whichever one has the focus.
  const xs=scene.actors.filter(q=>!q.riding).map(q=>actorPose(q,scene,t).x),lo=Math.min(...xs),hi=Math.max(...xs);
  if(medium&&xs.length>1&&hi-lo<=4&&hi-lo+3.6*size<=width/zoom&&!scene.objects?.some(o=>o.id===scene.focus))x=(lo+hi)/2;
  // A wide prop must fit the frame's width too: in a portrait frame the height alone would crop it.
  if(target.half)zoom=Math.min(zoom,width/(target.half*2.4));
  if(scene.camera==='zoom')zoom*=1+.1*progress;
  if(scene.camera==='pan')x+=(progress-.5)*.6*size;
  return {x,y,zoom,visibleWidth:width/zoom,visibleHeight:height/zoom};
 }
 const b=sceneBounds(scene),center=(b.lo+b.hi)/2,span=Math.max(5.8,b.hi-b.lo);
 const aspect=width/height,viewHeight=Math.max(7.1,b.top+2.7,span/aspect),base=height/viewHeight;
 const current=[...scene.actors.filter(a=>!a.riding).map(a=>({...actorPose(a,scene,t),margin:1.55*a.scale+.28})),...(scene.objects??[]).map(o=>o.at(t))];
 const lo=current.length?Math.min(...current.map(a=>a.x-a.margin)):b.lo,hi=current.length?Math.max(...current.map(a=>a.x+a.margin)):b.hi;
 if(group){
  const size=Math.max(...scene.actors.map(a=>a.scale)),zoom=Math.min(height/(5.6*size),width/(hi-lo)),x=(lo+hi)/2;
  return {x,y:2.35*size,zoom,visibleWidth:width/zoom,visibleHeight:height/zoom};
 }
 let zoom=base,x=center;
 if(scene.camera==='track'&&current.length)x=(lo+hi)/2;
 if(scene.camera==='pan')x=center+(moved-.5)*1.2;
 if(scene.camera==='zoom')zoom=Math.min(base*(1+.10*moved),width/Math.max(5.8,hi-lo),height/Math.max(7.1,b.top+2.7));
 // Clamp the moving camera so all current character silhouettes remain inside the viewport.
 if(scene.camera!=='static'){const half=width/(2*zoom);x=Math.max(hi-half,Math.min(lo+half,x));}
 const y=Math.max(1.4,b.top/2-.35);
 return {x,y,zoom,visibleWidth:width/zoom,visibleHeight:height/zoom};
}

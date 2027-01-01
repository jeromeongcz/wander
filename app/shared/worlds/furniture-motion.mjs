import {furnitureIn,furnitureCenter,furnitureLocal} from './furniture.mjs';
import {walkMap} from './walk.mjs';
import {localPoint} from './room-layout.mjs';
import {WORLD_SCALE} from '../stick3d/layout.mjs';
import {contactOnPlane} from './contact.mjs';

const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
const length=p=>p.slice(1).reduce((n,q,i)=>n+dist(p[i],q),0);
const frame=(spot,[x,z],Z)=>{
  const a=spot.turn??0,c=Math.cos(a),s=Math.sin(a),dx=x-spot.x,dz=z-spot.z;
  return [dx*c-dz*s,Z+dx*s+dz*c];
};
/** Resolve a straight, grounded push. Reject blocked sweeps before moving anything. */
export function planFurniture(world,spot,stage,anchors,positions,layout,stand){
  const moves=[],warnings=[],segments={};
  const actions=(stage.actions??[]).filter(a=>a.kind==='moveFurniture').sort((a,b)=>a.start-b.start);
  if(!actions.length)return {moves,warnings,segments};
  const pieces=furnitureIn(world),state={...positions},used=new Set();
  let map;
  for(const a of actions){
    const f=pieces.find(p=>p.id===a.worldTarget),dest=anchors.find(p=>p.id===a.targetAnchor);
    const fail=reason=>warnings.push(a.subject+': '+(f?.label??'Furniture')+' '+reason+'.');
    if(!f||f.houseId!==spot.houseId||f.room!==spot.room||!(dest?.kind==='floor'&&dest.id.startsWith(f.houseId+'/'+f.room+'/floor/')||dest?.kind==='furniture'&&dest.furnitureId===f.id)){fail('needs a piece and floor destination in the same room');continue;}
    if(moves.some(m=>a.start<m.end&&a.start+a.duration>m.start)){fail('needs a separate time slot');continue;}
    if(used.has(a.subject)||moves.some(m=>m.id===f.id)||stage.actions.some(q=>q.subject===a.subject&&q!==a&&['walk','run','sit','stand','pickup','putdown'].includes(q.kind))){fail('needs a separate shot for this move');continue;}
    const actor=layout.actors.find(p=>p.id===a.subject),house=world.items.find(h=>h.id===f.houseId);
    if(!actor||!house){fail('has no character or house');continue;}
    const from=state[f.id]?[state[f.id].x,state[f.id].z]:[f.x,f.z];
    const destWorld=localPoint(spot,dest.x,dest.z),to=furnitureLocal(house,...destWorld);
    const center=localPoint(house,...from),goal=localPoint(house,...to),distance=dist(center,goal);
    if(distance<.15){fail('is already at the destination');continue;}
    const dir=[(goal[0]-center[0])/distance,(goal[1]-center[1])/distance],turn=furnitureCenter(world,f,state).turn,
      right=[Math.cos(turn),-Math.sin(turn)],forward=[Math.sin(turn),Math.cos(turn)],
      dot=(u,v)=>u[0]*v[0]+u[1]*v[1],
      extent=Math.abs(dot(dir,right))*f.w/2+Math.abs(dot(dir,forward))*f.d/2;
    const sweep=walkMap(world,{furniturePositions:state,ignoreFurniture:f.id});
    let blocked=false;
    for(let n=0;n<=Math.ceil(distance/.08)&&!blocked;n++){
      const t=n/Math.ceil(distance/.08),cx=center[0]+(goal[0]-center[0])*t,cz=center[1]+(goal[1]-center[1])*t;
      for(let i=0;i<=Math.ceil(f.w/.12)&&!blocked;i++)for(let j=0;j<=Math.ceil(f.d/.12);j++){
        const u=(i/Math.ceil(f.w/.12)-.5)*f.w,v=(j/Math.ceil(f.d/.12)-.5)*f.d;
        if(sweep.blockedAt(cx+right[0]*u+forward[0]*v,cz+right[1]*u+forward[1]*v,.015)){blocked=true;break;}
      }
    }
    if(blocked){fail('has a blocked path');continue;}
    const gripDistance=extent+.29,behind=[center[0]-dir[0]*gripDistance,center[1]-dir[1]*gripDistance],
      end=[goal[0]-dir[0]*gripDistance,goal[1]-dir[1]*gripDistance];
    map=walkMap(world,{furniturePositions:state});
    const [sx,,sz]=stand({at:spot},[actor.x*WORLD_SCALE,0,layout.streetZ-actor.depth],layout.streetZ,actor.id);
    const start=localPoint(spot,sx,sz-layout.streetZ);
    if(map.blockedAt(...behind)||!sweep.clearSegment(behind,end)){fail('has no room for the pushing character');continue;}
    const near=map.nearest(...start);
    if(!near||dist(start,near)>.3){fail('has a blocked character starting position');continue;}
    const path=map.path(start,behind);
    if(!path||!map.clearSegment(path.at(-1),behind)){fail('has no reachable approach');continue;}
    if(dist(path.at(-1),behind)>1e-5)path.push(behind);
    const contact=a.start+a.duration*.4,finish=a.start+a.duration;
    if(length(path)>a.duration*.4*2.4+.12||distance>a.duration*.6*1.2+.08){fail('needs more time to approach and move');continue;}
    const move={id:f.id,subject:a.subject,from,to,start:a.start,contact,end:finish,center:frame(spot,center,layout.streetZ),
      goal:frame(spot,goal,layout.streetZ),direction:dir,extent,grip:f.grip};
    moves.push(move);used.add(a.subject);
    (segments[a.subject]??=[]).push({start:a.start,end:contact,points:path,object:f.id},
      {start:contact,end:finish,points:[behind,end],object:f.id});
    state[f.id]={x:to[0],z:to[1]};
  }
  return {moves,warnings,segments,positions:state};
}
/** Both hands follow the trailing face of the same moving piece. */
export function furnitureContacts(plan,spot,actors,camera,streetZ,time){
  const out={};
  for(const m of plan?.moves??[]){
    if(time<m.start||time>m.end)continue;
    const actor=actors.find(a=>a.id===m.subject);if(!actor)continue;
    const t=Math.max(0,Math.min(1,(time-m.contact)/(m.end-m.contact))),k=t,
      x=m.center[0]+(m.goal[0]-m.center[0])*k,z=m.center[1]+(m.goal[1]-m.center[1])*k,
      a=spot.turn??0,c=Math.cos(a),s=Math.sin(a),dx=m.direction[0]*c-m.direction[1]*s,dz=m.direction[0]*s+m.direction[1]*c,
      weight=Math.min(1,Math.max(0,(time-Math.max(m.start,m.contact-.3))/Math.min(.3,m.contact-m.start)),Math.max(0,(m.end-time)/.2));
    for(const side of [-1,1]){
      const p=contactOnPlane([x-dx*m.extent-dz*side*.13,.2+m.grip,z-dz*m.extent+dx*side*.13],actor,camera);
      if(p)(out[m.subject]??={})[side<0?'left':'right']={point:p,weight};
    }
  }
  return out;
}


/** Frame the person and the furniture from the side of the room so the
 * character does not hide the contact point. */
export function furnitureCamera(plan,spot,Z,aspect){
  if(!plan?.moves?.length||!spot?.front)return null;
  const points=Object.values(plan.segments).flatMap(parts=>parts.flatMap(p=>p.points.map(q=>frame(spot,q,Z))));
  if(!points.length)return null;
  const mid=(a,b)=>(Math.min(...a)+Math.max(...a))/2;
  const x=mid(points.map(p=>p[0])),z=mid(points.map(p=>p[1]));
  const sub=(a,b)=>a.map((v,i)=>v-b[i]),dot=(a,b)=>a.reduce((n,v,i)=>n+v*b[i],0),
    unit=a=>{const d=Math.hypot(...a)||1;return a.map(v=>v/d);},
    cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  let best=null;
  for(const side of [-1,1]){
    const position=[side*Math.max(.5,(spot.half??1.5)-.16),1.65,Z+spot.front-.06],target=[x,.95,z],
      forward=unit(sub(target,position)),right=unit(cross(forward,[0,1,0])),up=cross(right,forward);
    let half=.36;
    for(const [px,pz] of points)for(const y of [0,2.15])for(const dx of [-.32,.32]){
      const v=sub([px+dx,y,pz],position),depth=dot(v,forward);
      if(depth<=.1){half=Infinity;continue;}
      half=Math.max(half,Math.abs(dot(v,up))/depth,Math.abs(dot(v,right))/(depth*aspect));
    }
    const fov=2*Math.atan(half*1.12)*180/Math.PI;
    const score=fov;
    if(!best||score<best.score)best={position,target,fov:Math.min(105,fov),score};
  }
  if(!Number.isFinite(best?.score))return null;
  const {score,...camera}=best;return camera;
}

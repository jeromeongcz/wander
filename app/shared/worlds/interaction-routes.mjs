/** Walk to supplied portable objects before taking or placing them. */
import {walkMap} from './walk.mjs';
import {worldPersonScale} from './person-scale.mjs';
import {localPoint} from './room-layout.mjs';
import {WORLD_SCALE as S} from '../stick3d/layout.mjs';
import {alongRoute} from './navigation.mjs';
import {withinReach} from './collision.mjs';
import {smartPlan} from './smart-actions.mjs';

const maps=new WeakMap(),plans=new WeakMap();
const distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
const length=p=>p.slice(1).reduce((n,q,i)=>n+distance(p[i],q),0);
const frame=(spot,[x,z],streetZ)=>{
  const a=spot.turn??0,c=Math.cos(a),s=Math.sin(a),dx=x-spot.x,dz=z-spot.z;
  return [dx*c-dz*s,streetZ+dx*s+dz*c];
};
/** Only actors without authored locomotion receive automatic approach paths.
 * A path must fit the available time at walking speed. Failed interactions
 * remain on their surface and are reported to the caller. */
export function interactionRoutes(world,town,stage,layout,stand){
  const portable=portableRoutes(world,town,stage,layout,stand);
  const smart=smartPlan(world,town,stage,layout,stand);
  return {...portable,segments:{...portable.segments,...smart.segments},
    warnings:[...(portable.warnings??[]),...smart.warnings],smart};
}
function portableRoutes(world,town,stage,layout,stand){
  if(!world||!town?.at||!town.placement)return {segments:{},warnings:[],blocked:[]};
  let byTown=plans.get(stage);if(!byTown){byTown=new WeakMap();plans.set(stage,byTown);}
  if(byTown.has(town.placement))return byTown.get(town.placement);
  if(!(stage.actions??[]).some(a=>['pickup','putdown'].includes(a.kind)&&town.placement.bindings?.[a.object]))return {segments:{},warnings:[],blocked:[]};
  const positions=town.placement?.furniture?.initial??{};
  let map;
  if(Object.keys(positions).length)map=walkMap(world,{furniturePositions:positions});
  else {map=maps.get(world);if(!map){map=walkMap(world);maps.set(world,map);}}
  const segments={},warnings=[],blocked=[],last=new Map(),spot=town.at,Z=layout.streetZ;
  const ordered=[...(stage.actions??[])].sort((a,b)=>a.start-b.start);
  for(const a of ordered){
    if(!['pickup','putdown'].includes(a.kind))continue;
    const source=town.placement.bindings?.[a.object];
    if(!source)continue;
    const target=a.kind==='pickup'?source:town.placement.destinations?.[a.object];
    if(!target)continue;
    const actor=layout.actors.find(q=>q.id===a.subject);
    const fail=reason=>{warnings.push(a.subject+': '+target.label+' '+reason+'.');blocked.push(a.object);};
    if(!actor){fail('has no character');continue;}
    if(ordered.some(q=>q.subject===a.subject&&['walk','run','path','sit','stand'].includes(q.kind))){
      fail('needs a verified approach without overlapping movement');continue;
    }
    const toWorld=([x,z])=>localPoint(spot,x,z-Z);
    let previous=last.get(a.subject);
    if(!previous){
      const [x,,z]=stand(town,[actor.x*S,0,Z-actor.depth],Z,actor.id);
      const initial=toWorld([x,z]),open=map.nearest(...initial);
      if(!open){fail('has no walkable starting point');continue;}
      previous={at:open,time:0};
    }
    const goal=toWorld([target.x,Z+target.z]);
    let best=null;const candidates=[];
    for(const radius of [.3,.38,.46,.55,.64,.73,.82,.9,1])for(let i=0;i<16;i++){
      const angle=i*Math.PI/8,local=[target.x+Math.cos(angle)*radius,Z+target.z+Math.sin(angle)*radius];
      // Room walls and furniture in the walk map determine the usable space.
      // The shot's half-width is only a framing hint, not a physical wall.
      if(!spot.room&&spot.half&&Math.abs(local[0])>spot.half-.45)continue;
      const candidate=toWorld(local);
      if(target.approach){
        const [gx,gz]=target.approach,dx=gx-goal[0],dz=gz-goal[1];
        if((candidate[0]-goal[0])*dx+(candidate[1]-goal[1])*dz<.3*Math.hypot(dx,dz))continue;
      }
      if(map.blockedAt(...candidate))continue;
      const floor=map.height(...candidate),scale=worldPersonScale(stage.actors?.find(q=>q.id===a.subject));
      if(!withinReach([candidate[0],floor,candidate[1]],[goal[0],(spot.y??0)+target.y+.04,goal[1]],scale))continue;
      const frontPenalty=Math.max(0,local[1]-(Z+.55))*12;
      candidates.push({at:candidate,score:distance(previous.at,candidate)+Math.abs(radius-.52)*.6+frontPenalty});
    }
    for(const candidate of candidates.sort((a,b)=>a.score-b.score).slice(0,24)){
      const path=map.path(previous.at,candidate.at);
      if(!path)continue;
      const tail=path.at(-1);
      if(!map.clearSegment(tail,candidate.at))continue;
      if(distance(tail,candidate.at)>1e-6)path.push(candidate.at);
      const cost=length(path)+candidate.score-distance(previous.at,candidate.at)
        +Math.max(0,...path.map(q=>frame(spot,q,Z)[1]-(Z+.65)))*10;
      if(!best||cost<best.cost)best={path,cost,at:candidate.at};
    }
    if(!best){fail('has no reachable approach');continue;}
    const contact=a.start+a.duration*(a.kind==='pickup'?.46:.52);
    // Leave time for the arm to reach after walking.
    const end=Math.max(previous.time,contact-.22),available=end-previous.time;
    if(length(best.path)>available*2.4+.12){fail('needs more time to walk into reach');continue;}
    (segments[a.subject]??=[]).push({start:previous.time,end,contact,object:a.object,points:best.path});
    last.set(a.subject,{at:best.at,time:contact});
  }
  // A failed interaction must not leave a partial route moving the actor
  // toward an object that stays on its surface.
  for(const [id,parts] of Object.entries(segments))if(parts.some(p=>blocked.includes(p.object))){
    for(const p of parts)if(!blocked.includes(p.object))blocked.push(p.object);
    delete segments[id];
  }
  const result={segments,warnings,blocked};byTown.set(town.placement,result);return result;
}
/** Keep the actor at the last approached surface until the next interaction. */
export function interactionActors(actors,plan,spot,streetZ,time){
  return actors.map(a=>{
    const parts=plan.segments[a.id];if(!parts?.length)return a;
    let at=null;
    for(const part of parts){
      if(time<part.start)break;
      const p=part.end>part.start?(time-part.start)/(part.end-part.start):1;
      at=alongRoute(part.points,p);
      if(time<part.end)break;
    }
    return at?{...a,worldPosition:frame(spot,at,streetZ)}:a;
  });
}

/** Supply walking poses while the route supplies the exact position in the room. */
export function interactionWalks(plan,spot,streetZ){
  return Object.entries(plan.segments).flatMap(([subject,parts])=>parts.flatMap(part=>{
    if(length(part.points)<.08||part.end<=part.start)return [];
    const first=frame(spot,part.points[0],streetZ),last=frame(spot,part.points.at(-1),streetZ);
    return [{subject,kind:'walk',start:part.start,duration:part.end-part.start,
      targetX:Math.max(-12,Math.min(12,(last[0]-first[0])/S||Math.sign(last[1]-first[1])*.8))}];
  }));
}

/** Frame the whole interaction from one camera position, keeping the actor
 * visible as they approach and carry. The lens is fixed for the shot. */
export function interactionCamera(plan,spot,streetZ,aspect){
  if(!spot?.front)return null;
  const points=Object.values(plan.segments).flatMap(parts=>parts.flatMap(p=>p.points.map(q=>frame(spot,q,streetZ))));
  if(!points.length)return null;
  const xs=points.map(p=>p[0]),zs=points.map(p=>p[1]),
    mid=(v)=>(Math.min(...v)+Math.max(...v))/2,
    x=mid(xs),z=mid(zs),firstPart=Object.values(plan.segments)[0][0],
    first=frame(spot,firstPart.points.at(-1),streetZ),
    position=[first[0],1.75,streetZ+spot.front-.06],target=[x,1.0,z];
  const sub=(a,b)=>a.map((v,i)=>v-b[i]),dot=(a,b)=>a.reduce((n,v,i)=>n+v*b[i],0),
    unit=a=>{const d=Math.hypot(...a)||1;return a.map(v=>v/d);},
    cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],
    forward=unit(sub(target,position)),right=unit(cross(forward,[0,1,0])),up=cross(right,forward);
  let half=.35;
  for(const [px,pz] of points)for(const y of [0,2.15])for(const dx of [-.32,.32]){
    const v=sub([px+dx,y,pz],position),depth=dot(v,forward);
    if(depth>0)half=Math.max(half,Math.abs(dot(v,up))/depth,Math.abs(dot(v,right))/(depth*aspect));
  }
  return {position,target,fov:Math.min(105,2*Math.atan(half*1.25)*180/Math.PI)};
}

import {outdoorFeatures} from './outdoor.mjs';
import {smartObjects} from './smart-objects.mjs';
import {furnitureIn} from './furniture.mjs';
import {walkMap} from './walk.mjs';
import {placesIn} from './spots.mjs';
import {localPoint,KITCHEN_CHAIR_X} from './room-layout.mjs';
import {WORLD_SCALE} from '../stick3d/layout.mjs';
import {rootFraction,ease} from '../stick/motion.mjs';

const targetsCache=new WeakMap(),routesCache=new WeakMap(),maps=new WeakMap();
const C=4.4, x1=-6.2, x0=-9.5, living=(x1-2.7)/2;
/** Named destinations use the same local coordinates as the house geometry. */
export function navigationTargets(world,places){
  if(!world)return [];
  if(targetsCache.has(world))return targetsCache.get(world);
  const out=[];
  for(const house of world.items.filter(i=>i.type==='house'&&(i.rooms||i.story)&&i.id)){
    const label=house.address??house.label??house.id;
    const add=(id,name,kind,x,z,ax=x,az=z)=>{
      const [px,pz]=localPoint(house,x,z),[qx,qz]=localPoint(house,ax,az);
      out.push({id:house.id+'/'+id,label:label+' · '+name,kind,x:px,z:pz,approach:[qx,qz]});
    };
    add('door/kitchen','Kitchen door','door',1.45,C/2-.45);
    add('door/living','Living room door','door',(x1-2.7)/2+.85,C/2-.45);
    add('door/front-outside','Front doorstep','spot',1.45,C/2+.9);
    add('door/living-outside','Living room doorstep','spot',(x1-2.7)/2+.85,C/2+.9);
    add('spot/kitchen','Kitchen standing spot','spot',1,.75);
    add('spot/living','Living room standing spot','spot',living+.8,.9);
    add('spot/bedroom','Bedroom standing spot','spot',(x0+x1)/2+.7,1.45);
    add('seat/kitchen-chair','Kitchen chair','seat',KITCHEN_CHAIR_X,1.25,KITCHEN_CHAIR_X+.8,1.35);
    add('seat/living-sofa','Living room sofa','seat',living-.1,-C/2+.6,living-.1,-.85);
    add('seat/living-armchair','Living room armchair','seat',x1+.55,.25,x1+1.15,.9);
    add('seat/bedroom-bed','Bedroom bed','seat',(x0+x1)/2-.35,-C/2+1.3,(x0+x1)/2+.7,1.45);
    for(const room of ['kitchen','living','bedroom'])for(const t of smartObjects(world,{houseId:house.id,room})){
      out.push({id:t.id,label:label+' · '+t.label,kind:'smart',x:t.face[0],z:t.face[1],approach:t.stand});
    }
  }
  for(const house of world.items.filter(i=>i.type==='house'&&!i.rooms&&!i.story&&i.id)){
    const [x,z]=localPoint(house,-(house.w??4)/4,(house.d??3.4)/2+.8);
    out.push({id:house.id+'/door/front',label:(house.address??house.label??house.id)+' · Front door',kind:'door',x,z,approach:[x,z]});
  }
  for(const f of outdoorFeatures(world).filter(f=>f.kind==='seat'))out.push({...f,approach:f.approach});
  for(const p of places??placesIn(world))if(!p.room)out.push({id:'place:'+encodeURIComponent(p.key),label:p.label,kind:'place',x:p.x,z:p.z,approach:[p.x,p.z]});
  targetsCache.set(world,out);
  return out;
}
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
const worldToFrame=(spot,[x,z],streetZ)=>{
  const a=spot.turn??0,c=Math.cos(a),s=Math.sin(a),dx=x-spot.x,dz=z-spot.z;
  return [dx*c-dz*s,streetZ+dx*s+dz*c];
};
const segmentDistance=(p,a,b)=>{
  const dx=b[0]-a[0],dz=b[1]-a[1],k=clamp(((p[0]-a[0])*dx+(p[1]-a[1])*dz)/(dx*dx+dz*dz||1),0,1);
  return Math.hypot(p[0]-a[0]-k*dx,p[1]-a[1]-k*dz);
};
/** Try a short detour around people standing in the way. Moving crossings
 * are checked separately by the scene collision validator. */
export function pathAroundPeople(map,from,to,people){
  const length=p=>p.slice(1).reduce((n,q,i)=>n+Math.hypot(q[0]-p[i][0],q[1]-p[i][1]),0);
  const clear=p=>p.slice(1).every((q,i)=>people.every(person=>segmentDistance(person,p[i],q)>=.55));
  let path=map.path(from,to);
  if(!path||clear(path))return path;
  let best=null;
  for(const person of people)for(const r of [.8,1.1,1.5])for(let i=0;i<16;i++){
    const p=[person[0]+r*Math.cos(i*Math.PI/8),person[1]+r*Math.sin(i*Math.PI/8)];
    if(map.blockedAt(...p))continue;
    const a=map.path(from,p),b=map.path(p,to);
    if(!a||!b)continue;
    const candidate=[...a,...b.slice(1)];
    if(clear(candidate)&&(!best||length(candidate)<length(best)))best=candidate;
  }
  return best;
}
/** Resolve authored targets on the same walk map used by the world viewer.
 * The stand callback converts the existing stage position into the shot frame. */
export function worldRoutes(world,town,stage,layout,stand){
  if(!world||!town?.at||(!stage?.actions?.some(a=>a.worldTarget||['walk','run'].includes(a.kind))&&!stage?.actors?.some(a=>a.worldStart)&&!town.placement?.motionStarts))return {routes:{},warnings:[]};
  let cache=routesCache.get(world);if(!cache){cache=new WeakMap();routesCache.set(world,cache);}
  let bySpot=cache.get(stage);if(!bySpot){bySpot=new Map();cache.set(stage,bySpot);}
  const key=town.at.key+'|'+layout.streetZ+'|'+JSON.stringify([town.placement?.furniture?.initial??{},town.placement?.motionStarts??{},town.placement?.motionSeats??{}]);
  if(bySpot.has(key))return bySpot.get(key);
  const targets=new Map(navigationTargets(world,town.places).map(t=>[t.id,t]));
  const positions=town.placement?.furniture?.initial??{};
  for(const t of smartObjects(world,town.at,positions))
    targets.set(t.id,{id:t.id,label:t.label,kind:'smart',x:t.face[0],z:t.face[1],approach:t.stand});
  let map;
  if(Object.keys(positions).length)map=walkMap(world,{furniturePositions:positions});
  else {map=maps.get(world);if(!map){map=walkMap(world);maps.set(world,map);}}
  const routes={},warnings=[],last=new Map(),starts={},seated=new Set(Object.keys(town.placement?.motionSeats??{}));
  const toWorld=([x,z])=>localPoint(town.at,x,z-layout.streetZ);
  for(const actor of stage.actors??[]){
    const explicit=actor.worldStart&&targets.get(actor.worldStart);
    const carried=town.placement?.motionStarts?.[actor.id];
    if(actor.worldStart&&!explicit){warnings.push(actor.id+': the standing spot is missing.');continue;}
    const p=explicit?[explicit.approach[0],explicit.approach[1]]:carried;
    if(!p)continue;
    if(map.blockedAt(...p)&&!(carried&&town.placement?.motionSeats?.[actor.id])){warnings.push(actor.id+': the standing spot is blocked.');continue;}
    starts[actor.id]=worldToFrame(town.at,p,layout.streetZ);last.set(actor.id,p);
  }
  for(const a of [...stage.actions].sort((p,q)=>p.start-q.start)){
    if((!a.worldTarget&&!['walk','run'].includes(a.kind))||!['walk','run','sit','stand'].includes(a.kind))continue;
    const actor=layout.actors.find(p=>p.id===a.subject);
    let target=targets.get(a.worldTarget);
    if(!a.worldTarget&&actor&&Number.isFinite(a.targetX)){
      const [x,z]=toWorld([a.targetX*WORLD_SCALE,layout.streetZ-(a.targetDepth??actor.depth)]);
      if(map.blockedAt(x,z)){warnings.push(a.subject+': the free destination is blocked.');continue;}
      target={kind:'spot',label:a.subject+' free spot',x,z,approach:[x,z]};
    }
    const person=a.worldTarget?.startsWith('person:')?layout.actors.find(p=>p.id===a.worldTarget.slice(7)&&p.id!==a.subject):null;
    if(person&&['walk','run'].includes(a.kind)){
      const pose=routedActors([{id:person.id}],stage,{routes,starts},a.start)[0].worldPosition;
      const initial=stand(town,[person.x*WORLD_SCALE,0,layout.streetZ-person.depth],layout.streetZ,person.id);
      const [x,z]=pose?toWorld(pose):toWorld([initial[0],initial[2]]);
      target={kind:'person',label:person.id,x,z,approach:[x,z]};
    }
    if(target?.kind==='seat'){
      const f=furnitureIn(world).find(f=>f.houseId+'/'+({chair:'seat/kitchen-chair',sofa:'seat/living-sofa',armchair:'seat/living-armchair'}[f.kind]??'')===target.id);
      const p=f&&positions[f.id],h=f&&world.items.find(i=>i.id===f.houseId);
      if(p&&h){
        const old=localPoint(h,f.x,f.z),next=localPoint(h,p.x,p.z),dx=next[0]-old[0],dz=next[1]-old[1];
        target={...target,x:target.x+dx,z:target.z+dz,approach:[target.approach[0]+dx,target.approach[1]+dz]};
      }
    }
    if(!actor||!target||(['sit','stand'].includes(a.kind)&&target.kind!=='seat')){
      warnings.push(a.subject+': the world target is missing or incompatible.');continue;
    }
    const initial=stand(town,[actor.x*WORLD_SCALE,0,layout.streetZ-actor.depth],layout.streetZ,actor.id);
    starts[actor.id]??=[initial[0],initial[2]];
    const from=last.get(actor.id)??toWorld([initial[0],initial[2]]),near=map.nearest(...target.approach);
    if(a.kind==='sit'||a.kind==='stand'){
      if(!near||Math.hypot(near[0]-target.approach[0],near[1]-target.approach[1])>.8){
        warnings.push(target.label+': no reachable seat approach.');continue;
      }
      if(a.kind==='sit'&&Math.hypot(from[0]-near[0],from[1]-near[1])>1){
        warnings.push(a.subject+': walk to '+target.label+' before sitting.');continue;
      }
      const end=a.kind==='sit'?[target.x,target.z]:near;
      routes[stage.actions.indexOf(a)]={kind:a.kind,start:a.start,duration:a.duration,
        from:worldToFrame(town.at,from,layout.streetZ),end:worldToFrame(town.at,end,layout.streetZ)};
      if(a.kind==='sit')seated.add(actor.id);else seated.delete(actor.id);
      last.set(actor.id,end);continue;
    }
    if(seated.has(actor.id)){warnings.push(a.subject+': stand before walking.');continue;}
    if(target.kind==='person'){
      const candidates=[];
      const seatRoute=[...stage.actions.entries()].filter(([i,q])=>q.subject===person.id&&q.start<=a.start&&routes[i])
        .sort((p,q)=>p[1].start-q[1].start).at(-1);
      const seat=seatRoute&&routes[seatRoute[0]].kind==='sit'?routes[seatRoute[0]]:null;
      const nextWalk=(stage.actions??[]).find(q=>q.subject===person.id&&q.start>a.start&&['walk','run'].includes(q.kind));
      const nextTarget=nextWalk&&targets.get(nextWalk.worldTarget);
      const departure=seat&&nextTarget?map.path(toWorld(seat.from),nextTarget.approach):null;
      const distanceToSegment=(p,a,b)=>{
        const dx=b[0]-a[0],dz=b[1]-a[1],k=clamp(((p[0]-a[0])*dx+(p[1]-a[1])*dz)/(dx*dx+dz*dz||1),0,1);
        return Math.hypot(p[0]-a[0]-k*dx,p[1]-a[1]-k*dz);
      };
      for(const radius of [.75,.9,1.05,1.2])for(let i=0;i<16;i++){
        const angle=i*Math.PI/8,p=[target.x+Math.cos(angle)*radius,target.z+Math.sin(angle)*radius];
        if(map.blockedAt(...p))continue;
        // Leave the seated person's path from the seat to the floor clear.
        if(seat&&distanceToSegment(worldToFrame(town.at,p,layout.streetZ),seat.from,seat.end)<.65)continue;
        if(departure&&departure.slice(1).some((q,j)=>segmentDistance(p,departure[j],q)<.7))continue;
        const route=map.path(from,p);
        if(route)candidates.push({p,length:route.slice(1).reduce((n,q,j)=>n+Math.hypot(q[0]-route[j][0],q[1]-route[j][1]),0)+(radius-.75)*2});
      }
      const best=candidates.sort((p,q)=>p.length-q.length)[0];
      if(!best){warnings.push(a.subject+': cannot approach '+person.id+'.');continue;}
      target={...target,approach:best.p};
    }
    const approach=target.kind==='person'?target.approach:near;
    if(!approach||Math.hypot(approach[0]-target.approach[0],approach[1]-target.approach[1])>.8){
      warnings.push(target.label+': no reachable approach.');continue;
    }
    const start=map.nearest(...from);
    if(!start||Math.hypot(start[0]-from[0],start[1]-from[1])>.8){
      warnings.push(a.subject+': the starting position is blocked.');continue;
    }
    const people=(stage.actors??[]).filter(p=>p.id!==actor.id).map(p=>{
      const pose=routedActors([{id:p.id}],stage,{routes,starts},a.start)[0].worldPosition;
      const initial=stand(town,[p.x*WORLD_SCALE,0,layout.streetZ-(layout.actors.find(q=>q.id===p.id)?.depth??0)],layout.streetZ,p.id);
      return toWorld(pose??[initial[0],initial[2]]);
    });
    const path=pathAroundPeople(map,from,approach,people);
    if(!path){warnings.push(target.label+': no walkable route around the other characters.');continue;}
    if(!map.clearSegment(from,path[0])){
      warnings.push(a.subject+': the starting position is blocked.');continue;
    }
    if(Math.hypot(from[0]-path[0][0],from[1]-path[0][1])>1e-6)path.unshift(from);
    const points=path.map(p=>worldToFrame(town.at,p,layout.streetZ));
    const length=points.slice(1).reduce((n,p,i)=>n+Math.hypot(p[0]-points[i][0],p[1]-points[i][1]),0);
    if(length>a.duration*(a.kind==='run'?4.8:2.6)+.15){
      warnings.push(a.subject+': '+target.label+' needs more travel time.');continue;
    }
    const travelDuration=Math.min(a.duration,Math.max(.01,length/(a.kind==='run'?4.8:2.6)));
    routes[stage.actions.indexOf(a)]={kind:a.kind,start:a.start,duration:travelDuration,points,
      ...(['person','seat','smart'].includes(target.kind)?{faceAt:worldToFrame(town.at,[target.x,target.z],layout.streetZ)}:{})};
    last.set(actor.id,approach);
  }
  const result={routes,warnings,starts};bySpot.set(key,result);return result;
}
/** Position along the route by distance, preserving the authored action times. */
export function alongRoute(points,t){
  if(!points?.length)return null;
  const lengths=points.slice(1).map((p,i)=>Math.hypot(p[0]-points[i][0],p[1]-points[i][1]));
  let left=clamp(t,0,1)*lengths.reduce((a,b)=>a+b,0);
  for(let i=0;i<lengths.length;i++){
    if(left<=lengths[i]&&lengths[i]>0){const k=left/lengths[i];return points[i].map((v,j)=>v+(points[i+1][j]-v)*k);}
    left-=lengths[i];
  }
  return points.at(-1);
}

/** Apply resolved paths to the same actor positions used by preview and export. */
export function routedActors(actors,stage,plan,time){
  return actors.map(actor=>{
    let at=plan.starts?.[actor.id]??null;
    for(const [i,action] of [...(stage.actions??[]).entries()].sort((a,b)=>a[1].start-b[1].start)){
      const route=plan.routes[i];
      if(action.subject!==actor.id||!route||time<route.start)continue;
      if(route.kind==='sit'||route.kind==='stand'){
        const from=at??route.from,k=ease((time-route.start)/route.duration);
        at=from.map((v,j)=>v+(route.end[j]-v)*k);
      }else at=alongRoute(route.points,rootFraction((time-route.start)/route.duration));
    }
    return at?{...actor,worldPosition:at}:actor;
  });
}

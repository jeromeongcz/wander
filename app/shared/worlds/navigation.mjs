import {outdoorFeatures} from './outdoor.mjs';
import {furnitureIn} from './furniture.mjs';
import {walkMap} from './walk.mjs';
import {placesIn} from './spots.mjs';
import {localPoint} from './room-layout.mjs';
import {WORLD_SCALE} from '../stick3d/layout.mjs';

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
    add('seat/kitchen-chair','Kitchen chair','seat',-1.95,1.25,-1.15,1.35);
    add('seat/living-sofa','Living room sofa','seat',living-.1,-C/2+.6,living-.1,-.85);
    add('seat/living-armchair','Living room armchair','seat',x1+.55,.25,x1+1.15,.9);
    add('seat/bedroom-bed','Bedroom bed','seat',(x0+x1)/2-.35,-C/2+1.3,(x0+x1)/2+.7,1.45);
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
/** Resolve authored targets on the same walk map used by the world viewer.
 * The stand callback converts the existing stage position into the shot frame. */
export function worldRoutes(world,town,stage,layout,stand){
  if(!world||!town?.at||!stage?.actions?.some(a=>a.worldTarget))return {routes:{},warnings:[]};
  let cache=routesCache.get(world);if(!cache){cache=new WeakMap();routesCache.set(world,cache);}
  let bySpot=cache.get(stage);if(!bySpot){bySpot=new Map();cache.set(stage,bySpot);}
  const key=town.at.key+'|'+layout.streetZ+'|'+JSON.stringify(town.placement?.furniture?.initial??{});
  if(bySpot.has(key))return bySpot.get(key);
  const targets=new Map(navigationTargets(world,town.places).map(t=>[t.id,t]));
  const positions=town.placement?.furniture?.initial??{};
  let map;
  if(Object.keys(positions).length)map=walkMap(world,{furniturePositions:positions});
  else {map=maps.get(world);if(!map){map=walkMap(world);maps.set(world,map);}}
  const routes={},warnings=[],last=new Map(),starts={};
  const toWorld=([x,z])=>localPoint(town.at,x,z-layout.streetZ);
  for(const a of [...stage.actions].sort((p,q)=>p.start-q.start)){
    if(!a.worldTarget||!['walk','run','sit','stand'].includes(a.kind))continue;
    const actor=layout.actors.find(p=>p.id===a.subject);
    let target=targets.get(a.worldTarget);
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
      last.set(actor.id,end);continue;
    }
    if(!near||Math.hypot(near[0]-target.approach[0],near[1]-target.approach[1])>.8){
      warnings.push(target.label+': no reachable approach.');continue;
    }
    const start=map.nearest(...from);
    if(!start||Math.hypot(start[0]-from[0],start[1]-from[1])>.8){
      warnings.push(a.subject+': the starting position is blocked.');continue;
    }
    const path=map.path(from,near);
    if(!path){warnings.push(target.label+': no walkable route.');continue;}
    const points=path.map(p=>worldToFrame(town.at,p,layout.streetZ));
    const length=points.slice(1).reduce((n,p,i)=>n+Math.hypot(p[0]-points[i][0],p[1]-points[i][1]),0);
    if(length>a.duration*(a.kind==='run'?4.8:2.6)+.15){
      warnings.push(a.subject+': '+target.label+' needs more travel time.');continue;
    }
    routes[stage.actions.indexOf(a)]={kind:a.kind,start:a.start,duration:a.duration,points};
    last.set(actor.id,near);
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
        const from=at??route.from,k=clamp((time-route.start)/route.duration,0,1);
        at=from.map((v,j)=>v+(route.end[j]-v)*k);
      }else at=alongRoute(route.points,(time-route.start)/route.duration);
    }
    return at?{...actor,worldPosition:at}:actor;
  });
}

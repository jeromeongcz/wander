import {solidVolumes} from './walk.mjs';
import {localPoint} from './room-layout.mjs';
import {worldDoors} from './doors.mjs';
import {alongRoute,routedActors} from './navigation.mjs';
import {worldPersonScale} from './person-scale.mjs';
import {worldCameraKinds} from './camera-kinds.mjs';
import {rootFraction} from '../stick/motion.mjs';
import {WORLD_SCALE} from '../stick3d/layout.mjs';
import {furnitureIn} from './furniture.mjs';

const clamp=x=>Math.max(0,Math.min(1,x)),ease=x=>{const k=clamp(x);return k*k*(3-2*k);};
const norm=([x,z])=>{const n=Math.hypot(x,z)||1;return [x/n,z/n];};
const dist=(a,b)=>Math.hypot(...a.map((v,i)=>v-b[i]));
const mix=(a,b,k)=>a.map((v,i)=>v+(b[i]-v)*k);
/** Signed side of the line between two people, in the shot frame. */
export function cameraAxis(actors,position,pair){
  const [a,b]=pair.map(id=>actors.find(q=>q.id===id));
  if(!a||!b)return 0;
  const cross=(b.x-a.x)*(position[2]-a.z)-(b.z-a.z)*(position[0]-a.x);
  return Math.abs(cross)<1e-5?0:Math.sign(cross);
}
export function axisAt(actors,position){
  if(actors.length<2)return null;
  const pair=actors.map(a=>a.id).sort().slice(0,2),side=cameraAxis(actors,position,pair);
  return side?{pair,side}:null;
}
const volumes=new WeakMap();
const furnitureVolumes=new WeakMap();
const doors=new WeakMap();
const plans=new WeakMap();
const solids=(world,furniture)=>{
  if(furniture&&Object.keys(furniture.initial??{}).length+(furniture.moves?.length??0)>0){
    let cache=furnitureVolumes.get(world);if(!cache){cache=new WeakMap();furnitureVolumes.set(world,cache);}
    if(!cache.has(furniture)){
      const boxes=solidVolumes(world,{furniturePositions:furniture.initial}),pieces=furnitureIn(world);
      for(const move of furniture.moves??[]){
        const f=pieces.find(p=>p.id===move.id),house=f&&world.items.find(h=>h.id===f.houseId);
        if(!f||!house)continue;
        const a=localPoint(house,...move.from),b=localPoint(house,...move.to),turn=(house.turn??0)+f.turn,
          dx=b[0]-a[0],dz=b[1]-a[1],c=Math.cos(turn),s=Math.sin(turn);
        const box=boxes.find(v=>v.id===f.id);
        if(box)Object.assign(box,{x:(a[0]+b[0])/2,z:(a[1]+b[1])/2,turn,
          w:f.w+Math.abs(dx*c-dz*s),d:f.d+Math.abs(dx*s+dz*c)});
      }
      cache.set(furniture,boxes);
    }
    return cache.get(furniture);
  }
  if(!volumes.has(world))volumes.set(world,solidVolumes(world));return volumes.get(world);
};
const toFrame=(spot,[x,z],Z)=>{
  const c=Math.cos(spot.turn??0),s=Math.sin(spot.turn??0),dx=x-spot.x,dz=z-spot.z;
  return [dx*c-dz*s,Z+dx*s+dz*c];
};
/** Test the camera body and sight line against the same oriented volumes used
 * for world navigation. The final part of a sight line may meet its subject. */
export function cameraClear(world,spot,Z,position,target,furniture){
  const toWorld=([x,y,z])=>{const [wx,wz]=localPoint(spot,x,z-Z);return [wx,y+(spot.y??0),wz];};
  const a=toWorld(position),b=toWorld(target),boxes=solids(world,furniture);
  const blocked=([x,y,z],r)=>boxes.some(v=>{
    if(y+r<v.bottom||y-r>v.top)return false;
    const c=Math.cos(v.turn??0),s=Math.sin(v.turn??0),dx=x-v.x,dz=z-v.z;
    return Math.abs(dx*c-dz*s)<v.w/2+r&&Math.abs(dx*s+dz*c)<v.d/2+r;
  });
  if(a[1]<.15||blocked(a,.12))return false;
  const length=dist(a,b),steps=Math.max(1,Math.ceil(length/.10));
  for(let i=1;i<=steps;i++){
    const k=i/steps;if((1-k)*length<.22)break;
    if(blocked(mix(a,b,k),.025))return false;
  }
  return true;
}
/** Resolve presets through the existing perspective camera. Candidate paths
 * are checked as a whole so seeking never changes the chosen side. */
export function worldCamera({world,spot,Z,stage,actors,routes={},movement={},time,seconds,base,axis,furniture,bodies}){
  const spec=stage.worldCamera;
  if(!spec||!world||!spot||!worldCameraKinds.includes(spec.kind))return {camera:base,warnings:[]};
  const fail=reason=>({camera:base,warnings:['World camera: '+reason+' Using the shot camera.']});
  const who=actors.find(a=>a.id===stage.focus)??actors[0];
  const scale=id=>worldPersonScale(stage.actors.find(a=>a.id===id))/.76;
  const height=id=>{const b=bodies?.get(id);return b?b.body.head*b.scale*WORLD_SCALE:1.42*scale(id);};
  const eye=a=>height(a.id)+.20*scale(a.id),face=a=>[a.x,height(a.id),a.z];
  if(spec.target&&!doors.has(world))doors.set(world,worldDoors(world));
  const door=spec.target&&doors.get(world).find(d=>d.id===spec.target);
  const doorAt=door&&toFrame(spot,door.at,Z);
  const other=actors.find(a=>a.id===spec.target);
  if(!who)return fail('a character is needed.');
  const subject=face(who),aim=other?face(other):doorAt?[doorAt[0],1.45,doorAt[1]]:null;
  const valid=(p,t,people=actors)=>(!axis||cameraAxis(people,p,axis.pair)*axis.side>=0)&&cameraClear(world,spot,Z,p,t,furniture);
  const memo=(key,build)=>{
    let byStage=plans.get(world);if(!byStage){byStage=new WeakMap();plans.set(world,byStage);}
    let byKey=byStage.get(stage);if(!byKey){byKey=new Map();byStage.set(stage,byKey);}
    const fixed=actors.filter(a=>a.id!==who.id&&!(stage.actions??[]).some(q=>q.subject===a.id&&['walk','run'].includes(q.kind)));
    const id=JSON.stringify([spot.key,spot.x,spot.z,spot.y,spot.turn,Z,who.id,subject[1],key,axis,furniture?.initial,furniture?.moves,fixed.map(a=>[a.id,a.x,a.z])]);
    if(!byKey.has(id))byKey.set(id,build());
    return byKey.get(id);
  };
  const visible=(p,a,people=actors)=>{
    const d=norm([p[2]-a[2],a[0]-p[0]]);
    const dx=a[0]-p[0],dz=a[2]-p[2],length=dx*dx+dz*dz||1;
    if(people.some(q=>{
      if(q.id===who.id||q.id===other?.id)return false;
      const k=clamp(((q.x-p[0])*dx+(q.z-p[2])*dz)/length),y=p[1]+(a[1]-p[1])*k;
      return k<.94&&y>=0&&y<1.8*scale(q.id)&&
        Math.hypot(q.x-p[0]-dx*k,q.z-p[2]-dz*k)<.22*scale(q.id);
    }))return false;
    return [[0,0],[.20,0],[-.20,0],[0,.20],[.18,-.42],[-.18,-.42]].every(([x,y])=>
      valid(p,[a[0]+d[0]*x,a[1]+y,a[2]+d[1]*x],people));
  };
  const clearPath=samples=>samples.every((v,i)=>{
    if(!valid(v.position,v.target,v.actors)||!visible(v.position,v.subject??v.target,v.actors))return false;
    if(!i)return true;
    const last=samples[i-1].position,n=Math.ceil(dist(last,v.position)/.10);
    for(let j=1;j<n;j++){const p=mix(last,v.position,j/n);if(!valid(p,p))return false;}
    return true;
  });
  const result=(position,target,fov=40)=>({camera:{...base,position,target,fov},warnings:[],active:true});
  if(spec.kind==='pov'){
    if(!aim||other?.id===who.id)return fail('choose another character or a door to look at.');
    const d=norm([aim[0]-who.x,aim[2]-who.z]),p=[who.x+d[0]*.18,eye(who),who.z+d[1]*.18];
    return valid(p,aim)?result(p,aim,48):fail('the view is blocked.');
  }
  if(spec.kind==='doorPeek'){
    if(!doorAt)return fail('choose a door.');
    if(Math.hypot(who.x-doorAt[0],who.z-doorAt[1])>3.5)return fail('the selected door is too far from the character.');
    const house=world.items.find(h=>h.id===door.id.split('/')[0]),turn=house?.turn??0,
      edge=toFrame(spot,localPoint({x:door.at[0],z:door.at[1],turn},1,0),Z),
      normal=toFrame(spot,localPoint({x:door.at[0],z:door.at[1],turn},0,1),Z),
      u=[edge[0]-doorAt[0],edge[1]-doorAt[1]],v=[normal[0]-doorAt[0],normal[1]-doorAt[1]];
    const across=(who.x-doorAt[0])*v[0]+(who.z-doorAt[1])*v[1],sign=across>=0?-1:1,
      target=Math.abs(across)>.2?mix(subject,[doorAt[0],1.4,doorAt[1]],.22):
        [doorAt[0]-v[0]*sign*.65,1.4,doorAt[1]-v[1]*sign*.65];
    for(const depth of [1.8,1.4,1.05,.8])for(const side of [-1,1]){
      const p=[doorAt[0]+u[0]*side*.56+v[0]*depth*sign,1.55,doorAt[1]+u[1]*side*.56+v[1]*depth*sign];
      if(valid(p,target))return result(p,target,50);
    }
    return fail('there is no clear view from the door.');
  }
  const angle=(stage.view3d?.angle??0)*Math.PI/180;
  let direction=[Math.sin(angle),Math.cos(angle)];
  if(axis){
    const [a,b]=axis.pair.map(id=>actors.find(q=>q.id===id));
    if(a&&b){
      const n=norm([a.z-b.z,b.x-a.x]),dot=direction[0]*n[0]+direction[1]*n[1];
      if(dot*axis.side<0)direction=direction.map((v,i)=>v-2*dot*n[i]);
    }
  }
  if(spec.kind==='low'||spec.kind==='high'){
    for(const angle of [0,.4,-.4,.8,-.8])for(const radius of [2.7,2.1,1.6,1.2]){
      const c=Math.cos(angle),s=Math.sin(angle),dx=direction[0]*c-direction[1]*s,dz=direction[0]*s+direction[1]*c,
        p=[who.x+dx*radius,spec.kind==='low'?Math.max(.35,subject[1]*.6):Math.min(2.8,subject[1]*1.8),who.z+dz*radius];
      if(visible(p,subject))return result(p,subject,43);
    }
    return fail('no clear angle fits the room.');
  }
  if(spec.kind==='orbit'){
    const at=(angle,radius,actor=who)=>[actor.x+(direction[0]*Math.cos(angle)-direction[1]*Math.sin(angle))*radius,
      subject[1]+.13,actor.z+(direction[0]*Math.sin(angle)+direction[1]*Math.cos(angle))*radius];
    // Evaluate the same timed routes used by playback, including holds and
    // automatic approaches. A single route spread over the shot misses later
    // walks and can test the camera at positions it never visits.
    const plan={...routes,routes:routes.routes??{}};
    const positionAt=t=>routedActors(actors,stage,plan,t).map(a=>{
      const native=Object.entries(plan.routes).filter(([i])=>stage.actions?.[Number(i)]?.subject===a.id)
        .sort((a,b)=>a[1].start-b[1].start)[0]?.[1];
      const parts=movement.segments?.[a.id]??[];
      let p=a.worldPosition??plan.starts?.[a.id]??native?.from??native?.points?.[0];
      for(const part of parts)if(t>=part.start&&part.points?.length){
        p=alongRoute(part.points,clamp((t-part.start)/Math.max(.001,part.end-part.start)));
      }
      if(parts.some(part=>t>=part.start&&part.points?.length)||(!a.worldPosition&&!plan.starts?.[a.id]&&!native&&parts[0]?.points?.length)){
        p=p??parts[0].points[0];
        const [x,z]=toFrame(spot,p,Z);return {...a,x,z};
      }
      if(p)return {...a,x:p[0],z:p[1]};
      return {...a,x:actors.find(q=>q.id===a.id).x,z:actors.find(q=>q.id===a.id).z};
    });
    const duration=Math.max(.001,seconds);
    const times=new Set(Array.from({length:49},(_,i)=>duration*i/48));
    for(const r of Object.values(plan.routes))for(const t of [r.start,r.start+r.duration])if(t>=0&&t<=duration)times.add(t);
    for(const parts of Object.values(movement.segments??{}))for(const r of parts)for(const t of [r.start,r.end])if(t>=0&&t<=duration)times.add(t);
    const chosen=memo(['orbit',duration,plan,movement,actors.filter(a=>!plan.starts?.[a.id]&&!Object.entries(plan.routes).some(([i])=>stage.actions?.[Number(i)]?.subject===a.id)&&!movement.segments?.[a.id]?.length).map(a=>[a.id,a.x,a.z])],()=>{
      const frames=[...times].sort((a,b)=>a-b).map(t=>({k:t/duration,actors:positionAt(t)}));
      for(const span of [.32,-.32,.16,-.16])for(const radius of [2.8,2.2,1.7,1.25]){
        const samples=frames.map(({k,actors:people})=>{
          const actor=people.find(a=>a.id===who.id);
          return {position:at((ease(k)-.5)*span*2,radius,actor),target:face(actor),actors:people};
        });
        if(clearPath(samples))return [span,radius];
      }
      return null;
    });
    if(chosen)return result(at((ease(time/Math.max(.001,seconds))-.5)*chosen[0]*2,chosen[1]),subject,42);
    return fail('the orbit would cross a wall or hide the subject.');
  }
  // Follow the active route from its side, checking the entire route first.
  const candidates=[
    ...Object.entries(routes.routes??{}).filter(([i,r])=>stage.actions[Number(i)]?.subject===who.id&&r.points?.length>1)
      .map(([,r])=>({points:r.points,start:r.start,end:r.start+r.duration,native:true})),
    ...(movement.segments?.[who.id]??[]).filter(r=>r.points?.length>1)
      .map(r=>({points:r.points.map(p=>toFrame(spot,p,Z)),start:r.start,end:r.end,native:false}))
  ].sort((a,b)=>a.start-b.start);
  // Hold the last route's endpoint between walks, and use the first route
  // before departure. Seeking must resolve the same route as playback.
  const route=candidates.filter(r=>r.start<=time).at(-1)??candidates[0];
  if(!route)return fail('side follow needs a walking route.');
  const frame=route.points;
  const tangent=norm([frame.at(-1)[0]-frame[0][0],frame.at(-1)[1]-frame[0][1]]);
  const side=(-tangent[1]*direction[0]+tangent[0]*direction[1])<0?-1:1;
  for(const radius of [2.5,2,1.5])for(const behind of [.55,.85,1.15]){
    const sample=k=>{
      const p=alongRoute(frame,k),a=alongRoute(frame,clamp(k-.04)),b=alongRoute(frame,clamp(k+.04)),
        d=norm([b[0]-a[0],b[1]-a[1]]),target=[p[0]+d[0]*.4,subject[1],p[1]+d[1]*.4],
        position=[p[0]-d[1]*radius*side-d[0]*behind,subject[1]+.08,p[1]+d[0]*radius*side-d[1]*behind];
      return {position,target,subject:[p[0],subject[1],p[1]]};
    };
    const safe=memo(['follow',frame,side,radius,behind],()=>clearPath(Array.from({length:25},(_,i)=>sample(i/24))));
    if(safe){
      const progress=clamp((time-route.start)/Math.max(.001,route.end-route.start)),
        k=route.native?rootFraction(progress):progress;
      const v=sample(k);return result(v.position,v.target,43);
    }
  }
  return fail('the side follow path is blocked.');
}

/** Advisory checks use the same resolver as playback. Include route boundaries
 * so a camera that is blocked only at an arrival is reported in the editor. */
export function cameraActorsAt(town,stage,layout,stand,routes,movement,time){
    const Z=layout.streetZ;
    const initial=layout.actors.map(a=>({id:a.id,x:a.x*WORLD_SCALE,z:Z-a.depth}));
    const routed=routedActors(initial,stage,routes,time);
    return routed.map(a=>{
      let point=a.worldPosition;
      for(const p of movement.segments?.[a.id]??[])if(time>=p.start){
        point=toFrame(town.at,alongRoute(p.points,clamp((time-p.start)/Math.max(.001,p.end-p.start))),Z);
      }
      const [x,,z]=stand(town,[a.x,0,a.z],Z,a.id);
      return {...a,x:point?.[0]??x,z:point?.[1]??z};
    });
}
export function worldCameraWarnings(world,town,stage,layout,stand,routes,movement,seconds){
  if(!stage.worldCamera)return [];
  const Z=layout.streetZ,times=new Set([0,seconds/4,seconds/2,seconds*3/4,seconds]);
  for(const r of Object.values(routes.routes??{})){times.add(r.start);times.add(r.start+r.duration);}
  for(const parts of Object.values(movement.segments??{}))for(const p of parts){times.add(p.start);times.add(p.end);}
  const warnings=new Set();
  for(const time of times){
    const actors=cameraActorsAt(town,stage,layout,stand,routes,movement,time);
    const base={position:[0,1.6,Z+5],target:[0,1.4,Z],fov:40};
    for(const w of worldCamera({world,spot:town.at,Z,stage,actors,routes,movement,time,seconds,base,
      axis:town.placement?.cameraAxis,furniture:town.placement?.furniture}).warnings)warnings.add(w);
  }
  return [...warnings];
}

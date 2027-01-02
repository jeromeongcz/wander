import {solidVolumes,worldFloor,rideSize} from './walk.mjs';
import {worldPersonScale} from './person-scale.mjs';
import {furnitureIn,furnitureCenter} from './furniture.mjs';
import {localPoint} from './room-layout.mjs';
import {curve} from './footprints.mjs';
import {alongRoute,routedActors} from './navigation.mjs';
import {actorPose} from '../stick/motion.mjs';
import {depthAt,WORLD_SCALE as S} from '../stick3d/layout.mjs';
import {objectPose,reach} from '../stick/objects.mjs';
import {categoryOf} from '../stick/moves.mjs';

const dot=(a,b)=>a[0]*b[0]+a[1]*b[1];
const axes=a=>[[Math.cos(a),-Math.sin(a)],[Math.sin(a),Math.cos(a)]];
const radius=(v,axis)=>{const [u,w]=axes(v.turn??0);return Math.abs(dot(u,axis))*v.w/2+Math.abs(dot(w,axis))*v.d/2;};
const clamp=x=>Math.max(0,Math.min(1,x));
const mix=(a,b,k)=>a+(b-a)*k;
/** Continuous separating-axis test for two translating oriented boxes.
 * Returns the first overlapping time fraction, or null. Touching surfaces
 * within the tolerance are allowed, including objects resting on a table. */
export function sweptBoxes(a0,a1,b0,b1,epsilon=.012){
  const aa=axes(a0.turn??0),bb=axes(b0.turn??0);
  let enter=0,leave=1;
  function interval(lo,hi,v){
    if(Math.abs(v)<1e-10)return lo<=0&&hi>=0;
    const x=lo/v,y=hi/v;enter=Math.max(enter,Math.min(x,y));leave=Math.min(leave,Math.max(x,y));return enter<=leave;
  }
  const delta=[a0.x-b0.x,a0.z-b0.z],velocity=[a1.x-a0.x-b1.x+b0.x,a1.z-a0.z-b1.z+b0.z];
  for(const axis of [...aa,...bb]){
    const r=radius(a0,axis)+radius(b0,axis)-epsilon,p=dot(delta,axis),v=dot(velocity,axis);
    if(r<=0||!interval(-r-p,r-p,v))return null;
  }
  const p=a0.bottom-b0.bottom,v=a1.bottom-a0.bottom-b1.bottom+b0.bottom,
    ah=a0.top-a0.bottom,bh=b0.top-b0.bottom;
  if(!interval(-ah+epsilon-p,bh-epsilon-p,v)||leave<0||enter>1)return null;
  return Math.max(0,enter);
}
const frameWorld=(spot,p,Z)=>localPoint(spot,p[0],p[1]-Z);
function bounds(v){
  const a=radius(v,[1,0]),b=radius(v,[0,1]);return [v.x-a,v.z-b,v.x+a,v.z+b];
}
const union=(a,b)=>[Math.min(a[0],b[0]),Math.min(a[1],b[1]),Math.max(a[2],b[2]),Math.max(a[3],b[3])];
const overlaps=(a,b)=>a[0]<=b[2]&&a[2]>=b[0]&&a[1]<=b[3]&&a[3]>=b[1];
const boxAt=(p,w,d,bottom,top,turn=0)=>({x:p[0],z:p[1],w,d,bottom,top,turn});

/** Check the same resolved routes and authored object poses used by the
 * player. Translating volumes are swept between samples, so fast crossings
 * between frames are detected. Rotating artwork uses a conservative footprint. */
export function sceneCollisionWarnings(world,town,stage,layout,stand,nav={},interactions={},models=[],seconds){
  if(!world||!town?.at)return [];
  nav={...nav,routes:nav.routes??{}};
  const spot=town.at,Z=layout.streetZ,actions=stage.actions??[],placement=town.placement??{},
    duration=seconds??Math.max(1,...actions.map(a=>a.start+a.duration))+.05;
  const furniture=placement.furniture??{},initial=furniture.initial??{},pieces=furnitureIn(world);
  const times=new Set([0,duration]);
  for(let t=1/30;t<duration;t+=1/30)times.add(t);
  for(const a of actions){if(a.start>=0&&a.start<=duration)times.add(a.start);if(a.start+a.duration<=duration)times.add(a.start+a.duration);}
  for(const parts of Object.values({...interactions.segments,...furniture.segments}))for(const p of parts){times.add(p.start);times.add(p.end);}
  const ts=[...times].filter(t=>t>=0&&t<=duration).sort((a,b)=>a-b),tracks=[];
  const actorScene={actors:stage.actors,actions:actions.filter(a=>['walk','run','jump','fly'].includes(a.kind)),cues:[],duration};
  const riderIds=new Set((stage.objects??[]).flatMap(o=>(o.riders??[]).map(r=>r.actor)));
  const segments={...interactions.segments};
  for(const [id,parts] of Object.entries(furniture.segments??{}))segments[id]=[...(segments[id]??[]),...parts].sort((a,b)=>a.start-b.start);
  for(const actor of stage.actors??[]){
    if(riderIds.has(actor.id)||town.ride?.actor===actor.id)continue;
    const scale=worldPersonScale(actor),hasMove=actions.some(a=>a.subject===actor.id&&['walk','run','jump','fly','sit','stand'].includes(a.kind))||!!segments[actor.id]?.length;
    const at=t=>{
      const pose=actorPose({...actor,seed:1},actorScene,t,{}),depth=depthAt(layout,actor.id,t);
      const [sx,,sz]=stand(town,[pose.x*S,0,Z-depth],Z,actor.id);
      let point=frameWorld(spot,[sx,sz],Z);
      const routed=routedActors([{...actor}],stage,nav,t)[0]?.worldPosition;
      if(routed)point=frameWorld(spot,routed,Z);
      let last=null;
      for(const p of segments[actor.id]??[]){if(t<p.start)break;last=alongRoute(p.points,clamp((t-p.start)/(p.end-p.start||1)));if(t<p.end)break;}
      if(last)point=last;
      const floor=worldFloor(world,...point),bottom=floor+Math.max(0,pose.altitude??0)*S;
      const h=(2.36-(pose.sitting??0)*.45-(pose.lying??0)*1.3)*scale;
      return boxAt(point,.36*scale,.36*scale,bottom,bottom+h,0);
    };
    tracks.push({id:actor.id,label:actor.id,kind:'actor',moving:hasMove,at});
  }
  for(const object of stage.objects??[]){
    const model=models.find(m=>m.id===object.model);if(!model)continue;
    const mine=actions.filter(a=>a.subject===object.id),size=reach(object,model),cat=categoryOf(model);
    const known=['bus','firetruck','jeepney','van','tricycle','motorcycle','bicycle'].find(k=>(model.name??'').toLowerCase().includes(k));
    const [width,depth]=cat==='land'&&known?rideSize(known):[Math.max(.25,(size.half-.3)*2*S),Math.max(.25,(size.half-.3)*.85*S)];
    const at=t=>{
      const pose=objectPose(object,model,mine,t),[x,,z]=stand(town,[pose.x*S,0,Z-(object.depth??.5)],Z,object.id),
        point=frameWorld(spot,[x,z],Z),bottom=Math.max(0,pose.y*S)+(cat==='water'||cat==='air'?0:worldFloor(world,...point));
      return boxAt(point,width,depth,bottom,bottom+Math.max(.25,size.top*S),spot.turn??0);
    };
    tracks.push({id:object.id,label:model.name??object.id,kind:'object',category:cat,moving:mine.length>0,at,riders:new Set((object.riders??[]).map(r=>r.actor))});
  }
  for(const move of furniture.moves??[]){
    const f=pieces.find(p=>p.id===move.id);if(!f)continue;
    const house=world.items.find(h=>h.id===f.houseId);
    const at=t=>{
      const k=clamp((t-move.contact)/(move.end-move.contact)),p=localPoint(house,mix(move.from[0],move.to[0],k),mix(move.from[1],move.to[1],k));
      return boxAt(p,f.w,f.d,.2,.2+f.grip+.35,(house.turn??0)+f.turn);
    };
    tracks.push({id:f.id,label:f.label,kind:'furniture',moving:true,at,owner:move.subject});
  }
  const movingFurniture=new Set(tracks.filter(t=>t.kind==='furniture').map(t=>t.id));
  const solids=solidVolumes(world,{furniturePositions:initial}).filter(v=>!movingFurniture.has(v.id));
  // Water is a ground obstacle; bridge decks sit above it. Boats are allowed
  // on water and are still checked against banks, structures and other boats.
  for(const [i,water] of (world.items??[]).entries()){
    if(water.type!=='water'||!water.points)continue;
    const line=curve(water.points,.5);
    for(let n=1;n<line.length;n++){
      const [a,b]=[line[n-1],line[n]],dx=b[0]-a[0],dz=b[1]-a[1],length=Math.hypot(dx,dz);
      if(!length)continue;
      solids.push({...boxAt([(a[0]+b[0])/2,(a[1]+b[1])/2],length,water.w,0,.04,Math.atan2(-dz,dx)),
        id:'water-'+i+'/'+n,label:'Water',water:true});
    }
  }
  const samples=tracks.map(tr=>({...tr,poses:ts.map(tr.at)}));
  for(const tr of samples)tr.bounds=tr.poses.map(bounds).reduce(union);
  const warnings=[],reported=new Set();
  function report(a,b,t){
    const key=[a.id,b.id].sort().join('|');if(reported.has(key))return;reported.add(key);
    warnings.push(a.label+' and '+b.label+' collide near '+t.toFixed(2)+'s. Adjust the route, position or timing.');
  }
  function intentional(a,b,t){
    if(a.owner===b.id||b.owner===a.id||a.riders?.has(b.id)||b.riders?.has(a.id))return true;
    return actions.some(q=>q.start<=t&&t<=q.start+q.duration&&['hug','give','holdhands','push','kiss','handshake'].includes(q.kind)
      &&((q.subject===a.id&&(q.with===b.id||q.object===b.id))||(q.subject===b.id&&(q.with===a.id||q.object===a.id))));
  }
  for(const tr of samples){
    if(!tr.moving)continue;
    for(const solid of solids){
      if(solid.water&&(tr.category==='water'||tr.category==='air'))continue;
      if(!overlaps(tr.bounds,bounds(solid)))continue;
      // A named seat may be entered intentionally.
      const seat=actions.find(a=>a.subject===tr.id&&a.kind==='sit'&&a.worldTarget);
      if(seat?.worldTarget===solid.id)continue;
      const seatKind=seat?.worldTarget?.split('/').at(-1);
      if(seatKind&&solid.id.endsWith('/furniture/'+({ 'kitchen-chair':'chair','living-sofa':'sofa','living-armchair':'armchair','bedroom-bed':'__bed'}[seatKind]??'__none')))continue;
      for(let i=1;i<ts.length;i++){
        if(sweptBoxes(tr.poses[i-1],tr.poses[i],solid,solid)!==null){report(tr,solid,ts[i-1]);break;}
      }
    }
  }
  for(let i=0;i<samples.length;i++)for(const b of samples.slice(i+1)){
    const a=samples[i];if(!a.moving&&!b.moving||!overlaps(a.bounds,b.bounds))continue;
    for(let j=1;j<ts.length;j++){
      const k=sweptBoxes(a.poses[j-1],a.poses[j],b.poses[j-1],b.poses[j]);
      if(k!==null){const t=mix(ts[j-1],ts[j],k);if(!intentional(a,b,t)){report(a,b,t);break;}}
    }
  }
  return warnings;
}

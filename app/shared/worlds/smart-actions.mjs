import {smartKind,smartObjects} from './smart-objects.mjs';
import {localPoint} from './room-layout.mjs';
import {walkMap} from './walk.mjs';
import {worldRoutes,routedActors,pathAroundPeople} from './navigation.mjs';
import {withinReach} from './collision.mjs';
import {worldPersonScale} from './person-scale.mjs';
import {WORLD_SCALE} from '../stick3d/layout.mjs';
import {contactOnPlane} from './contact.mjs';

const clamp=x=>Math.max(0,Math.min(1,x)),dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
const length=p=>p.slice(1).reduce((n,q,i)=>n+dist(p[i],q),0);
const frame=(spot,p,Z)=>{const a=spot.turn??0,c=Math.cos(a),s=Math.sin(a),x=p[0]-spot.x,z=p[1]-spot.z;return [x*c-z*s,Z+x*s+z*c];};
const worldAt=(spot,p,Z)=>localPoint(spot,p[0],p[1]-Z);
const cache=new WeakMap(),maps=new WeakMap();

/** Plan approaches before work begins. A written walk must already reach the
 * standing spot. Automatic approaches never override an authored walk. */
export function smartPlan(world,town,stage,layout,stand){
  if(!world||!town?.at||(stage.actions??[]).every(a=>!smartKind(a.kind)))return {segments:{},warnings:[],events:[]};
  let byTown=cache.get(stage);if(!byTown){byTown=new WeakMap();cache.set(stage,byTown);}
  let bySpot=byTown.get(town.at);if(!bySpot){bySpot=new Map();byTown.set(town.at,bySpot);}
  const key=JSON.stringify([town.placement?.furniture?.initial??{},town.placement?.furniture?.moves??[],town.placement?.motionStarts??{},town.placement?.smartDishes??{}]);
  if(bySpot.has(key))return bySpot.get(key);
  const spot=town.at,Z=layout.streetZ,targets=new Map(smartObjects(world,spot,town.placement?.furniture?.initial).map(t=>[t.id,t]));
  const positions=town.placement?.furniture?.initial??{};
  let map=maps.get(world);if(Object.keys(positions).length)map=walkMap(world,{furniturePositions:positions});
  else if(!map){map=walkMap(world);maps.set(world,map);}
  const nav=worldRoutes(world,town,stage,layout,stand),segments={},warnings=[],events=[],last=new Map(),used=new Map();
  for(const a of [...stage.actions].sort((p,q)=>p.start-q.start)){
    if(!smartKind(a.kind))continue;
    const target=targets.get(a.worldTarget),fail=why=>warnings.push(a.subject+': '+(target?.label??a.worldTarget??'World object')+' '+why+'.');
    if(!target||!target.actions.includes(a.kind)){fail('is not available for '+a.kind+' in this room');continue;}
    const resource=target.door??target.furniture??target.id;
    if((used.get(resource)??-Infinity)>a.start){fail('is already in use');continue;}
    if(a.kind==='washDishes'&&(town.placement?.smartDishes?.[target.id]||events.some(e=>e.target.id===target.id&&e.action.kind==='washDishes'))){fail('already has its dish on the rack');continue;}
    if(target.furniture&&town.placement?.furniture?.moves?.some(m=>m.id===target.furniture)){fail('moves during this shot');continue;}
    const actor=stage.actors.find(p=>p.id===a.subject);
    if(!actor){fail('has no character');continue;}
    if((stage.actions??[]).some(q=>q.subject===a.subject&&['pickup','putdown','moveFurniture'].includes(q.kind))){
      fail('needs a separate shot from other object movement');continue;
    }
    if((stage.actions??[]).some(q=>q!==a&&q.subject===a.subject&&q.start<a.start+a.duration&&a.start<q.start+q.duration&&
      (smartKind(q.kind)||['walk','run','sit','stand','pickup','putdown','moveFurniture'].includes(q.kind)))){
      fail('overlaps another physical action');continue;
    }
    const authored=(stage.actions??[]).some(q=>q.subject===a.subject&&['walk','run','sit','stand','pickup','putdown','moveFurniture'].includes(q.kind));
    const [sx,,sz]=stand(town,[actor.x*WORLD_SCALE,0,Z-(layout.actors.find(p=>p.id===actor.id)?.depth??0)],Z,actor.id);
    const initial=nav.starts?.[actor.id]??[sx,sz];
    const navPose=routedActors([{id:actor.id}],stage,nav,a.start)[0].worldPosition;
    const prev=last.get(actor.id)??{at:worldAt(spot,initial,Z),time:0};
    const from=authored?worldAt(spot,navPose??initial,Z):prev.at;
    if(map.blockedAt(...target.stand)){fail('has a blocked standing spot');continue;}
    const floor=map.height(...target.stand),scale=worldPersonScale(actor);
    if(!['peek','waitDoor'].includes(a.kind)&&target.hands.some(p=>!withinReach([target.stand[0],floor,target.stand[1]],p,scale))){
      fail('is beyond the character’s reach');continue;
    }
    if(a.kind==='washDishes'&&!withinReach([target.stand[0],floor,target.stand[1]],target.rack,scale)){
      fail('has an unreachable drying rack');continue;
    }
    if(authored&&dist(from,target.stand)>.3){fail('needs a walk to its standing spot first');continue;}
    const people=stage.actors.filter(q=>q.id!==actor.id).map(q=>{
      const previous=last.get(q.id);
      if(previous&&previous.time<=a.start)return previous.at;
      const pos=routedActors([{id:q.id}],stage,nav,a.start)[0].worldPosition;
      const [x,,z]=stand(town,[q.x*WORLD_SCALE,0,Z-(layout.actors.find(p=>p.id===q.id)?.depth??0)],Z,q.id);
      return worldAt(spot,pos??[x,z],Z);
    });
    const path=authored?[from]:pathAroundPeople(map,from,target.stand,people);
    if(!path||dist(path[0],from)>.25||dist(path.at(-1),target.stand)>.3){fail('has no walkable approach');continue;}
    const duration=length(path)/2.4,start=prev.time,end=start+duration;
    if(!authored&&end>a.start+.01){fail('needs '+duration.toFixed(1)+' seconds to walk into place');continue;}
    if(!authored)(segments[a.subject]??=[]).push({start,end,contact:a.start,points:path,object:target.id});
    events.push({action:a,target});
    used.set(resource,a.start+a.duration);
    last.set(a.subject,{at:target.stand,time:a.start+a.duration});
  }
  const result={segments,warnings,events};bySpot.set(key,result);return result;
}

/** Work strokes are functions of shot time, so seeking produces the same pose. */
export function smartPose(plan,spot,actors,camera,Z,time,initialDishes={}){
  const contacts={},poses={},peeks={},views={},frames=[],dishes=Object.fromEntries(Object.entries(initialDishes).map(([id,d])=>[id,{...d,position:[...d.position]}]));let water=null;
  for(const {action:a,target:t} of plan.events??[]){
    const p=clamp((time-a.start)/a.duration),active=time>=a.start&&time<=a.start+a.duration;
    if(t.door&&['knock','waitDoor','openDoor'].includes(a.kind)&&time>=a.start&&(a.kind==='openDoor'||time<=a.start+a.duration+1)){
      const [house,room]=t.door.split('/door/');frames.push(house+'/'+room+'/smart/door-peek');
    }
    if(a.kind==='washDishes'&&time>=a.start){
      const rack=clamp((p-.72)/.28);
      const start=t.dish,end=t.rack;
      const lift=clamp(p/.15)*(1-rack);
      dishes[t.id]={position:start.map((v,i)=>v+(end[i]-v)*rack+(i===1?.15*lift:i===2?.06*lift:0)),
        tilt:lift*1.0+rack*Math.PI/2};
    }
    if(!active)continue;
    const actor=actors.find(q=>q.id===a.subject);if(!actor)continue;
    const edge=Math.min(.2,.25/a.duration),weight=clamp(p/edge)*clamp((1-p)/edge);
    if(t.peek){
      const [x,z]=frame(spot,t.peek.edge,Z),side=t.peek.side;
      poses[a.subject]={lean:-side*.65*weight,rise:.18*weight};
      peeks[a.subject]={x,side,weight,id:t.id,door:t.door};
      continue;
    }
    if(a.kind==='waitDoor')continue;
    const [fx,fz]=frame(spot,t.face,Z),[sx,sz]=frame(spot,t.stand,Z);
    const facing=((fx-sx)*(camera[0]-actor.x)+(fz-sz)*(camera[2]-actor.z))/
      ((Math.hypot(fx-sx,fz-sz)||1)*(Math.hypot(camera[0]-actor.x,camera[2]-actor.z)||1));
    views[a.subject]=facing<-.65?'back':facing>.65?'front':'side';
    let points=t.hands.map(q=>[...q]);
    if(a.kind==='washDishes'){
      const rinse=clamp((p-.42)/.22),rack=clamp((p-.72)/.28);
      if(p>=.42&&p<=.72)water={from:t.faucet,to:t.dish};
      // Support the lower rim while the other hand scrubs the tilted face.
      const dish=dishes[t.id],angle=dish?.tilt??0,c=Math.cos(spot.turn??0),s=Math.sin(spot.turn??0);
      if(dish){
        const [x,y,z]=dish.position,along=(u,v,w)=>[x+u*c+w*s,y+v,z-u*s+w*c];
        points=[along(.13*Math.cos(angle),-.13*Math.sin(angle),0),
          along(-.07*Math.cos(angle),.07*Math.sin(angle)+.025,
            (1-rinse)*(1-rack)*.045*Math.sin(time*12))];
      }
    }else if(['wipeSurface','sweepFloor'].includes(a.kind)){
      const [fx,fz]=t.face,dx=fx-t.stand[0],dz=fz-t.stand[1],n=Math.hypot(dx,dz)||1;
      const stroke=(a.kind==='wipeSurface'?.08:.22)*Math.sin(time*5);
      points=points.map(q=>[q[0]-dz/n*stroke,q[1],q[2]+dx/n*stroke]);
    }else if(a.kind==='knock'){
      points=points.map(q=>[q[0],q[1]+.045*Math.sin(time*15),q[2]]);
    }
    const hands={},projected=[];
    for(let i=0;i<points.length;i++){
      const [x,z]=frame(spot,[points[i][0],points[i][2]],Z);
      const p=contactOnPlane([x,points[i][1]-(spot.y??0),z],actor,camera);
      // A hand behind the picture plane must remain behind the torso. Only
      // hands reaching toward the lens need the table overlay.
      const front=(x-actor.x)*(camera[0]-actor.x)+(z-actor.z)*(camera[2]-actor.z)>0;
      if(p)projected.push({point:p,weight,front,...(a.kind==='washDishes'?{grip:true}:{})});
    }
    // Choose sides from the original contact points, once per camera. The
    // moving dish must not switch hands when its projected points cross.
    const base=t.hands.map(([x,y,z])=>{
      const [px,pz]=frame(spot,[x,z],Z);
      return contactOnPlane([px,y-(spot.y??0),pz],actor,camera)?.[0]??0;
    });
    const reversed=base.length>1&&base[0]>base[1];
    projected.forEach((p,i)=>{hands[projected.length>1&&(reversed?i===1:i===0)?'left':'right']=p;});
    contacts[a.subject]=hands;
  }
  for(const dish of Object.values(dishes)){
    const [x,y,z]=dish.position,[fx,fz]=frame(spot,[x,z],Z);
    dish.position=[fx,y-(spot.y??0),fz];
  }
  if(water)for(const key of ['from','to']){
    const [x,y,z]=water[key],[fx,fz]=frame(spot,[x,z],Z);water[key]=[fx,y-(spot.y??0),fz];
  }
  return {contacts,poses,peeks,views,dishes,water,frames};
}

/** See the hands and the surface from the side, keeping the same view through
 * the whole action. The room's existing cutaway supplies the camera space. */
export function smartCamera(plan,spot,Z,aspect){
  const events=plan.events??[];if(!events.length)return null;
  const points=events.flatMap(({target:t})=>[t.stand,t.face,...t.hands.map(p=>[p[0],p[2]])]);
  const xs=points.map(p=>p[0]),zs=points.map(p=>p[1]),center=[(Math.min(...xs)+Math.max(...xs))/2,(Math.min(...zs)+Math.max(...zs))/2];
  const [x,z]=frame(spot,center,Z),atOpening=events.some(({target:t})=>t.peek||t.door),
    position=atOpening?[x+1.2,1.7,z+3.3]:[x+2.1,1.05,z+.55],target=[x,.95,z];
  const sub=(a,b)=>a.map((v,i)=>v-b[i]),dot=(a,b)=>a.reduce((n,v,i)=>n+v*b[i],0),
    unit=a=>{const d=Math.hypot(...a)||1;return a.map(v=>v/d);},
    cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],
    forward=unit(sub(target,position)),right=unit(cross(forward,[0,1,0])),up=cross(right,forward);
  let half=Math.tan(40*Math.PI/360);
  for(const p of points){const [px,pz]=frame(spot,p,Z);for(const y of [0,1.9]){
    const d=sub([px,y,pz],position),depth=dot(d,forward);
    if(depth>0)half=Math.max(half,Math.abs(dot(d,up))*1.15/depth,Math.abs(dot(d,right))*1.15/(depth*aspect));
  }}
  return {position,target,fov:Math.min(55,2*Math.atan(half)*180/Math.PI)};
}

/** A saved camera can project a low work surface up into the face of a flat
 * figure. Keep the saved view when it can show the contact, otherwise use the
 * room's work view. Test at the standing spot, independent of seek time. */
export function workViewFits(plan,spot,Z,camera,stage){
  for(const {action,target:t} of plan.events??[]){
    if(t.peek||t.door)continue;
    const [x,z]=frame(spot,t.stand,Z),actor={x,z};
    const scale=worldPersonScale(stage.actors.find(a=>a.id===action.subject));
    for(const [hx,hy,hz] of t.hands){
      const [px,pz]=frame(spot,[hx,hz],Z);
      const p=contactOnPlane([px,hy-(spot.y??0),pz],actor,camera.position);
      if(!p||p[1]*WORLD_SCALE>(2.3*WORLD_SCALE*scale+.08))return false;
    }
  }
  return true;
}

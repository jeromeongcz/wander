/** A shot played inside the story's town: people take their places at one spot of it, the camera stays inside its walls, and the town is the set. */
import * as THREE from 'three';
import {worldPersonScale} from '../worlds/person-scale.mjs';
import {paintFamilyPicture} from '../worlds/family-picture.mjs';
import {buildWorld} from '../worlds/build.mjs';
import {builtInWorlds} from '../worlds/world.mjs';
import {stageTransform,localPoint} from '../worlds/room-layout.mjs';
import {worldFloor} from '../worlds/walk.mjs';
import {townStand} from '../worlds/stage-frame.mjs';
export {townStand};
import {suppliedInRoom} from '../worlds/provided.mjs';
import {objectAtHand,objectAtHands} from '../worlds/contact.mjs';
import {directedFocus} from '../stick/cinematic-direction.mjs';

/** What a room of the town already has, so the shot's own drawing of it is left out unless somebody holds it. */
const HAVE={kitchen:/table|chair|stool|plate|chicken|pot\b|stove|sink|fridge|refrigerator|shelf|counter|cabinet|window|rice cooker|lamp/i,living:/sofa|armchair|chair|table|tv\b|television|shelf|fan\b|rug|lamp|window/i,bedroom:/\bbed\b|cabinet|pillow|blanket|desk|stool|lamp|window/i};
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),ease=p=>{p=clamp(p,0,1);return p*p*(3-2*p);},mix=(a,b,k)=>a.map((v,i)=>v+(b[i]-v)*k);
const roomOf=town=>HAVE[town.at.room??town.at.key.replace('old-','')];
const DRIVER={fem:false,old:false,child:false,cut:'short',hair:'#2b2233',skin:'#a56a45',build:1,top:'tee',topColor:'#7a7f92',long:false,lower:'trousers',lowerColor:'#474b55',shoe:'#4a4048',pattern:null,glasses:false,mole:false,beard:false,moustache:true};
/** Where the sink is from a kitchen's spot, and where someone mending it stands. */
const SINK=[.55,1,-1.33],AT_SINK=[1.05,-.85];

/**
 * The shot as it is acted in the town. The flat room lifts hands over its own table: that suits what belongs on a table, while
 * somebody with something brought in stands as on open ground. Whoever comes in from elsewhere walks in from the door.
 */
export function townStick(stick){
  let {designs}=stick;
  const {town}=stick;if(!town)return stick;
  let stage={...stick.stage,worldPeople:true,actors:(stick.stage.actors??[]).map(a=>({...a,scale:worldPersonScale(a)}))};
  if(!town.at.half&&!town.ride)return {...stick,stage};
  const have=town.at.half&&roomOf(town),names=new Map((stick.designs.models??[]).map(m=>[m.id,m.name??'']));
  if(town.ride){
    const {actor,object,driver:drives}=town.ride,thing=stage.objects.find(o=>o.id===object);
    const rider={id:actor,x:thing.x,depth:thing.depth,riding:object};
    const backup=stage.actions?.some(q=>q.subject===object&&q.kind==='drive')&&!drives;
    let driverId='town-driver';
    while(stage.actors.some(a=>a.id===driverId))driverId+='-';
    const driver={...rider,id:driverId,color:'#888888',face:1,scale:1};
    if(backup)designs={...designs,people:{...designs.people,[driverId]:DRIVER}};
    stage={...stage,
      actors:[...stage.actors.filter(a=>a.id!==actor),{face:1,scale:1,color:'#888888',...stage.actors.find(a=>a.id===actor),...rider},...(backup?[driver]:[])],
      objects:stage.objects.map(o=>o===thing?{...o,riders:[{actor,seat:drives?0:1},...(backup?[{actor:driverId,seat:0}]:[])]}:o),
      actions:(stage.actions??[]).filter(q=>q.subject!==actor||!['walk','sit'].includes(q.kind))};
  }
  if(town.arrive?.length)stage={...stage,actors:stage.actors.map(a=>town.arrive.includes(a.id)?{...a,x:4.5}:a),
    actions:[...(stage.actions??[]),...stage.actors.filter(a=>town.arrive.includes(a.id)).map(a=>({subject:a.id,kind:'walk',start:0,duration:2.2,targetX:2.2}))]};
  // In a room, only somebody walking leaves it: whoever is placed off to a side and stays there is drawn in.
  const {half}=town.at,walks=new Set((stage.actions??[]).filter(q=>q.kind==='walk').map(q=>q.subject));
  const out=a=>half&&!walks.has(a.id)&&!a.riding&&(a.x>half||a.x<-half);
  if(stage.actors?.some(out))stage={...stage,actors:stage.actors.map(a=>out(a)?{...a,x:Math.sign(a.x)*half}:a)};
  if(have&&(stage.props??[]).some(p=>!have.test(names.get(p.model)??'')&&!suppliedInRoom(names.get(p.model),town.at.room)))stage={...stage,environment:'village',place:undefined,matchView:undefined};
  return stage===stick.stage?stick:{...stick,stage,designs};
}
/** The shot's cut-outs, standing in the town. */
export function townCutouts(town,cutouts,designs,stage,streetZ,time=0,actors=[],hands={},worldActors=[],camera=[0,2,6],blocked=[],sides={}){
  const names=new Map((designs.models??[]).map(m=>[m.id,m.name??''])),have=town.at.half&&roomOf(town);
  // A thing's name comes from its own drawing, or from the prop it is in the shot's plan; the stand drawn under loose props is furniture too.
  const named=c=>names.get(c.thing)??names.get(stage.props?.[/^prop(\d+)$/.exec(c.id)?.[1]]?.model)??'';
  const binding=c=>{const p=stage.props?.[/^prop(\d+)$/.exec(c.id)?.[1]];return p&&town.placement?.bindings[p.instance??p.model];};
  return cutouts.filter(c=>!(town.at.half&&c.id==='crowd')&&(binding(c)||(!stage.props?.[/^prop(\d+)$/.exec(c.id)?.[1]]?.anchor&&!(have&&!c.of&&(/^table\d+$/.test(c.id)||have.test(named(c))||suppliedInRoom(named(c),town.at.room)))))).map(c=>{
    const a=binding(c),p=stage.props?.[/^prop(\d+)$/.exec(c.id)?.[1]],id=p&&(p.instance??p.model);
    const dest=id&&town.placement?.destinations?.[id];
    const put=(stage.actions??[]).find(q=>q.kind==='putdown'&&q.object===id&&q.targetAnchor);
    const landed=dest&&put&&time>=put.start+put.duration;
    const pos=landed?dest:a;
    let position=pos&&!c.of?[pos.x,pos.y,streetZ+pos.z]:townStand(town,c.position,streetZ,c.of??c.id);
    if(dest&&put&&c.of&&time>=put.start){
      const k=ease((time-put.start)/put.duration);
      position=mix(position,[dest.x,dest.y,streetZ+dest.z],k);
    }
    const table=town.placement?.furniture?.moves?.find(m=>m.id.endsWith('/living/furniture/coffee-table'));
    if(table&&a?.surface==='coffee-table'&&!c.of&&!dest){
      const t=clamp((time-table.contact)/(table.end-table.contact),0,1);
      position=[position[0]+(table.goal[0]-table.center[0])*t,position[1],position[2]+(table.goal[1]-table.center[1])*t];
    }
    const walker=actors.find(a=>a.id===(c.of??c.id.split(':')[0])&&a.worldPosition);
    if(walker){
      const [x,,z]=townStand(town,[walker.x,0,walker.z],streetZ,walker.id);
      const world=town.world??builtInWorlds.find(w=>w.id===town.id)?.world,
        [wx,wz]=localPoint(town.at,walker.worldPosition[0],walker.worldPosition[1]-streetZ),
        lift=world?worldFloor(world,wx,wz)-(town.at.y??0):0;
      position=[position[0]+walker.worldPosition[0]-x,position[1]+lift,position[2]+walker.worldPosition[1]-z];
    }
    // Portable objects use the same grip for the reach and the carried image.
    if(a&&(a.providedId||c.staticPicture)){
      const home=[a.x,a.y,streetZ+a.z],end=dest?[dest.x,dest.y,streetZ+dest.z]:home,
        pick=(stage.actions??[]).find(q=>q.kind==='pickup'&&q.object===id),
        who=c.of??pick?.subject??p?.holder,actor=worldActors.find(q=>q.id===who),
        side=sides[id]??1,hand=hands[who]?.[side<0?'left':'right'],
        carried=actor&&((c.grip?.both&&!a.providedId&&objectAtHands(hands[who],actor,camera,c.grip,side))||objectAtHand(hand,actor,camera,c.grip,side,a.provided??!!a.providedId));
      if(blocked.includes(id))position=home;
      else if(actor&&carried){
        const pickP=pick?clamp((time-pick.start)/pick.duration,0,1):1;
        position=mix(home,carried,ease((pickP-.46)/.10));
        if(put&&dest)position=mix(position,end,ease(((time-put.start)/put.duration-.46)/.12));
      }else position=landed?end:home;
      if(!a.providedId)return {...c,...c.staticPicture,position};
    }
    return {...c,...(a?.providedId?{worldAnchor:a.providedId}:{}),position};
  });
}
/** Use the existing room cutaway to give the lens space in front of the wall. */
function held(town,cam,streetZ){
  const {front}=town.at;if(!front)return cam;
  const max=streetZ+front+5.5,[px,py,pz]=cam.position,[tx,ty,tz]=cam.target;
  if(pz<=max||tz>=max)return {...cam,position:[px,Math.min(py,2.7),pz]};
  const k=(max-tz)/(pz-tz),position=[tx+(px-tx)*k,Math.min(ty+(py-ty)*k,2.7),max],fov=Math.min(52,2*Math.atan(Math.tan(cam.fov*Math.PI/360)/k)*180/Math.PI);
  return {...cam,position,fov};
}
const FEELING=['cry','surprised','sad','angry','worried','confused'];
/**
 * The camera of a shot in the town: the shot's own, kept indoors, and then the tricks that hold a watcher's eye. It follows a
 * vehicle that drives, closes in on the sink being mended or on a face as a feeling lands, drifts across a still shot, creeps
 * closer all along, and on reaching a new place flies there, indoors through the front window.
 * `actors` are where people stand in the town, `vehicle` where something that drives is now.
 */
export function townCamera(town,cam,streetZ,{stage={},actors=[],seconds=5,time=0,vehicle,aspect=16/9}={}){
  let {position,target,fov}=cam;
  // In a room the lens stays on the people: the flat picture may have been aimed beside them.
  if(town.at.half&&actors.length){const xs=actors.map(a=>a.x),shift=clamp(target[0],Math.min(...xs),Math.max(...xs))-target[0];position=[position[0]+shift,position[1],position[2]];target=[target[0]+shift,target[1],target[2]];}
  const closer=(at,k)=>{position=mix(target,position,k);if(at){const move=at.map((v,i)=>v-target[i]);target=at;position=position.map((v,i)=>v+move[i]);}};
  if(vehicle){target=[vehicle[0],1.1,vehicle[2]];position=[vehicle[0]-1.6,2.4,vehicle[2]+7];fov=46;}
  else if(town.sink){const k=ease((time-.4)/1.4);target=mix(target,[SINK[0]+.2,SINK[1]+.15,streetZ+SINK[2]],k);position=mix(position,[SINK[0],2.05,streetZ+1.9],k);fov+=(42-fov)*k;}
  // Whoever sweeps is shown from head to floor, or the broom is out of the picture.
  else if(actors.some(p=>(stage.actions??[]).some(q=>q.kind==='sweep'&&q.subject===p.id))){const who=actors.find(p=>stage.actions.some(q=>q.kind==='sweep'&&q.subject===p.id));target=[who.x,.95,who.z];position=[who.x,1.7,who.z+5.6];fov=40;}
  else if(stage.intent!=='hold'){
    const why=stage.intent,progress=ease(time/seconds);
    // A new place is taken in from further back, a confrontation from below the eyes.
    if(why==='establish')closer(null,1+.22*(1-ease(time/(seconds*.6))));
    if(why==='confront')position=[position[0],Math.max(.9,position[1]-.45*ease(time/1.5)),position[2]];
    // What is noticed is what somebody holds: the lens goes down to the hand.
    const holder=why==='discover'&&actors.find(a=>(stage.props??[]).some(p=>p.holder===a.id));
    if(holder){const k=ease((time-seconds*.25)/1.2),to=mix(target,[holder.x,1,holder.z],k),move=to.map((v,i)=>v-target[i]);position=position.map((v,i)=>v+move[i]);target=to;closer(null,1-.35*k);}
    // A still picture swings gently, so the room shows its depth.
    if(['static','pan'].includes(stage.camera)){const a=.16*(time/seconds-.5),dx=position[0]-target[0],dz=position[2]-target[2];position=[target[0]+dx*Math.cos(a)+dz*Math.sin(a),position[1],target[2]+dz*Math.cos(a)-dx*Math.sin(a)];}
    closer(null,1-.09*progress);
    let felt=(stage.actions??[]).filter(q=>FEELING.includes(q.kind)&&actors.some(a=>a.id===q.subject)).sort((p,q)=>FEELING.indexOf(p.kind)-FEELING.indexOf(q.kind))[0];
    // A reaction shot goes to the face even when no feeling is written down.
    if(!felt&&why==='react'&&actors.length)felt={subject:actors.find(a=>a.id===directedFocus(stage))?.id??actors[0].id,start:seconds*.3};
    if(felt){
      // Snaps in on the face, and lets go gently.
      const from=Math.min(felt.start+.4,Math.max(0,seconds-2)),k=ease((time-from)/.18)*(1-ease((time-from-1.9)/.6)),who=actors.find(a=>a.id===felt.subject);
      if(k>0){const face=[who.x,1.45,who.z],to=mix(target,face,k),move=to.map((v,i)=>v-target[i]);position=position.map((v,i)=>v+move[i]);target=to;closer(null,1-.3*k);}
    }
  }
  // Wide room shots retain the full figures at the actual depth of each person.
  if(town.at.half&&stage.shot==='wide'&&!stage.view3d&&actors.length&&!vehicle&&!town.sink&&!town.enter){
    const targetPoint=new THREE.Vector3(
      (Math.min(...actors.map(a=>a.x))+Math.max(...actors.map(a=>a.x)))/2,
      .9,(Math.min(...actors.map(a=>a.z))+Math.max(...actors.map(a=>a.z)))/2);
    const offset=new THREE.Vector3(...position).sub(new THREE.Vector3(...target));
    const xs=actors.map(a=>a.x),zs=actors.map(a=>a.z);
    const overlap=actors.length===2&&Math.max(...xs)-Math.min(...xs)<.65&&Math.max(...zs)-Math.min(...zs)>1;
    offset.set(overlap?-.65:clamp(offset.x/Math.max(1,offset.z),-.3,.3),.18,1).normalize();
    const forward=offset.clone().negate(),right=new THREE.Vector3().crossVectors(forward,new THREE.Vector3(0,1,0)).normalize();
    const up=new THREE.Vector3().crossVectors(right,forward).normalize();
    const tan=Math.tan(fov*Math.PI/360),margin=1.15;
    let distance=4.5;
    for(const a of actors)for(const dx of [-.4,.4])for(const y of [0,1.85]){
      const p=new THREE.Vector3(a.x+dx,y,a.z).sub(targetPoint),depth=p.dot(forward);
      distance=Math.max(distance,Math.abs(p.dot(right))*margin/(tan*aspect)-depth,Math.abs(p.dot(up))*margin/tan-depth);
    }
    target=targetPoint.toArray();position=targetPoint.clone().addScaledVector(offset,distance).toArray();
  }
  // Held at the room's cutaway boundary after every move toward the people.
  ({position,target,fov}=held(town,{position,target,fov},streetZ));
  // Refit after applying the cutaway limit. A portrait lens can otherwise
  // crop the outer figures even though the unconstrained fit succeeded.
  if(town.at.half&&stage.shot==='wide'&&!stage.view3d&&actors.length&&!vehicle&&!town.sink&&!town.enter){
    const eye=new THREE.Vector3(...position),aim=new THREE.Vector3(...target),
      forward=aim.clone().sub(eye).normalize(),
      right=new THREE.Vector3().crossVectors(forward,new THREE.Vector3(0,1,0)).normalize(),
      up=new THREE.Vector3().crossVectors(right,forward).normalize();
    let tangent=Math.tan(fov*Math.PI/360);
    for(const a of actors)for(const dx of [-.4,.4])for(const y of [0,1.85]){
      const p=new THREE.Vector3(a.x+dx,y,a.z).sub(eye),depth=p.dot(forward);
      if(depth>0)tangent=Math.max(tangent,1.05*Math.abs(p.dot(right))/(depth*aspect),1.05*Math.abs(p.dot(up))/depth);
    }
    fov=Math.max(fov,Math.min(110,2*Math.atan(tangent)*180/Math.PI));
  }
  if(town.enter&&time<2.6){
    const {window,front}=town.at,end={position,target,fov};
    if(window){
      // From above the yard, down to the window, through it, and on to where the shot begins.
      const [wx,wy]=window,wall=streetZ+front+.25,outside=[wx,wy+.35,wall+3.6],inside=[wx,wy,wall-.5],down=ease(time/1.5),through=ease((time-1.3)/.7),settle=ease((time-1.9)/.7);
      position=mix(mix(mix([wx+5,9,wall+16],outside,down),inside,through),end.position,settle);
      target=mix([wx,1.2,streetZ-.5],end.target,settle);fov=46+(end.fov-46)*through;
    }else{const k=ease(time/2);position=mix([end.position[0]+2,end.position[1]+9,end.position[2]+10],end.position,k);}
  }
  return {...cam,position,target,fov};
}
/** Water drips from the tap until it has been mended. */
export function dripFor(town,seconds,streetZ){
  if(!town.sink)return null;
  return {key:'drip',count:3,color:'#9fd8ff',size:.07,positions:(t,out)=>{for(let i=0;i<3;i++)out.set(t<seconds*.6?[SINK[0],1.02-((t*1.4+i/3)%1)*.24,streetZ+SINK[2]]:[0,-99,0],i*3);}};
}
const RIDES=/tricycle|jeep|bus|van|car\b|motor|bike|bicycle/i;
/** Where the thing that drives in this shot is now, if one does. */
export function vehicleOf(stage,cutouts){
  const i=(stage.objects??[]).findIndex(o=>(stage.actions??[]).some(a=>a.subject===o.id&&a.kind==='drive'));if(i<0)return null;
  return cutouts.find(c=>c.id===stage.objects[i].id)?.position??null;
}
/** Outdoors, whatever of the town would stand in front of the people is cut away: a post, a wall, a tree, a stall. */
function clearView(group,town,streetZ){
  // A kitchen keeps its table in front; a sala and a bedroom have theirs cleared too, inside the front wall.
  const {half,front,key}=town.at,sala=half&&!key.endsWith('kitchen'),wide=sala?3:half?0:3.5,[left,right,low,high,near,far]=group.userData.clear;
  left.constant=-wide;right.constant=-wide;low.constant=.12;near.constant=sala?streetZ-.9:key==='terminal'?streetZ-3:streetZ-1;far.constant=-(streetZ+(sala?front:16));
  // A porch keeps its roof.
  high.constant=sala?-2.8:key.endsWith('porch')?-2.6:-7;
  if(sala)far.constant=-(streetZ+front+5.6);
  if(town.at.room==='kitchen'){
    left.constant=right.constant=-(half+.3);
    near.constant=streetZ+front-.45;far.constant=-(streetZ+front+5.6);high.constant=-2.8;
  }
}
/** The town around a spot, moved so that the spot is where the stage's middle is. Each town is built once for each time of day. */
export function townSet(town,time,streetZ,designs={},style='Cinematic Cartoon'){
  const world=town.world??builtInWorlds.find(w=>w.id===town.id)?.world;
  if(!world)throw new Error('The story’s town is missing.');
  const hour=time??world.time;
  const group=new THREE.Group(),camera=new THREE.PerspectiveCamera();
  camera.position.set(0,2,0);
  const built=buildWorld(group,{...world,time:hour},town.designs??{});
  const pictures=new Map();
  group.traverse(o=>{
    const family=town.portraitFamilies?.[o.userData.worldPicture];
    if(!family?.length||!o.isMesh)return;
    if(!pictures.has(o.userData.worldPicture)){
      const canvas=paintFamilyPicture(family,designs,style);
      const map=new THREE.CanvasTexture(canvas);map.colorSpace=THREE.SRGBColorSpace;
      const material=new THREE.MeshBasicMaterial({map});material.userData.familyPicture=true;
      pictures.set(o.userData.worldPicture,material);
    }
    o.material=pictures.get(o.userData.worldPicture);
  });
  built.openFor(camera,new THREE.Vector3());
  group.userData.dispose=()=>{built.dispose();for(const material of pictures.values()){material.map?.dispose();material.dispose();}};
  const planes=[[-1,0,0],[1,0,0],[0,-1,0],[0,1,0],[0,0,-1],[0,0,1]].map(n=>new THREE.Plane(new THREE.Vector3(...n),0));
  group.userData.clear=planes;
  group.traverse(o=>{for(const m of [o.material??[]].flat()){m.clippingPlanes=m.userData.familyPicture?[]:planes;m.clipIntersection=true;}});
  const aligned=stageTransform(town.at,streetZ);
  group.rotation.y=aligned.angle;
  group.position.set(aligned.x,aligned.y,aligned.z);
  const anchors=new Map();
  group.traverse(o=>{if(o.userData.worldAnchor)anchors.set(o.userData.worldAnchor,o);});
  group.userData.anchorMeshes=anchors;
  const doors=new Map();
  group.traverse(o=>{const id=o.userData.worldDoor;if(id){if(!doors.has(id))doors.set(id,[]);doors.get(id).push(o);}});
  group.userData.doorMeshes=doors;
  const furniture=new Map();
  group.traverse(o=>{if(o.userData.worldFurniture)furniture.set(o.userData.worldFurniture,o);});
  group.userData.furnitureMeshes=furniture;
  const dishes=new Map(),peekMaterials=new Map();
  group.traverse(o=>{
    if(o.userData.worldSmartDish)dishes.set(o.userData.worldSmartDish,o);
    if(!o.userData.worldPeek)return;
    const materials=[];
    o.traverse(part=>{
      if(!part.isMesh)return;
      const copy=part.material.clone();part.material=copy;materials.push(copy);
    });
    peekMaterials.set(o.userData.worldPeek,materials);
  });
  group.userData.smartDishes=dishes;group.userData.peekMaterials=peekMaterials;
  // The room cutaway removes the front wall. Furniture in the selected
  // room must remain solid even when it sits inside that cutaway volume.
  const furnitureMaterials=new Map();
  if(town.at.houseId&&town.at.room)for(const [id,part] of furniture){
    if(!id.startsWith(town.at.houseId+'/'+town.at.room+'/furniture/'))continue;
    part.traverse(o=>{
      if(!o.isMesh)return;
      const original=o.material;
      if(!furnitureMaterials.has(original)){
        const copy=original.clone();copy.clippingPlanes=[];copy.clipIntersection=false;
        furnitureMaterials.set(original,copy);
      }
      o.material=furnitureMaterials.get(original);
    });
  }
  group.userData.dispose=()=>{for(const m of furnitureMaterials.values())m.dispose();for(const list of peekMaterials.values())for(const m of list)m.dispose();built.dispose();};
  clearView(group,town,streetZ);
  return group;
}






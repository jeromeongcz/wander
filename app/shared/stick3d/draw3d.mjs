/** One frame of a 3D-world shot: the set from the shot's environment, time and look, the camera, weather, props, and each character as a cut-out in the shot's character style. */
import * as THREE from 'three';
import {worldOf} from './looks.mjs';
import {builtInWorlds} from '../worlds/world.mjs';
import {worldRoutes,routedActors} from '../worlds/navigation.mjs';
import {contactTargets,objectGrips,gripSides} from '../worlds/contact.mjs';
import {interactionRoutes,interactionActors,interactionWalks,interactionCamera} from '../worlds/interaction-routes.mjs';
import {smartPose,smartCamera,workViewFits} from '../worlds/smart-actions.mjs';
import {smartKind} from '../worlds/smart-objects.mjs';
import {furnitureContacts,furnitureCamera} from '../worlds/furniture-motion.mjs';
import {furnitureOffsets} from '../worlds/furniture.mjs';
import {doorOpenings,doorAmount} from '../worlds/doors.mjs';
import {walkingViews} from '../worlds/walk-facing.mjs';
import {worldCamera} from '../worlds/world-camera.mjs';
import {layout3d} from './layout.mjs';
import {buildSet} from './sets/index.mjs';
import {useLook} from './kit.mjs';
import {applyLook} from './look-apply.mjs';
import {solidFor} from './props.mjs';
import {cutoutsFor,sharpened,worldWarnings} from './world.mjs';
import {stageCamera} from './stage-camera.mjs';
import {buildStage,isPainted,placeOf} from '../stick/build.mjs';
import {backdropFor,placeSet} from './place.mjs';
import {fogFor,particlesFor} from './effects.mjs';
import {dripFor,vehicleOf,townStick,townCamera,townCutouts,townSet,townStand} from './town.mjs';
import {renderWorld3d} from './render.ts';
import {cinema3d,cinemaLight,cinemaWorld} from '../stick/cinema-look.mjs';

/** People and props are drawn flat, so the hour is laid over them gently: enough to belong, never too dark to read. */
const cutoutLight={morning:'#fffaf2',sunset:'#fff0e2',night:'#e0e3f3'};
const cameraBodyCache=new WeakMap();
function cameraBodies(stick,seconds){
  let byDesign=cameraBodyCache.get(stick.stage);
  if(!byDesign){byDesign=new WeakMap();cameraBodyCache.set(stick.stage,byDesign);}
  let byStyle=byDesign.get(stick.designs);
  if(!byStyle){byStyle=new Map();byDesign.set(stick.designs,byStyle);}
  if(!byStyle.has(stick.style)){
    const stage=townStick(stick).stage;
    byStyle.set(stick.style,buildStage(stage,stick.designs,stick.style,0,seconds,[],16,9,true,'bodies'));
  }
  return byStyle.get(stick.style);
}
export function drawWorld(ctx,w,h,stick,seconds,time,adjust){
  const world=worldOf(stick.world3d);
  if(!world)throw new Error('drawWorld needs a 3D world.');
  const cinema=stick.style===cinema3d,look=cinema?cinemaWorld(world):world;
  const {stage,town}=stick;
  const townWorld=town&&(town.world??builtInWorlds.find(w=>w.id===town.id)?.world);
  const routes=town?worldRoutes(townWorld,town,stage,layout3d(stage),townStand):{routes:{}};
  // Give the flat pose renderer a horizontal step even for a depth-only route.
  // The world route supplies the actual position in both preview and export.
  const interactions=town?interactionRoutes(townWorld,town,stage,layout3d(stage),townStand):{segments:{},blocked:[]};
  const furniture=town?.placement?.furniture;
  const movement=furniture?.moves?.length?{...interactions,segments:{...interactions.segments}}:interactions;
  if(movement!==interactions)for(const [id,parts] of Object.entries(furniture.segments))
    movement.segments[id]=[...(movement.segments[id]??[]),...parts].sort((a,b)=>a.start-b.start);
  const doors=town?doorOpenings(townWorld,town,stage,layout3d(stage),routes,movement):{};
  const extraWalks=town?interactionWalks(movement,town.at,layout3d(stage).streetZ):[];
  const posedStage=town?{...stage,actions:stage.actions.map((a,i)=>{
    if(smartKind(a.kind)&&!interactions.smart?.events.some(e=>e.action===a))return {...a,kind:'idle'};
    const route=routes.routes[i];
    if(!route&&(a.worldTarget||['walk','run'].includes(a.kind))&&['walk','run','sit','stand'].includes(a.kind))
      return {...a,kind:'idle'};
    if(!route?.points)return a;
    const start=route.points[0],end=route.points.at(-1),actor=stage.actors.find(q=>q.id===a.subject);
    const dir=Math.sign(end[0]-start[0])||1;
    return {...a,duration:route.duration,targetX:Math.max(-12,Math.min(12,(actor?.x??0)+dir*Math.max(1,route.duration*1.8)))};
  })}:stage;
  const seats=town?.placement?.motionSeats??{};
  const seatedPoses=Object.keys(seats).map(subject=>({subject,kind:'sit',start:0,duration:.4}));
  const movingStage=extraWalks.length||seatedPoses.length
    ?{...posedStage,actions:[...seatedPoses,...posedStage.actions,...extraWalks]}:posedStage;
  const planned=cutoutsFor(townStick({...stick,stage:movingStage}),seconds,time,h,{aspect:w/h,solidFor:town?()=>null:solidFor,figureFps:stage.gateFigureFps}),{layout,solids}=planned;
  const walking=town?interactionActors(routedActors(planned.actors,stage,routes,time),movement,town.at,layout.streetZ,time):planned.actors;
  let cutouts=town?townCutouts(town,planned.cutouts,stick.designs,stage,layout.streetZ,time,walking):planned.cutouts;
  const actors=town?walking.map(a=>{
    const [x,,z]=townStand(town,[a.x,0,a.z],layout.streetZ,a.id);
    return {...a,x:a.worldPosition?.[0]??x,z:a.worldPosition?.[1]??z};
  }):walking;
  const framed=stageCamera(stick,actors,seconds,time,w/h,adjust);
  let cam=town?townCamera(town,framed,layout.streetZ,{stage:stick.stage,actors,seconds,time,aspect:w/h,vehicle:vehicleOf(stick.stage,cutouts)}):framed;
  // Smart work uses the room camera; the close portable-object camera can
  // otherwise sit on top of a doorway or a standing spot.
  const portableMovement=town?{...movement,segments:Object.fromEntries(Object.entries(movement.segments??{})
    .map(([id,parts])=>[id,parts.filter(p=>!p.object?.includes('/smart/'))]).filter(([,parts])=>parts.length))}:movement;
  const interactionFrame=town&&interactionCamera(portableMovement,town.at,layout.streetZ,w/h);
  if(interactionFrame)cam={...cam,...interactionFrame};
  const furnitureFrame=town&&furnitureCamera(furniture,town.at,layout.streetZ,w/h);
  if(furnitureFrame)cam={...cam,...furnitureFrame};
  const workFrame=town&&smartCamera(interactions.smart??{},town.at,layout.streetZ,w/h);
  if(workFrame&&(!stage.view3d||!workViewFits(interactions.smart,town.at,layout.streetZ,cam,stage)))cam={...cam,...workFrame};
  const directed=town&&stage.worldCamera?worldCamera({world:townWorld,spot:town.at,Z:layout.streetZ,
    stage,actors,routes,movement,time,seconds,base:cam,axis:town.placement?.cameraAxis,furniture,
    bodies:cameraBodies(stick,seconds)}):null;
  if(directed)cam=directed.camera;
  const smart=town?smartPose(interactions.smart??{},town.at,actors,cam.position,layout.streetZ,time,town.placement?.smartDishes):{dishes:{},peeks:{}};
  if(town){
    const views=walkingViews(town,layout,stage,routes,movement,cam,time);
    // The cut-out must face the direction of travel, including a walk into
    // the scene. Its position still comes from the same world route.
    const viewStage=Object.keys(views).length?{...movingStage,
      actors:movingStage.actors.map(a=>views[a.id]?{...a,view:views[a.id].view,face:views[a.id].face,walkDepth:views[a.id].depth,walkToward:views[a.id].toward}:a),
      actions:movingStage.actions.map(a=>views[a.subject]&&['walk','run'].includes(a.kind)?{...a,face:views[a.subject].face}:a)
    }:movingStage;
    const worldGrips=gripSides(town,stage,interactions,cam.position,layout.streetZ);
    const worldContacts=contactTargets(town,stage,actors,cam.position,layout.streetZ,time,interactions.blocked,objectGrips(stage,stick.designs.models??[]),worldGrips);
    for(const [id,hands] of Object.entries(smart.contacts))worldContacts[id]={...worldContacts[id],...hands};
    const furnitureHands=furnitureContacts(furniture,town.at,actors,cam.position,layout.streetZ,time);
    for(const [id,hands] of Object.entries(furnitureHands))worldContacts[id]={...worldContacts[id],...hands};
    // The same pose supplies the visible hands and the carried world mesh.
    const posed=Object.keys(worldGrips).length||Object.keys(worldContacts).length||Object.keys(smart.poses).length||viewStage!==movingStage
      ?cutoutsFor(townStick({...stick,stage:{...viewStage,worldContacts,worldGrips,worldPeeks:smart.poses,worldWorkViews:smart.views}}),seconds,time,h,{aspect:w/h,solidFor:()=>null,figureFps:stage.gateFigureFps})
      :planned;
    cutouts=townCutouts(town,posed.cutouts,stick.designs,stage,layout.streetZ,time,walking,posed.handPoints,actors,cam.position,interactions.blocked,worldGrips);
    cutouts=cutouts.map(c=>({...c,...(smart.peeks[c.of??c.id]?{peekClip:smart.peeks[c.of??c.id]}:{})}));
  }
  const provided=new Map(Object.entries(town?.placement?.resting??{}).map(([id,p])=>[id,[p.x,p.y,layout.streetZ+p.z]]));
  for(const c of cutouts)if(c.worldAnchor)provided.set(c.worldAnchor,c.position);
  const pov=directed?.active&&stage.worldCamera?.kind==='pov'?(stage.focus??stage.actors[0]?.id):null;
  const visible=cutouts.filter(c=>!c.worldAnchor&&(!pov||(c.of??c.id.split(':')[0])!==pov));
  const fog=fogFor(stage.effect),particles=stage.environment==='room'&&['rain','snow','wind','storm','leaves','petals','fireflies'].includes(stage.effect)?null:particlesFor(stage.effect),drip=town?dripFor(town,seconds,layout.streetZ):null;
  const rinse=smart.water&&{key:'rinse',count:16,color:'#a8deff',size:.025,positions:(t,out)=>{
    const {from,to}=smart.water;
    for(let i=0;i<16;i++){const k=(t*2+i/16)%1;out.set(from.map((v,j)=>v+(to[j]-v)*k+(j===0?Math.sin(i*2.4)*.025*k:0)),i*3);}
  }};
  const place=!town&&placeOf(stage,stick.designs,stick.style),backdrop=place&&backdropFor(place,stage,layout.streetZ);
  const key=[town?[town.id,town.revision,town.at.key,layout.streetZ,JSON.stringify(town.portraitFamilies??{}),JSON.stringify(stick.designs.people??{}),JSON.stringify(stick.designs.looks??{}),JSON.stringify(stick.designs.characters??[]),JSON.stringify(stick.designs.heads??{}),JSON.stringify(stick.designs.hairs??{}),JSON.stringify(stick.designs.hints??{})].join(':'):'',look.id,backdrop?.key??'',stage.environment,stage.time??'day',stage.effect,rinse?'rinse':drip?'drip':'',solids.map(s=>[s.id,s.model,s.x,s.z].join(':')).join(',')].join('|');
  renderWorld3d(ctx,w,h,{key,camera:{position:cam.position,target:cam.target,fov:cam.fov,...(town?{far:1600}:{})},particles:rinse||drip||particles,time,shadows:stage.gateShadows!==false,figure:isPainted(stick.style)&&look.figure?{...look.figure,posterize:0,contrast:1}:look.figure,light:cutoutLight[stage.time]??'#ffffff',cutouts:sharpened(visible,cam,w,h),
    update:scene=>{
      for(const [id,dish] of scene.userData.smartDishes??[]){
        dish.position.copy(dish.userData.home);dish.rotation.set(0,0,0);
        const state=smart.dishes[id];if(state){
          dish.parent.updateWorldMatrix(true,false);
          dish.position.copy(dish.parent.worldToLocal(new THREE.Vector3(...state.position)));
          dish.rotation.z=-state.tilt;
        }
      }
      const activePeeks=new Set([...Object.values(smart.peeks).map(p=>p.id),...(smart.frames??[])]);
      for(const [id,materials] of scene.userData.peekMaterials??[])for(const material of materials){
        const planes=scene.userData.peekPlanes;
        if(planes){material.clippingPlanes=activePeeks.has(id)?[]:planes;material.clipIntersection=true;}
      }
      for(const [id,leaves] of scene.userData.worldDoors??[]){
        const amount=Math.max(doorAmount(doors[id],time),...Object.values(smart.peeks).filter(p=>p.door===id).map(p=>.28*p.weight));
        for(const leaf of leaves)leaf.rotation.y=leaf.userData.side*1.45*amount;
      }
      const meshes=scene.userData.worldFurniture;
      if(meshes){
        const positions=furnitureOffsets(furniture,time);
        for(const [id,mesh] of meshes){
          mesh.position.copy(mesh.userData.home);
          const initial=furniture?.initial?.[id],p=positions[id]??(initial?[initial.x,initial.z]:null);
          if(p){mesh.position.x=p[0];mesh.position.z=p[1];}
        }
      }
      const anchors=scene.userData.worldAnchors;
      if(!anchors)return;
      for(const [id,mesh] of anchors){
        const at=provided.get(id);
        mesh.position.copy(mesh.userData.home);
        if(at){
          mesh.parent.updateWorldMatrix(true,false);
          mesh.position.copy(mesh.parent.worldToLocal(new THREE.Vector3(...at)));
        }
      }
    },
    setup:scene=>{
      // The town brings its own sky and light.
      if(town){const set=townSet(town,stage.time,layout.streetZ,stick.designs,stick.style);scene.add(set);scene.userData.worldAnchors=set.userData.anchorMeshes;scene.userData.worldDoors=set.userData.doorMeshes;scene.userData.worldFurniture=set.userData.furnitureMeshes;scene.userData.smartDishes=set.userData.smartDishes;scene.userData.peekMaterials=set.userData.peekMaterials;scene.userData.peekPlanes=set.userData.clear;return;}
      buildSet(scene,{environment:stage.environment,time:stage.time??'day',look,place:place&&(()=>placeSet(place,backdrop,{environment:stage.environment,time:stage.time??'day',look}))});
      if(fog&&scene.fog)Object.assign(scene.fog,fog);
      useLook(look);
      for(const s of solids){const g=solidFor(s.model)();applyLook(g,look);g.position.set(s.x,0,s.z);g.scale.setScalar(.9);scene.add(g);}
    }});
  if(cinema)cinemaLight(ctx,w,h,{time:stage.time});
}
export {worldWarnings,worldOf};

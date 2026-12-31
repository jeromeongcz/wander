/** One frame of a 3D-world shot: the set from the shot's environment, time and look, the camera, weather, props, and each character as a cut-out in the shot's character style. */
import * as THREE from 'three';
import {worldOf} from './looks.mjs';
import {buildSet} from './sets/index.mjs';
import {useLook} from './kit.mjs';
import {applyLook} from './look-apply.mjs';
import {solidFor} from './props.mjs';
import {cutoutsFor,sharpened,worldWarnings} from './world.mjs';
import {stageCamera} from './stage-camera.mjs';
import {isPainted,placeOf} from '../stick/build.mjs';
import {backdropFor,placeSet} from './place.mjs';
import {fogFor,particlesFor} from './effects.mjs';
import {dripFor,vehicleOf,townStick,townCamera,townCutouts,townSet,townStand} from './town.mjs';
import {renderWorld3d} from './render.ts';
import {cinema3d,cinemaLight,cinemaWorld} from '../stick/cinema-look.mjs';

/** People and props are drawn flat, so the hour is laid over them gently: enough to belong, never too dark to read. */
const cutoutLight={morning:'#fffaf2',sunset:'#fff0e2',night:'#e0e3f3'};
export function drawWorld(ctx,w,h,stick,seconds,time,adjust){
  const world=worldOf(stick.world3d);
  if(!world)throw new Error('drawWorld needs a 3D world.');
  const cinema=stick.style===cinema3d,look=cinema?cinemaWorld(world):world;
  const {stage,town}=stick,planned=cutoutsFor(townStick(stick),seconds,time,h,{aspect:w/h,solidFor:town?()=>null:solidFor,figureFps:stage.gateFigureFps}),{layout,solids}=planned;
  const cutouts=town?townCutouts(town,planned.cutouts,stick.designs,stage,layout.streetZ):planned.cutouts,actors=town?planned.actors.map(a=>{const [x,,z]=townStand(town,[a.x,0,a.z],layout.streetZ,a.id);return {...a,x,z};}):planned.actors;
  const framed=stageCamera(stick,actors,seconds,time,w/h,adjust),cam=town?townCamera(town,framed,layout.streetZ,{stage:stick.stage,actors,seconds,time,vehicle:vehicleOf(stick.stage,cutouts)}):framed;
  const fog=fogFor(stage.effect),particles=stage.environment==='room'&&['rain','snow','wind','storm','leaves','petals','fireflies'].includes(stage.effect)?null:particlesFor(stage.effect),drip=town?dripFor(town,seconds,layout.streetZ):null;
  const place=!town&&placeOf(stage,stick.designs,stick.style),backdrop=place&&backdropFor(place,stage,layout.streetZ);
  const key=[town?[town.id,town.revision,town.at.key,layout.streetZ].join(':'):'',look.id,backdrop?.key??'',stage.environment,stage.time??'day',stage.effect,drip?'drip':'',solids.map(s=>[s.id,s.model,s.x,s.z].join(':')).join(',')].join('|');
  renderWorld3d(ctx,w,h,{key,camera:{position:cam.position,target:cam.target,fov:cam.fov,...(town?{far:1600}:{})},particles:drip??particles,time,shadows:stage.gateShadows!==false,figure:isPainted(stick.style)&&look.figure?{...look.figure,posterize:0,contrast:1}:look.figure,light:cutoutLight[stage.time]??'#ffffff',cutouts:sharpened(cutouts,cam,w,h),
    setup:scene=>{
      // The town brings its own sky and light.
      if(town){scene.add(townSet(town,stage.time,layout.streetZ));return;}
      buildSet(scene,{environment:stage.environment,time:stage.time??'day',look,place:place&&(()=>placeSet(place,backdrop,{environment:stage.environment,time:stage.time??'day',look}))});
      if(fog&&scene.fog)Object.assign(scene.fog,fog);
      useLook(look);
      for(const s of solids){const g=solidFor(s.model)();applyLook(g,look);g.position.set(s.x,0,s.z);g.scale.setScalar(.9);scene.add(g);}
    }});
  if(cinema)cinemaLight(ctx,w,h,{time:stage.time});
}
export {worldWarnings,worldOf};

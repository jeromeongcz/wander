/** One frame of a 3D-world shot: the set from the shot's environment, time and look, the camera, weather, props, and each character as a cut-out in the shot's character style. */
import * as THREE from 'three';
import {worldOf} from './looks.mjs';
import {buildSet} from './sets/index.mjs';
import {useLook} from './kit.mjs';
import {applyLook} from './look-apply.mjs';
import {solidFor} from './props.mjs';
import {cutoutsFor,worldWarnings} from './world.mjs';
import {cameraAt} from './camera.mjs';
import {framing,pushIn} from '../stick/camera.mjs';
import {linesOf} from '../stick/acting.mjs';
import {placeOf,storytime} from '../stick/build.mjs';
import {backdropFor,placeSet} from './place.mjs';
import {fogFor,particlesFor} from './effects.mjs';
import {renderWorld3d} from './render.ts';

/** People and props are drawn flat, so the hour is laid over them gently: enough to belong, never too dark to read. */
const cutoutLight={morning:'#fffaf2',sunset:'#fff0e2',night:'#e0e3f3'};
export function drawWorld(ctx,w,h,stick,seconds,time,adjust){
  const look=worldOf(stick.world3d);
  if(!look)throw new Error('drawWorld needs a 3D world.');
  const {stage}=stick,{cutouts,layout,actors,solids}=cutoutsFor(stick,seconds,time,h,{aspect:w/h,solidFor,figureFps:stage.gateFigureFps});
  // The same framing as the flat picture: an action's own, or whoever is speaking.
  const talk={actors:stage.actors??[],actions:stage.actions??[],cues:stick.speech??[],camera:stage.camera,shot:stage.shot,focus:stage.focus,duration:seconds,auto:stage.auto!==false,drift:stick.style===storytime&&stage.auto!==false},framed=framing({...talk,lines:linesOf(talk)},time);
  const cam=cameraAt({stage:{...stage,shot:framed.shot,camera:framed.camera,focus:framed.focus},push:pushIn(framed,time),actors,t:time,seconds,aspect:w/h,adjust});
  const fog=fogFor(stage.effect),particles=particlesFor(stage.effect);
  const place=look.forceSet?null:placeOf(stage,stick.designs,stick.style),backdrop=place&&backdropFor(place,stage,layout.streetZ);
  const key=[look.name,backdrop?.key??'',stage.environment,stage.time??'day',stage.effect,solids.map(s=>[s.id,s.model,s.x,s.z].join(':')).join(',')].join('|');
  renderWorld3d(ctx,w,h,{key,camera:{position:cam.position,target:cam.target,fov:cam.fov},particles,time,shadows:stage.gateShadows!==false,figure:stick.style===storytime&&look.figure?{...look.figure,posterize:0,contrast:1}:look.figure,light:look.grade?.gray?'#ffffff':cutoutLight[look.forceTime?'day':stage.time]??'#ffffff',cutouts,
    setup:scene=>{
      buildSet(scene,{environment:stage.environment,time:stage.time??'day',look,place:place&&(()=>placeSet(place,backdrop,{environment:stage.environment,time:look.forceTime??stage.time??'day',look}))});
      if(fog&&scene.fog)Object.assign(scene.fog,fog);
      useLook(look);
      for(const s of solids){const g=solidFor(s.model)();applyLook(g,look);g.position.set(s.x,0,s.z);g.scale.setScalar(.9);scene.add(g);}
    }});
}
export {worldWarnings,worldOf};

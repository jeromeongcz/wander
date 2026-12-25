/** The 3D camera of a shot at one moment, with the same framing as the flat picture: an action's own, or whoever is speaking. */
import {cameraAt} from './camera.mjs';
import {framing,pushIn,touching} from '../stick/camera.mjs';
import {linesOf} from '../stick/acting.mjs';
import {naturalMoves,typesOf} from '../stick/natural.mjs';
import {isPainted} from '../stick/build.mjs';

/** `actors` are where the figures stand: [{id,x,z}] in world units. */
export function stageCamera(stick,actors,seconds,time,aspect,adjust){
  const {stage}=stick,talk={actors:stage.actors??[],actions:naturalMoves(stage,typesOf(stick.designs),seconds),cues:stick.speech??[],camera:stage.camera,shot:stage.shot,focus:stage.focus,duration:seconds,auto:stage.auto!==false,drift:isPainted(stick.style)&&stage.auto!==false},framed=framing({...talk,lines:linesOf(talk)},time);
  return cameraAt({stage:{...stage,shot:framed.shot,camera:framed.camera,focus:framed.focus},push:pushIn(framed,time),pair:touching({...talk,shot:framed.shot},framed.focus??actors[0]?.id,time),actors,t:time,seconds,aspect,adjust});
}

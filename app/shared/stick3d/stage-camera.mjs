/** The 3D camera of a shot at one moment, with the same framing as the flat picture: an action's own, or whoever is speaking. */
import {cameraAt} from './camera.mjs';
import {framing,pushIn,touching} from '../stick/camera.mjs';
import {linesOf} from '../stick/acting.mjs';
import {naturalMoves,typesOf} from '../stick/natural.mjs';
import {buildStage,isPainted} from '../stick/build.mjs';
import {WORLD_SCALE as S} from './layout.mjs';

/** Where each face is, averaged over most of a second: the camera goes along when somebody sits down, but not with every step or nod. */
function facesOf({stage,designs,style,speech=[]},seconds,time){
  const all=new Map(),moments=[-.4,-.2,0,.2,.4].map(d=>Math.max(0,Math.min(seconds,time+d)));
  for(const t of moments)for(const f of buildStage(stage,designs,style,t,seconds,speech,16,9,true,'faces').faces){
    const face=all.get(f.id)??{x:0,y:0,half:0},n=S/moments.length;
    all.set(f.id,{x:face.x+(f.x-f.at)*n,y:face.y+f.y*n,half:face.half+.62*f.size*n});
  }
  return all;
}

/** `actors` are where the figures stand: [{id,x,z}] in world units. */
export function stageCamera(stick,actors,seconds,time,aspect,adjust){
  const {stage}=stick,talk={actors:stage.actors??[],actions:naturalMoves(stage,typesOf(stick.designs),seconds),cues:stick.speech??[],camera:stage.camera,shot:stage.shot,focus:stage.focus,duration:seconds,auto:stage.auto!==false,drift:isPainted(stick.style)&&stage.auto!==false},framed=framing({...talk,lines:linesOf(talk)},time),faces=facesOf(stick,seconds,time);
  return cameraAt({stage:{...stage,shot:framed.shot,camera:framed.camera,focus:framed.focus},push:pushIn(framed,time),pairs:touching(framed,framed.focus??actors[0]?.id,time),actors:actors.map(a=>({...a,face:faces.get(a.id)})),t:time,seconds,aspect,adjust});
}

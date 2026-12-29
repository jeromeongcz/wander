/** The 3D camera of a shot at one moment, with the same framing as the flat picture: an action's own, or whoever is speaking. */
import {cameraAt} from './camera.mjs';
import {framing,lensOf,pulled,pushIn,touching} from '../stick/camera.mjs';
import {isBook} from '../stick/treatment.mjs';
import {linesOf} from '../stick/acting.mjs';
import {naturalMoves,typesOf} from '../stick/natural.mjs';
import {buildStage,isPainted} from '../stick/build.mjs';
import {WORLD_SCALE as S} from './layout.mjs';
import {phoneScreens} from '../stick/phone-sides.mjs';
import {cinema3d,cinemaCamera} from '../stick/cinema-look.mjs';
import {boxOf} from '../stick/dressing.mjs';
import {STREET_Z} from '../stick/stage.mjs';

/** Where each face is, averaged over most of a second: the camera goes along when somebody sits down, but not with every step or nod. */
function facesOf({stage,designs,style,speech},seconds,time){
  const all=new Map(),moments=[-.4,-.2,0,.2,.4].map(d=>Math.max(0,Math.min(seconds,time+d)));
  for(const t of moments)for(const f of buildStage(stage,designs,style,t,seconds,speech,16,9,true,'faces').faces){
    const face=all.get(f.id)??{x:0,y:0,half:0},n=S/moments.length;
    all.set(f.id,{x:face.x+(f.x-f.at)*n,y:face.y+f.y*n,half:face.half+.62*f.size*n});
  }
  return all;
}

/** A phone that is alone in the shot to show what is on its screen: the camera is straight in front of it, and all of it is in the picture. */
function phoneCamera({stage,designs},push,aspect){
  const prop=!stage.actors?.length&&stage.props?.length===1&&stage.props[0],model=prop&&phoneScreens[prop.side]&&designs.models?.find(m=>m.id===prop.model);if(!model?.sides?.[prop.side])return null;
  const boxes=model.shapes.map(boxOf),[x1,y1,x2,y2]=[0,1,2,3].map(i=>Math[i<2?'min':'max'](...boxes.map(b=>b[i]))),k=prop.scale*S,half=Math.tan(20*Math.PI/180);
  const x=prop.x*S+(x1+x2)/2*k,y=prop.y*S+(y1+y2)/2*k,z=STREET_Z-(prop.depth??(prop.front?-.4:.5));
  return {position:[x,y,z+Math.max((y2-y1)*k,(x2-x1)*k/aspect)*.6/half/push],target:[x,y,0],fov:40,warnings:[]};
}
/** `actors` are where the figures stand: [{id,x,z}] in world units. `lens` in the answer is what is out of focus, if anything. */
export function stageCamera(stick,actors,seconds,time,aspect,adjust){
  const {stage}=stick,talk={actors:stage.actors??[],actions:naturalMoves(stage,typesOf(stick.designs),seconds),cues:stick.speech,camera:stage.camera,shot:stage.shot,focus:stage.focus,refocus:stage.refocus,book:isBook(stick.style),duration:seconds,auto:stage.auto!==false,drift:isPainted(stick.style)&&stage.auto!==false},framed=framing({...talk,lines:linesOf(talk)},time),faces=facesOf(stick,seconds,time),phone=phoneCamera(stick,pushIn(framed,time),aspect);
  if(phone&&!adjust?.zoom&&!adjust?.pan&&!adjust?.tilt)return phone;
  const seen=f=>cameraAt({stage:{...stage,shot:f.shot,camera:f.camera,focus:f.focus},push:pushIn(f,time),most:pushIn(f,f.from+f.span),pairs:touching(f,f.focus??actors[0]?.id,time),actors:actors.map(a=>({...a,face:faces.get(a.id)})),t:time,seconds,aspect,adjust});
  let cam;
  if(framed.camera==='reveal'){
    const still={...framed,camera:'static',auto:false,drift:false},a=seen({...still,shot:'close',focus:framed.first}),b=seen(still),k=pulled(framed,time),between=key=>a[key].map((v,i)=>v+(b[key][i]-v)*k);
    cam={...b,position:between('position'),target:between('target')};
  }else cam=seen(framed);
  const lens=lensOf(framed,time);if(lens)cam={...cam,lens};
  return stick.style===cinema3d?cinemaCamera(cam):cam;
}

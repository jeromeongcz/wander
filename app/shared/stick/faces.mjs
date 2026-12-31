/** Where the faces of a drawn shot are on screen, in a flat picture or a 3D world. Nothing is drawn. */
import {buildStage} from './build.mjs';
import {adjusted,framedView} from './view.mjs';
import {viewOf} from './views.mjs';
import {worldOf} from '../stick3d/looks.mjs';
import {depthAt,layout3d,WORLD_SCALE as S} from '../stick3d/layout.mjs';
import {stageCamera} from '../stick3d/stage-camera.mjs';
import {townCamera,townStand,townStick} from '../stick3d/town.mjs';

/** Half the width and height of a face, as a part of the figure's size. */
const RX=.62,RY=.5;
/** One face of the flat picture as a box on screen: its middle, and half its width and height. */
export const faceBox=(face,view,w,h)=>({id:face.id,cx:w/2+(face.x-view.x)*view.zoom,cy:h/2-(face.y-view.y)*view.zoom,rx:RX*face.size*view.zoom,ry:RY*face.size*view.zoom});

const minus=(a,b)=>a.map((n,i)=>n-b[i]),dot=(a,b)=>a.reduce((n,v,i)=>n+v*b[i],0),unit=v=>{const l=Math.hypot(...v)||1;return v.map(n=>n/l);};
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];

export function facesOnScreen(stick,seconds,time,w,h,camera){
  const {stage,designs,style}=stick,speech=stick.speech;camera=adjusted(stick,camera);
  const {town}=stick;
  if(!town&&viewOf(stage,designs)||!worldOf(stick.world3d)){
    const {view,faces}=buildStage(stage,designs,style,time,seconds,speech,w,h,false,'faces'),framed=framedView(view,camera,time,w,h);
    return faces.map(face=>faceBox(face,framed,w,h));
  }
  // The same standing places as the cut-outs in world.mjs, seen through the same camera.
  const acted=town?townStick(stick).stage:stage,{faces}=buildStage(acted,designs,style,time,seconds,speech,16,9,true,'faces'),layout=layout3d(acted,{seconds});
  const stands=faces.map(f=>{const at=[f.at*S,0,layout.streetZ-depthAt(layout,f.id,time)],[x,,z]=town?townStand(town,at,layout.streetZ,f.id):at;return {id:f.id,x,z};});
  const framed=stageCamera(stick,stands,seconds,time,w/h,camera),cam=town?townCamera(town,framed,layout.streetZ,{stage:acted,actors:stands,seconds,time}):framed,ahead=unit(minus(cam.target,cam.position)),right=unit(cross(ahead,[0,1,0])),up=cross(right,ahead),half=Math.tan(cam.fov*Math.PI/360);
  return faces.flatMap((f,i)=>{
    const {x,z}=stands[i],turn=Math.atan2(cam.position[0]-x,cam.position[2]-z),off=(f.x-f.at)*S;
    const from=minus([x+Math.cos(turn)*off,f.y*S,z-Math.sin(turn)*off],cam.position),far=dot(from,ahead);
    if(far<=.05)return [];
    const scale=h/2/(far*half);
    return [{id:f.id,cx:w/2+dot(from,right)*scale,cy:h/2-dot(from,up)*scale,rx:RX*f.size*S*scale,ry:RY*f.size*S*scale}];
  });
}

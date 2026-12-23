/** The 3D camera for a shot: the stage's camera mode and shot size choose the framing, view3d adjusts it inside fixed limits. Pure, and the same for the same time. */
import {viewCamera,WORLD_SCALE} from './layout.mjs';
import {CAMERA_CLEARANCE} from '../stick/stage.mjs';

export const ANGLE_LIMIT=25,SET_HALF_WIDTH=13;
const sizes={wide:{k:1,y:1.7,height:2},medium:{k:.72,y:1.8,height:1.9},close:{k:.5,y:1.9,height:1.9},tight:{k:.6,y:1.85,height:1.9},shoulder:{k:.5,y:1.9,height:1.9,bias:.12}};
const clamp=(v,lo,hi)=>Math.max(lo,Math.min(hi,v));
const ease=p=>p*p*(3-2*p);

/** `actors` are where the figures are at this moment: [{id,x,z}] with x already in world units. */
export function cameraAt({stage,actors=[],t=0,seconds=1,aspect=16/9,adjust,push=1}){
  const warnings=[],view={...(stage.view3d??{})};
  if(Math.abs(view.angle??0)>ANGLE_LIMIT){warnings.push(`camera angle ${view.angle} is beyond ${ANGLE_LIMIT} degrees and was limited`);view.angle=clamp(view.angle,-ANGLE_LIMIT,ANGLE_LIMIT);}
  const shot=sizes[stage.shot]??sizes.wide,mode=stage.camera??'static',p=ease(clamp(t/Math.max(.001,seconds),0,1));
  const base=viewCamera(view),distance0=view.distance??10.4;
  const focus=actors.find(a=>a.id===stage.focus)??actors[0];
  let distance=distance0*shot.k*(aspect<1?Math.min(1.4,Math.pow(1/aspect,.5)):1);
  distance/=push;
  if(mode==='zoom')distance*=1-.3*p;
  const angle=((view.angle??0)+(shot.bias?shot.bias*180/Math.PI:0))*Math.PI/180;
  let tx=.9;
  if(shot.k<1||mode==='track')tx=focus?focus.x:.9;
  if(mode==='pan')tx=-1.8+3.6*p;
  const nearest=actors.reduce((m,a)=>Math.max(m,a.z),-Infinity);
  const minZ=Number.isFinite(nearest)?nearest+CAMERA_CLEARANCE:0;
  let z=distance*Math.cos(angle);
  if(z<minZ){z=minZ;warnings.push('the camera was held back so it does not enter a character');}
  const x=tx+z*Math.tan(angle);
  let ty=shot.y,y=view.height??shot.height,fov=view.fov??base.fov;
  if(adjust){const q=ease(clamp((t-adjust.start)/Math.max(.001,adjust.end-adjust.start),0,1));fov/=1+adjust.zoom*q;tx+=adjust.pan*(q-.5)*4;ty+=adjust.tilt*(q-.5)*2;}
  tx=clamp(tx,-SET_HALF_WIDTH,SET_HALF_WIDTH);
  return {position:[clamp(x,-SET_HALF_WIDTH,SET_HALF_WIDTH),Math.max(.8,y),z],target:[tx,ty,0],fov:clamp(fov,20,60),warnings};
}
export {WORLD_SCALE};

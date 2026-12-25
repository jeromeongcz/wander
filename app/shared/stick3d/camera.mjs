/** The 3D camera for a shot: the stage's camera mode and shot size choose the framing, view3d adjusts it inside fixed limits. Pure, and the same for the same time. */
import {viewCamera,WORLD_SCALE} from './layout.mjs';
import {CAMERA_CLEARANCE} from '../stick/stage.mjs';

export const ANGLE_LIMIT=25,SET_HALF_WIDTH=13;
/** `seen` is how many world units of height a size shows around the person it frames; a wide shot keeps the camera's own distance. */
const sizes={wide:{k:1,y:1.6,height:2},medium:{seen:4.3,y:1.5,height:1.9},close:{seen:2.1,y:1.93,height:1.95},tight:{seen:2.9,y:1.72,height:1.85},shoulder:{seen:2.6,y:1.8,height:1.9,bias:.12}};
/** Room beside a person, so nobody is cut by the edge of the frame. */
const BESIDE=.72;
const clamp=(v,lo,hi)=>Math.max(lo,Math.min(hi,v));
const ease=p=>p*p*(3-2*p);

/** `actors` are where the figures are at this moment: [{id,x,z}] with x already in world units. */
export function cameraAt({stage,actors=[],t=0,seconds=1,aspect=16/9,adjust,push=1,pairs=[]}){
  const warnings=[],view={...(stage.view3d??{})};
  if(Math.abs(view.angle??0)>ANGLE_LIMIT){warnings.push(`camera angle ${view.angle} is beyond ${ANGLE_LIMIT} degrees and was limited`);view.angle=clamp(view.angle,-ANGLE_LIMIT,ANGLE_LIMIT);}
  const shot=sizes[stage.shot]??sizes.wide,mode=stage.camera??'static',p=ease(clamp(t/Math.max(.001,seconds),0,1));
  const base=viewCamera(view),distance0=view.distance??10.4;
  const single=actors.find(a=>a.id===stage.focus),focus=single??actors[0],half=Math.tan((view.fov??base.fov)*Math.PI/360);
  let distance=shot.seen&&focus?focus.z+shot.seen/2/half*distance0/10.4:distance0*(shot.k??.6)*(aspect<1?Math.min(1.25,Math.pow(1/aspect,.4)):1);
  // A wide shot, or one with nobody singled out, shows the whole group, however narrow the frame.
  const group=(!shot.seen||!single)&&actors.length>1&&(stage.shot??'wide')!=='close'&&mode!=='pan',lo=Math.min(...actors.map(a=>a.x)),hi=Math.max(...actors.map(a=>a.x));
  if(group)distance=Math.max(distance,Math.max(...actors.map(a=>a.z))+((hi-lo)/2+BESIDE)/(half*aspect));
  // People who touch all stay in a close picture.
  const others=shot.seen&&focus&&!group&&mode!=='pan'?pairs.flatMap(q=>{const a=actors.find(a=>a.id===q.partner.id);return a?[{k:q.k,x:a.x-focus.x,z:a.z}]:[];}):[],k=Math.max(0,...others.map(o=>o.k));
  const left=Math.min(0,...others.map(o=>o.x*o.k/k)),right=Math.max(0,...others.map(o=>o.x*o.k/k));
  if(k)distance+=(Math.max(distance,Math.max(focus.z,...others.map(o=>o.z))+((right-left)/2+BESIDE)/(half*aspect)*push)-distance)*k;
  distance/=push;
  if(mode==='zoom')distance*=1-.3*p;
  const angle=((view.angle??0)+(shot.bias?shot.bias*180/Math.PI:0))*Math.PI/180;
  let tx=.9;
  if(shot.seen||mode==='track')tx=focus?focus.x:.9;
  if(group&&mode!=='track')tx=(lo+hi)/2;
  else if(k)tx+=(left+right)/2*k;
  // Someone alone in a wide shot is only followed as far as it takes to keep them inside the frame.
  else if(!shot.seen&&mode==='static'&&actors.length===1){const room=Math.max(0,half*aspect*(distance-focus.z)-BESIDE);tx=clamp(tx,focus.x-room,focus.x+room);}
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

/** The 3D camera for a shot: the stage's camera mode and shot size choose the framing, view3d adjusts it inside fixed limits. Pure, and the same for the same time. */
import {viewCamera,WORLD_SCALE} from './layout.mjs';
import {CAMERA_CLEARANCE} from '../stick/stage.mjs';

export const ANGLE_LIMIT=25,SET_HALF_WIDTH=13;
/** `seen` is how many world units of height a size shows around the person it frames; a wide shot keeps the camera's own distance. */
const sizes={wide:{k:1,y:1.6,height:2},medium:{seen:4.3,y:1.5,height:1.9},close:{seen:2.1,y:1.93,height:1.95},tight:{seen:2.9,y:1.72,height:1.85},shoulder:{seen:2.6,y:1.8,height:1.9,bias:.12}};
/** Room beside a person, so nobody is cut by the edge of the frame. */
const BESIDE=.72;
/** The sizes above are measured on a standing adult, whose face is at this height. */
const ADULT_FACE=1.93;
const clamp=(v,lo,hi)=>Math.max(lo,Math.min(hi,v));
const ease=p=>p*p*(3-2*p);

/** `actors` are where the figures are at this moment: [{id,x,z,face}] with x already in world units. `face` is where the face is: {x (beside the body), y, half (its width)}. `push` is how much nearer the camera has come, `most` how much it will have by the end. */
export function cameraAt({stage,actors=[],t=0,seconds=1,aspect=16/9,adjust,push=1,most=push,pairs=[]}){
  const warnings=[],view={...(stage.view3d??{})};
  if(Math.abs(view.angle??0)>ANGLE_LIMIT){warnings.push(`camera angle ${view.angle} is beyond ${ANGLE_LIMIT} degrees and was limited`);view.angle=clamp(view.angle,-ANGLE_LIMIT,ANGLE_LIMIT);}
  const shot=sizes[stage.shot]??sizes.wide,mode=stage.camera??'static',p=ease(clamp(t/Math.max(.001,seconds),0,1));
  const base=viewCamera(view),distance0=view.distance??10.4;
  const single=actors.find(a=>a.id===stage.focus),focus=single??actors[0],half=Math.tan((view.fov??base.fov)*Math.PI/360);
  let distance=shot.seen&&focus?focus.z+shot.seen/2/half*distance0/10.4:distance0*(shot.k??.6)*(aspect<1?Math.min(1.25,Math.pow(1/aspect,.4)):1);
  // Coming closer is measured from the person, not from the middle of the set, or it would run into their hair.
  const pivot=focus?.z??0,sweep=mode!=='pan'?0:shot.seen?.33:3.6,face=shot.seen?focus?.face:undefined,beside=stage.shot==='close'?face?.x??0:0;
  // Who has to fit still does at the end of a move in, so it starts as much farther away.
  const fits=(room,by)=>{distance=Math.max(distance,by+(room-by)*most/push);};
  distance=pivot+(distance-pivot)/push*(mode!=='zoom'?1:shot.seen?1/(1+.1*p):1-.3*p);
  if(face)fits(pivot+(Math.abs(face.x-beside)+face.half*1.25+sweep/2)/(half*aspect),pivot);
  // A wide shot, or one with nobody singled out, shows the whole group, however narrow the frame. The head of somebody lying down is far from where they stand.
  const group=(!shot.seen||!single)&&actors.length>1&&(stage.shot??'wide')!=='close',spots=actors.flatMap(a=>[a.x,a.x+(a.face?.x??0)]),lo=Math.min(...spots),hi=Math.max(...spots);
  if(group){const front=Math.max(...actors.map(a=>a.z));fits(front+((hi-lo)/2+BESIDE)/(half*aspect),front);}
  // People who touch all stay in a close picture.
  const others=shot.seen&&focus&&!group?pairs.flatMap(q=>{const a=actors.find(a=>a.id===q.partner.id);return a?[{k:q.k,x:a.x-focus.x,z:a.z}]:[];}):[],k=Math.max(0,...others.map(o=>o.k));
  const left=Math.min(0,...others.map(o=>o.x*o.k/k)),right=Math.max(0,...others.map(o=>o.x*o.k/k));
  if(k)distance+=(Math.max(distance,Math.max(focus.z,...others.map(o=>o.z))+((right-left)/2+BESIDE)/(half*aspect))-distance)*k;
  const turn=(view.angle??0)*Math.PI/180,angle=turn+(shot.bias??0);
  let tx=.9;
  if(shot.seen||mode==='track')tx=focus?focus.x+beside*(1-k):.9;
  if(group&&mode!=='track')tx=(lo+hi)/2;
  else if(k)tx+=(left+right)/2*k;
  tx+=(p-.5)*sweep;
  // A wide shot moves over the set only as far as everybody stays inside the frame.
  if(!shot.seen&&mode!=='track'&&actors.length){const room=Math.max((hi-lo)/2,half*aspect*(distance-Math.max(...actors.map(a=>a.z)))-BESIDE);tx=clamp(tx,hi-room,lo+room);}
  const nearest=actors.reduce((m,a)=>Math.max(m,a.z),-Infinity);
  const minZ=Number.isFinite(nearest)?nearest+CAMERA_CLEARANCE:0;
  let z=pivot+(distance-pivot)*Math.cos(angle);
  if(z<minZ){z=minZ;warnings.push('the camera was held back so it does not enter a character');}
  // A turned camera goes around the person, who stays in the middle.
  tx-=pivot*Math.tan(turn);
  const x=tx+z*Math.tan(angle),rise=face?face.y-ADULT_FACE:0;
  let ty=shot.y+rise,y=view.height??shot.height+rise,fov=view.fov??base.fov;
  if(adjust){const q=ease(clamp((t-adjust.start)/Math.max(.001,adjust.end-adjust.start),0,1));fov/=1+adjust.zoom*q;tx+=adjust.pan*(q-.5)*4;ty+=adjust.tilt*(q-.5)*2;}
  tx=clamp(tx,-SET_HALF_WIDTH,SET_HALF_WIDTH);
  return {position:[clamp(x,-SET_HALF_WIDTH,SET_HALF_WIDTH),Math.max(.8,y),z],target:[tx,ty,0],fov:clamp(fov,20,60),warnings};
}
export {WORLD_SCALE};

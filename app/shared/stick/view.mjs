import {isBook} from './treatment.mjs';
const limit=(v,lo,hi)=>Math.max(lo,Math.min(hi,v));
/** The storybook styles lean in by themselves in every nearer shot, so the zoom that was planned for the shot is not added to it, and nothing is to a move of its own. */
export const adjusted=({stage,style},camera)=>!camera||!isBook(style)?camera:['push','reveal'].includes(stage.camera)||stage.refocus?{...camera,pan:0,tilt:0,zoom:0}:camera.zoom>0&&stage.auto!==false&&(stage.shot??'wide')!=='wide'?{...camera,zoom:0}:camera;
/** The saved camera adjustment sits on top of the stage's own camera. */
export function framedView(view,camera,time,w,h){
  if(!camera)return view;
  const linear=limit((time-camera.start)/Math.max(.001,camera.end-camera.start),0,1),p=linear*linear*(3-2*linear);
  const jitter=Math.sin(time*19)*camera.shake*Math.sin(Math.PI*linear);
  return {...view,zoom:view.zoom*(1+camera.zoom*p),x:view.x+(camera.pan*(p-.5)+jitter)*w/view.zoom,y:view.y-camera.tilt*(p-.5)*h/view.zoom};
}

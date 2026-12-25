/** Vehicles and other moving objects: a model, where it is at a time, and its drawing. */
import {jsx} from './art/runtime.mjs';
import {Shape,Edge} from './art/models.mjs';
import {Rect} from './art/runtime.mjs';
import {clamp,ease,rootFraction} from './motion.mjs';

import {categoryOf,objectMoves} from './moves.mjs';
const extent=shapes=>{
  const xs=[],ys=[];
  for(const {type,points:p} of shapes){
    if(type==='ellipse'){xs.push(p[0]-Math.abs(p[2]),p[0]+Math.abs(p[2]));ys.push(p[1]-Math.abs(p[3]),p[1]+Math.abs(p[3]))}
    else for(let i=0;i<p.length;i+=2){xs.push(p[i]);ys.push(p[i+1])}
  }
  return {width:Math.max(...xs)-Math.min(...xs),top:Math.max(...ys),half:Math.max(...xs.map(Math.abs))};
};
const radius=part=>extent(part.shapes).width/2||.3;

export function objectPose(object,model,actions,t){
  let x=object.x,y=object.y,travelled=0,powered=false,spin=0;
  for(const action of actions.filter(a=>a.subject===object.id).sort((a,b)=>a.start-b.start)){
    if(!(objectMoves[categoryOf(model)]??objectMoves.object).includes(action.kind))throw new Error(`Object ${object.id} cannot ${action.kind}.`);
    if(t<action.start)continue;
    const p=clamp((t-action.start)/action.duration),fromX=x,fromY=y;
    if(action.kind==='path'){
      const points=[[fromX,fromY],...action.points],along=rootFraction(p)*(points.length-1),i=Math.min(points.length-2,Math.floor(along)),q=along-i;
      let done=0;
      for(let s=0;s<i;s++)done+=Math.hypot(points[s+1][0]-points[s][0],points[s+1][1]-points[s][1]);
      x=points[i][0]+(points[i+1][0]-points[i][0])*q;y=points[i][1]+(points[i+1][1]-points[i][1])*q;
      done+=Math.hypot(x-points[i][0],y-points[i][1]);travelled+=done;if(action.spin)spin-=done;
    }else{
      const to=action.targetX??fromX;
      x=fromX+(to-fromX)*ease(p);travelled+=(x-fromX)*(object.face??1);
      if(action.kind==='fly')y=fromY+(action.height??2)*ease(p/.3)*(action.land?ease((1-p)/.3):1);
    }
    powered||=p<1||(action.kind==='fly'&&!action.land);
  }
  let rot=spin;
  if(categoryOf(model)==='water'){y+=.08*Math.sin(t*2+object.x);rot+=.04*Math.sin(t*1.6+object.x)}
  const partAngles=(model.parts??[]).map(part=>part.spin==='wheel'?0-travelled/(radius(part)*object.scale):powered?t*30:0);
  return {x,y,rot,partAngles};
}
/** Where a seat is in the world. */
export function seatPoint(object,model,pose,seat){
  const [sx,sy]=model.seats?.[seat]??[0,1],x=sx*(object.face??1)*object.scale,y=sy*object.scale;
  return [pose.x+x*Math.cos(pose.rot)-y*Math.sin(pose.rot),pose.y+x*Math.sin(pose.rot)+y*Math.cos(pose.rot)];
}
const reach=(object,model)=>{const size=extent([...model.shapes,...(model.parts??[]).flatMap(p=>p.shapes)]);return {half:size.half*object.scale+.3,top:size.top*object.scale}};
/** Everywhere the object goes, for the camera. */
export function objectBounds(object,model,actions){
  const {half,top}=reach(object,model),mine=actions.filter(a=>a.subject===object.id);
  const xs=[object.x,...mine.flatMap(a=>a.points?.map(p=>p[0])??[a.targetX??object.x])];
  const climb=mine.reduce((sum,a)=>sum+(a.kind==='fly'?a.height??2:0),0),ys=[object.y+climb,...mine.flatMap(a=>a.points?.map(p=>p[1])??[])];
  return {lo:Math.min(...xs)-half,hi:Math.max(...xs)+half,top:Math.max(object.y,...ys)+top+.4,at:t=>({x:objectPose(object,model,actions,t).x,margin:half})};
}
export function objectElements(object,model,pose,n){
  const face=object.face??1;
  // Letters are turned back when the object faces the other way, so they never read mirrored.
  const drawn=(shape,z)=>{if(shape.type!=='text'||face>0)return jsx(Shape,{shape,z});const p=shape.points,x=(p[0]+p[2])/2,half=Math.abs(p[2]-p[0])/2;return jsx('group',{position:[x,0,0],scale:[-1,1,1]},jsx(Shape,{shape:{...shape,points:[-half,p[1],half,p[3]]},z}))};
  const shapes=list=>list.flatMap((shape,i)=>[!shape.glow&&jsx(Edge,{shape,z:i*.0007}),drawn(shape,i*.0007+.00035)]);
  // A vehicle carrying someone is drawn over them, so the hull covers their legs.
  const z=(object.riders?.length?1.6:.4)+n*.02;
  const body=jsx('group',{position:[pose.x,pose.y,z],rotation:[0,0,pose.rot],scale:[object.scale*face,object.scale,1]},
    shapes(model.shapes),
    (model.parts??[]).map((part,i)=>jsx('group',{position:[part.pivot[0],part.pivot[1],.05],rotation:[0,0,pose.partAngles[i]],scale:part.spin==='propeller'?[1,Math.cos(pose.partAngles[i]),1]:1},shapes(part.shapes))));
  if(model.category!=='water')return body;
  return [body,jsx(Rect,{x:pose.x,y:object.y-6+.15,w:40,h:12,c:'#4e6376',opacity:.55,z:z+.1})];
}

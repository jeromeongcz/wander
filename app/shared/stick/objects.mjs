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
/** How somebody of this build sits on a vehicle that says where feet and hands go, as a seat for the rig; null when it does not. Legs too short for the floor hang towards it. */
export function saddle(object,model,pose,seat,size,body){
  const ride=model.ride?.[seat];if(!ride)return null;
  const d=object.face<0?-1:1,[x,y]=seatPoint(object,model,pose,seat),at=point=>{const [a,b]=seatPoint(object,{seats:[point]},pose,0);return [(a-x)/size,(b-pose.y)/size];};
  const hip=(y-pose.y)/size,ankle=.16,[fx,fy]=at(ride.feet),down=fy+ankle-hip,k=Math.min(1,.985*(body.leg[0]+body.leg[1])/Math.hypot(fx,down)),foot=[fx*k,hip+down*k-ankle],hand=ride.hands?at(ride.hands):[d*.42,hip+.1],held=!!ride.hands;
  return {side:!ride.toward,d,hip,feet:[foot,[foot[0]+d*.07,foot[1]+.03]],lean:d*.1,left:hand,right:hand,fixed:{left:held,right:held},grip:{left:held,right:held}};
}
export const reach=(object,model)=>{const size=extent([...model.shapes,...(model.parts??[]).flatMap(p=>p.shapes)]);return {half:size.half*object.scale+.3,top:size.top*object.scale}};
/** Everywhere the object goes, for the camera. */
export function objectBounds(object,model,actions){
  const {half,top}=reach(object,model),mine=actions.filter(a=>a.subject===object.id);
  const xs=[object.x,...mine.flatMap(a=>a.points?.map(p=>p[0])??[a.targetX??object.x])];
  const climb=mine.reduce((sum,a)=>sum+(a.kind==='fly'?a.height??2:0),0),ys=[object.y+climb,...mine.flatMap(a=>a.points?.map(p=>p[1])??[])];
  return {lo:Math.min(...xs)-half,hi:Math.max(...xs)+half,top:Math.max(object.y,...ys)+top+.4,at:t=>({x:objectPose(object,model,actions,t).x,margin:half})};
}
const seen=new WeakMap(),wholes=new WeakMap();
/** The model as this object shows it: from the front or the back when asked and nobody rides it, and its own left side when it faces left. */
export function sideOf(model,object){
  const side=model.sides?.[object.view]&&!object.riders?.length?object.view:object.face<0?'left':null,own=model.sides?.[side];if(!own)return model;
  if(!seen.has(model))seen.set(model,{});
  return seen.get(model)[side]??=(({sides:_sides,parts:_parts,seats:_seats,...rest})=>({...rest,...own}))(model);
}
/** The shapes of a model in the order they are drawn, cut where a wheel or a rider belongs between them. */
function layersOf(model,parts=model.parts??[],riders=[]){
  const all=[...parts,...riders],end=model.shapes.length,cuts=[...new Set([...all.map(p=>Math.min(p.before??end,end)),end])].sort((a,b)=>a-b);let from=0;
  return cuts.flatMap(cut=>{const row=[{shapes:model.shapes.slice(from,cut)},...all.filter(p=>Math.min(p.before??end,end)===cut)];from=cut;return row;});
}
/** A vehicle put down like a thing, not as something that moves: its wheels are drawn into it. */
export function parked(model){
  if(!model.parts?.length)return model;
  if(!wholes.has(model))wholes.set(model,{...model,shapes:layersOf(model).flatMap(({shapes,pivot})=>pivot?shapes.map(s=>({...s,points:s.points.map((v,i)=>v+(s.type==='ellipse'&&i>1?0:pivot[i%2]))})):shapes)});
  return wholes.get(model);
}
/** The same drawing in a thin layer, so a whole person fits between two shapes of a vehicle. */
const thin=node=>({...node,z:(node.z??0)*.01,...(node.children?{children:node.children.map(thin)}:{})});
/** `riders` are the people who sit on it, each with the seat and the drawing, for a vehicle that says where they belong. */
export function objectElements(object,model,pose,n,riders=[]){
  const face=object.face??1;
  // Letters are turned back when the object faces the other way, so they never read mirrored.
  const drawn=(shape,z)=>{if(shape.type!=='text'||face>0)return jsx(Shape,{shape,z});const p=shape.points,x=(p[0]+p[2])/2,half=Math.abs(p[2]-p[0])/2;return jsx('group',{position:[x,0,0],scale:[-1,1,1]},jsx(Shape,{shape:{...shape,points:[-half,p[1],half,p[3]]},z}))};
  // However many shapes there are, all of them fit in the layer of this one object.
  const layers=layersOf(model,(model.parts??[]).map((part,i)=>({...part,angle:pose.partAngles[i]})),riders.map(r=>({...model.ride[r.seat],nodes:r.nodes}))),step=Math.min(.0007,.019/layers.reduce((sum,l)=>sum+(l.shapes?.length??0),0));
  const shapes=list=>list.flatMap((shape,i)=>[!shape.glow&&jsx(Edge,{shape,z:i*step}),drawn(shape,(i+.5)*step)]);
  // A vehicle carrying someone is drawn over them, so the hull covers their legs, unless it says who sits where.
  const z=riders.length?1.3+n*.15:(object.riders?.length&&!model.ride?1.6:.4)+n*.02,people=[];let below=0;
  const body=jsx('group',{position:[pose.x,pose.y,z],rotation:[0,0,pose.rot],scale:[object.scale*face,object.scale,1]},
    layers.map(({shapes:list,nodes,pivot=[0,0],angle=0,spin})=>{
      const at=below;if(nodes){people.push(jsx('group',{position:[0,0,z+at]},nodes.map(node=>jsx('node',{node:thin(node)}))));below+=.02;return null;}
      below+=list.length*step;return jsx('group',{position:[...pivot,at],rotation:[0,0,angle],scale:spin==='propeller'?[1,Math.cos(angle),1]:1},shapes(list));}));
  if(riders.length)return [body,people];
  if(model.category!=='water')return body;
  return [body,jsx(Rect,{x:pose.x,y:object.y-6+.15,w:40,h:12,c:'#4e6376',opacity:.55,z:z+.1})];
}

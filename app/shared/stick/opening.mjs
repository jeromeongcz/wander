/** Opening a tin or box: it is set in front of the one opening it, both hands take the lid, and the lid lifts. */
import {jsx,Poly,Capsule,Oval} from './art/runtime.mjs';
import {boxOf} from './dressing.mjs';
import {ease} from './motion.mjs';

const lidded=/\b(tin|box|chest|case)\b|lunch/i;
export function findOpening(props,models,actors,actions){
  for(const action of actions.filter(a=>a.kind==='open'||a.kind==='custom'&&/open/i.test(a.movement??''))){
    const actor=actors.find(a=>a.id===action.subject);if(!actor)continue;
    const at=props.findIndex(p=>!p.holder&&(action.kind!=='open'||p.asked===action.object)&&Math.abs(p.x-actor.x)<=2.2&&lidded.test(models.find(m=>m.id===p.model)?.name??''));
    if(at>=0)return {actor:actor.id,action,at,props:props.map((p,i)=>i===at?{...p,x:actor.x,front:true}:p)};
  }
  return null;
}
/** How far the lid is open (0 to 1) and how firmly the hands are on it. */
export function lidAt(action,t){
  const end=action.start+action.duration;
  return {open:ease((t-action.start)/action.duration),grip:ease((t-action.start+.3)/.3)*(1-ease((t-end-.1)/.4))};
}
/** The lid over one placed prop: it covers the top when shut and stands up behind when open. */
export function lidShape(prop,model,open){
  const boxes=model.shapes.map(boxOf),lo=Math.min(...boxes.map(b=>b[0])),low=Math.min(...boxes.map(b=>b[1])),hi=Math.max(...boxes.map(b=>b[2])),high=Math.max(...boxes.map(b=>b[3]));
  const hinge=prop.y+high*prop.scale,depth=(high-low)*prop.scale*.5;
  return {lo:prop.x+lo*prop.scale,hi:prop.x+hi*prop.scale,hinge,edge:hinge-depth+2*depth*open,color:model.shapes[0].color};
}
export function Lid({lo,hi,hinge,edge,color}){
  const ink='#1a1723',points=[[lo,hinge],[hi,hinge],[hi,edge],[lo,edge]];
  return [jsx(Poly,{points,c:color,z:1.75}),...points.map((a,i)=>jsx(Capsule,{key:i,a,b:points[(i+1)%4],width:.07,c:ink,z:1.752}))];
}
export function Grip({x,y,size,skin}){
  return [jsx(Oval,{x,y,rx:.13*size,c:'#1a1723',z:1.78}),jsx(Oval,{x,y,rx:.09*size,c:skin,z:1.781})];
}

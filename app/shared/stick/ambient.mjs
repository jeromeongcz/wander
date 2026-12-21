/** Small repeating movement for scenery. Only tagged shapes move, and only as a function of time. */
import {jsx,Oval} from './art/runtime.mjs';

export const ambientKinds=['sway','ripple','drift','flicker','smoke','spin','bob'];
const strength={still:0,gentle:1,lively:2.5};

export function ambientNodes(nodes,t,{life='gentle',wind=0,seed=0},view){
  const power=strength[life]??1;
  let index=0;
  const move=node=>{
    const children=node.children?.map(move),tagged=node.ambient||node.depth;
    if(!tagged)return children?.some((child,i)=>child!==node.children[i])?{...node,children}:node;
    const out={...node,...(children?{children}:{})},phase=seed+index++*1.7;
    // Far shapes travel with the camera, so near ones slide past them.
    if(node.depth)out.x=(out.x??0)+view.x*node.depth;
    if(!power)return out;
    switch(node.ambient){
      case 'sway':if(out.rot!==undefined)out.rot+=.025*power*(1+wind*2)*Math.sin(t*1.3+phase);break;
      case 'ripple':out.x=(out.x??0)+.14*power*Math.sin(t*2+phase);break;
      case 'drift':out.x=(out.x??0)+.12*power*t*(1+wind);break;
      case 'flicker':out.opacity=(out.opacity??1)*(.8+.2*Math.sin(t*17+phase)*Math.sin(t*7.3));break;
      case 'smoke':{const rise=(t*.4*power+phase)%2;out.y=(out.y??0)+rise;out.opacity=(out.opacity??1)*(1-rise/2);break}
      case 'spin':if(out.rot!==undefined)out.rot+=t*power;break;
      case 'bob':out.y=(out.y??0)+.07*power*Math.sin(t*2+phase);break;
    }
    return out;
  };
  return nodes.map(move);
}

/** Life every built-in setting has, whatever the style: clouds outdoors, dust in the window light indoors. */
export function decor(environment,treatment){
  if(environment==='room')return Array.from({length:9},(_,i)=>jsx('group',{key:i,ambient:'bob'},jsx(Oval,{x:-3.4+i*.45,y:2+(i*7%9)*.22,rx:.03,c:treatment.color('#fff6da'),opacity:.55,z:-.5})));
  // Behind the buildings and hills, in the open sky.
  return [-7,-1,5].map((x,i)=>jsx('group',{key:i,position:[x,6.4+i%2*.7,-1.96],ambient:'drift'},jsx(Oval,{rx:1.1,ry:.28,c:treatment.color('#eef6f6'),opacity:.75})));
}

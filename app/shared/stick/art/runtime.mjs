/** Turns the art's element tree into the flat shape lists the renderer draws. No React, no Three.js here. */
import {defaultTreatment,sketchRadius} from '../treatment.mjs';

export const Fragment=Symbol('fragment');
export const jsx=(type,props,...children)=>({type,props:{...props,children:children.length?children:props?.children}});
let treatment=defaultTreatment,background='#b3c7c8';
export const useArtworkTreatment=()=>treatment;
export const ArtworkTreatmentContext={Provider:Symbol('treatment')};

function walk(element,out){
  if(Array.isArray(element)){for(const child of element)walk(child,out);return}
  if(!element||typeof element!=='object')return;
  const {type,props}=element;
  if(typeof type==='function')walk(type(props),out);
  else if(type===Fragment)walk(props.children,out);
  else if(type===ArtworkTreatmentContext.Provider){const before=treatment;treatment=props.value;walk(props.children,out);treatment=before}
  else if(type==='color')background=props.args[0];
  else if(type==='node')out.push(props.node);
  else if(type==='group'){
    const [x=0,y=0,z=0]=props.position??[],scale=props.scale??1,[sx,sy]=Array.isArray(scale)?scale:[scale,scale],children=[];
    walk(props.children,children);
    out.push({kind:'group',x,y,z,rot:props.rotation?.[2]??0,scale:sx,sy,children,...(props.ambient?{ambient:props.ambient}:{}),...(props.depth?{depth:props.depth}:{})});
  }else throw new Error('Unknown art element: '+String(type));
}
export function resolve(element){
  treatment=defaultTreatment;background='#b3c7c8';
  const nodes=[];walk(element,nodes);return {background,nodes};
}

const node=value=>jsx('node',{node:value});
const turn=(x,y,angle)=>[x*Math.cos(angle)-y*Math.sin(angle),x*Math.sin(angle)+y*Math.cos(angle)];
export function Oval({x=0,y=0,z=0,rx=1,ry=rx,c,angle=0,opacity=1}){
  const color=treatment.color(c);
  if(!treatment.rough||Math.min(rx,ry)<=.16)return node({kind:'oval',x,y,z,rx,ry,color,rot:angle,opacity});
  // Hand-drawn contour: the same irregular edge every frame.
  const points=Array.from({length:64},(_,i)=>{const a=i/64*Math.PI*2,r=sketchRadius(i,64),[px,py]=turn(Math.cos(a)*r*rx,Math.sin(a)*r*ry,angle);return [x+px,y+py]});
  return node({kind:'poly',points,color,z,opacity});
}
// Hand-drawn edges: long sides bend a little, the same way every frame.
const wobble=points=>points.flatMap(([ax,ay],i)=>{
  const [bx,by]=points[(i+1)%points.length],length=Math.hypot(bx-ax,by-ay),steps=Math.min(24,Math.floor(length/.45));
  return Array.from({length:steps||1},(_,k)=>{const f=k/(steps||1),push=k?.035*Math.sin((ax+by)*7+k*2.3):0;return [ax+(bx-ax)*f-(by-ay)/length*push,ay+(by-ay)*f+(bx-ax)/length*push]});
});
export function Rect({x=0,y=0,z=0,w,h,c,r=0,opacity=1}){
  const points=[[-w/2,-h/2],[w/2,-h/2],[w/2,h/2],[-w/2,h/2]].map(([px,py])=>{const [a,b]=turn(px,py,r);return [x+a,y+b]});
  return node({kind:'poly',points:treatment.rough?wobble(points):points,color:treatment.color(c),z,opacity});
}
export function Poly({points,c,z=0,opacity=1}){return node({kind:'poly',points:treatment.rough?wobble(points):points,color:treatment.color(c),z,opacity})}
export function Path({cmd,c,z=0}){
  const points=[];
  for(const [type,...a] of cmd){
    const from=points.at(-1);
    if(type==='M'||type==='L')points.push([a[0],a[1]]);
    else if(type==='Q'||type==='C'){
      const control=[from,[a[0],a[1]],[a[2],a[3]]];if(type==='C')control.push([a[4],a[5]]);
      // Bezier curves as 12 straight pieces (de Casteljau).
      for(let i=1;i<=12;i++){let p=control;while(p.length>1)p=p.slice(1).map((q,j)=>[p[j][0]+(q[0]-p[j][0])*i/12,p[j][1]+(q[1]-p[j][1])*i/12]);points.push(p[0])}
    }
  }
  return node({kind:'poly',points,color:treatment.color(c),z,opacity:1});
}
export function Capsule({a,b,width,c,z=0}){return node({kind:'capsule',a,b,width,color:treatment.color(c),z})}
export function Label({x,y,z,w,h,text,color,background:fill}){return node({kind:'text',x,y,z,w,h,text,color:treatment.color(color),background:treatment.color(fill)})}
/** Real letters inside a box, with nothing behind them. */
export function Words({x,y,z,w,h,text,c}){return node({kind:'text',x,y,z,w,h,text,color:treatment.color(c),background:''})}
export function Sky({c}){return jsx('color',{attach:'background',args:[treatment.color(c)]})}

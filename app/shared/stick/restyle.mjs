/** The painted homes and places in the look of the other art styles: the same drawing with that style's colours, line and fills. */
import {treatmentColor,variantStyleIds} from './treatment.mjs';
import {blend,luma} from './paint.mjs';

/** How heavy the lines are, and whether a shape is one plain colour instead of lit from one side. */
const looks={'Bold Line Stickman':{line:1.55,flat:true},'Soft Illustrated Stickman':{line:.7},'Minimal Line Stickman':{line:.6,flat:true},'Hand-Drawn Stickman':{line:.85,flat:true},'Graphic Novel Stickman':{line:1.7},'Monochrome Stickman':{line:1},'Storybook Cartoon':{line:1.2,flat:true}};
/** These two turn every colour to paper, so the hour is laid over them again; lit windows and lamps stay bright. */
const paper=['Minimal Line Stickman','Hand-Drawn Stickman'],hours={sunset:[1,.86,.76],night:[.5,.55,.74]};
const dimmed=(c,by)=>'#'+by.map((k,i)=>Math.round(parseInt(c.slice(1+i*2,3+i*2),16)*k).toString(16).padStart(2,'0')).join('');
const known=new Map();
function colorOf(style,c,time){
  if(!variantStyleIds.includes(style)&&style!=='Soft Illustrated Stickman')return c;
  const key=style+time+c;let out=known.get(key);
  if(!out){if(known.size>4000)known.clear();out=style==='Soft Illustrated Stickman'?(c==='#1a1723'?'#453630':c):treatmentColor(style,c);if(paper.includes(style)&&hours[time]&&/^#[a-f\d]{6}$/i.test(c)&&!(luma(c)>185&&parseInt(c.slice(1,3),16)>parseInt(c.slice(5),16)))out=dimmed(out,hours[time]);known.set(key,out);}
  return out;
}
export function restyle(nodes,style,time){
  const {line=1,flat}=looks[style]??{},tint=c=>colorOf(style,c,time);
  const fill=f=>{
    if(!f||typeof f==='string')return f&&tint(f);
    if(f.p)return {...f,a:tint(f.a),b:tint(f.b)};
    // Only plain light from one side is flattened; a sky, a sea or a glow stays a gradient.
    if(flat&&f.l&&f.c.length===2&&f.c.every(stop=>stop[2]===undefined))return tint(blend(f.c[0][1],f.c[1][1],.5));
    return {...f,c:f.c.map(([at,c,a])=>[at,tint(c),a])};
  };
  const item=i=>!i?i:Array.isArray(i)?i.map(item):i.g?{...i,g:item(i.g)}:{...i,f:fill(i.f),...(i.s?{s:fill(i.s),w:i.w*line}:{})};
  const node=n=>n.kind==='art'?{...n,items:item(n.items)}:n.kind==='group'?{...n,children:n.children.map(node)}:{...n,color:tint(n.color)};
  return nodes.map(node);
}

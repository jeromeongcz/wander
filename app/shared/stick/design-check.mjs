/** Looks at a finished design for what a person would see at once: furniture with one leg, a prop the size of a house, hair over the eyes. Advice only; nothing is refused. */
import {boxOf,isOutdoors} from './dressing.mjs';
import {realSized} from './placement.mjs';

const inside=({type,points:p},x,y)=>{
  if(type==='ellipse')return ((x-p[0])/(Math.abs(p[2])||1e-6))**2+((y-p[1])/(Math.abs(p[3])||1e-6))**2<=1;
  if(type==='rect'){const [x1,y1,x2,y2]=boxOf({type,points:p});return x>=x1&&x<=x2&&y>=y1&&y<=y2;}
  if(type!=='polygon')return false;
  let hit=false;const n=p.length/2;
  for(let i=0,j=n-1;i<n;j=i++){const [ax,ay,bx,by]=[p[i*2],p[i*2+1],p[j*2],p[j*2+1]];if(ay>y!==by>y&&x<(bx-ax)*(y-ay)/(by-ay)+ax)hit=!hit;}
  return hit;
};
const reach=(shapes,want)=>shapes.map(boxOf).filter(want);

/** A yard or a street that is drawn with the walls and the ceiling of a room. */
export const roomedIn=design=>isOutdoors(design?.name)&&!!design.views?.some(v=>v.walls?.length);
export function designProblems(design,kind,{hair=''}={}){
  const out=[];
  if(!design)return out;
  // A place with a view is shown by that view; its flat drawing is only a stand-in.
  if(kind==='place'&&!design.views?.length){
    const wide=reach(design.shapes,b=>b[2]-b[0]>=20),covers=(lo,hi)=>wide.some(b=>b[0]<=-10&&b[2]>=10&&b[1]<=lo&&b[3]>=hi);
    if(!covers(.5,9)||!covers(-6,-.5))out.push('The wall and floor do not fill the frame, so gaps can show.');
    const boxes=design.shapes.filter(s=>['rect','polygon'].includes(s.type)).map(boxOf);
    for(const [x1,y1,x2,y2] of boxes){
      if(x2-x1<1.6||x2-x1>14||y2-y1>.7||y2>4||y2>2.6&&isOutdoors(design.name))continue; // up there, outdoors, it is a roof
      const legs=boxes.filter(b=>b[2]-b[0]<=.6&&b[3]-b[1]>.4&&b[0]>=x1-.2&&b[2]<=x2+.2&&Math.abs(b[3]-y1)<=.25&&b[1]<=.4);
      if(legs.length===1)out.push('A table or bench stands on one leg.');
      else if(legs.length&&y2>2.1)out.push('A table is too high for the people beside it.');
    }
  }
  if(kind==='place'&&roomedIn(design))out.push('It is outdoors, but drawn as a room with walls and a roof.');
  if(kind==='object'){
    const all=reach([...design.shapes,...(design.parts??[]).flatMap(p=>p.shapes.filter(()=>p.pivot[1]<1).map(s=>({...s,points:s.points.map((n,i)=>n+(s.type==='ellipse'&&i>1?0:p.pivot[i%2]))})))],()=>true);
    const w=Math.max(...all.map(b=>b[2]))-Math.min(...all.map(b=>b[0])),low=Math.min(...all.map(b=>b[1])),h=Math.max(...all.map(b=>b[3]))-low;
    if((design.category??'object')==='object'&&Math.max(w,h)>8&&!realSized(design))out.push('It is much larger than a person.');
    if(Math.max(w,h)<.2)out.push('It is too tiny to see.');
    if(low>.6)out.push('It floats above the ground instead of resting on it.');
  }
  if(kind==='character'&&(design.type??'human')==='human'){
    const eyes=[[-.39,.06],[.39,.06]],over=[...design.hairFront,...design.head.filter(s=>s.color!==design.skin&&!(s.type==='ellipse'&&s.points[2]>=.7&&s.points[3]>=.7)),...(design.face??[])];
    if(over.some(s=>eyes.some(([x,y])=>inside(s,x,y))))out.push('Hair, a hat or a face detail covers the eyes.');
    if(hair&&!/\bbald|no hair|shaved/i.test(hair)&&!design.hairBack.length&&!design.hairFront.length)out.push('It has no hair, but the description names some.');
  }
  return [...new Set(out)];
}

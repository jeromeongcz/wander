/** The bed somebody lies in, seen a little from above like the floor, so the body lies on it and not in front of it. Sizes are for a person of scale 1. */
import {jsx,Path,Poly,Oval,Capsule} from './art/runtime.mjs';
import {boxOf} from './dressing.mjs';
import {luma} from './paint.mjs';
import {mix} from './motion.mjs';
import {BED_REST} from './rig.mjs';

/** How far the bed reaches to each side of the person, how high it hides who stands behind it, and how far the head rests above the feet. */
export const BED={half:2.75,hides:2.5,rest:BED_REST};
/** Its mattress: near corner at the head, near at the foot, far at the foot, far at the head. */
const MATTRESS=[[-2.72,.86],[2.5,.86],[2.92,2.2],[-1.7,2.2]];
const INK='#1a1723',WOOD='#8a5f3c',EDGE=.055;
/** Points and curves of one side, turned for somebody who lies the other way. */
const placed=(x,size,side)=>cmd=>cmd.map(([k,...p])=>[k,...p.map((v,i)=>i%2?v*size:x+v*size*side)]);
function shape(at,cmd,c,z,size,ink=true){
  const turned=at(cmd),line=turned.filter(p=>p[0]!=='Z').map(p=>p.slice(-2));
  // The line around it: straight pieces are enough, for curves are cut into short ones below.
  return [ink&&[...line,line[0]].slice(1).map((b,i)=>jsx(Capsule,{a:line[i],b,width:2*EDGE*size,c:INK,z:z-1e-3})),jsx(Path,{cmd:turned,c,z})];
}
/** A closed soft outline through `points`, in pieces short enough to draw a line around. */
const soft=points=>{
  const out=[],n=points.length;
  for(let i=0;i<n;i++){const [a,b,c,d]=[-1,0,1,2].map(k=>points[(i+k+n)%n]);for(let q=0;q<6;q++){const t=q/6,f=j=>.5*(2*b[j]+(c[j]-a[j])*t+(2*a[j]-5*b[j]+4*c[j]-d[j])*t*t+(3*b[j]-a[j]-3*c[j]+d[j])*t*t*t);out.push([out.length?'L':'M',f(0),f(1)]);}}
  return [...out,['Z']];
};
const box=(x1,y1,x2,y2)=>[['M',x1,y1],['L',x2,y1],['L',x2,y2],['L',x1,y2],['Z']];

/** Everything under the person. */
export function Bed({x,size,side,z=.6}){
  const at=placed(x,size,side),put=(cmd,c,k,ink)=>shape(at,cmd,c,z+k,size,ink);
  return [
    jsx(Oval,{x,y:.02*size,rx:2.95*size,ry:.17*size,c:'#1a1723',opacity:.28,z:z-.01}),
    // The head end and the foot end go back with the bed, each between two posts.
    put([['M',-2.78,.5],['L',-1.76,1.9],['L',-1.76,3.12],['L',-2.78,2.02],['Z']],'#74492b',.001),
    put([['M',-2.78,1.8],['L',-1.76,2.92],['L',-1.76,3.2],['L',-2.78,2.12],['Z']],'#9a6b45',.0015),
    put(box(-1.84,1.7,-1.62,3.34),WOOD,.002),
    put([['M',2.56,.2],['L',2.96,1.3],['L',2.96,2.42],['L',2.56,1.1],['Z']],'#74492b',.001),
    put(box(2.86,.62,3.04,2.56),WOOD,.002),
    // The sheet on the mattress, and the front of both.
    put([['M',...MATTRESS[0]],['L',...MATTRESS[1]],['L',...MATTRESS[2]],['L',...MATTRESS[3]],['Z']],'#f1ebdf',.003),
    put([['M',-2.72,.5],['L',2.5,.5],['L',2.5,.86],['L',-2.72,.86],['Z']],'#d9cfbd',.005),
    put(box(-2.76,.2,2.52,.52),WOOD,.007),
    put(box(-2.92,0,-2.64,2.24),WOOD,.009),put(box(2.42,0,2.68,1.22),WOOD,.009),
    // A pillow that the head sinks into.
    put(soft([[-2.36,1.12],[-1.8,1.16],[-1.16,1.04],[-.86,1.6],[-.5,2.26],[-1.1,2.24],[-1.72,2.42],[-1.98,1.8]]),'#fdfaf2',.011),
    put(soft([[-2.02,1.32],[-1.6,1.32],[-1.24,1.26],[-1.0,1.66],[-.78,2.08],[-1.2,2.1],[-1.62,2.2],[-1.8,1.78]]),'#e9e3d6',.013,false)];
}
/** The blanket over somebody in bed, laid over the mattress as the bed is seen. `top` is the mattress: near corner at the head, near at the foot, far at the foot, far at the head.
 * `head` and `feet` are where the person lies, `size` how large they are, `pull` how far it is drawn up. While the arms are busy it lies over the waist, else it is `snug` under the chin. `drop` is how far it hangs down in front. */
export function Blanket({top:[a,d,c,b],head,feet,size,pull=1,snug=true,drop=.55,color='#5f86b3',stripe='#9dbbdb',z=2.4}){
  if(pull<=.05)return null;
  const both=(p,q,t)=>[mix(p[0],q[0],t),mix(p[1],q[1],t)],on=(u,v)=>both(both(a,d,u),both(b,c,u),v),along=t=>both(head,feet,t),tone=(by,own=color)=>'#'+[1,3,5].map(i=>Math.min(255,Math.round(parseInt(own.slice(i,i+2),16)*by)).toString(16).padStart(2,'0')).join('');
  // Where a point of the picture is on the mattress: along it and across it.
  const spot=p=>{let u=.3,v=.4;for(let n=0;n<8;n++){const o=on(u,v),du=[on(u+.01,v)[0]-o[0],on(u+.01,v)[1]-o[1]],dv=[on(u,v+.01)[0]-o[0],on(u,v+.01)[1]-o[1]],k=(du[0]*dv[1]-du[1]*dv[0])/.01||1e-6,[x,y]=[p[0]-o[0],p[1]-o[1]];u+=(x*dv[1]-y*dv[0])/k;v+=(du[0]*y-du[1]*x)/k;}return [u,v];};
  const start=snug?.27:.6,chest=along(start),[cu,cv]=spot(chest).map((n,i)=>Math.min(i?.75:.72,Math.max(i?.2:.1,n))),edge=mix(.95,cu,pull),rise=v=>size*.4*Math.exp(-(((v-cv)/.26)**2)),lift=(u,v,k=1)=>{const p=on(u,v);return [p[0],p[1]+rise(v)*k];},hang=(u,by=1)=>{const p=on(u,0);return [p[0],p[1]-size*drop*by];};
  const vs=[0,.16,.32,.48,.64,.82,1],hem=[.98,.86,.74,.62,.5,.38,.26,.14].filter(u=>u>edge+.05),plain=points=>points.map((p,i)=>[i?'L':'M',...p]).concat([['Z']]),keep=cmd=>cmd,put=(cmd,c,k,ink)=>shape(keep,cmd,c,z+k,size,ink);
  const wide=Math.hypot(feet[0]-head[0],feet[1]-head[1])||1,n=[-(feet[1]-head[1])/wide,(feet[0]-head[0])/wide],s=n[1]<0?-1:1,off=(t,k)=>{const p=along(t);return [p[0]+n[0]*k*size*s,p[1]+n[1]*k*size*s];},from=mix(.95,start+.02,pull);
  const body=k=>[[from,.4],[mix(from,1,.3),.38],[mix(from,1,.6),.27],[.93,.3],[1.03,.36],[1.09,.06],[1.03,-.2],[.9,-.22],[mix(from,1,.6),-.3],[mix(from,1,.3),-.38],[from,-.42]].map(([t,w])=>off(t,w*k));
  const fold=(p,q,r,w=.045)=>[p,both(both(p,q,.5),both(q,r,.5),.5),r].slice(1).map((e,i,all)=>jsx(Capsule,{a:i?all[i-1]:p,b:e,width:w*size,c:tone(.8),z:z+.008}));
  const band=(u1,u2)=>[plain([...vs.map(v=>lift(u1,Math.min(v,.89))),...[...vs].reverse().map(v=>lift(u2,Math.min(v,.89)))]),plain([on(u1,0),on(u2,0),hang(u2,.95),hang(u1,.95)])],gap=(.96-edge)/5,stripes=[[edge+.012,edge+.045],...[1,2,3,4].map(n=>[edge+gap*n,edge+gap*n+.035])];
  const border=(h1,h2)=>{const us=[edge+.01,...[...hem].reverse(),.985],at=h=>us.map((u,i)=>hang(u,h*(i%2?1:.96)));return plain([...at(h1),...at(h2).reverse()]);};
  return [
    // Both have their line below both colours, so only the outline of the whole shows: the blanket, and the body that lifts it.
    put(soft([...vs.map(v=>lift(edge,v)),on(mix(edge,1,.5),1),on(.95,1),on(.985,.8),on(.99,.5),on(.99,.2),on(.98,.02),...hem.map((u,i)=>hang(u,i%2?.92:1.04)),hang(edge,1)]),color,0),
    put(soft([...(snug?[[from-.03,.5],[from+.05,.72],[mix(from,1,.3),.7],[mix(from,1,.55),.5]].map(([t,w])=>off(t,w)):body(1.12).slice(0,3)),...body(1.12).slice(3)]),color,0),
    // It is darker where it falls over the edge, and under the body.
    put(plain([on(edge+.01,0),on(.98,0),...hem.map((u,i)=>hang(u,i%2?.86:.98)),hang(edge+.01,.95)]),tone(.88),.002,false),
    put(soft(body(1).map(([x,y])=>[x,y-.1*size])),tone(.93),.003,false),
    put(soft(body(.92)),tone(1.06),.004,false),
    ...stripes.flatMap(([u1,u2])=>band(u1,u2).map((cmd,i)=>put(cmd,i?tone(.88,stripe):stripe,.005+i*1e-4,false))),
    ...[[.66,.74],[.8,.85]].map(([p,q])=>put(border(p,q),tone(.88,stripe),.0055,false)),
    ...fold(off(from+.08,-.5),off(mix(from,1,.3),-.44),off(mix(from,1,.45),-.52)),...fold(off(mix(from,1,.5),-.02),off(mix(from,1,.75),.04),off(.95,0)),...fold(off(from+.04,.2),off(from+.12,.12),off(from+.2,.16)),...hem.slice(1,-1).filter((_,i)=>i%2===0).flatMap(u=>fold(hang(u,.9),hang(u,.45),on(u+.01,.02)))];
}
/** The same for a bed seen from its foot end: the mattress goes away from us, and the blanket falls over its near end. `top` is as in the picture: near left, near right, far right, far left. */
export function FootBlanket({top:[a,d,c,b],head,feet,size,pull=1,snug=true,color='#5f86b3',stripe='#9dbbdb',z=2.4}){
  if(pull<=.05)return null;
  const both=(p,q,t)=>[mix(p[0],q[0],t),mix(p[1],q[1],t)],on=(u,v)=>both(both(a,d,u),both(b,c,u),v),tone=(by,own=color)=>'#'+[1,3,5].map(i=>Math.min(255,Math.round(parseInt(own.slice(i,i+2),16)*by)).toString(16).padStart(2,'0')).join('');
  const long=Math.hypot(feet[0]-head[0],feet[1]-head[1])||1,neck=both(head,feet,Math.min(.9,(snug?1:1.4)*size/long)),far=Math.max(.1,Math.min(.9,(neck[1]-a[1])/(b[1]-a[1]||1)))*pull,[l,r]=[on(0,far)[0],on(1,far)[0]],mid=(neck[0]-l)/(r-l||1);
  // It lies over the body as over a hill, highest at the chest.
  const hill=(u,v)=>size*.3*(.4+.6*v/far)*Math.exp(-(((u-mid)/.3)**2)),lie=(u,v)=>{const p=on(u,v);return [p[0],p[1]+hill(u,v)];},hang=(u,by=1)=>{const p=on(u,0);return [p[0],p[1]-size*.8*by];};
  const us=[0,.14,.28,.42,.56,.7,.84,1],back=[...us].reverse(),path=points=>points.map((p,i)=>[i?'L':'M',...p]).concat([['Z']]),put=(cmd,fill,k,ink)=>shape(cmd=>cmd,cmd,fill,z+k,size,ink);
  return [
    put(soft([...us.map(u=>lie(u,far)),on(1,far*.5),on(1,0),...back.map((u,i)=>hang(u,i%2?.92:1.04)),on(0,0),on(0,far*.5)]),color,0),
    put(path([...us.map(u=>lie(u,0)),...back.map((u,i)=>hang(u,i%2?.86:.98))]),tone(.88),.002,false),
    ...[.1,.32,.54,.76].flatMap((u,i)=>[put(path([lie(u,far*.97),lie(u+.07,far*.97),lie(u+.07,0),lie(u,0)]),stripe,.005+i*1e-4,false),put(path([lie(u,0),lie(u+.07,0),hang(u+.07,.88),hang(u,.88)]),tone(.88,stripe),.006+i*1e-4,false)]),
    put(path([...us.map(u=>lie(u,far*.98)),...back.map(u=>lie(u,far*.86))]),tone(1.1),.007,false)];
}
/** The same over the app's own bed. */
export function OwnBlanket({x,size,side,...rest}){
  const p=(u,v)=>[x+u*size*side,v*size],w=Math.cos(BED.rest),h=Math.sin(BED.rest);
  return jsx(Blanket,{...rest,size,top:MATTRESS.map(q=>p(...q)),head:p(-1.34*w,1.65+1.34*h),feet:p(2.16*w,1.65-2.16*h)});
}
/** A designed room often has a bed of its own. While somebody lies in the app's bed that one steps aside, so there are never two. It is known by its pale mattress with a pale pillow on it. */
const cleared=new WeakMap();
export function withoutBed(model){
  if(cleared.has(model))return cleared.get(model);
  const {shapes=[]}=model,boxes=shapes.map(boxOf),pale=i=>/^#/.test(shapes[i].color??'')&&luma(shapes[i].color)>=205,wide=b=>b[2]-b[0],tall=b=>b[3]-b[1];
  const bed=boxes.find((b,i)=>shapes[i].type!=='ellipse'&&pale(i)&&wide(b)>=2.5&&wide(b)<=7&&tall(b)>=.3&&tall(b)<=1.1&&b[1]>=.3&&b[1]<=1.3&&
    boxes.some((p,j)=>j!==i&&pale(j)&&wide(p)>=.6&&wide(p)<=2.4&&tall(p)>=.2&&tall(p)<=1&&p[0]>=b[0]-.2&&p[2]<=b[2]+.2&&p[1]>=b[1]&&p[1]<=b[3]+.3&&p[3]>b[3]));
  const out=bed?{...model,shapes:shapes.filter((_,i)=>{const b=boxes[i];return !(b[0]>=bed[0]-.55&&b[2]<=bed[2]+.55&&b[1]>=-.35&&b[3]<=bed[3]+2);})}:model;
  cleared.set(model,out);return out;
}

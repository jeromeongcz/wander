/** Drawing helpers of the Storybook Cartoon 3D rig. One unit is one pixel of the owner's family picture; y runs down and a part hangs from its joint at 0,0. */
import {light,dark,blend} from '../paint.mjs';

export const INK='#1b0f0a',W=5.2,GOLD='#ffc766';
/** How much thicker the lines of Cinematic Cartoon 3D are: its finish draws them so, and the joints of its people leave room for it. */
export const BOLD=1.5;
export const n=v=>Math.round(v*100)/100,mix=(a,b,t)=>a+(b-a)*t;
export const P=(d,f,s,w,o)=>({d,f,s,w,...(o===undefined?{}:{o})}),E=(x,y,a,b,f,s,w,o,r)=>({e:[n(x),n(y),n(a),n(b),r??0],f,s,w,...(o===undefined?{}:{o})});
export const L=(x1,y1,x2,y2,...c)=>({l:[x1,y1,x2,y2],c}),glow=(x,y,r,c,a)=>E(x,y,r,r,{q:[n(x),n(y),r],c:[[0,c,a],[1,c,0]]});
const read=new Map();
/** Moves every point of a path. The path may hold only M, L, C, Q and Z with absolute numbers. */
export function map(d,f){
  // Every picture of a video moves the same paths, so each one is taken apart only once.
  let parts=read.get(d);if(!parts){parts=[];let end=0;for(const v of d.matchAll(/(-?\d*\.?\d+)[\s,]*(-?\d*\.?\d+)/g)){parts.push(d.slice(end,v.index),+v[1],+v[2]);end=v.index+v[0].length;}parts.push(d.slice(end));if(read.size>3000)read.clear();read.set(d,parts);}
  let out='';for(let i=0;i<parts.length-1;i+=3){const [a,b]=f(parts[i+1],parts[i+2]);out+=parts[i]+n(a)+' '+n(b);}
  return out+parts.at(-1);
}
export const weave=(c,size=60)=>({p:'fiber',a:dark(c,.24),b:light(c,.2),size});
const rim=c=>blend(light(c,.35),GOLD,.6),shade=c=>blend(dark(c,.55),'#3a1408',.2);
const box=d=>{const v=d.match(/-?\d*\.?\d+/g).map(Number),xs=v.filter((_,i)=>i%2===0);return [Math.min(...xs),Math.max(...xs)];};
/** A closed shape: colour, weave, shade towards the right, gold light on the upper left edge, its folds, and ink. `edge` is the inked line when it is not the whole outline. */
export function form(d,c,{cloth=true,folds=[],edge=d,gold=.75,ink=W,soft=.34,size,pattern}={}){
  const [a,b]=box(d),s=shade(c);
  return [ink&&P(edge,undefined,INK,ink),P(d,c),pattern&&P(d,pattern),cloth&&P(d,weave(c,size)),{clip:d,g:[P(d,L(a,0,b,0,[0,s,0],[.5,s,0],[1,s,soft])),folds,{gilt:true,m:[1,0,0,1,2.4,2.6],g:[P(edge,undefined,rim(c),ink?7:4,gold)]},{m:[1,0,0,1,-3,-3],g:[P(edge,undefined,s,10,.2)]}]},ink&&P(edge,undefined,INK,ink)];
}
/** A fold: a soft wedge of shade from one point to another, thin at the tip, `w` wide where it starts. */
export const fold=(c,x1,y1,x2,y2,w,o=.3,bow=-8)=>({crease:true,...P(`M${x1} ${y1} Q${(x1+x2)/2} ${(y1+y2)/2+bow} ${x2} ${y2} Q${(x1+x2)/2} ${(y1+y2)/2+bow+w} ${x1} ${y1+w*1.2} Z`,dark(c,.55),undefined,0,o)});
export const crease=(d,c,w=2.2,o=.75)=>({crease:true,...P(d,undefined,dark(c,.6),w,o)});

/** Smooth widths through the given [place, half width] knots, without overshoot. */
function widths(knots){
  const m=knots.map((k,i)=>{const a=knots[i-1],b=knots[i+1];if(!a||!b)return 0;const p=(k[1]-a[1])/(k[0]-a[0]),q=(b[1]-k[1])/(b[0]-k[0]);return p*q<=0?0:2*p*q/(p+q);});
  return t=>{let i=0;while(i<knots.length-2&&t>knots[i+1][0])i++;const [x0,y0]=knots[i],[x1,y1]=knots[i+1],h=x1-x0,u=(t-x0)/h,v=1-u;return y0*(1+2*u)*v*v+m[i]*h*u*v*v+y1*u*u*(3-2*u)-m[i+1]*h*u*u*v;};
}
/** A straight limb hanging from its joint, `len` long.
 * The start is a round cap without ink, a little smaller than the round end of the part it hangs from: turned any way, it hides the line inside the joint and leaves the one outside.
 * `pattern` is the print of the cloth. `end`: 'joint' closes it round and inked for the next part, a number closes it with a hem that sags so far. `left` and `right` are half widths; `inkFrom` is where the full ink of each side begins; `ring` is a thinner line round the start and down to there.  */
export function limb({len,left,right=left,color,end='joint',cloth=false,inkFrom=[0,0],ring=0,gold=.7,folds=[],up=0,cap:flat=1,pattern,bold}){
  const l=widths(left),r=widths(right),N=36,at=i=>i/N,side=(f,s)=>Array.from({length:N+1},(_,i)=>[s*f(at(i)),at(i)*len]),a=side(l,-1),b=side(r,1),p=([x,y])=>`${n(x)} ${n(y)}`,line=q=>q.map(p).join(' L');
  const round=(x0,x1,y,down,tall=1)=>Array.from({length:17},(_,i)=>{const w=Math.PI*i/16,m=(x0+x1)/2,h=Math.abs(x1-x0)/2;return [m+(x0-m)*Math.cos(w),y+(down?1:-1)*h*tall*Math.sin(w)];}),i0=(bold?W*BOLD:W)/2-.5;
  const cap=up?[[b[0][0]-i0,-up],[a[0][0]+i0,-up]]:round(b[0][0]-i0,a[0][0]+i0,0,false,flat),bottom=end==='joint'?' L'+line(round(a[N][0],b[N][0],len,true)):` Q${n((a[N][0]+b[N][0])/2)} ${n(len+end*2)} ${p(b[N])}`;
  const d=`M${line(a)}${bottom} L${line([...b].reverse())} L${line(cap)} Z`,cut=(q,t)=>q.slice(Math.round(t*N)),ink=`M${line(cut(a,inkFrom[0]))}${bottom} L${line(cut(b,inkFrom[1]).reverse())}`;
  // Light and shade begin and end thin, so nothing shows where two parts meet.
  const band=(q,s,w,from,to)=>{const k=q.slice(Math.round(from*N),Math.round(to*N)+1),z=k.length-1;return `M${line(k)} L${line([...k].reverse().map(([x,y],i)=>[x+s*w*Math.min(1,2.4*Math.sin(Math.PI*(z-i)/z)),y]))} Z`;};
  // The next part covers a round end, so the shading has to be over before it.
  const s=shade(color),stop=end==='joint'?Math.max(.4,1-b[N][0]*.95/len):.99;
  return {d,items:[P(ink,undefined,INK,W),P(d,color),pattern&&P(d,pattern),cloth&&P(d,weave(color)),{clip:d,g:[{crease:true,g:[P(band(b,-1,b[0][0]*.62,.02,stop),s,undefined,0,cloth?.2:.15),P(band(b,-1,b[0][0]*.3,.02,stop),s,undefined,0,cloth?.18:.14)]},folds,{crease:true,...P(band(a,1,cloth?5:7,.03,stop),rim(color),undefined,0,cloth?gold*.6:gold)}]},P(ink,undefined,INK,W),ring&&P(`M${line(round(b[0][0],a[0][0],0,false,flat))}`+[a,b].map((q,i)=>inkFrom[i]?` M${line(q.slice(0,Math.round(inkFrom[i]*N)+2))}`:'').join(''),undefined,INK,ring,ring<W?.9:1)]};
}
/** One lock of hair: `[x,y]` is its tip, `long` how far it reaches back towards the crown, `wide` its width, `bow` how far it arches away from the head and `curl` how far the tip hooks outwards. A string is a drawn path. */
export function leaf([x,y,long,wide,bow=0,curl=0],[fx,fy],[cx,cy]){
  const l=Math.hypot(fx-x,fy-y)||1,ux=(fx-x)/l,uy=(fy-y)/l,[rx,ry]=[x+ux*long,y+uy*long],out=(rx+x)/2*-uy+(ry+y)/2*ux>cx*-uy+cy*ux?1:-1,p=(t,v)=>`${n(rx+(x-rx)*t-uy*out*v)} ${n(ry+(y-ry)*t+ux*out*v)}`;
  // Its root is open: it grows out of the hair under it.
  return {at:`M${n(x)} ${n(y)} L${n(rx)} ${n(ry)}`,d:`M${p(0,wide*.3)} C${p(.34,wide*.62+bow)} ${p(.74,wide*.3+bow-curl)} ${p(1,0)} C${p(.8,-wide*.22+bow*.8-curl)} ${p(.36,-wide*.58+bow*.7)} ${p(0,-wide*.4)}`};
}

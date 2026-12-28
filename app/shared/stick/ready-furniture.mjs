import {tools as kit} from './ready-draw.mjs';
/** The app's own wooden table and wooden chair, built from boards and posts and seen a little from above and from the left. One metre is about 2.7 units, so the table is 1.95 high and the seat 1.2 beside a grown-up of 4.5. */
const STEP=314,{area,tint,line}=kit(v=>v/STEP,v=>v/STEP,STEP);
const TURN=.42,TILT=.33,FAR=16,SCALE=FAR*STEP;
// How light each side of a board is: its top, its front and its left end.
const wood={top:['#c78445','#dba05a','#a96a34','#f3cc8c'],front:['#a9652f','#ba773b','#8d5025','#dda463'],left:['#8b4f24','#9b5e2d','#713c19','#bb8248']};
/** Where a corner of the furniture is in the picture. The nearest foot stands on the ground. */
const camera=foot=>{
  const at=([x,y,z])=>{const c=Math.cos(TURN),s=Math.sin(TURN),d=z*c-x*s,far=FAR-d*Math.cos(TILT)-y*Math.sin(TILT);return [SCALE*(x*c+z*s)/far,SCALE*(y*Math.cos(TILT)-d*Math.sin(TILT))/far];},[,low]=at(foot);
  return p=>{const [x,y]=at(p);return [x,y-low];};
};
/** The same marks every time: a small number maker that starts from the board's own number. */
const dice=seed=>()=>{seed=(seed*16807+11)%2147483647;return seed/2147483647;};
/** One side of a board. `at` goes from the length and the width of the board, both 0 to 1, to the picture; the grain runs along the length. */
function face(at,[base,light,dark,edge],long,wide,seed,{lit=true,crack,plain}={}){
  const roll=dice(seed*7919+13),n=Math.max(4,Math.round(wide*22)),a=Math.min(.12,.02/long),b=Math.min(.2,.02/wide),mix=(from,to)=>from+(to-from)*roll();
  // A streak is a thin leaf along the grain.
  const leaf=(color,u,v,l,w)=>tint(color,...[[u,v],[u+l*.3,v-w],[u+l*.7,v-w*.8],[u+l,v],[u+l*.65,v+w],[u+l*.25,v+w*.7]].map(([p,q])=>at(Math.min(.985,Math.max(.015,p)),Math.min(.97,Math.max(.03,q)))));
  const streaks=(color,count,l,w)=>Array.from({length:count},()=>{const size=Math.min(.6,mix(...l)/long);return leaf(color,mix(.02,.97-size),mix(.08,.92),size,mix(...w)/wide);});
  const knot=()=>{const u=mix(.12,.88),v=mix(.3,.7),ring=k=>Array.from({length:8},(_,i)=>at(u+k*.045/long*Math.cos(i*Math.PI/4),v+k*.024/wide*Math.sin(i*Math.PI/4)));return [tint(dark,...ring(1.15)),tint('#5a2f15',...ring(.5))];};
  return [(plain?tint:area)(base,...[[a,0],[1-a,0],[1,b],[1,1-b],[1-a,1],[a,1],[0,1-b],[0,b]].map(p=>[...at(...p),1])),
    ...streaks(light,Math.ceil(n*.7),[.4,1],[.03,.055]),...streaks(dark,Math.ceil(n*.8),[.25,.7],[.018,.034]),...streaks(light,n,[.3,.8],[.004,.008]),...streaks(dark,Math.ceil(n*1.6),[.25,.9],[.003,.007]),
    ...(long>.8?knot():[]),...(long>2.4?knot():[]),
    ...(crack?[line('#4a2410',5,at(crack[0],.04),at(crack[0]+.03,.5),at(crack[0]+.035,.93))]:[]),
    // The worn edge that catches the light.
    ...(lit?[line(edge,6,at(.03,.05),at(.3,.045),at(.62,.06),at(.97,.05))]:[])];
}
/** A board or a post between two corners, with the three sides one can see. `along` is the way its grain runs. */
function board(see,[x1,y1,z1],[x2,y2,z2],along,seed,{top=true,crack,plain}={}){
  const w=x2-x1,h=y2-y1,d=z2-z1,to=(a,b,t)=>a+(b-a)*t,up=along==='y';
  const front=up?(u,v)=>see([to(x1,x2,v),to(y2,y1,u),z2]):(u,v)=>see([to(x1,x2,u),to(y2,y1,v),z2]);
  const left=up?(u,v)=>see([x1,to(y2,y1,u),to(z2,z1,v)]):(u,v)=>see([x1,to(y2,y1,v),to(z1,z2,u)]);
  const over=along==='z'?(u,v)=>see([to(x1,x2,v),y2,to(z1,z2,u)]):(u,v)=>see([to(x1,x2,u),y2,to(z2,z1,v)]);
  return [...face(left,wood.left,up?h:d,up?d:h,seed+1,{lit:!up,plain}),...face(front,wood.front,up?h:w,up?w:h,seed+2,{crack,plain}),...(top?face(over,wood.top,along==='z'?d:w,along==='z'?w:d,seed+3,{plain,lit:!plain}):[])];
}
/** Boards side by side, from the far one to the near one: one outline around them all and thin gaps between them. */
const boards=(see,x1,x2,y1,y2,z1,z2,count,seed)=>{
  const d=(z2-z1)/count,rows=Array.from({length:count},(_,i)=>z1+d*i),e=.012;
  return [...board(see,[x1,y1,z1],[x2,y2,z2],'x',seed),
    ...rows.flatMap((z,i)=>board(see,[x1+e,y1+e,z+e],[x2-e,y2,z+d-e],'x',seed+10+i*10,{plain:true})),
    ...rows.slice(1).map(z=>line('#4a2410',7,see([x2-e,y2,z]),see([x1,y2,z]),see([x1,y1+e,z]))),line('#f3cc8c',7,see([x1+.06,y2,z2]),see([x2-.06,y2,z2]))];
};
function table(){
  const W=1.8,D=1.08,H=1.95,T=.16,L=.25,I=.12,top=H-T,x=[-W+I,W-I-L],z=[-D+I,D-I-L],see=camera([-W+I,0,D-I]),leg=(a,b,seed,crack)=>board(see,[a,0,b],[a+L,top,b+L],'y',seed,{top:false,crack});
  return [...leg(x[1],z[0],10),...leg(x[0],z[0],20),
    ...board(see,[x[0]+.05,top-.34,z[0]+L],[x[0]+.12,top,z[1]],'z',30,{top:false}),
    ...leg(x[1],z[1],40),...board(see,[x[0]+L,top-.34,z[1]+.12],[x[1],top,z[1]+L-.05],'x',50,{top:false}),...leg(x[0],z[1],60,[.32]),
    ...boards(see,-W,W,top,H,-D,D,4,70)];
}
function chair(){
  const W=.62,D=.6,H=1.2,T=.12,L=.2,BACK=2.5,top=H-T,x=[-W+.02,W-.02-L],z=[-D,D-.03-L],see=camera([x[0],0,D-.03]),post=(a,b,h,seed,crack)=>board(see,[a,0,b],[a+L,h,b+L],'y',seed,{top:h>H,crack});
  const slat=(y,h,seed)=>board(see,[x[0]+L,y,z[0]+.05],[x[1],y+h,z[0]+.13],'x',seed);
  return [...post(x[1],z[0],BACK,10,[.3]),...board(see,[x[0]+L,.44,z[0]+.05],[x[1],.58,z[0]+.14],'x',20),
    ...slat(1.36,.25,30),...slat(1.74,.27,40),...slat(2.13,.29,50),...post(x[0],z[0],BACK,60,[.24]),
    ...board(see,[x[1]+.05,.4,z[0]+L],[x[1]+.14,.56,z[1]],'z',70),...board(see,[x[0]+.05,.4,z[0]+L],[x[0]+.14,.56,z[1]],'z',80),
    ...board(see,[x[0]+.04,top-.23,z[0]+L],[x[0]+.12,top,z[1]],'z',90,{top:false}),
    ...post(x[1],z[1],top,100,[.72]),...board(see,[x[0]+L,top-.23,z[1]+.08],[x[1],top,z[1]+L-.05],'x',110,{top:false}),...post(x[0],z[1],top,120,[.2]),
    ...boards(see,-W,W,top,H,z[0]+L,D,3,130)];
}
export const woodenTable={name:'Wooden table',words:/wooden table|(la)?mesang kahoy/i,size:'big',category:'object',shapes:table()};
export const woodenChair={name:'Wooden chair',words:/wooden chair|(silya|upuan)(ng| na) kahoy/i,size:'big',category:'object',shapes:chair(),seats:[[.02,1.35]],ride:[{feet:[.1,.12],toward:true}]};

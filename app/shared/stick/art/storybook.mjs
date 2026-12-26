/** Storybook Cartoon people: full arms and legs, clothes, hair and faces drawn from what the story says about them.
 * They move on the same skeleton as every other figure, with proportions of their own (`storyBody`). */
import {jsx,Oval,Poly,Capsule,Words} from './runtime.mjs';
import {rigPose} from '../rig.mjs';
import {mix} from '../motion.mjs';
import {storyLook} from '../hints.mjs';
import {stretch} from './prints.mjs';
import {headOf} from '../heads.mjs';
import {comicMood,cuts,cutColors,petals,TIE} from './cuts.mjs';

const INK='#3a2a2a',EDGE=.05;
/** Where hips, shoulders and head are on this figure, and how long its limbs are. `sit` is how far the hips drop on a chair. */
export const storyBody=look=>({hip:1.78,shoulder:2.79,head:3.7,neck:look.build>1.1?.5:.45,narrow:.32,arm:[.62,.56],leg:[.84,.8],sit:.83});
/** What a camera needs to know about a smaller head. */
export const storyFrame={head:3.62,close:2.2,tight:[4.1,3.5]};
/** The head is this much of the older figures' head, so marks drawn around those fit it. */
export const storyHead=.58;

// ---- drawing helpers: paths are written like SVG (y down), in head units, and read once.
const cache=new Map();
function path(d){
  if(cache.has(d))return cache.get(d);
  const out=[];let at=null;
  for(const [,cmd,args] of d.matchAll(/([MLQC])([^MLQCZ]*)/g)){
    const n=args.trim().split(/[\s,]+/).map(Number),size={M:2,L:2,Q:4,C:6}[cmd];
    for(let i=0;i+size<=n.length;i+=size){
      const p=[];for(let j=0;j<size;j+=2)p.push([n[i+j],-n[i+j+1]]);
      if(cmd==='M'||cmd==='L')out.push(p[0]);
      else for(let k=1;k<=9;k++){let q=[at,...p];while(q.length>1)q=q.slice(1).map((b,j)=>[q[j][0]+(b[0]-q[j][0])*k/9,q[j][1]+(b[1]-q[j][1])*k/9]);out.push(q[0]);}
      at=p.at(-1);
    }
  }
  if(cache.size>600)cache.clear();
  cache.set(d,out);return out;
}
/** The same shape a little larger all round: one ink edge instead of a stroke per side. */
export function grow(points,by){
  const p=points.filter((a,i)=>{const b=points[(i+1)%points.length];return Math.hypot(a[0]-b[0],a[1]-b[1])>1e-4;}),n=p.length;
  const side=Math.sign(p.reduce((s,[x,y],i)=>{const [u,v]=p[(i+1)%n];return s+x*v-u*y;},0))||1;
  const normal=(a,b)=>{const dx=b[0]-a[0],dy=b[1]-a[1],l=Math.hypot(dx,dy);return [side*dy/l,-side*dx/l];};
  return p.map((q,i)=>{
    const a=normal(p[(i+n-1)%n],q),b=normal(q,p[(i+1)%n]),m=[a[0]+b[0],a[1]+b[1]],l=Math.hypot(...m);
    if(l<.2)return [q[0]+a[0]*by,q[1]+a[1]*by];
    const reach=by/Math.max(.5,l/2);return [q[0]+m[0]/l*reach,q[1]+m[1]/l*reach];
  });
}
const ribbon=(p,w)=>{
  const off=p.map((q,i)=>{const a=p[Math.max(0,i-1)],b=p[Math.min(p.length-1,i+1)],l=Math.hypot(b[0]-a[0],b[1]-a[1])||1;return [-(b[1]-a[1])/l*w/2,(b[0]-a[0])/l*w/2];});
  return [...p.map((q,i)=>[q[0]+off[i][0],q[1]+off[i][1]]),...p.map((q,i)=>[q[0]-off[i][0],q[1]-off[i][1]]).reverse()];
};
const fill=(points,c,opacity)=>z=>jsx(Poly,{points,c,z,...(opacity?{opacity}:{})});
const inked=(points,c,edge=EDGE)=>[fill(grow(points,edge),INK),fill(points,c)];
const oval=(x,y,rx,ry,c,opacity)=>z=>jsx(Oval,{x,y,rx,ry,c,z,...(opacity?{opacity}:{})});
const inkOval=(x,y,rx,ry,c,edge=EDGE)=>[oval(x,y,rx+edge,ry+edge,INK),oval(x,y,rx,ry,c)];
const line=(p,c,w)=>[z=>jsx(Poly,{points:ribbon(p,w),c,z}),oval(...p[0],w/2,w/2,c),oval(...p.at(-1),w/2,w/2,c)];
const bar=(a,b,width,c)=>z=>jsx(Capsule,{a,b,width,c,z});
/** Draws a list from back to front, each a hair nearer than the last. */
const layers=(list,z,step=9e-4)=>list.flat(Infinity).filter(Boolean).map((make,i)=>make(z+i*step));
const tone=(c,by)=>'#'+[1,3,5].map(i=>Math.round(Math.min(255,parseInt(c.slice(i,i+2),16)*by+(by>1?18:0))).toString(16).padStart(2,'0')).join('');

const pale=(c,by)=>'#'+[1,3,5].map(i=>Math.round(mix(parseInt(c.slice(i,i+2),16),255,by)).toString(16).padStart(2,'0')).join('');

// ---- hair, in head units (radius 1), facing right
const CAP='M-1.06 .35 C-1.25 -.9 -.5 -1.28 0 -1.24 C.6 -1.28 1.2 -.8 1.02 .1 L.8 .5 L-.8 .7 Z';
const SIDE='M-.99 .12 C-1.08 -.75 -.45 -1.1 .05 -1.06 C.65 -1.08 1.05 -.6 .98 .08 C.88 -.34 .66 -.6 .34 -.78 C-.02 -.5 -.66 -.42 -.99 .12 Z';
const SHINE='M-.62 -.62 Q-.25 -.92 .18 -.86';
const LONG='M-1.04 0 C-1.2 -.9 -.5 -1.28 0 -1.24 C.6 -1.28 1.2 -.8 1.04 0 C1.1 .7 1.12 1.25 .98 1.62 L.5 1.5 L-.5 1.55 L-1.04 1.7 C-1.2 1.2 -1.12 .6 -1.04 0 Z';
const BOB='M-1.05 .1 C-1.25 -.9 -.5 -1.28 0 -1.24 C.6 -1.28 1.25 -.8 1.05 .1 C1.14 .5 1.08 .78 .9 .92 L-.85 .98 C-1.12 .8 -1.14 .5 -1.05 .1 Z';
const MESSY='M-1 .05 C-1.16 -.5 -.98 -.85 -.8 -.98 L-.82 -1.22 L-.46 -1.08 L-.26 -1.38 L.02 -1.13 L.34 -1.33 L.46 -1.04 L.84 -1.08 L.82 -.78 C1.04 -.5 1.04 -.2 .98 .02 L.8 -.46 L.54 -.42 L.32 -.64 L.02 -.44 L-.24 -.66 L-.56 -.38 L-.78 -.44 Z';
const CREW='M-.99 .1 C-1.1 -.7 -.6 -1.08 0 -1.08 C.6 -1.08 1.08 -.7 .98 .06 L.9 -.3 C.82 -.54 .7 -.62 .52 -.62 L-.5 -.6 C-.7 -.58 -.84 -.48 -.9 -.26 Z';
const CURLS=[[-.95,.18,.36],[-1.02,-.22,.38],[-.86,-.66,.42],[-.45,-.98,.44],[.05,-1.08,.45],[.52,-.95,.43],[.88,-.6,.4],[1,-.16,.34],[-.88,.5,.28]];
const FRINGE=[[-.72,-.52,.32],[-.34,-.72,.34],[.08,-.78,.33],[.48,-.68,.32],[.8,-.38,.26]];
const HEAD='M-.95 -.1 C-.98 -.75 -.5 -1 0 -1 C.55 -1 .98 -.7 .95 -.05 C.94 .55 .5 .96 .05 .96 C-.5 .96 -.9 .55 -.95 -.1 Z';

function hairBack({cut,hair,topColor},e,sway){
  const shine=tone(hair,1.7),more=cuts[cut];
  if(more)return [more.back.map(d=>inked(path(d),cutColors(more,hair,topColor).back,e)),(more.balls??[]).map(([x,y,a,b])=>inkOval(x+sway*Math.max(0,y),-y,a,b,hair,e)),(more.ties??[]).map(([x,y])=>oval(x+sway*y,-y,.13,.08,TIE))];
  switch(cut){
    case 'bald':return [];
    case 'curly':return CURLS.map(([x,y,r])=>inkOval(x,-y,r,r,hair,e));
    case 'messy':case 'side':case 'crew':case 'cap':return inked(path('M-1.03 .25 C-1.2 -.8 -.6 -1.2 0 -1.18 C.7 -1.2 1.15 -.7 1 .05 Z'),hair,e);
    case 'long':return inked(path(LONG).map(([x,y])=>[x+sway*Math.max(0,-y),y]),hair,e);
    case 'bob':return inked(path(BOB),hair,e);
    case 'ponytail':return [inked(path('M-.7 -.55 C-1.5 -.75 -1.75 .1 -1.45 1.05 C-1.2 .8 -1.05 .5 -.95 .1 Z').map(([x,y])=>[x+sway*1.4*Math.max(0,.5-y),y]),hair,e),oval(-.92,.34,.12,.16,topColor??'#cf3f3a'),inked(path(CAP),hair,e)];
    default:return [inkOval(-.86,-.62,.4,.36,hair,e),line(path('M-1.05 .5 Q-.92 .4 -.78 .42'),shine,.06),inked(path(CAP),hair,e)];
  }
}
function hairFront({cut,hair,topColor},e){
  const shine=tone(hair,1.7),more=cuts[cut];
  if(more){const c=cutColors(more,hair,topColor).front;return [more.front.map(d=>inked(path(d),c,e)),more.shine.map(d=>line(path(d),c===hair?shine:tone(c,1.25),.06)),more.band&&[line(path(more.band),INK,.2),line(path(more.band),topColor??TIE,.12)],more.bloom&&petals(more.bloom).map(([x,y,r,c])=>inkOval(x,-y,r,r,c,.04)),(more.stray??[]).map(d=>line(path(d),INK,.035))];}
  switch(cut){
    case 'bald':return [line(path('M-.4 -.78 Q-.1 -.92 .25 -.84'),'#ffffff',.06)];
    case 'curly':return [FRINGE.map(([x,y,r])=>oval(x,-y,r,r*.92,hair)),[[-.72,-.6],[-.3,-.82],[.14,-.88],[.52,-.76]].map(([x,y])=>line(path(`M${x-.13} ${y} Q${x} ${y-.12} ${x+.13} ${y}`),shine,.055))];
    case 'crew':return [inked(path(CREW),hair,e),line(path('M-.5 -.8 Q-.2 -.96 .2 -.92'),shine,.06)];
    case 'messy':return [inked(path(MESSY),hair,e),line(path('M-.5 -.78 Q-.2 -.98 .2 -.86'),shine,.07)];
    case 'cap':{const c=topColor??'#cf3f3a';return [inked(path('M-1.04 -.36 C-1.1 -1.1 -.5 -1.4 0 -1.4 C.6 -1.4 1.1 -1.1 1.04 -.36 Q0 -.56 -1.04 -.36 Z'),c,e),inked(path('M.1 -.46 Q.9 -.6 1.62 -.28 Q1.1 -.2 .1 -.3 Z'),tone(c,.8),e),oval(0,1.4,.09,.07,tone(c,.8))];}
    default:return [inked(path(SIDE),hair,e),line(path(SHINE),shine,.07)];
  }
}

/** The comic face, in this style's own shapes. */
function comicFace(look,pose){
  const m=comicMood(pose.gesture,pose),x0=.06+.06*Math.min(1,Math.abs(pose.face)),out=[];
  for(const s of [-1,1]){
    const x=x0+s*.37,y=.02,h=.28*Math.min(1.12,m.open);
    out.push(oval(x0+s*.62,-.4,.17,.13,'#e2675a',.42),[[-.06,.03],[.05,.04],[0,-.05]].map(([a,b])=>oval(x0+s*.62+a,-.4+b,.02,.02,tone(look.skin,.6))));
    if(m.laugh>.45)out.push(line(path(`M${x-.22} .1 Q${x} -.28 ${x+.22} .1`),INK,.08));
    else if(m.open<.28)out.push(line(path(`M${x-.23} .02 Q${x} .14 ${x+.23} .02`),INK,.075));
    else{
      const r=Math.min(.15,h*.8);out.push(inkOval(x,y,.25,h-.03,'#ffffff',.05),oval(x+.04,y,r+.03,r+.03,INK),oval(x+.04,y,r-.03,r-.03,'#ffffff'),oval(x+.04,y,.07,.07,INK));
      if(look.fem)out.push([.3,.75,1.15].map(a=>line([[x+s*Math.sin(a)*.27,y+Math.cos(a)*(h+.02)],[x+s*Math.sin(a)*.4,y+Math.cos(a)*(h+.14)]],INK,.045)));
    }
    const lift=.1*m.wide+.05*m.merry,inner=.14*m.sad-.18*m.angry,by=-.42-lift,left=s<0?-.02:inner,right=s<0?inner:-.02;
    out.push(line(path(`M${x-.19} ${by-left} Q${x} ${by-.09-(left+right)/2} ${x+.19} ${by-right}`),INK,look.fem?.04:.07));
    if(look.glasses)out.push(line(path(`M${x} -.36 C${x+.46} -.36 ${x+.46} .32 ${x} .32 C${x-.46} .32 ${x-.46} -.36 ${x} -.36`),INK,.045));
  }
  out.push(line(path(`M${x0-.02} .2 Q${x0+.1} .3 ${x0+.12} .2`),INK,.045));
  if(look.beard)out.push(inked(path('M-.8 .24 C-.86 .75 -.4 1.16 .06 1.14 C.55 1.14 .92 .72 .86 .24 C.7 .5 .45 .4 .1 .4 C-.25 .4 -.6 .5 -.8 .24 Z'),look.hair,.03));
  const y=m.mouth>.05?.46:.57;if(m.mouth>.05){const d=.08+.34*m.mouth,w=.23+.08*m.mouth+.03*m.merry;out.push(inkOval(x0,-y-d*.35,w,d*.72,'#8d2f35',.04),oval(x0,-y-d*.02,w*.8,d*.2,'#fffdf8'),oval(x0,-y-d*.78,w*.56,d*.24,'#e8857f'));}
  else{const k=m.worried>.35?0:.06+.13*m.merry-.2*Math.max(m.sad,m.angry*.7);out.push(line(path(`M${x0-.2} ${y-k*.4} Q${x0} ${y+k} ${x0+.21} ${y-k*.4}`),look.beard?look.skin:INK,.06));}
  if(look.moustache||look.beard){const u=m.mouth>.05?.12:0;out.push(inked(path(`M${x0-.34} ${.5-u} Q${x0-.14} ${.3-u} ${x0} ${.4-u} Q${x0+.14} ${.3-u} ${x0+.34} ${.5-u} Q${x0} ${.46-u} ${x0-.34} ${.5-u} Z`),look.hair,.015));}
  return out;
}
function face(look,pose){
  if(look.face==='comic')return comicFace(look,pose);
  const {gesture:g,blink}=pose,x0=.06+.07*Math.min(1,Math.abs(pose.face))+.1*Math.max(pose.stride,g.turn??0),out=[];
  // Surprise is also felt as fear by the figure, so fear is what is left of it.
  const afraid=Math.max(0,(g.fear??0)-(g.surprised??0)*.9);
  const sad=Math.max(g.sad??0,(g.worried??0)*.7,afraid*.8),wide=Math.max(g.surprised??0,(g.fear??0)*.8),angry=g.angry??0,laugh=g.laugh??0,tired=g.tired??0,merry=Math.max(g.smile??0,laugh);
  const open=Math.max(.05,(1-blink)*(1-.45*tired)*(1-.18*angry)*(1+.16*wide)),wrinkle=tone(look.skin,.74);
  for(const s of [-1,1]){
    const x=x0+s*.355,y=-.06,w=.19,h=.24*open;
    if(laugh>.5)out.push(line(path(`M${x-w} .1 Q${x} ${-.2} ${x+w} .1`),INK,.07));
    else if(open<.25)out.push(line(path(`M${x-w} .06 Q${x} .14 ${x+w} .06`),INK,.065));
    else{
      out.push(oval(x,y,w,h,'#fffdf8'),oval(x+.045,y-.012,w*(wide>.4?.5:.64),h*(wide>.4?.55:.74),look.old?'#4a3a34':'#33251f'),oval(x+.085,y+h*.26,w*.23,h*.23,'#ffffff'));
      // The upper lid carries the look: lower when tired, slanted when angry.
      out.push(line(path(`M${x-w*1.1} ${-y-h*(.45-.5*angry*(s>0?1:0))} Q${x} ${-y-h*(1.35-.3*angry)} ${x+w*1.1} ${-y-h*(.4-.5*angry*(s<0?1:0))}`),INK,look.fem?.072:.056));
      if(look.fem&&!look.old&&!look.child)out.push(line(path(`M${x+s*w*1.05} ${-y-h*.45} L${x+s*(w*1.05+.1)} ${-y-h*.45-.08}`),INK,.05));
    }
    if(look.old)out.push(line(path(`M${x-.13} .4 Q${x} .47 ${x+.13} .39`),wrinkle,.026),line(path(`M${x+s*.28} 0 L${x+s*.37} -.05`),wrinkle,.026),line(path(`M${x+s*.28} .1 L${x+s*.37} .14`),wrinkle,.026));
    if(look.glasses)out.push(line(path(`M${x-.27} -.16 L${x+.27} -.16 L${x+.25} .3 L${x-.25} .3 L${x-.27} -.16`),INK,.045));
    // Brows: inner ends drop in anger and rise in worry; both lift in surprise.
    const lift=.1*wide+.04*merry,inner=.13*sad-.17*angry,by=-.31-lift,left=s<0?-.02:inner,right=s<0?inner:-.02;
    out.push(line(path(`M${x-.18} ${by-left} Q${x} ${by-.08-(left+right)/2} ${x+.18} ${by-right}`),look.old?tone(look.hair,.82):look.cut==='bald'?'#4a3a34':look.hair,look.fem?.06:.092));
    out.push(oval(x0+s*.55,-.36,.14,.085,'#e2675a',.26+.2*merry));
  }
  if(look.glasses)out.push(line(path(`M${x0-.09} .02 Q${x0} -.04 ${x0+.09} .02`),INK,.045));
  out.push(line(path(`M${x0+.03} .2 Q${x0+.13} .3 ${x0} .33`),tone(look.skin,.7),.045));
  if(look.mole)out.push(oval(x0-.62,-.2,.03,.03,'#5a3626'));
  const m=.55,talk=pose.talk*(.06+.13*(pose.gesture.hush||Math.pow(Math.abs(Math.sin(pose.t*13)*Math.sin(pose.t*5.4+.7)),.8)));
  if(look.beard)out.push(inked(path('M-.8 .2 C-.86 .75 -.4 1.16 .06 1.14 C.55 1.14 .92 .72 .86 .2 C.7 .5 .45 .42 .1 .42 C-.25 .42 -.6 .5 -.8 .2 Z'),look.hair,.03));
  if(look.moustache||look.beard)out.push(inked(path(`M${x0-.3} .47 Q${x0-.12} .3 ${x0} .39 Q${x0+.12} .3 ${x0+.3} .47 Q${x0} .45 ${x0-.3} .47 Z`),look.hair,.015));
  if(pose.talk>.065){const r=.06+talk,rx=.17-.05*wide;out.push(oval(x0,-m,rx+.03,r+.03,INK),oval(x0,-m,rx,r,'#8d2f35'),r>.1?oval(x0,-m-r*.5,rx*.62,r*.38,'#e8857f'):null);}
  else if(merry>.45)out.push(inked(path(`M${x0-.25} ${m-.07} Q${x0} ${m+.02} ${x0+.25} ${m-.09} Q${x0+.02} ${m+.2+.12*laugh} ${x0-.25} ${m-.07} Z`),'#8d2f35',.03),fill(path(`M${x0-.18} ${m-.045} Q${x0} ${m+.02} ${x0+.18} ${m-.06} Q${x0} ${m+.08} ${x0-.18} ${m-.045} Z`),'#fffdf8'));
  else if(Math.max(g.worried??0,afraid)>.3)out.push(line(path(`M${x0-.18} ${m+.03} Q${x0-.09} ${m-.07} ${x0} ${m} Q${x0+.09} ${m+.07} ${x0+.18} ${m-.03}`),INK,.055));
  else{const k=.07+.1*merry-.2*Math.max(sad,angry*.7,(g.cry??0));out.push(line(path(`M${x0-.17} ${m-k*.4} Q${x0} ${m+k} ${x0+.18} ${m-k*.4-.02}`),INK,.056));}
  if(look.old)out.push([-1,1].map(s=>line(path(`M${x0+s*.32} ${m-.13} Q${x0+s*.38} ${m-.03} ${x0+s*.31} ${m+.05}`),wrinkle,.026)));
  return out;
}


/** One shape of a print, kept inside the cloth. */
function printed(shape,w){
  const {type,points:p,color,width,text}=shape,{k,y:up}=stretch(shape,.98*w,1.36);
  const X=x=>Math.max(-.46,Math.min(.46,x))*.98*w,Y=y=>up(Math.max(.03,Math.min(.77,y)));
  if(type==='ellipse')return oval(X(p[0]),Y(p[1]),Math.min(Math.abs(p[2]),.46-Math.abs(p[0])+.02)*.98*w,Math.abs(p[3])*k,color);
  if(type==='text')return z=>jsx(Words,{x:X((p[0]+p[2])/2),y:Y((p[1]+p[3])/2),z,w:Math.abs(X(p[2])-X(p[0])),h:Math.abs(Y(p[3])-Y(p[1])),text,c:color});
  const at=type==='rect'?[[p[0],p[1]],[p[2],p[1]],[p[2],p[3]],[p[0],p[3]]]:Array.from({length:p.length/2},(_,i)=>[p[i*2],p[i*2+1]]),points=at.map(([x,y])=>[X(x),Y(y)]);
  return type==='line'?line(points,color,Math.max(.03,width||.03)):fill(points,color);
}
function torso(look,w,behind){
  const c=look.topColor,dark=tone(c,.8),{top}=look,body=[[-.47*w,1.06],[-.2,1.15],[.2,1.15],[.47*w,1.06],[.52*w,.62],[.46*w,-.02],[.2*w,-.1],[-.2*w,-.1],[-.46*w,-.02],[-.52*w,.62]];
  const out=[inked(body,c),fill([[.2*w,-.09],[.46*w,-.01],[.52*w,.6],[.46*w,1.04],[.34*w,.5]],dark,.55)];
  // A dress runs on into its skirt: no line across the waist.
  if(look.lower==='dress')out.push(fill([[-.43*w,.12],[.43*w,.12],[.45*w,-.17],[-.45*w,-.17]],c));
  if(behind)return out;
  for(const s of look.print??[])out.push(printed(s,w));
  if(top==='blouse')out.push(inked([[-.15,1.14],[.02,.76],[.19,1.14]],look.skin,.03),inked([[-.2,1.18],[-.06,.88],[-.29,.95]],c,.03),inked([[.24,1.18],[.1,.88],[.33,.95]],c,.03),[.44,.2].map(y=>oval(.02,y,.04,.04,'#ffffff')));
  else if(top==='dress')out.push(inked([[-.18,1.13],[-.12,1],[.02,.93],[.15,1],[.21,1.13]],pale(c,.86),.03),line([[-.46*w,.16],[0,.08],[.46*w,.16]],dark,.1));
  // A print needs the front closed: an open one shows the shirt below it.
  else if(top==='coat'&&look.print)out.push(inked([[-.17,1.14],[-.11,1.04],[.02,.99],[.14,1.04],[.2,1.14]],look.skin,.045),inked([[-.2,1.18],[-.06,.9],[-.29,.95]],dark,.03),inked([[.24,1.18],[.1,.9],[.33,.95]],dark,.03));
  else if(top==='coat')out.push(inked([[-.2,1.14],[-.12,-.06],[.16,-.06],[.23,1.14]],'#f2efe8',.03),inked([[-.24,1.18],[-.08,.42],[-.34,.8]],dark,.03),inked([[.27,1.18],[.13,.42],[.37,.8]],dark,.03));
  else out.push(inked([[-.17,1.14],[-.11,1.04],[.02,.99],[.14,1.04],[.2,1.14]],look.skin,.045),look.print?null:inked([[.1,.66],[.38,.66],[.38,.42],[.24,.35],[.1,.42]],dark,.026));
  return out;
}

export function StorybookPerson({poseState,look:given,z=.8}){
  const near=poseState.call?.k?.4:(poseState.reach?.head?.k??0)>.25?.2:0;
  const pose=rigPose(poseState),{x,face:turned,scale,p1,p2,left,right,hipL,hipR,ankL,ankR,kneeL,kneeR,head,bodyS,torsoX,hipY,nod,actor,sitting,shirt}=pose;
  const look={...(given??storyLook({name:actor.id},Math.max(0,actor.place??0)))};look.topColor??=shirt;
  const dir=turned<0?-1:1,w=look.build,behind=actor.view==='back',R=look.child?.64:.56,skirted=['dress','skirt'].includes(look.lower),cloth=look.lower==='dress'?look.topColor:look.lowerColor;
  const leg=(hip,knee,ankle)=>{
    const long=look.lower==='trousers',t=skirted?.17:.265*w,c=skirted?look.skin:look.lowerColor,h=[hip[0]*(skirted?1:1.25*w),hip[1]+.02];
    const cut=look.lower==='shorts'&&[mix(knee[0],ankle[0],.12),mix(knee[1],ankle[1],.12)];
    return long||skirted?[bar(h,knee,t+2*EDGE,INK),bar(knee,ankle,t+2*EDGE-.02,INK),bar(h,knee,t,c),bar(knee,ankle,t-.02,c)]
      :[bar(knee,ankle,.17+2*EDGE,INK),bar(h,knee,t+2*EDGE,INK),bar(knee,cut,t+2*EDGE,INK),bar(knee,ankle,.17,look.skin),bar(h,knee,t,c),bar(knee,cut,t,c)];
  };
  const shoe=(foot,at,depth)=>jsx('group',{position:[at[0],at[1]-.17,depth],rotation:[0,0,foot.rotation],scale:[dir,1,1]},
    layers([inked(path('M-.17 0 C-.2 -.16 -.14 -.27 .02 -.27 C.22 -.25 .38 -.18 .4 0 Z'),look.shoe),line([[-.15,.02],[.37,.02]],'#e9dcc6',.05)],0));
  const arm=(a,side)=>{
    const {shoulder:s,elbow:e,hand:h}=a,short=[mix(s[0],e[0],.74),mix(s[1],e[1],.74)],c=look.topColor,t=.165;
    const waving=(side<0)===(pose.waveDir<0)&&pose.wave>.2,angle=Math.atan2(h[1]-e[1],h[0]-e[0]),reach=(by,r)=>[h[0]+Math.cos(angle+by)*r,h[1]+Math.sin(angle+by)*r];
    return [look.long?[bar(s,e,.23+2*EDGE,INK),bar(e,h,.2+2*EDGE,INK),bar(s,e,.23,c),bar(e,[mix(e[0],h[0],.86),mix(e[1],h[1],.86)],.2,c)]
      :[bar(s,e,t+2*EDGE,INK),bar(e,h,t+2*EDGE-.02,INK),bar(s,e,t,look.skin),bar(e,h,t-.02,look.skin),bar(s,short,.235+2*EDGE,INK),bar(s,short,.235,c)],
      waving&&[-.5,-.17,.17,.5].map(k=>[bar(h,reach(k,.24),.07+EDGE,INK),bar(h,reach(k,.24),.07,look.skin)]),
      inkOval(h[0],h[1],.115,.125,look.skin,.042),!waving&&line([reach(-.9*side*dir,.02),reach(-.9*side*dir,.1)],INK,.026)];
  };
  // The hem follows the knees, so a skirt swings with a walk and folds over a chair.
  const knees=[kneeL,kneeR],hem=look.lower==='dress'||look.lower==='skirt'?mix(.84,Math.min(kneeL[1],kneeR[1])-.42,sitting):0,reachL=Math.min(-.56*w,...knees.map(k=>k[0]-.2)),reachR=Math.max(.56*w,...knees.map(k=>k[0]+.2));
  const skirt=skirted&&(()=>{
    const waist=hipY+(look.lower==='dress'?.12:.06),x0=torsoX,p=[[x0-.46*w,waist],[x0+.46*w,waist],[mix(x0+.46*w,reachR,.6),mix(waist,hem,.55)],[reachR,hem],[(reachL+reachR)/2,hem-.07],[reachL,hem],[mix(x0-.46*w,reachL,.6),mix(waist,hem,.55)]];
    const dots=look.lower==='dress'?[[.2,.35],[.5,.2],[.78,.4],[.34,.7],[.66,.72],[.88,.8],[.12,.82]].map(([u,v])=>oval(mix(mix(x0-.4*w,reachL,v),mix(x0+.4*w,reachR,v),u),mix(waist,hem,v),.05,.05,pale(cloth,.6))):[];
    return [inked(p,cloth),dots,line([[reachL+.04,hem+.1],[(reachL+reachR)/2,hem+.03],[reachR-.04,hem+.1]],pale(cloth,.6),.045)];
  })();
  const e=EDGE/R,sway=-.06*pose.stride-.03*Math.sin(pose.t*2.1+(actor.seed??1)),shown={...pose,face:turned};
  const own=headOf(look.head),skull=own?own.points.map(([x,y])=>[x*.96,-y*.96]):path(HEAD),scaled=(sx,sy,y,list)=>own?list.flat(Infinity).filter(Boolean).map(make=>z=>jsx('group',{position:[0,y,0],scale:[sx,sy,1]},make(z))):list,hair=list=>scaled(own?.fit[0],own?.fit[1],-(own?.fit[2]??0),list);
  const headLayers=behind?[hair(hairBack(look,e,sway)),inked(skull,look.cut==='bald'?look.skin:look.hair,e),look.cut==='bald'?null:line(path('M-.4 -.7 Q0 -.9 .4 -.7'),tone(look.hair,1.7),.07)]
    :[hair(hairBack(look,e,sway)),inkOval(own?-.96*own.edge(.12):-.96,-.12,.15,.19,look.skin,e),inked(skull,look.skin,e),scaled(own?.face,1,0,face(look,shown)),hair(hairFront(look,e)),look.fem&&!look.old&&!look.child&&look.cut!=='headscarf'?oval(own?-.96*own.edge(.36):-.96,-.36,.055,.055,'#e9b94c'):null];
  return jsx('group',{position:[x,0,z],scale},
    jsx(Oval,{x:0,y:.04,rx:.72*w,ry:.12,c:'#4b524f',opacity:.28,z:-.015}),
    layers(arm(left,-1),near||.02),layers(leg(hipL,kneeL,ankL),.05),shoe(p1,ankL,.062),layers(leg(hipR,kneeR,ankR),.075),shoe(p2,ankR,.087),
    skirt&&layers([skirt],.1),
    jsx('group',{position:[torsoX,hipY,.125],rotation:[0,0,bodyS]},layers([bar([0,1.05],[.01,1.5],.24+2*EDGE,INK),bar([0,1.05],[.01,1.5],.24,tone(look.skin,.9)),torso(look,w,behind)],0),
      actor.prop==='bag'&&layers([line([[-.3,1.05],[.34,.05]],INK,.08),inked([[.2,-.2],[.62,-.2],[.62,.18],[.2,.18]],'#b47d62')],.03)),
    layers(arm(right,1),.18+near),
    jsx('group',{position:[head[0],head[1],.215],rotation:[0,0,nod+bodyS],scale:R},jsx('group',{scale:[dir,1,1]},layers(headLayers,0,8e-4))));
}

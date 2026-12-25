/** Cinematic Cartoon places and things: a Filipino home with a real door, chairs, a wooden table, the street outside, and light on everything a story designs. */
import {jsx,useArtworkTreatment,Sky} from './runtime.mjs';
import {light,dark,blend,wooden,luma,INK} from '../paint.mjs';
import {boxOf} from '../dressing.mjs';

const n=v=>Math.round(v*1e3)/1e3;
const P=(d,f,s,w,o)=>({d,f,s,w,...(o===undefined?{}:{o})}),E=(x,y,a,b,f,s,w,o)=>({e:[n(x),n(y),a,b],f,s,w,...(o===undefined?{}:{o})}),R=(x,y,w,h,f,s,k,o,r)=>({r:[n(x),n(y),n(w),n(h),r??0],f,s,w:k,...(o===undefined?{}:{o})});
const L=(x1,y1,x2,y2,...c)=>({l:[n(x1),n(y1),n(x2),n(y2)],c}),Q=(x,y,r,...c)=>({q:[n(x),n(y),n(r)],c}),span=(k,f)=>Array.from({length:Math.max(0,k)},(_,i)=>f(i));
const down=(y,h,c,a=.14,b=.26)=>L(0,y,0,y+h,[0,light(c,a)],[1,dark(c,b)]),glow=(x,y,r,c,a)=>E(x,y,r,r,Q(x,y,r,[0,c,a],[.4,c,a*.4],[1,c,0]));
/** A soft flat ellipse of light or shade. */
const pool=(x,y,a,b,col,o)=>({m:[1,0,0,n(b/a),n(x),n(y)],g:[E(0,0,a,a,Q(0,0,a,[0,col,o],[.55,col,o*.6],[1,col,0]))]});
const W=.045,art=(z,items,at={})=>jsx('node',{node:{kind:'art',z,items,...at}});

/** A board of wood: light from above, its grain, and a lit edge. */
function board(x,y,w,h,c,lines=2){
  const along=w>=h,long=along?w:h,across=along?h:w;
  return [R(x,y,w,h,along?down(y,h,c):L(x,0,x+w,0,[0,light(c,.16)],[.35,c],[1,dark(c,.28)]),INK,W,undefined,.03),
    span(lines,i=>{const v=across*(i+1)/(lines+1),s=(i%2?1:-1)*across*.05;return P(along?`M${n(x+long*.05)} ${n(y+v)} q${n(long*.25)} ${n(s)} ${n(long*.5)} 0 t${n(long*.38)} ${n(s*.4)}`:`M${n(x+v)} ${n(y+long*.05)} q${n(s)} ${n(long*.25)} 0 ${n(long*.5)} t${n(s*.4)} ${n(long*.38)}`,undefined,dark(c,.42),.016,.5);}),
    P(along?`M${n(x+.05)} ${n(y+.045)} H${n(x+w-.05)}`:`M${n(x+.045)} ${n(y+.05)} V${n(y+h-.05)}`,undefined,light(c,.5),.026,.65)];
}
/** A bamboo pole with its joints. */
function bamboo(x1,y1,x2,y2,w,c){
  const d=`M${n(x1)} ${n(y1)} L${n(x2)} ${n(y2)}`,long=Math.hypot(x2-x1,y2-y1),ux=(x2-x1)/long,uy=(y2-y1)/long,k=Math.max(1,Math.floor(long/.75));
  return [P(d,undefined,INK,w+W*1.6),P(d,undefined,c,w),P(d,undefined,dark(c,.3),w*.3,.45),P(`M${n(x1+uy*w*.2)} ${n(y1-ux*w*.2)} L${n(x2+uy*w*.2)} ${n(y2-ux*w*.2)}`,undefined,light(c,.55),w*.24,.75),span(k,i=>{const t=(i+.6)/k*long,x=x1+ux*t,y=y1+uy*t;return P(`M${n(x-uy*w*.56)} ${n(y+ux*w*.56)} L${n(x+uy*w*.56)} ${n(y-ux*w*.56)}`,undefined,dark(c,.5),Math.min(.04,w*.25));})];
}
/** A sunk panel with a raised middle. */
const panel=(x,y,w,h,c)=>[R(x,y,w,h,L(0,y,0,y+h,[0,dark(c,.5)],[1,dark(c,.22)]),INK,.028,undefined,.02),R(x+.08,y+.08,w-.16,h-.16,L(x,y,x+w,y+h,[0,light(c,.2)],[.6,c],[1,dark(c,.18)]),undefined,0,undefined,.02),P(`M${n(x+.1)} ${n(y+h-.12)} V${n(y+.1)} H${n(x+w-.12)}`,undefined,light(c,.55),.022,.6),P(`M${n(x+w-.02)} ${n(y+.05)} V${n(y+h-.02)} H${n(x+.05)}`,undefined,light(c,.3),.02,.45)];
const leaf=(x,y,w,h,c)=>{const g=w*.12,k=(w-g*3)/2,a=h*.3,b=h*.24,d=h-a-b-g*4;return span(2,i=>{const at=x+g+i*(k+g);return [panel(at,y+g,k,a,c),panel(at,y+g*2+a,k,b,c),panel(at,y+g*3+a+b,k,d,c)];});};
/** The door of a kubo standing on `foot`: a wooden casing, woven sawali between bamboo bars, hinges and a wooden pull. */
function door(x,foot,w,h,c,wall){
  const top=foot-h,over=-.06,a=top+.16,b=foot-.16,mid=n(a+(b-a)*.46);
  return [R(x-.3,top-.28,w+.72,h+.28,'#1a0a1c',undefined,0,.2,.06),
    R(x-.26,top-.1,w+.52,h+.1,L(x-.26,0,x+w+.26,0,[0,light(wall,.3)],[.5,light(wall,.12)],[1,dark(wall,.2)]),INK,W),P(`M${n(x-.2)} ${foot} V${n(top-.04)} H${n(x+w+.18)}`,undefined,light(wall,.75),.03,.7),
    R(x-.42,top-.34,w+.84,.28,down(top-.34,.28,wall,.4,.1),INK,W,undefined,.05),
    R(x,top+over+.12,w,h-over-.12,L(x,0,x+w,0,[0,dark(c,.12)],[.16,light(c,.1)],[.7,c],[1,dark(c,.24)]),INK,W),R(x+.13,a,w-.26,b-a,{p:'weave',a:light(c,.42),b:dark(c,.5),size:.46},INK,.03),P(`M${n(x+.16)} ${n(mid-.06)} L${n(x+w-.16)} ${n(a+.08)} M${n(x+.16)} ${n(b-.08)} L${n(x+w-.16)} ${n(mid+.06)}`,undefined,INK,.12),P(`M${n(x+.16)} ${n(mid-.06)} L${n(x+w-.16)} ${n(a+.08)} M${n(x+.16)} ${n(b-.08)} L${n(x+w-.16)} ${n(mid+.06)}`,undefined,light(c,.12),.065),board(x+.06,mid-.08,w-.12,.16,c,0),
    span(3,i=>R(x-.035,top+over+.6+i*(h-over-1.3)/2,.09,.32,'#c99a45',INK,.02,undefined,.02)),
    R(x+w-.27,foot-h*.47,.15,.5,L(x+w-.27,0,x+w-.12,0,[0,'#f6d58a'],[1,'#a8742c']),INK,.025,undefined,.05),E(x+w-.195,foot-h*.47+.16,.105,.105,Q(x+w-.23,foot-h*.47+.12,.13,[0,'#fff3c4'],[.5,'#e2ae4e'],[1,'#8a5a22']),INK,.028),P(`M${n(x+w-.195)} ${n(foot-h*.47+.33)} v.08`,undefined,INK,.035),
    R(x-.3,foot-.08,w+.6,.12,down(foot-.08,.12,dark(c,.1)),INK,.03)];
}
/** What is seen through a window: evening blue, a gold sunset, or a clear day over the roofs. */
function outlook(x,y,w,h,time,wet){
  const [a,b,hill,roof]=time==='night'?['#101c4a','#3c5fa0','#16264f','#0f1a38']:wet?['#6f8796','#b9c7c8','#5f8478','#7a5a50']:time==='sunset'?['#f08a4a','#ffd98a','#9a5560','#5f3444']:['#6cc4e6','#e4f6ee','#6faf8c','#b5644a'],d=`M${x} ${y} h${w} v${h} h${-w}Z`,q=y+h,X=k=>n(x+w*k),leafy=time==='night'?'#0c1a36':time==='sunset'?'#50283c':'#3f8a5c';
  return {clip:d,g:[R(x,y,w,h,L(0,y,0,q,[0,a],[1,b])),
    time==='night'?[span(14,i=>E(x+(i*.618%1)*w,y+(i*.37%1)*h*.55,.02,.02,'#ffffff',undefined,0,.8)),glow(X(.74),y+h*.24,.75,'#fff0c0',.5),E(X(.74),y+h*.24,.2,.2,'#fff6da')]:[time==='sunset'&&glow(X(.6),q-h*.3,1.5,'#fff0b0',.8),span(3,i=>[E(X(.2+i*.33),y+h*(.2+.12*(i%2)),.42,.12,'#ffffff',undefined,0,.75),E(X(.24+i*.33),y+h*(.16+.12*(i%2)),.22,.13,'#ffffff',undefined,0,.75)])],
    P(`M${x} ${n(q-h*.3)} q${n(w*.25)} ${n(-h*.16)} ${n(w*.5)} ${n(-h*.02)} t${n(w*.5)} ${n(-h*.05)} V${q} H${x}Z`,hill),
    P(`M${X(.02)} ${n(q-h*.2)} L${X(.24)} ${n(q-h*.34)} L${X(.48)} ${n(q-h*.2)} V${q} H${X(.02)}Z`,roof),R(X(.16),q-h*.15,.24,.26,time==='night'?'#ffcf6a':light(roof,.5)),
    P(`M${X(.82)} ${q} q-.12 ${n(-h*.25)} .04 ${n(-h*.5)}`,undefined,leafy,.09),span(7,i=>{const t=-2.9+i*.43;return P(`M${n(x+w*.82+.04)} ${n(q-h*.5)} q${n(Math.cos(t)*.32)} ${n(Math.sin(t)*.3-.08)} ${n(Math.cos(t)*.62)} ${n(Math.sin(t)*.36+.24)}`,undefined,leafy,.09);})]};
}
/** Rain running down a pane; `at` is the moment. */
const drops=(x,y,w,h,at)=>({clip:`M${n(x)} ${n(y)} h${n(w)} v${n(h)} h${n(-w)}Z`,g:span(26,i=>{const u=x+(i*.618%1)*w,v=y+((i*.37+at*(.5+(i%4)*.22))%1)*(h+.4)-.2;return P(`M${n(u)} ${n(v)} l-.03 ${n(.16+(i%3)*.08)}`,undefined,'#eaf6fb',.028,.6);})});
/** A wide window with a sill and soft curtains. */
function windowOf(x,y,w,h,c,time,{curtain,rain}={}){
  const wood=c('#9a5b30'),out=[R(x-.2,y-.14,w+.5,h+.42,'#1a0a1c',undefined,0,.2,.06),R(x-.2,y-.2,w+.4,h+.4,L(x,0,x+w,0,[0,light(wood,.22)],[1,dark(wood,.2)]),INK,W,undefined,.03),outlook(x,y,w,h,time,rain),rain&&drops(x,y,w,h,rain),R(x,y,w,h,undefined,INK,W)];
  out.push(P(`M${n(x+w/3)} ${y} v${h} M${n(x+w*2/3)} ${y} v${h} M${x} ${n(y+h*.42)} h${w}`,undefined,INK,.13),P(`M${n(x+w/3)} ${y} v${h} M${n(x+w*2/3)} ${y} v${h} M${x} ${n(y+h*.42)} h${w}`,undefined,wood,.075),
    {clip:`M${x} ${y} h${w} v${h} h${-w}Z`,g:[span(3,i=>P(`M${n(x+w*(i/3+.05))} ${n(y+h*.92)} L${n(x+w*(i/3+.25))} ${n(y+h*.5)}`,undefined,'#ffffff',.09,.22)),R(x,y,w,.3,L(0,y,0,y+.3,[0,'#1a0a1c',.4],[1,'#1a0a1c',0]))]});
  if(curtain){
    const drape=(a,s)=>{const X=k=>n(a+s*k),d=`M${X(0)} ${n(y-.42)} L${X(w*.4)} ${n(y-.42)} C${X(w*.42)} ${n(y+h*.4)} ${X(w*.22)} ${n(y+h*.55)} ${X(w*.17)} ${n(y+h*.72)} C${X(w*.2)} ${n(y+h*.9)} ${X(w*.24)} ${n(y+h)} ${X(w*.22)} ${n(y+h+.5)} Q${X(w*.1)} ${n(y+h+.6)} ${X(0)} ${n(y+h+.48)}Z`;
      return [P(d,L(X(0),0,X(w*.4),0,[0,dark(curtain,.16)],[.3,light(curtain,.2)],[.55,curtain],[.75,light(curtain,.12)],[1,dark(curtain,.22)]),INK,W),{clip:d,g:span(5,i=>P(`M${X(w*(.05+i*.075))} ${n(y-.4)} C${X(w*(.06+i*.075))} ${n(y+h*.4)} ${X(w*(.03+i*.035))} ${n(y+h*.6)} ${X(w*(.03+i*.03))} ${n(y+h*.72)} S${X(w*(.03+i*.045))} ${n(y+h)} ${X(w*(.03+i*.045))} ${n(y+h+.6)}`,undefined,dark(curtain,.42),.035,.55))},P(`M${X(-.02)} ${n(y+h*.7)} Q${X(w*.09)} ${n(y+h*.78)} ${X(w*.18)} ${n(y+h*.71)}`,undefined,INK,.13),P(`M${X(-.02)} ${n(y+h*.7)} Q${X(w*.09)} ${n(y+h*.78)} ${X(w*.18)} ${n(y+h*.71)}`,undefined,'#e9bd62',.075)];};
    out.push(drape(x-.3,1),drape(x+w+.3,-1),P(`M${n(x-.6)} ${n(y-.46)} H${n(x+w+.6)}`,undefined,INK,.17),P(`M${n(x-.6)} ${n(y-.46)} H${n(x+w+.6)}`,undefined,'#c99a45',.1),[x-.62,x+w+.62].map(a=>E(a,y-.46,.12,.12,'#e9bd62',INK,.03)));
  }
  out.push(board(x-.34,y+h+.14,w+.68,.2,wood,1));
  return out;
}
/** A potted plant: broad leaves with their middle vein. */
function plant(x,y,s,c,pot='#c4623a'){
  const g=c('#3f9a58'),blade=(a,l)=>{const X=k=>n(x+Math.cos(a)*l*s*k),Y=k=>n(y-.5*s+Math.sin(a)*l*s*k),px=n(-Math.sin(a)*.2*s),py=n(Math.cos(a)*.2*s);return [P(`M${X(0)} ${Y(0)} Q${n(X(.55)+px)} ${n(Y(.55)+py)} ${X(1)} ${Y(1)} Q${n(X(.55)-px)} ${n(Y(.55)-py)} ${X(0)} ${Y(0)}Z`,L(X(0),Y(0),X(1),Y(1),[0,dark(g,.35)],[1,light(g,.22)]),INK,.03),P(`M${X(0)} ${Y(0)} L${X(.85)} ${Y(.85)}`,undefined,light(g,.4),.018,.6)];};
  return [E(x+.05,y+.02,.42*s,.08*s,'#1a0a1c',undefined,0,.3),[-2.7,-.45,-2.35,-.8,-1.95,-1.2,-1.57].map((a,i)=>blade(a,.75+.13*i)),P(`M${n(x-.34*s)} ${n(y-.55*s)} H${n(x+.34*s)} L${n(x+.25*s)} ${y} H${n(x-.25*s)}Z`,L(x-.34*s,0,x+.34*s,0,[0,light(c(pot),.25)],[.5,c(pot)],[1,dark(c(pot),.35)]),INK,W),R(x-.4*s,y-.66*s,.8*s,.17*s,L(x-.4*s,0,x+.4*s,0,[0,light(c(pot),.35)],[1,dark(c(pot),.2)]),INK,W,undefined,.03)];
}
function picture(x,y,w,h,c){
  const gold=c('#c58a3c'),person=(at,q,col,hair,skin)=>[P(`M${n(at-q)} ${n(y+h-.1)} q0 ${n(-q*1.3)} ${q} ${n(-q*1.3)} t${q} ${n(q*1.3)}Z`,c(col),INK,.024),E(at,y+h-.1-q*1.75,q*.72,q*.76,c(skin),INK,.024),P(`M${n(at-q*.76)} ${n(y+h-.1-q*1.7)} q0 ${n(-q*.95)} ${n(q*.76)} ${n(-q*.95)} t${n(q*.76)} ${n(q*.95)} q${n(-q*.7)} ${n(-q*.6)} ${n(-q*1.52)} 0Z`,hair,INK,.02)];
  return [R(x-.03,y+.02,w+.14,h+.14,'#1a0a1c',undefined,0,.24),R(x-.1,y-.1,w+.2,h+.2,L(x,y,x+w,y+h,[0,light(gold,.4)],[.5,gold],[1,dark(gold,.35)]),INK,W),R(x,y,w,h,L(0,y,0,y+h,[0,c('#cfe8e2')],[1,c('#f2dcae')]),INK,.03),person(x+w*.28,.19,'#3f7f9a','#241714','#c98a5c'),person(x+w*.72,.18,'#c4574a','#2b1b18','#d9a06b'),person(x+w*.5,.14,'#e0a83c','#2b1b18','#d9a06b'),P(`M${n(x+.08)} ${n(y+h*.55)} L${n(x+w*.42)} ${n(y+.08)} H${n(x+w*.62)} L${n(x+.08)} ${n(y+h*.9)}Z`,'#ffffff',undefined,0,.16)];
}
function clock(x,y,r,c){return [E(x+.06,y+.07,r,r,'#1a0a1c',undefined,0,.25),E(x,y,r,r,L(x-r,y-r,x+r,y+r,[0,light(c('#a5622f'),.3)],[1,dark(c('#a5622f'),.3)]),INK,W),E(x,y,r*.8,r*.8,Q(x-r*.2,y-r*.3,r*1.3,[0,'#fffdf2'],[1,'#e6d8b8']),INK,.028),span(12,i=>E(x+r*.64*Math.sin(i*.5236),y-r*.64*Math.cos(i*.5236),i%3?.014:.028,i%3?.014:.028,INK)),P(`M${x} ${y} l${n(-r*.28)} ${n(-r*.28)} M${x} ${y} l${n(r*.2)} ${n(-r*.52)}`,undefined,INK,.045),E(x,y,.035,.035,'#c4482f')];}
/** A dresser with plates standing in it, jars, and a radio on top. */
function dresser(x,foot,c){
  const w=2.5,wood=c('#8a4a28'),plate=(at,y,col)=>[E(at,y,.27,.27,Q(at-.08,y-.1,.34,[0,'#ffffff'],[1,'#cdd6d6']),INK,.028),E(at,y,.17,.17,undefined,c(col),.045)],top=foot-2.1;
  return [R(x+.1,top-2.9,w,5.05,'#1a0a1c',undefined,0,.22),R(x+.1,top-2.8,w-.2,2.8,L(0,top-2.8,0,top,[0,dark(wood,.55)],[1,dark(wood,.35)]),INK,W),
    span(3,i=>plate(x+.52+i*.72,top-2.12,['#3a78b8','#c4574a','#3f9a72'][i])),board(x+.1,top-1.78,w-.2,.14,wood,0),
    [['#e0572f',.45],['#2f9d76',.95],['#f1b32c',1.45],['#7b5a92',1.9]].map(([col,at])=>[R(x+at-.14,top-.86,.34,.72,L(x+at-.14,0,x+at+.2,0,[0,light(c(col),.4)],[.4,c(col)],[1,dark(c(col),.35)]),INK,.03,undefined,.06),R(x+at-.16,top-.96,.38,.13,'#ead9b6',INK,.025,undefined,.02),R(x+at-.08,top-.62,.22,.24,'#fff6de',undefined,0,.85)]),
    [x,x+w-.16].map(a=>board(a,top-2.95,.16,2.95,wood,0)),board(x-.12,top-3.1,w+.24,.2,wood,1),board(x-.1,top-.1,w+.2,.2,wood,1),
    R(x,top+.1,w,2,L(x,0,x+w,0,[0,light(wood,.12)],[1,dark(wood,.22)]),INK,W),span(2,i=>[panel(x+.12+i*1.17,top+.22,1.09,.42,wood),panel(x+.12+i*1.17,top+.76,1.09,1.1,wood),E(x+.665+i*1.17,top+.43,.055,.055,'#e9bd62',INK,.02),E(x+1.08+i*.34,top+1.25,.055,.055,'#e9bd62',INK,.02)])];
}
function lamp(x,y,c,time){const s=c('#d98a3a');return [P(`M${x} -14 V${n(y-.5)}`,undefined,INK,.05),glow(x,y+.2,time==='night'?3.4:1.8,'#ffcf7a',time==='night'?.6:.28),P(`M${n(x-.26)} ${n(y-.5)} H${n(x+.26)} L${n(x+.78)} ${n(y+.12)} H${n(x-.78)}Z`,L(x-.8,0,x+.8,0,[0,light(s,.45)],[.5,s],[1,dark(s,.3)]),INK,W),span(5,i=>P(`M${n(x+(i-2)*.1)} ${n(y-.48)} L${n(x+(i-2)*.31)} ${n(y+.1)}`,undefined,dark(s,.4),.022,.6)),E(x,y+.14,.72,.1,'#fff2c4',INK,.03),E(x,y+.2,.17,.14,'#fffdf0')];}

const looks=[['#d9a257','#2f8f86'],['#c98f4e','#d9763a'],['#e0bd84','#b8483f']];
/** Wall and wainscot up to `floor` (measured down), the same finish for the app's room and for a designed one. */
function wallOf(kind,c,wall,x,top,w,floor){
  const h=floor-top;
  return [R(x,top,w,h,L(0,top,0,floor,[0,dark(wall,.3)],[.35,wall],[.75,light(wall,.1)],[1,dark(wall,.06)])),
    kind==='sawali'?R(x,top,w,h,{p:'amakan',a:light(wall,.22),b:dark(wall,.46),size:1.9,turn:.785},undefined,0,.7)
    :kind==='boards'?span(Math.ceil(w/.62),i=>[R(x+i*.62,top,.62,h,i%3?dark(wall,.35):light(wall,.4),undefined,0,.07+.05*(i%2)),P(`M${n(x+i*.62)} ${top} V${floor}`,undefined,dark(wall,.5),.03,.6),P(`M${n(x+i*.62+.035)} ${top} V${floor}`,undefined,light(wall,.6),.018,.45)])
    :span(34,i=>P(`M${n(x+(i*4.37)%w)} ${n(floor-1-(i*1.73)%(h-1.5))} q.4 ${i%2?.07:-.07} ${n(.7+i%4*.3)} 0`,undefined,i%3?light(wall,.5):dark(wall,.3),.09,.16))];
}
/** Floorboards running away from the viewer, or polished tiles; `y` is where they meet the wall. */
function floorOf(c,y,kind='wood',base='#9a5a34'){
  const col=c(base),X=(k,at)=>n(k*(1+(at-y)*.3)),deep=y+9,out=[R(-20,y,40,9.4,L(0,y,0,deep,[0,dark(col,.22)],[.25,col],[1,dark(col,.3)]))];
  if(kind==='wood')for(let i=-15;i<15;i++){
    const k=i*.78;out.push(P(`M${X(k,y)} ${y} L${X(k+.78,y)} ${y} L${X(k+.78,deep)} ${deep} L${X(k,deep)} ${deep}Z`,(i*7+30)%5>2?light(col,.5):dark(col,.5),undefined,0,.05+.05*((i*3+45)%4)),P(`M${X(k,y)} ${y} L${X(k,deep)} ${deep}`,undefined,dark(col,.62),.032,.8));
    for(const f of [.4+((i*5+75)%7)*.13,2.3+((i*3+45)%5)*.42]){const at=n(y+f);out.push(P(`M${X(k,at)} ${at} L${X(k+.78,at)} ${at}`,undefined,dark(col,.62),.03,.8),P(`M${X(k+.2,at+.12)} ${n(at+.12)} L${X(k+.24,at+1)} ${n(at+1)}`,undefined,dark(col,.5),.02,.4));}
  }
  else{const rows=[0,.35,.9,1.75,3,5,9];for(let j=0;j<6;j++)for(let i=-14;i<14;i++){const [a,b]=[y+rows[j],y+rows[j+1]];out.push(P(`M${X(i,a)} ${n(a)} L${X(i+1,a)} ${n(a)} L${X(i+1,b)} ${n(b)} L${X(i,b)} ${n(b)}Z`,(i+j)&1?dark(col,.24):light(col,.22),dark(col,.5),.018,.75));}}
  out.push(R(-20,y,40,1.3,L(0,y,0,y+1.3,[0,'#1a0a1c',.42],[1,'#1a0a1c',0])),pool(0,y+2.4,6,1.6,'#ffedc0',.2));
  return out;
}
const skirting=(c,y,col)=>board(-20,y-.34,40,.36,c(col),0);

/** A school desk with its bench; the teacher's is wider and has no bench. */
function desk(x,foot,c,w=1.7){
  const wood=c('#b0763f'),l=x-w/2,top=foot-1.35;
  return [pool(x,foot,w*.6,.14,'#1a0a1c',.45),w<2&&[board(l+.15,top-.75,w-.3,.3,dark(wood,.14),1),[l+.25,l+w-.37].map(a=>board(a,top-.45,.12,.5,dark(wood,.2),0))],R(l+.1,top+.1,w-.2,.72,down(top+.1,.72,dark(wood,.1)),INK,W),[l+.04,l+w-.18].map(a=>board(a,top+.1,.14,1.25,wood,0)),board(l-.06,top-.04,w+.12,.18,wood,1),R(x-.34,top-.16,.42,.12,c('#3f7fae'),INK,.025),R(x-.3,top-.25,.36,.1,c('#d8584a'),INK,.025)];
}
/** Home. `school` hangs a blackboard on the same walls. */
/** The underside of a nipa roof on its bamboo rafters. */
const nipaCeiling=(c,pole)=>{const straw=c('#8f6636');return [R(-16,-13,32,4.8,L(0,-13,0,-8.2,[0,dark(straw,.55)],[1,dark(straw,.12)])),span(3,r=>span(80,i=>P(`M${n(-12+i*.3+(r%2)*.1)} ${n(-11.2+r*1)} l${n((i%3-1)*.05)} ${n(.9+(i%4)*.1)}`,undefined,i%2?light(straw,.25):dark(straw,.4),.06,.6))),span(9,i=>bamboo(-12.4+i*3.1,-13,-12.4+i*3.1,-8.3,.2,pole)),bamboo(-16,-8.2,16,-8.2,.26,pole)];};
export function CinemaRoom({time,pick=0,school=false,effect,t=0}){
  const c=useArtworkTreatment().color,rain=effect==='rain'&&t+.01,[a,d]=school?['#dfe0b8','']:looks[pick],kind=school?'boards':'sawali',wall=c(a),low=c('#6f8f6a'),pole=c('#c9974a'),y=-1.3,out=[wallOf(kind,c,wall,-16,-13,32,y)];
  // Boards below the rail at school; at home, split bamboo.
  if(!school)out.push(R(-16,-3.3,32,2,'#1a0a1c',undefined,0,.35),span(110,i=>{const x=-15.9+i*.29,p=i%3?pole:dark(pole,.12);return [R(x,-3.3,.27,2.05,L(x,0,x+.27,0,[0,dark(p,.12)],[.35,light(p,.26)],[1,dark(p,.42)]),INK,.024,undefined,.03),P(`M${n(x+.02)} ${n(-3-(i%4)*.05+((i*5)%7)*.24)} h.23`,undefined,dark(p,.5),.03)];}),bamboo(-16,-3.36,16,-3.36,.2,pole),bamboo(-16,-2,16,-2,.1,pole),[-3.55,.55,4.1,-8.4].map(x=>bamboo(x,-8.2,x,y,.24,pole)));
  else out.push(R(-16,-3.5,32,2.2,down(-3.5,2.2,low)),span(58,i=>[P(`M${n(-15.8+i*.56)} -3.4 V${y}`,undefined,dark(low,.5),.03,.7),P(`M${n(-15.765+i*.56)} -3.4 V${y}`,undefined,light(low,.5),.018,.5)]),board(-16,-3.68,32,.24,c('#f3e6c8'),0),R(-16,-3.44,32,.3,L(0,-3.44,0,-3.14,[0,'#1a0a1c',.3],[1,'#1a0a1c',0])));
  // Overhead: the underside of the nipa roof on its bamboo rafters, or a school's beams.
  out.push(school?[board(-16,-8.35,32,.42,c('#7a4424'),2),span(9,i=>board(-13+i*3.2,-13,.42,4.7,c('#7a4424'),1))]:[...nipaCeiling(c,pole)],R(-16,-8.05,32,.6,L(0,-8.05,0,-7.45,[0,'#1a0a1c',.4],[1,'#1a0a1c',0])));
  out.push(skirting(c,y,school?'#f3e6c8':'#8a5a30'),floorOf(c,y,school?'tile':'wood',school?'#b59a72':'#b07a42'));
  if(school)out.push(R(-2.55,-7.35,5.2,3.4,'#1a0a1c',undefined,0,.25),R(-2.6,-7.45,5.2,3.4,L(-2.6,0,2.6,0,[0,light(c('#a5652f'),.2)],[1,dark(c('#a5652f'),.2)]),INK,W),R(-2.42,-7.27,4.84,3.04,L(-2.4,-7.2,2.4,-4.2,[0,'#3a7a62'],[1,'#1f4a3c']),INK,.03),{t:'A B C D',x:-2.1,y:-6.3,size:.62,f:'#f4f2e4',o:.85,font:'Georgia, serif'},{t:'1 + 2 = 3',x:-2.1,y:-5.35,size:.55,f:'#f7dc8a',o:.85,font:'Georgia, serif'},P('M.9 -5 L1.5 -6.3 L2.1 -5Z M1.5 -6.3 V-5',undefined,'#f4f2e4',.04,.8),board(-2.5,-4.15,5,.14,c('#a5652f'),0),R(-1.6,-4.24,.3,.08,'#ffffff',INK,.015),R(.8,-4.3,.5,.14,'#c4574a',INK,.02),windowOf(4.3,-7.2,2.4,2.9,c,time,{rain}),windowOf(-6.7,-7.2,2.4,2.9,c,time,{rain}));
  else out.push(door(-2.9,y,1.6,4.3,c('#b98542'),c('#8a5a30')),windowOf(1.05,-6.2,2.1,2.25,c,time,{curtain:c(d),rain}),windowOf(-8,-6.2,2.1,2.25,c,time,{curtain:c(d),rain}),picture(-.62,-5.95,1,.86,c),clock(-.12,-4.5,.37,c),dresser(4.45,y,c),plant(3.5,-1.12,.95,c),plant(-3.95,-1.12,.8,c,'#3f7f8a'),lamp(-.1,-6.95,c,time));
  if(school)out.push([-4.9,-2.45,2.45,4.9].map(x=>desk(x,-.55,c)),desk(0,-.8,c,2.5));
  // A woven mat at the door, and the window's light across the boards.
  if(!school)out.push(P('M-3.35 -.98 H-.95 L-.85 -.42 H-3.75Z',c('#c99a55'),INK,.035),P('M-3.3 -.87 H-.98 M-3.48 -.55 H-.92',undefined,c('#b8483f'),.06));
  if(time!=='night'&&!rain)out.push(P('M.7 -.9 H3 L1.6 1.6 H-1.9Z',time==='sunset'?'#ffb060':'#fff0bc',undefined,0,.16));
  return art(-1.9,out);
}

/** A bentwood chair facing the viewer; its seat is where a sitting person's hips are. */
export function CinemaChair({x,y,size}){
  const c=useArtworkTreatment().color,wood=c('#a5602f'),leg=(d,w=.13)=>[P(d,undefined,INK,w+W*2),P(d,undefined,wood,w),P(d,undefined,light(wood,.4),w*.28,.6)];
  return art(.659,[pool(0,.03,.95,.2,'#1a0a1c',.5),
    leg('M-.46 -.8 L-.44 -.12'),leg('M.46 -.8 L.44 -.12'),
    // The back: two bent posts, a carved top rail and three slats.
    leg('M-.5 -.85 C-.54 -1.4 -.6 -1.8 -.62 -2.28',.14),leg('M.5 -.85 C.54 -1.4 .6 -1.8 .62 -2.28',.14),span(3,i=>leg(`M${n(-.27+i*.27)} -.9 L${n(-.31+i*.31)} -2.1`,.09)),
    P('M-.76 -2.12 C-.8 -2.5 -.45 -2.6 0 -2.62 C.45 -2.6 .8 -2.5 .76 -2.12 C.4 -2.24 -.4 -2.24 -.76 -2.12Z',L(0,-2.62,0,-2.1,[0,light(wood,.32)],[.5,wood],[1,dark(wood,.25)]),INK,W),P('M-.6 -2.44 Q0 -2.56 .6 -2.44',undefined,light(wood,.6),.03,.7),
    leg('M-.52 -.42 H.52',.08),leg('M-.6 -.8 L-.66 .02',.15),leg('M.6 -.8 L.66 .02',.15),
    // A woven rattan seat in a wooden frame.
    P('M-.62 -1.02 H.62 L.74 -.76 Q.74 -.66 .64 -.66 H-.64 Q-.74 -.66 -.74 -.76Z',L(0,-1.02,0,-.66,[0,light(wood,.2)],[1,dark(wood,.3)]),INK,W),P('M-.52 -.98 H.52 L.6 -.82 H-.6Z',{p:'weave',a:c('#f0cf8c'),b:c('#a87434'),size:.3},INK,.022)],{x,y,scale:size});
}
const turned=(x,y,h,c)=>{const col=L(x-.17,0,x+.17,0,[0,light(c,.32)],[.45,c],[1,dark(c,.4)]);return [R(x-.17,y,.34,.34,col,INK,W,undefined,.02),P(`M${n(x-.1)} ${n(y+.34)} C${n(x-.24)} ${n(y+h*.42)} ${n(x-.17)} ${n(y+h*.6)} ${n(x-.09)} ${n(y+h*.82)} H${n(x+.09)} C${n(x+.17)} ${n(y+h*.6)} ${n(x+.24)} ${n(y+h*.42)} ${n(x+.1)} ${n(y+.34)}Z`,col,INK,W),E(x,y+h*.84,.15,.07,c,INK,.035),E(x,y+h*.95,.13,.12,col,INK,W),E(x,y+.42,.16,.06,c,INK,.03)];};
/** The wooden table everyone stands behind: thick boards, a crochet runner, an apron and turned legs. `plain` is a shop or office counter. */
export function CinemaTable({lo,hi,top,plain}){
  const c=useArtworkTreatment().color,y=-(top+.34),f=-(top-.42),w=hi-lo,mid=(lo+hi)/2,wood=c(plain?'#b98556':'#b06a36'),at=(x,v)=>n(mid+(x-mid)*(1+(v-y)/(f-y)*.07)),a=at(lo,f),b=at(hi,f),slab=`M${n(lo)} ${y} L${n(hi)} ${y} L${b} ${f} L${a} ${f}Z`,out=[];
  if(plain){
    const k=Math.max(1,Math.round(w/1.6)),each=w/k,front=c('#8a5836');
    out.push(R(lo,f+.2,w,2.15,down(f+.2,2.15,front),INK,W),span(k,i=>panel(lo+i*each+.12,f+.5,each-.24,1.5,front)),board(lo-.05,f+2.2,w+.1,.24,dark(front,.2),0));
  }else{
    const legs=[mid-Math.min(2.35,w/2-.45),mid+Math.min(2.35,w/2-.45)];
    out.push(pool(mid,f+2.6,w*.6,.42,'#1a0a1c',.5),legs.map(x=>turned(x,f+.18,2.4,wood)),R(a+.3,f+.16,b-a-.6,.46,down(f+.16,.46,dark(wood,.14)),INK,W),R(a+.3,f+.16,b-a-.6,.2,L(0,f+.16,0,f+.36,[0,'#1a0a1c',.5],[1,'#1a0a1c',0])));
  }
  out.push(P(slab,L(0,y,0,f,[0,light(wood,.1)],[.5,light(wood,.26)],[1,wood]),INK,W),{clip:slab,g:[[.27,.55,.8].map(k=>{const v=n(y+(f-y)*k);return [P(`M${n(lo-1)} ${v} H${n(hi+1)}`,undefined,dark(wood,.5),.026,.75),P(`M${n(lo-1)} ${n(v+.024)} H${n(hi+1)}`,undefined,light(wood,.6),.016,.6)];}),
    span(Math.ceil(w*1.6),i=>P(`M${n(lo+i*.63)} ${n(y+.08+(i*.29%.66))} q.24 ${i%2?.035:-.035} .5 0 t.42 .01`,undefined,dark(wood,.42),.016,.45)),span(Math.ceil(w/2.6),i=>E(lo+1.1+i*2.6,y+.32+(i%2)*.2,.09,.035,undefined,dark(wood,.45),.022,.6)),P(`M${n(mid-w*.32)} ${y} L${n(mid-w*.12)} ${y} L${n(mid-w*.22)} ${f} L${n(mid-w*.44)} ${f}Z`,'#fff6dc',undefined,0,.14)]});
  if(!plain){
    // The runner hangs over the front edge in scallops.
    const r=Math.min(1.5,w*.24),l=at(mid-r,f),q=at(mid+r,f),k=Math.max(4,Math.round((q-l)/.34)),s=(q-l)/k,cloth=c('#fff3d6'),trim=c('#c4483f'),d=`M${n(mid-r)} ${y} H${n(mid+r)} L${q} ${f} V${n(f+.5)} ${span(k,()=>`q${n(-s/2)} .2 ${n(-s)} 0`).join(' ')} V${f}Z`;
    out.push(P(d,L(0,y,0,f+.6,[0,light(cloth,.2)],[.52,cloth],[.56,dark(cloth,.08)],[1,dark(cloth,.2)]),INK,.036),{clip:d,g:[P(`M${n(mid-r+.14)} ${y} L${n(l+.15)} ${f} V${n(f+.36)} H${n(q-.15)} V${f} L${n(mid+r-.14)} ${y}`,undefined,trim,.05),span(k,i=>[E(l+s*(i+.5),f+.47,.05,.05,undefined,trim,.022),i%2===0&&{m:[1,0,0,.55,n(l+s*(i+1)),n(f-.4)],g:[span(6,j=>E(.12*Math.cos(j*1.047),.12*Math.sin(j*1.047),.065,.065,j%2?trim:light(trim,.3))),E(0,0,.055,.055,c('#f2b134'))]}])]});
  }
  out.push(R(a-.06,f,b-a+.12,.2,down(f,.2,wood,.3,.22),INK,W,undefined,.06),P(`M${n(a+.05)} ${n(f+.055)} H${n(b-.05)}`,undefined,light(wood,.65),.028,.75));
  if(!plain){const r=Math.min(1.5,w*.24),l=at(mid-r,f),q=at(mid+r,f);out.push(R(l+.02,f-.01,q-l-.04,.23,L(0,f,0,f+.23,[0,c('#fffaf0')],[1,dark(c('#fff3d6'),.12)])),P(`M${n(l+.15)} ${f} v.24 M${n(q-.15)} ${f} v.24`,undefined,c('#c4483f'),.05),P(`M${l} ${f} v.22 M${q} ${f} v.22`,undefined,INK,.036));}
  return art(1.55,out);
}

function sky(time,effect){
  const wet=effect==='rain',night=time==='night',[a,b]=night?['#0a1640','#3f62a4']:wet?['#5d7488','#b3c2c4']:time==='sunset'?['#e08058','#ffe0a4']:time==='morning'?['#7fc4e2','#ffeccb']:['#4fb4e2','#dff4ea'];
  return [R(-20,-14,40,15,L(0,-11,0,-2.5,[0,a],[1,b])),night?[span(46,i=>E(-11+(i*7.31)%22,-4.8-(i*3.77)%8,.02+(i%3)*.012,.02+(i%3)*.012,'#ffffff',undefined,0,.85)),glow(3.4,-8.6,1.9,'#fff0c0',.5),E(3.4,-8.6,.46,.46,'#fff6da')]:!wet&&[glow(3.6,-8.4,time==='sunset'?3.6:2.4,'#fff3b4',.85),E(3.6,-8.4,.46,.46,'#fffbe0')]];
}
function clouds(time,effect){
  const wet=effect==='rain',night=time==='night',many=effect==='clouds';
  return [span(many?14:5,i=>{const x=many?-9.5+(i*3.7)%19:-8+i*4.1,y=many?-9.4+(i*1.9)%4.2:-8.6+(i%2)*1.5,o=night?.12:wet?.4:.85;return [[-.8,.1,.7],[-.1,-.22,.75],[.65,.04,.62]].map(([dx,dy,r])=>E(x+dx,y+dy,r,r*.42,time==='sunset'?'#ffd9b8':'#ffffff',undefined,0,time==='sunset'?.6:o));})];
}
const palm=(x,y,s,c)=>{const g=c('#3f9458'),t=c('#8a5f3a');return [P(`M${x} ${y} q${n(-.35*s)} ${n(-2.4*s)} ${n(.2*s)} ${n(-4.9*s)}`,undefined,INK,.4*s),P(`M${x} ${y} q${n(-.35*s)} ${n(-2.4*s)} ${n(.2*s)} ${n(-4.9*s)}`,undefined,t,.3*s),span(11,i=>P(`M${n(x-.24*s)} ${n(y-(.4+i*.4)*s)} q${n(.18*s)} ${n(.09*s)} ${n(.34*s)} 0`,undefined,dark(t,.45),.035*s,.8)),span(9,i=>{const a=-3.25+i*.42,X=x+.2*s,Y=y-4.9*s,ex=n(X+Math.cos(a)*2*s),ey=n(Y+Math.sin(a)*1.1*s+.85*s),mx=X+Math.cos(a)*1.1*s,my=Y+Math.sin(a)*1.5*s;return [P(`M${n(X)} ${n(Y)} Q${n(mx)} ${n(my-.2*s)} ${ex} ${ey} Q${n(mx)} ${n(my+.34*s)} ${n(X)} ${n(Y)}Z`,L(X,Y,ex,ey,[0,dark(g,.3)],[1,light(g,.2)]),INK,.035),P(`M${n(X)} ${n(Y)} Q${n(mx)} ${n(my)} ${ex} ${ey}`,undefined,light(g,.45),.025,.6)];}),[-.12,.14,.32].map(k=>E(x+(.1+k)*s,y-4.72*s,.15*s,.17*s,c('#a5733a'),INK,.03))];};
const bush=(x,y,s,c,flower)=>{const g=c('#3f8f52'),at=[[-.62,-.3,.46],[.6,-.32,.48],[0,-.55,.6]];return [E(x,y,1.15*s,.12*s,'#1a0a1c',undefined,0,.25),at.map(([dx,dy,r])=>E(x+dx*s,y+dy*s,r*s+.03,r*s*.92+.03,INK)),at.map(([dx,dy,r])=>E(x+dx*s,y+dy*s,r*s,r*s*.92,Q(x+dx*s-.15*s,y+(dy-.2)*s,r*s*1.2,[0,light(g,.28)],[.6,g],[1,dark(g,.32)]))),span(12,i=>P(`M${n(x+(-.85+(i*.63)%1.75)*s)} ${n(y-(.12+(i*.37)%.8)*s)} q${n(.08*s)} ${n(-.12*s)} ${n(.18*s)} 0`,undefined,i%2?light(g,.5):dark(g,.45),.028,.7)),flower&&span(9,i=>E(x+(-.8+(i*.67)%1.65)*s,y-(.15+(i*.41)%.85)*s,.075*s,.075*s,c(flower),INK,.018))];};
/** A steep roof of nipa: rows of dry leaves, each hanging over the next, tied under a bamboo ridge. */
function thatch(c){
  const straw=c('#a87c42'),d='M-3.55 -4.42 C-2.7 -5 -1.75 -6.1 -1.3 -7.15 H1.3 C1.75 -6.1 2.7 -5 3.55 -4.42 Q0 -4.72 -3.55 -4.42Z',rows=6;
  return [P(d,L(0,-7.15,0,-4.4,[0,light(straw,.26)],[1,dark(straw,.24)]),INK,W),{clip:d,g:span(rows,r=>{const y=-6.75+r*.44,k=46;return [R(-4,y-.06,8,.2,L(0,y-.06,0,y+.14,[0,'#1a0a1c',.34],[1,'#1a0a1c',0])),span(k,i=>P(`M${n(-3.7+i*7.4/k+(r%2)*.08)} ${n(y-.42)} l${n((i/k-.5)*.22+(i%3-1)*.03)} ${n(.42+(i%4)*.045)}`,undefined,[light(straw,.36),dark(straw,.36),light(straw,.12),dark(straw,.16)][(i*3+r)%4],.055,.8))];})},
    span(40,i=>{const x=-3.5+i*.1795;return P(`M${n(x)} ${n(-4.44-.27*(1-(x/3.55)**2))} l${n((i%3-1)*.04)} ${n(.17+(i%4)*.045)}`,undefined,i%2?dark(straw,.42):light(straw,.1),.05);}),
    bamboo(-1.62,-7.15,1.62,-7.15,.2,c('#c9974a')),[-1.1,1.1].map(x=>[bamboo(x-.2,-6.8,x+.16,-7.5,.08,c('#c9974a')),bamboo(x+.2,-6.8,x-.16,-7.5,.08,c('#c9974a'))])];
}
/** What the wind moves: it turns about its own foot. */
const moving=(ambient,x,y,z,items)=>jsx('group',{ambient,position:[x,-y,z]},art(0,items));
const heavens=(c,time,effect)=>[jsx(Sky,{c}),art(-1.96,[sky(time,effect)]),moving('drift',0,0,-1.955,clouds(time,effect))];
/** A street in a barrio: a bahay kubo, a sari-sari store, a fence, palms and the electric post. */
export function CinemaStreet({time,effect}){
  const c=useArtworkTreatment().color,night=time==='night',foot=-.62,wall=c('#d3a05a'),trim=c('#f1e4c4'),out=[],hill=c('#6fae92');
  const back=[art(-1.95,[P('M-20 -.4 V-3.4 Q-13 -5.6 -8 -4 T1 -4.4 T9 -4.2 T20 -4.8 V-.4Z',L(0,-5.4,0,-1,[0,light(hill,.24)],[1,hill]))]),moving('sway',-5.9,foot,-1.94,palm(0,0,1.15,c)),moving('sway',8.6,foot,-1.94,palm(0,0,1.05,c))];
  // The bahay kubo: bamboo posts, a floor off the ground, sawali walls and a steep roof of nipa.
  const pole=c('#c9974a'),dim='#1a0a1c';
  out.push(pool(0,foot+.02,3.4,.24,dim,.55),R(-2.5,-1.6,5,1,L(0,-1.6,0,foot,[0,dim,.7],[1,dim,.32])),
    // Under the floor: a clay jar, firewood, and the far posts.
    [-1.5,1.6].map(x=>bamboo(x,-1.5,x,foot-.05,.13,dark(pole,.45))),P('M-1.02 -.62 C-1.4 -.8 -1.34 -1.2 -1 -1.26 V-1.36 H-.62 V-1.26 C-.28 -1.2 -.22 -.8 -.6 -.62Z',L(-1.35,0,-.25,0,[0,light(c('#b5603a'),.2)],[1,dark(c('#b5603a'),.4)]),INK,.035),span(6,i=>[E(-2.02+(i%3)*.2+(i>2?.1:0),-.72-(i>2?.18:0),.105,.105,c('#a9713c'),INK,.028),E(-2.02+(i%3)*.2+(i>2?.1:0),-.72-(i>2?.18:0),.05,.05,undefined,dark(c('#a9713c'),.35),.018)]),
    R(-2.5,-4.95,5,3.5,L(0,-4.95,0,-1.45,[0,dark(wall,.34)],[.4,wall],[1,light(wall,.08)]),INK,W),R(-2.5,-4.95,5,3.5,{p:'amakan',a:light(wall,.2),b:dark(wall,.46),size:1.7,turn:.785},undefined,0,.85),
    [-2.45,-.02,2.45].map(x=>bamboo(x,-4.95,x,-1.45,.17,pole)),bamboo(-2.45,-2.42,-.05,-2.42,.1,pole),
    // The window: its cover is propped open with a stick.
    R(-1.95,-4.2,1.45,1.35,night?L(0,-4.2,0,-2.85,[0,'#ffe9b0'],[1,'#f2a347']):L(0,-4.2,0,-2.85,[0,c('#4a2c1c')],[1,c('#7a4c2c')]),INK,W),night?glow(-1.22,-3.5,2.2,'#ffbe62',.6):[P('M-1.95 -4.2 h.4 q.1 .7 -.4 1.2Z M-.5 -4.2 h-.4 q-.1 .7 .4 1.2Z',c('#c4574a'),INK,.028)],span(4,i=>P(`M${n(-1.72+i*.33)} -4.2 v1.35`,undefined,dark(pole,.12),.055)),bamboo(-2,-2.85,-.45,-2.85,.13,pole),bamboo(-2,-4.2,-.45,-4.2,.1,pole),
    P('M-2.02 -4.28 H-.43 L-.2 -3.72 H-2.25Z',{p:'weave',a:light(wall,.45),b:dark(wall,.42),size:.4},INK,W),P('M-.62 -2.95 L-.42 -3.72',undefined,INK,.1),P('M-.62 -2.95 L-.42 -3.72',undefined,pole,.05),
    span(3,i=>[P(`M${n(-1.75+i*.52)} -2.72 h.34 l-.05 .28 h-.24Z`,c('#b5603a'),INK,.028),span(3,k=>E(-1.68+i*.52+k*.1,-2.8-(k%2)*.08,.09,.09,c('#3f8f52'),INK,.02)),E(-1.58+i*.52,-2.92,.07,.07,c(['#d8453c','#f2b134','#e06aa0'][i]),INK,.018)]),
    door(.55,-1.42,1.3,2.95,c('#b98542'),c('#8a5a30')),
    // The bamboo floor's edge and the ladder.
    R(-2.75,-1.55,5.5,.24,down(-1.55,.24,pole,.25,.2),INK,W,undefined,.05),span(26,i=>E(-2.62+i*.21,-1.43,.075,.085,dark(pole,.08),INK,.018)),[-2.45,2.45].map(x=>bamboo(x,-1.4,x,foot,.19,pole)),
    span(4,i=>bamboo(.62-i*.03,-1.22+i*.3,1.8+i*.03,-1.22+i*.3,.1,pole)),bamboo(.7,-1.6,.5,-.1,.13,pole),bamboo(1.72,-1.6,1.92,-.1,.13,pole),
    R(-2.5,-4.95,5,.75,L(0,-4.95,0,-4.2,[0,dim,.55],[1,dim,0])),thatch(c),
    // A lamp under the eaves.
    glow(2.12,-3.75,night?1.6:.4,'#ffd07a',night?.85:.3),P('M2.12 -4.5 v.45',undefined,INK,.035),P('M1.98 -4.05 H2.26 L2.3 -3.55 H1.94Z',L(0,-4.05,0,-3.55,[0,'#fff3c4'],[1,'#f6b855']),INK,.035));
  // The store next door.
  const shop=c('#e2a84a');
  out.push(R(4.1,-4.9,4.2,4.3,L(4.1,0,8.9,0,[0,light(shop,.2)],[1,dark(shop,.2)]),INK,W),{m:[1,0,0,1,-.6,.4],g:[R(5.05,-4.1,3.5,1.9,L(0,-4.1,0,-2.2,[0,night?'#ffd98a':dark(c('#5a3826'),.3)],[1,night?'#d98a3a':c('#5a3826')]),INK,W),span(2,j=>[board(5.08,-3.25+j*.95,3.44,.12,c('#a5652f'),0),span(9,i=>R(5.2+i*.37,-3.72+j*.95,.26,.46,L(5.2+i*.37,0,5.46+i*.37,0,[0,light(c(['#d8453c','#f2b134','#3f8fb0','#6fae5a','#b0609a'][(i+j)%5]),.3)],[1,c(['#d8453c','#f2b134','#3f8fb0','#6fae5a','#b0609a'][(i+j)%5])]),INK,.022,undefined,.04))]),span(12,i=>P(`M${n(5.2+i*.3)} -4.1 v1.9`,undefined,INK,.025,.55)),board(4.95,-2.25,3.7,.22,c('#a5652f'),1),
    span(9,i=>P(`M${n(4.55+i*.5)} -4.75 h.5 l.06 .72 q-.28 .22 -.56 0Z`,i%2?c('#fff3d6'):c('#cf4438'),INK,.035)),R(5,-6.1,3.6,.85,down(-6.1,.85,c('#2f7f6a')),INK,W,undefined,.06),{t:'SARI-SARI STORE',x:6.8,y:-5.5,size:.42,f:'#fff3cf',align:'center',bold:true,max:3.3}]});
  // The fence on the left and the post with its wires.
  out.push([-1.95,-1.15].map(y=>board(-14,y,9.1,.15,trim,0)),span(14,i=>{const x=-13.6+i*.62;return P(`M${n(x)} ${foot} V-2.3 L${n(x+.19)} -2.52 L${n(x+.38)} -2.3 V${foot}Z`,L(x,0,x+.38,0,[0,light(trim,.2)],[1,dark(trim,.14)]),INK,.035);}),bush(-3.5,foot+.06,.8,c,'#d84a8a'),bush(3.4,foot+.06,.55,c,'#f2b134'),bush(-7.4,foot+.1,1,c),
    [[-11.5,-9.3,-4.55,-8.9],[-4.55,-8.9,12,-9.6]].map(([a,b,d,e])=>span(2,i=>P(`M${a} ${n(b+i*.3)} Q${n((a+d)/2)} ${n((b+e)/2+.9+i*.3)} ${d} ${n(e+i*.3)}`,undefined,INK,.035,.8))),board(-4.68,-9.4,.26,8.8,c('#8a6a4c'),1),board(-5.3,-9.05,1.5,.16,c('#8a6a4c'),0));
  // The road: a kerb, worn concrete, and grass where they meet.
  const road=c('#b7a88e'),grass=c('#6fa35a');
  out.push(R(-20,foot+.05,40,.6,down(foot+.05,.6,grass,.2,.2)),span(70,i=>P(`M${n(-14+i*.41)} ${n(foot+.14+(i%3)*.12)} l${i%2?.05:-.06} -.2`,undefined,i%2?light(grass,.35):dark(grass,.4),.03,.8)),R(-20,-.12,40,.2,down(-.12,.2,c('#ddd2ba'),.2,.2),INK,.03),R(-20,.08,40,9,L(0,.08,0,6,[0,dark(road,.12)],[.2,road],[1,dark(road,.3)])),span(7,i=>P(`M${n(-9+i*3)} .1 L${n((-9+i*3)*2.6)} 6`,undefined,dark(road,.4),.035,.45)),[1.3,3.2].map(y=>P(`M-20 ${y} H20`,undefined,dark(road,.4),.035,.4)),span(30,i=>E(-8+(i*3.7)%16,.4+(i*1.31)%4.4,.05+(i%3)*.02,.022,i%2?light(road,.5):dark(road,.4),undefined,0,.6)),P('M-1.4 .7 l.5 .3 l-.1 .4 l.6 .5 M2.3 1.7 l.4 .5 l.5 .1',undefined,dark(road,.5),.03,.5));
  if(night)out.push(pool(1.2,.5,2.6,.6,'#ffc36a',.3));
  return [heavens('#8ed2dd',time,effect),back,art(-1.9,out)];
}
/** Under the trees: far trunks in the haze, then near ones, ferns and slanting light. */
/** One mass of leaves with a scalloped edge. */
const clump=(x,y,rx,ry,f,ink,turn,w=.036,o)=>{const k=Math.max(8,Math.round((rx+ry)*5.5)),at=(i,r)=>{const a=i/k*6.2832+turn;return `${n(x+rx*r*Math.cos(a))} ${n(y+ry*r*Math.sin(a))}`;},r=i=>1+.07*Math.sin((i%k)*2.7+turn*5);return P(`M${at(0,r(0))} ${span(k,i=>`Q${at(i+.5,1.24)} ${at(i+1,r(i+1))}`).join(' ')}Z`,f,ink,ink?w:0,o);};
/** The leaves of a tree: a dark mass behind, lit masses in front, and loose leaves. `far` (0-1) fades them into the distance. */
const crown=(x,y,s,g,ink,turn=0,far=0)=>[clump(x,y+.05*s,1.95*s,1.2*s,dark(g,.3*(1-far)),ink,turn,.05),
  [[-1.08,.3,.9,.62],[1.12,.26,.92,.64],[-.5,-.5,1.02,.68],[.62,-.42,.98,.66],[.04,.3,.98,.62]].map(([dx,dy,a,b],i)=>{const X=x+dx*s,Y=y+dy*s;return [clump(X,Y,a*s,b*s,L(X-a*s*.4,Y-b*s,X+a*s*.4,Y+b*s,[0,light(g,.26)],[.55,g],[1,dark(g,.22*(1-far))]),dark(g,.5*(1-far)),turn+i,.028),clump(X-a*s*.16,Y-b*s*.34,a*s*.56,b*s*.42,light(g,.4),undefined,turn+i*2,0,.5*(1-far))];}),
  span(Math.round(22*(1-far)),i=>{const X=x+(-1.6+(i*.83)%3.2)*s,Y=y+(-.85+(i*.47)%1.7)*s;return P(`M${n(X)} ${n(Y)} q${n(.1*s)} ${n(-.12*s)} ${n(.24*s)} ${n(-.02*s)} q${n(-.1*s)} ${n(.1*s)} ${n(-.24*s)} ${n(.02*s)}Z`,i%3?light(g,.5):dark(g,.32),undefined,0,.8);})];
export function CinemaForest({time,effect}){
  const c_=useArtworkTreatment().color,log=[E(-4.3,.62,1.7,.16,'#1a0a1c',undefined,0,.35),P('M-5.9 .1 H-3 Q-2.7 .34 -3 .6 H-5.9 Q-6.2 .34 -5.9 .1Z',L(0,.1,0,.6,[0,light(c_('#8a5f3a'),.25)],[1,dark(c_('#8a5f3a'),.3)]),INK,W),E(-3,.35,.17,.25,c_('#e0c08c'),INK,.034),E(-3,.35,.09,.14,undefined,c_('#a8784a'),.025),P('M-5.7 .12 q.5 -.14 1 .02 t.9 -.04 v.12 q-.5 .12 -.9 .02 t-1 .02Z',c_('#5f9a4a'),INK,.024),[[-5,.12,.2],[-4.68,.12,.14],[4.1,.5,.2],[4.44,.56,.14]].map(([x,y,r])=>[P(`M${n(x-r*.3)} ${n(y)} l.02 ${n(-r*1.1)} h${n(r*.5)} l.02 ${n(r*1.1)}Z`,'#f6efe0',INK,.022),P(`M${n(x-r)} ${n(y-r)} Q${n(x)} ${n(y-r*2.5)} ${n(x+r)} ${n(y-r)}Z`,c_('#d8453c'),INK,.026),E(x-.03,y-r*1.45,r*.16,r*.13,'#ffffff')])],c=c_,night=time==='night',far=c('#8fc4a8'),ground=c('#7a9a54'),tree=(x,y,s,k)=>{const t=blend(c('#7d5636'),far,k),g=blend(c('#3f8a52'),far,k),ink=blend(INK,far,k*.8);return [P(`M${n(x-.42*s)} ${y} Q${n(x-.16*s)} ${n(y-1.6*s)} ${n(x-.2*s)} ${n(y-4.4*s)} H${n(x+.2*s)} Q${n(x+.14*s)} ${n(y-1.6*s)} ${n(x+.46*s)} ${y} Q${x} ${n(y-.16*s)} ${n(x-.42*s)} ${y}Z`,L(x-.3*s,0,x+.3*s,0,[0,light(t,.25)],[.5,t],[1,dark(t,.35*(1-k))]),ink,W),span(4,i=>P(`M${n(x+(-.1+i*.07)*s)} ${n(y-(.6+i*.7)*s)} q.04 -.3 -.02 -.6`,undefined,dark(t,.4*(1-k)),.03,.7)),crown(x,y-4.75*s,s*1.12,g,ink,n(x*.37+s),k)];};
  const fern=(x,y,s)=>span(7,i=>{const a=-2.9+i*.44;return P(`M${x} ${y} Q${n(x+Math.cos(a)*.5*s)} ${n(y+Math.sin(a)*.75*s)} ${n(x+Math.cos(a)*s)} ${n(y+Math.sin(a)*.6*s)}`,undefined,i%2?c('#4f9a50'):dark(c('#4f9a50'),.25),.09*s);});
  return [heavens('#a9ded8',time,effect),art(-1.95,[P('M-20 0 V-3.6 Q-12 -5.8 -6 -4.4 T6 -4.8 T20 -4.4 V0Z',L(0,-5.4,0,-1,[0,far],[1,light(far,night?.05:.45)])),span(8,i=>tree(-9.4+i*2.7,-1,.86+(i%3)*.12,.62)),R(-20,-6,40,5,L(0,-6,0,-1,[0,light(far,.4),0],[1,light(far,.4),night?.06:.4])),
    R(-20,-1.1,40,10,L(0,-1.1,0,6,[0,light(ground,.16)],[.3,ground],[1,dark(ground,.36)])),[-7.4,-2.75,2.85,7.2].map(x=>E(x,-.62,1.2,.16,'#1a0a1c',undefined,0,.25))]),[-7.4,-2.75,2.85,7.2].map((x,i)=>moving('sway',x,-.6,-1.94+i*.002,tree(0,0,1.06+(i%2)*.14,0))),art(-1.9,[P('M-1 -1.08 Q-.2 .2 -2.6 2 T-3.4 7 H3.4 Q2.6 3 1.2 1.6 T.2 -1.08Z',L(0,-1,0,6,[0,light(c('#c9a56a'),.2)],[1,dark(c('#c9a56a'),.2)]),undefined,0,.9),span(26,i=>P(`M${n(-9+(i*3.17)%18)} ${n(-.7+(i*.83)%3.6)} l-.07 -.24 m.1 .24 l.07 -.26`,undefined,i%2?light(ground,.35):dark(ground,.35),.035,.8)),
    [-5.4,-2,2.1,5.4].map((x,i)=>fern(x,-.3+(i%2)*.24,.7)),span(9,i=>[E(-8+i*2+(i%2)*.4,.1+(i*1.7)%2.6,.09,.075,c(['#f2b134','#e8607a','#fff3d6'][i%3]),INK,.02)]),[[-6.2,.9],[5.9,1.3]].map(([x,y])=>E(x,y,.55,.32,L(0,y-.3,0,y+.3,[0,c('#c4bda8')],[1,c('#7d776a')]),INK,W)),
    log,!night&&[[-1.7,-2.2,'#f2b134'],[2,-1.5,'#e8607a'],[4.6,-2.6,'#7fb0dc']].map(([x,y,col])=>[P(`M${x} ${y} q-.26 -.28 -.3 -.02 q.02 .2 .3 .06 q.26 -.34 .32 -.06 q0 .2 -.32 .06Z`,c(col),INK,.026)]),
    !night&&effect!=='rain'&&span(3,i=>{const ray=time==='sunset'?'#ffc070':'#fff6c8';return P(`M${n(4.6-i*1.7)} -12 h.9 L${n(-.2-i*2.1)} .8 h-1.7Z`,L(0,-12,0,.8,[0,ray,.2],[.6,ray,.14],[1,ray,0]));})])];
}

/** The app's own small things, drawn properly. Each stands on y=0, as their plain drawings do. */
const own={
  cup:c=>{const b=c('#d9653c');return [P('M.22 -.5 C.52 -.56 .52 -.1 .2 -.16',undefined,INK,.15),P('M.22 -.5 C.52 -.56 .52 -.1 .2 -.16',undefined,b,.075),P('M-.27 -.58 C-.27 -.2 -.22 -.02 -.14 0 H.14 C.22 -.02 .27 -.2 .27 -.58Z',L(-.27,0,.27,0,[0,light(b,.35)],[.45,b],[1,dark(b,.34)]),INK,.035),P('M-.265 -.36 Q0 -.27 .265 -.36',undefined,'#fff3d6',.055),E(0,-.58,.27,.075,'#fff6e4',INK,.03),E(0,-.57,.21,.05,L(-.2,0,.2,0,[0,'#6a3a20'],[1,'#3a1c12'])),P('M-.17 -.48 Q-.18 -.24 -.11 -.1',undefined,'#ffffff',.035,.6),P('M-.07 -.72 q-.1 -.14 0 -.26 t0 -.24 M.09 -.74 q.1 -.12 0 -.24',undefined,'#ffffff',.04,.4)];},
  plate:(c,text)=>{const rim=c('#3a78b8');return [E(0,-.05,.84,.1,'#1a0a1c',undefined,0,.25),E(0,-.14,.8,.17,L(0,-.31,0,.03,[0,'#ffffff'],[1,'#c4ccd0']),INK,.035),E(0,-.15,.7,.135,undefined,rim,.028,.85),E(0,-.165,.54,.095,L(0,-.26,0,-.07,[0,'#d9dfe0'],[1,'#fbfbf6'])),/rice/.test(text)&&[P('M-.5 -.16 C-.48 -.5 -.3 -.56 -.13 -.56 C.06 -.56 .22 -.42 .24 -.16 Q-.12 -.06 -.5 -.16Z',Q(-.2,-.42,.5,[0,'#ffffff'],[1,'#ddd6c4']),INK,.03),span(12,i=>P(`M${n(-.4+(i*.23)%.56)} ${n(-.2-(i*.13)%.27)} l.05 -.02`,undefined,'#b9ae96',.02,.8))],/egg/.test(text)&&own.fried(c)];},
  fried:()=>[P('M.02 -.2 C.0 -.33 .2 -.36 .3 -.34 C.46 -.36 .6 -.28 .56 -.19 C.52 -.1 .1 -.09 .02 -.2Z',L(0,-.36,0,-.1,[0,'#ffffff'],[1,'#e9e2cf']),INK,.028),E(.3,-.26,.12,.085,Q(.26,-.3,.15,[0,'#ffe08a'],[.6,'#f7ac2e'],[1,'#d97a1c']),INK,.02),E(.26,-.29,.03,.018,'#ffffff',undefined,0,.85)],
  bowl:c=>{const b=c('#3f86a0');return [E(0,-.02,.42,.06,'#1a0a1c',undefined,0,.25),P('M-.62 -.55 C-.6 -.2 -.4 -.03 -.22 0 H.22 C.4 -.03 .6 -.2 .62 -.55Z',L(-.6,0,.6,0,[0,light(b,.35)],[.45,b],[1,dark(b,.35)]),INK,.036),P('M-.57 -.33 Q0 -.18 .57 -.33',undefined,'#fff3d6',.055),E(0,-.55,.62,.13,L(0,-.68,0,-.42,[0,'#dfe5e4'],[1,'#ffffff']),INK,.034),E(0,-.54,.5,.085,L(-.5,0,.5,0,[0,'#e8a94a'],[1,'#b8682a'])),[[-.2,-.56],[.12,-.52],[.26,-.57]].map(([x,y],i)=>E(x,y,.06,.028,i%2?'#5a9a4a':'#fff0c8')),P('M-.12 -.72 q-.12 -.16 0 -.3 t0 -.26 M.14 -.74 q.12 -.14 0 -.28',undefined,'#ffffff',.045,.38)];},
  egg:(c,text)=>(/two|eggs/.test(text)?[-.3,.3]:[0]).map(x=>[E(x,-.02,.17,.035,'#1a0a1c',undefined,0,.28),P(`M${n(x-.2)} -.2 C${n(x-.2)} -.36 ${n(x-.09)} -.5 ${x} -.5 C${n(x+.09)} -.5 ${n(x+.2)} -.36 ${n(x+.2)} -.2 C${n(x+.2)} -.08 ${n(x+.11)} 0 ${x} 0 C${n(x-.11)} 0 ${n(x-.2)} -.08 ${n(x-.2)} -.2Z`,Q(x-.06,-.32,.36,[0,'#fffaf0'],[.5,c('#f0d2ae')],[1,dark(c('#f0d2ae'),.28)]),INK,.032),E(x-.07,-.34,.035,.055,'#ffffff',undefined,0,.8)])
};
/** The drawing of one of the app's own things, or null for a designed one. */
export function ownThing(model){
  const [app,kind,...text]=model.id.split(':');
  return app==='app'&&own[kind]?own[kind](useArtworkTreatment().color,text.join(':')):null;
}

/** One designed shape as solid, lit material: it throws a shadow, its edges catch the light, wood has grain, glass shines and a door has panels. */
export function finished(shape){
  const c=useArtworkTreatment().color,{type,points:p,width}=shape,col=c(shape.color);
  if(type==='art')return shape.draw(c);
  if(type==='text'||!/^#[a-f\d]{6}$/i.test(col??''))return null;
  if(type==='line'){const d='M'+Array.from({length:p.length/2},(_,i)=>`${n(p[i*2])} ${n(-p[i*2+1])}`).join(' L');return [P(d,undefined,col,width),width>=.12&&P(d,undefined,light(col,.45),width*.25,.5)];}
  const box=boxOf(shape),[x1,,x2]=box,y1=-box[3],y2=-box[1],w=x2-x1,h=y2-y1,least=Math.min(w,h),oval=type==='ellipse',rect=type==='rect',r=rect?Math.min(.05,least*.12):0;
  const form=(f,s,k,o,dx=0,dy=0)=>oval?E(p[0]+dx,-p[1]+dy,Math.abs(p[2]),Math.abs(p[3]),f,s,k,o):rect?R(x1+dx,y1+dy,w,h,f,s,k,o,r):{...P('M'+Array.from({length:p.length/2},(_,i)=>`${n(p[i*2])} ${n(-p[i*2+1])}`).join(' L')+'Z',f,s,k,o),...(dx||dy?{m:[1,0,0,1,dx,dy]}:{})};
  if(shape.plain)return [form(col)];
  // Walls and floors get their finish from `finishPlace`.
  if(w>=14)return [form(L(0,y1,0,y2,[0,light(col,.06)],[1,dark(col,.1)]))];
  const wet=useArtworkTreatment().wet,line=Math.min(W,least*.16),fill=oval?Q(p[0]-Math.abs(p[2])*.3,-p[1]-Math.abs(p[3])*.35,Math.max(w,h)*.62,[0,light(col,.3)],[.55,col],[1,dark(col,.26)]):L(x1,y1,h>w*1.6?x2:x1+w*.35,y2,[0,light(col,.2)],[.45,col],[1,dark(col,.24)]),out=[];
  if(least>.3)out.push(form('#1a0a1c',undefined,0,.2,Math.min(.09,least*.08),Math.min(.11,least*.1)));
  out.push(form(fill,least>.07?INK:undefined,line));
  if(rect&&least>.16&&luma(col)>40){
    if(wooden(col)){const along=w>=h,long=along?w:h,across=along?h:w,k=Math.min(6,Math.max(1,Math.floor(across/.24)));out.push(span(k,i=>{const v=across*(i+.6)/(k+.2),s=(i%2?1:-1)*Math.min(.05,across*.08),f=.05+.07*(i%3);return P(along?`M${n(x1+long*f)} ${n(y1+v)} q${n(long*.2)} ${n(s)} ${n(long*.4)} 0 t${n(long*.34)} ${n(s*.5)}`:`M${n(x1+v)} ${n(y1+long*f)} q${n(s)} ${n(long*.2)} 0 ${n(long*.4)} t${n(s*.5)} ${n(long*.34)}`,undefined,dark(col,.45),.018,.45);}));}
    else if(least>.45){const [a,g,b]=[1,3,5].map(i=>parseInt(col.slice(i,i+2),16));if(b>a*1.08&&g>a*.95&&b>70)out.push({clip:`M${n(x1)} ${n(y1)} h${n(w)} v${n(h)} h${n(-w)}Z`,g:[[.12,.16],[.42,.07]].map(([k,t])=>P(`M${n(x1+w*k)} ${n(y2)} L${n(x1+w*k+h*.55)} ${n(y1)} h${n(w*t)} L${n(x1+w*(k+t))} ${n(y2)}Z`,'#ffffff',undefined,0,.2))},wet&&drops(x1,y1,w,h,wet));}
    const i=Math.min(.055,least*.14);out.push(P(`M${n(x1+i)} ${n(y2-i*1.6)} V${n(y1+i)} H${n(x2-i*1.6)}`,undefined,light(col,.62),Math.min(.03,least*.07),.6),P(`M${n(x2-i)} ${n(y1+i*1.6)} V${n(y2-i)} H${n(x1+i*1.6)}`,undefined,dark(col,.5),Math.min(.03,least*.07),.4));
  }else if(oval&&least>.24)out.push(E(p[0]-Math.abs(p[2])*.36,-p[1]-Math.abs(p[3])*.42,Math.abs(p[2])*.2,Math.abs(p[3])*.13,'#ffffff',undefined,0,.4));
  if(shape.door)out.push(leaf(x1,y1,w,h,col),E(x2-w*.06-.05,y2-h*.46,.1,.1,Q(x2-w*.06-.09,y2-h*.46-.04,.13,[0,'#fff3c4'],[.5,'#e2ae4e'],[1,'#8a5a22']),INK,.028));
  return out;
}
/** Light around a lamp, a candle or a lit window, fading out instead of ending in rings. */
export function halo({color,points:p,type},strength){
  const b=boxOf({type,points:p}),r=Math.max(b[2]-b[0],b[3]-b[1])/2;return [glow((b[0]+b[2])/2,-(b[1]+b[3])/2,r*3.4,color,Math.min(1,.55*strength))];
}
// Board lines and light rays the design drew itself would lie across the real floor and walls.
const scribble=(s,base,indoors)=>{if(s.type!=='line'||s.width>.14)return false;const [x1,y1,x2,y2]=boxOf(s);return y2<=base+.12||indoors&&y2-y1>3&&x2-x1>.35&&Array.from({length:s.points.length/2-1},(_,i)=>s.points.slice(i*2,i*2+4)).every(([a,b,d,e])=>Math.abs(d-a)>.2&&Math.abs(e-b)>1.5);};
/** Finishes a designed place: boards or plaster on its wall and a real floor indoors, a sky and worn ground outdoors, and panels on a door left bare. */
export function finishPlace(shapes,{wall,floor,indoors,time,effect,home}){
  // Drawn later, when the light of the shot is known.
  const out=[],art=draw=>({type:'art',draw,points:[0,0,0,0],plain:true});
  const box=wall&&boxOf(wall),base=floor?boxOf(floor)[3]:0,rects=shapes.filter(s=>s.type==='rect').map(boxOf);
  for(const s of shapes){
    if(scribble(s,base,indoors))continue;
    const b=boxOf(s),w=b[2]-b[0],h=b[3]-b[1],door=s.type==='rect'&&w>=1.1&&w<=3.4&&h>=2.7&&h<=7.5&&h>w*1.45&&b[1]<=base+.35&&wooden(s.color)&&!rects.some(q=>q!==b&&q[0]>=b[0]-.01&&q[2]<=b[2]+.01&&q[1]>=b[1]-.01&&q[3]<=b[3]+.01&&(q[2]-q[0])*(q[3]-q[1])>w*h*.04&&(q[0]!==b[0]||q[1]!==b[1]||q[2]!==b[2]||q[3]!==b[3]));
    out.push(door?{...s,door:true}:s);
    if(s===wall){
      const top=-box[3],foot=-base,[r,g,k]=[1,3,5].map(i=>parseInt(wall.color.slice(i,i+2),16));
      if(indoors)out.push(art(c=>[wallOf(home&&r>g&&g>r*.7&&k<g*.82?'sawali':wooden(wall.color)?'boards':'plaster',c,c(wall.color),box[0],top,box[2]-box[0],foot),board(box[0],top,box[2]-box[0],.4,c('#7a4424'),1)]));
      // Outdoors a blue or grey wall is the sky.
      else if(k>=r*.92&&g>=r*.85)out.push(art(c=>[sky(time,effect),clouds(time,effect),P(`M-20 ${foot} V${n(foot-2.6)} Q-13 ${n(foot-4.6)} -8 ${n(foot-3.2)} T1 ${n(foot-3.4)} T9 ${n(foot-3.2)} T20 ${n(foot-3.8)} V${foot}Z`,L(0,foot-4.4,0,foot,[0,light(c('#6fae92'),.3)],[1,c('#6fae92')])),palm(-6.4,foot,.95,c),palm(6.6,foot,1.05,c)]));
    }
    if(s===floor){
      const y=-base;
      if(indoors)out.push(art(c=>[floorOf(c,y,wooden(floor.color)?'wood':'tile',floor.color),board(-20,y-.26,40,.28,dark(c(wall?.color??floor.color),.35),0)]));
      else out.push(art(c=>{const col=c(floor.color);return [R(-20,y,40,9,L(0,y,0,y+6,[0,dark(col,.14)],[.2,col],[1,dark(col,.3)])),span(60,i=>P(`M${n(-14+i*.48)} ${n(y+.05+(i%3)*.04)} l${i%2?.05:-.06} -.22`,undefined,c(i%2?'#7fae62':'#4f7f48'),.035,.85)),span(34,i=>E(-9+(i*3.7)%18,y+.4+(i*1.31)%5,.05+(i%3)*.025,.024,i%2?light(col,.5):dark(col,.42),undefined,0,.6)),span(6,i=>P(`M${n(-8+i*3.1)} ${n(y+.8+(i%3)*1.1)} l.5 .22 l.1 .3 l.6 .2`,undefined,dark(col,.45),.03,.4)),R(-20,y,40,.6,L(0,y,0,y+.6,[0,'#1a0a1c',.3],[1,'#1a0a1c',0]))];}));
    }
  }
  return out;
}

/** The air outdoors by the hour, behind the people: fireflies at night, mist in the morning, leaves and birds by day, gold dust at sunset; in the rain, puddles. */
export function CinemaAir({time,effect,t,inside}){
  const shade=(c,o)=>R(-20,-14,40,24,c,undefined,0,o);
  // Indoors the weather stays at the window; a rainy day only makes the room cooler.
  if(inside)return effect==='rain'?art(.25,[shade('#1f3a66',time==='night'?.12:.2)]):null;
  const night=time==='night',wave=(i,s=1)=>Math.sin(t*s+i*2.1),mist=(k,o,col)=>span(5,i=>pool(-7+i*3.6+wave(i,.25)*.6,-.9-(i%2)*.5,3,.62*k,col,o));
  if(effect==='fog')return art(.5,[R(-20,-14,40,24,L(0,-9,0,0,[0,night?'#8fa3c8':'#eef0e8',.2],[1,night?'#8fa3c8':'#f4f2e6',night?.42:.66])),mist(1.9,.5,night?'#a9bbdc':'#ffffff')]);
  if(effect==='rain')return art(.3,[shade('#24406a',night?.16:.3),span(7,i=>{const x=-5.6+i*1.85,y=.75+(i%3)*.75;return [E(x,y,.62,.1,night?'#6f8ec4':'#cfe2e8',undefined,0,.34),span(2,k=>{const u=(t*.9+i*.31+k*.5)%1;return E(x+.12*(k?1:-1),y,.5*u,.085*u,undefined,'#f2fbff',.02,.7*(1-u));})];}),span(26,i=>{const u=(t*1.7+i*.37)%1,x=-7+(i*3.37+Math.floor(t*1.7+i*.37)*1.9)%14,y=.2+(i*1.13)%3.4;return P(`M${n(x-.02)} ${n(y)} l${n(-.09*u-.03)} ${n(-.14*u)} M${n(x+.02)} ${n(y)} l${n(.09*u+.03)} ${n(-.14*u)}`,undefined,'#eef8fb',.022,.7*(1-u));}),mist(1,.16,'#c9d8de')]);
  if(effect&&!['none','flicker'].includes(effect))return null;
  const leaves=(k,cols)=>span(k,i=>{const u=((t*.07*(1+i%3*.3))+i*.618)%1,x=7.5-u*15,y=-7.4+u*6.2+wave(i,1.6)*.35,a=t*1.4+i;return {m:[Math.cos(a),Math.sin(a),-Math.sin(a)*.6,Math.cos(a)*.6,n(x),n(y)],g:[P('M-.15 0 Q0 -.13 .16 0 Q0 .13 -.15 0Z',cols[i%cols.length],INK,.018)]};});
  const birds=span(3,i=>{const x=-8+((t*.5+i*1.1+3)%16),y=-7.6-i*.34+wave(i,.7)*.08,f=.1*Math.sin(t*9+i*2);return P(`M${n(x-.24)} ${n(y-f)} Q${n(x-.1)} ${n(y-.13)} ${n(x)} ${n(y)} Q${n(x+.1)} ${n(y-.13)} ${n(x+.24)} ${n(y-f)}`,undefined,time==='sunset'?'#4a2434':'#3a4a5a',.05,.8);});
  if(night)return art(.5,[mist(.8,.13,'#9fb6e0'),span(16,i=>{const x=-6+(i*3.71)%12+wave(i,.5)*.5,y=-.6-(i*1.37)%4.2+wave(i+3,.7)*.35,o=Math.max(0,Math.sin(t*1.5+i*i*1.7));return [glow(x,y,.34,'#d8f27a',.75*o),E(x,y,.04,.04,'#fbffd0',undefined,0,n(.95*o))];})]);
  if(time==='morning')return art(.5,[mist(1.3,.4,'#fff4dc'),birds]);
  if(time==='sunset')return art(.5,[birds,leaves(5,['#e2933a','#c9602e']),span(20,i=>{const x=-6+(i*3.71+t*.16)%12,y=-.4-(i*1.37)%6.4+wave(i,.6)*.3;return glow(x,y,.13+.05*(i%3),'#ffdf9a',.55+.25*wave(i,1.2));})]);
  return art(.5,[birds,leaves(6,['#7fae4a','#e2b23a','#5f9a4c'])]);
}
/** One tongue of fire: it leans with its tip, is brightest at the foot and fades out above. */
function flame({points:[[x1,y1],[x2],[tx,ty]],color,opacity}){
  const mid=(x1+x2)/2,r=(x2-x1)*.95,h=ty-y1,Y=k=>n(-(y1+h*k)),tongue=(k,f)=>P(`M${n(mid)} ${Y(-.08)} C${n(mid-r*1.5*k)} ${Y(0)} ${n(mid-r*1.1*k)} ${Y(.42*k)} ${n(mid-r*.25*k)} ${Y(.6*k)} Q${n(mid+r*.1*k)} ${Y(.8*k)} ${n(tx)} ${Y(1.25*k)} Q${n(mid+r*.9*k)} ${Y(.7*k)} ${n(mid+r*1.05*k)} ${Y(.36*k)} Q${n(mid+r*1.2*k)} ${Y(0)} ${n(mid)} ${Y(-.08)}Z`,f,undefined,0,opacity);
  return [glow(mid,-(y1+h*.4),h*1.1,color,.22),tongue(1,L(0,-y1,0,-(y1+h*1.25),[0,'#ffd45c'],[.45,color],[1,'#d8402a',0])),tongue(.55,L(0,-y1,0,-(y1+h*.7),[0,'#fff6c8'],[.6,'#ffd45c'],[1,'#ffb23c',0]))];
}
/** Fog, smoke and fire as soft light instead of flat ovals. */
export const softened=nodes=>nodes.map(o=>o.kind==='oval'?{kind:'art',z:o.z,items:[pool(o.x,-o.y,o.rx*1.5,o.ry*1.5,o.color,Math.min(1,o.opacity*1.5))]}:o.kind==='poly'&&o.points.length===3?{kind:'art',z:o.z,items:flame(o)}:o);
/** Weather that stays outside: in a room it is seen on the window instead. */
export const outsideOnly=['rain','snow','wind','clouds','fog','storm','leaves','petals','fireflies','rainbow','stars','fireworks'];
// What the barangay homes are drawn with as well.
export {clump,crown,nipaCeiling,outlook,windowOf,picture,clock,lamp,plant,wallOf,floorOf,panel,n,P,E,R,L,Q,span,down,glow,pool,art,board,bamboo,drops,sky,clouds,palm,moving};

/** Barangay homes after the owner's pictures: woven amakan and board walls, patched yero roofs, jalousie windows, and doors that stand open. */
import {jsx,useArtworkTreatment,Sky} from './runtime.mjs';
import {light,dark,blend,INK} from '../paint.mjs';
import {P,E,R,L,Q,n,span,glow,pool,art,board,bamboo,down,drops,moving,palm,sky,clouds} from './cinematic-places.mjs';

const W=.045,DIM='#1a0a1c';
const poly=(points,f,s,w,o)=>P('M'+points.map(([x,y])=>`${n(x)} ${n(y)}`).join(' L')+'Z',f,s,w,o);
const box=(x,y,w,h)=>`M${n(x)} ${n(y)} h${n(w)} v${n(h)} h${n(-w)}Z`;
/** What lies outdoors takes the colour of the hour, also when it is seen from inside through a door. */
const outdoors=(time,rain)=>col=>{const at=rain&&time!=='night'?blend(col,'#5d7488',.3):col;return time==='night'?blend(at,'#10204e',.66):time==='sunset'?blend(at,'#d0684e',.24):at;};
const lit=time=>time==='night'||time==='sunset';

/** Woven split bamboo in a frame of posts. */
const amakan=(x,y,w,h,col)=>[R(x,y,w,h,down(y,h,col,.1,.16)),R(x,y,w,h,{p:'amakan',a:light(col,.2),b:dark(col,.46),size:1.9,turn:.785},undefined,0,.9)];
/** Upright boards, each a little different, with nails and worn patches. */
function boards(x,y,w,h,col,wide=.56){
  const k=Math.max(1,Math.round(w/wide)),each=w/k;
  return [R(x,y,w,h,col),span(k,i=>{const at=x+i*each,tone=[light(col,.1),col,dark(col,.1),light(col,.04),dark(col,.05)][(i*3)%5];
    return [R(at,y,each,h,L(at,0,at+each,0,[0,light(tone,.1)],[.3,tone],[1,dark(tone,.12)]),dark(col,.6),.03),P(`M${n(at+each*.35)} ${n(y+h*.08)} q.05 ${n(h*.2)} 0 ${n(h*.4)} t.02 ${n(h*.36)} M${n(at+each*.7)} ${n(y+h*(.2+(i%3)*.14))} q-.05 ${n(h*.12)} 0 ${n(h*.26)}`,undefined,dark(col,.42),.018,.5),
      E(at+each*.5,y+h*(.3+(i*.37%.5)),.035,.09,undefined,dark(col,.45),.016,.5),P(`M${n(at+.04)} ${n(y+.05)} V${n(y+h-.05)}`,undefined,light(col,.4),.018,.4)];})];
}
/** A slope of corrugated sheets between the ridge and the eave. A sheet is [from, to, top, bottom, colour], in parts of the slope. */
function yero([rl,rr,el,er],sheets,ribs=44){
  const mix=(a,b,k)=>[a[0]+(b[0]-a[0])*k,a[1]+(b[1]-a[1])*k],at=(u,v)=>mix(mix(rl,rr,u),mix(el,er,u),v);
  return sheets.map(([a,b,top,foot,col],s)=>{
    const k=Math.max(2,Math.round((b-a)*ribs)),edge=span(k*2+1,i=>{const u=b-(b-a)*i/(k*2),[x,y]=at(u,foot);return [x,y+(i%2?.045:-.02)];}),shape=[at(a,top),at(b,top),...edge],y1=Math.min(...shape.map(p=>p[1])),y2=Math.max(...shape.map(p=>p[1]));
    const d='M'+shape.map(([x,y])=>`${n(x)} ${n(y)}`).join(' L')+'Z',line=(i,dx)=>{const u=a+(b-a)*(i+dx)/k,[x1,q1]=at(u,top),[x2,q2]=at(u,foot);return `M${n(x1)} ${n(q1)} L${n(x2)} ${n(q2)}`;};
    return [P(d,L(0,y1,0,y2,[0,light(col,.12)],[1,dark(col,.14)])),{clip:d,g:[P(span(k,i=>line(i,.12)).join(' '),undefined,dark(col,.45),.045,.75),P(span(k,i=>line(i,.55)).join(' '),undefined,light(col,.4),.04,.5),
      span(5,i=>{const [x,y]=at(a+(b-a)*((i*.618+s*.31)%1),top+(foot-top)*((i*.37+s*.23)%1));return {m:[1,0,0,.6,n(x),n(y)],g:[E(0,0,.16+.07*(i%3),.2,'#8a4a2a',undefined,0,.24),E(.1,.12,.08,.14,'#6f3a24',undefined,0,.28)]};})]},P(d,undefined,INK,W),
      [[a,.04],[b,-.04]].map(([u,by])=>{const [x,y]=at(u+by*(b-a),foot-(foot-top)*.08);return E(x,y,.03,.03,dark(col,.6));})];
  });
}
/** A red Christmas-star flower with its leaves, as printed on cloth. */
const bloom=(x,y,r,c)=>({m:[r,0,0,r,n(x),n(y)],g:[span(3,i=>{const a=.6+i*2.1;return P(`M0 0 Q${n(Math.cos(a-.4))} ${n(Math.sin(a-.4))} ${n(Math.cos(a)*1.5)} ${n(Math.sin(a)*1.5)} Q${n(Math.cos(a+.4))} ${n(Math.sin(a+.4))} 0 0Z`,c('#5f8a4a'));}),span(6,i=>{const a=i*1.047;return P(`M0 0 Q${n(Math.cos(a-.45)*.75)} ${n(Math.sin(a-.45)*.75)} ${n(Math.cos(a)*1.1)} ${n(Math.sin(a)*1.1)} Q${n(Math.cos(a+.45)*.75)} ${n(Math.sin(a+.45)*.75)} 0 0Z`,c(i%2?'#d8453c':'#c23a34'));}),E(0,0,.2,.2,c('#f2b134'))]});
/** A curtain tied back; `s` 1 hangs from its left end, -1 from its right. */
function curtain(x,y,w,h,s,c,print=1,cloth_='#f3e2c4'){
  const X=k=>n(x+s*k*w),d=`M${X(0)} ${n(y)} L${X(1)} ${n(y)} C${X(1)} ${n(y+h*.36)} ${X(.62)} ${n(y+h*.52)} ${X(.5)} ${n(y+h*.64)} C${X(.56)} ${n(y+h*.8)} ${X(.66)} ${n(y+h*.9)} ${X(.6)} ${n(y+h)} Q${X(.3)} ${n(y+h+.08)} ${X(0)} ${n(y+h)}Z`,cloth=c(cloth_);
  return [P(d,L(X(0),0,X(1),0,[0,dark(cloth,.12)],[.35,light(cloth,.3)],[.6,cloth],[1,dark(cloth,.16)]),INK,W),{clip:d,g:[print&&span(11,i=>bloom(x+s*w*(.14+(i*.41)%.84),y+h*(.05+i*.09),w*.13,c)),span(4,i=>P(`M${X(.16+i*.22)} ${n(y)} C${X(.16+i*.2)} ${n(y+h*.4)} ${X(.1+i*.11)} ${n(y+h*.55)} ${X(.08+i*.11)} ${n(y+h*.64)} S${X(.1+i*.13)} ${n(y+h*.9)} ${X(.1+i*.13)} ${n(y+h)}`,undefined,dark(cloth,.4),.028,.5))]},
    P(`M${X(-.02)} ${n(y+h*.62)} Q${X(.25)} ${n(y+h*.68)} ${X(.52)} ${n(y+h*.63)}`,undefined,INK,.13),P(`M${X(-.02)} ${n(y+h*.62)} Q${X(.25)} ${n(y+h*.68)} ${X(.52)} ${n(y+h*.63)}`,undefined,c('#d8584a'),.075)];
}
/** Glass slats in a wooden frame over whatever is `behind` them. */
function jalousie(x,y,w,h,c,behind,panes=1){
  const wood=c('#8a5230'),each=w/panes,k=Math.round(h/.31),glass='#d6e6e4';
  return [R(x-.16,y-.16,w+.4,h+.42,DIM,undefined,0,.22,.04),R(x-.17,y-.17,w+.34,h+.34,L(x,0,x+w,0,[0,light(wood,.2)],[1,dark(wood,.2)]),INK,W,undefined,.03),{clip:box(x,y,w,h),g:[behind,
    span(k,i=>{const v=y+(i+.5)*h/k;return [poly([[x,v-.07],[x+w,v-.07],[x+w,v+.05],[x,v+.05]],glass,undefined,0,.42),P(`M${n(x)} ${n(v+.06)} H${n(x+w)}`,undefined,INK,.035,.8),P(`M${n(x)} ${n(v-.07)} H${n(x+w)}`,undefined,'#ffffff',.022,.6)];}),R(x,y,w,.26,L(0,y,0,y+.26,[0,DIM,.45],[1,DIM,0]))]},
    R(x,y,w,h,undefined,INK,W),span(panes-1,i=>board(x+(i+1)*each-.06,y,.12,h,wood,0)),board(x-.27,y+h+.12,w+.54,.17,wood,1)];
}
/** Broad leaves rising from one point, back ones first. */
function foliage(x,y,s,col,{k=9,wide=.26,red}={}){
  return span(k,i=>{const j=i%2?k-1-(i>>1):i>>1,a=-2.95+j*2.75/(k-1),long=(.78+.26*((j*5)%3)/2)*s,g=red&&j%3===1?red:j%2?col:dark(col,.16),X=u=>x+Math.cos(a)*long*u,Y=u=>y+Math.sin(a)*long*u+u*u*long*.24,px=-Math.sin(a)*wide*s,py=Math.cos(a)*wide*s;
    return [P(`M${n(X(0))} ${n(Y(0))} Q${n(X(.55)+px)} ${n(Y(.55)+py)} ${n(X(1))} ${n(Y(1))} Q${n(X(.55)-px)} ${n(Y(.55)-py)} ${n(X(0))} ${n(Y(0))}Z`,L(X(0),Y(0),X(1),Y(1),[0,dark(g,.32)],[.6,g],[1,light(g,.24)]),INK,Math.min(W,.034*Math.max(1,s*.8))),P(`M${n(X(.05))} ${n(Y(.05))} Q${n(X(.5))} ${n(Y(.5))} ${n(X(.92))} ${n(Y(.92))}`,undefined,light(g,.42),.022,.75)];});
}
function pot(x,y,s,col){return [E(x+.06,y+.02,.44*s,.09*s,DIM,undefined,0,.32),P(`M${n(x-.36*s)} ${n(y-.62*s)} H${n(x+.36*s)} L${n(x+.27*s)} ${n(y)} H${n(x-.27*s)}Z`,L(x-.36*s,0,x+.36*s,0,[0,light(col,.3)],[.5,col],[1,dark(col,.32)]),INK,W),R(x-.41*s,y-.74*s,.82*s,.17*s,L(x-.4*s,0,x+.4*s,0,[0,light(col,.38)],[1,dark(col,.2)]),INK,W,undefined,.03)];}
const potted=(x,y,s,leaf,clay,more)=>[pot(x,y,s,clay),foliage(x,y-.68*s,s,leaf,more)];
/** Bamboo stakes tied to two rails. */
const fence=(x,foot,k,col,h=1.75)=>[span(k,i=>bamboo(x+i*.27,foot-h-((i*7)%4)*.07,x+i*.27,foot,.17,i%3?col:dark(col,.1))),[.3,.78].map(v=>bamboo(x-.15,foot-h*v,x+k*.27-.1,foot-h*v,.12,light(col,.08)))];
/** A lamp-lit house further off. */
function neighbour(x,foot,w,h,c,time,wall='#8a7f86'){
  const col=c(wall),on=lit(time)?'#ffcf6a':c('#6f8790');
  return [boards(x,foot-h,w,h,col,.42),R(x,foot-h,w,h,undefined,INK,W),yero([[x+w*.12,foot-h-1.15],[x+w*.94,foot-h-1.15],[x-.4,foot-h+.1],[x+w+.4,foot-h+.1]],[[0,.38,0,1,c('#8c5a50')],[.38,.7,0,1,c('#8f8d95')],[.7,1,0,1,c('#8c5a50')]],20),
    span(Math.max(1,Math.floor(w/1.5)),i=>{const at=x+.45+i*1.45;return [lit(time)&&glow(at+.4,foot-h*.62,1.1,'#ffcf6a',.4),R(at,foot-h*.62-.4,.82,.86,on,INK,W),P(`M${n(at+.41)} ${n(foot-h*.62-.4)} v.86 M${n(at)} ${n(foot-h*.62)} h.82`,undefined,INK,.05)];})];
}
/** The lane behind the house, as seen through an open door. */
function lane(x,y,w,h,time,rain){
  const o=outdoors(time,rain),q=y+h,ground=o('#9a7a60'),green=o('#4f9a50');
  return {clip:box(x,y,w,h),g:[R(x,y,w,h,L(0,y,0,q,...(time==='night'?[[0,'#0e1a48'],[1,'#34568f']]:rain?[[0,'#6f8796'],[1,'#b9c7c8']]:time==='sunset'?[[0,'#a878a8'],[1,'#ffc98a']]:[[0,'#6cc4e6'],[1,'#e4f6ee']]))),
    {m:[.5,0,0,.5,n(x+w*.42),n(y+h*.7)],g:neighbour(0,0,3.4,2.7,o,time)},R(x,q-h*.32,w,h*.32,L(0,q-h*.32,0,q,[0,dark(ground,.2)],[1,ground])),{m:[.6,0,0,.6,n(x-.1),n(q-h*.27)],g:fence(0,0,12,o('#c9a05a'))},
    foliage(x+.12,q-h*.24,.75,green,{k:9}),foliage(x+.5,q-h*.16,.5,o('#5aa858'),{k:7}),[[.1,.42],[.36,.33],[.62,.24]].map(([a,b])=>E(x+a,q-h*b,.08,.08,o('#e8506a'),INK,.02)),
    (rain||time==='night')&&span(3,i=>E(x+w*(.35+i*.24),q-h*(.05+i*.055),.34,.055,light(o('#7fa0c8'),.2),undefined,0,.5)),lit(time)&&E(x+w*.62,q-h*.13,.2,.05,'#ffcf6a',undefined,0,.6),rain&&drops(x,y,w,h,rain),R(x,y,w,h,L(x,0,x+w,0,[0,DIM,.35],[.2,DIM,0],[.85,DIM,0],[1,DIM,.3]))]};
}
/** Worn cement: broad stains and hairline cracks instead of tiles. */
function cement(y,col,cracks=5){
  return [R(-20,y,40,14,L(0,y,0,y+7,[0,dark(col,.2)],[.25,col],[1,dark(col,.24)])),span(46,i=>{const v=y+.25+(i*1.37)%6.6;return {m:[1,0,0,.24,n(-9+(i*3.71)%18),n(v)],g:[E(0,0,.7+(i%4)*.32,.6,i%2?light(col,.35):dark(col,.42),undefined,0,.13),E(.5,.3,.4,.4,i%2?light(col,.35):dark(col,.42),undefined,0,.12)]};}),
    span(cracks,i=>P(`M${n(-7+i*3.3)} ${n(y+.9+(i%3)*1.3)} l.5 .16 l.2 .24 l.7 .1 l.3 .26`,undefined,dark(col,.5),.026,.5)),R(-20,y,40,.8,L(0,y,0,y+.8,[0,DIM,.38],[1,DIM,0]))];
}
/** The flowered cloth over a table, falling to a point at its corner. */
function laidTable(x,y,w,c){
  const wood=c('#a86a38'),cloth=c('#f3e2c4'),red=c('#c23a34'),h=1.42,top=`M${n(x+.28)} ${n(y-.46)} H${n(x+w-.22)} L${n(x+w)} ${n(y)} H${n(x)}Z`,fall=`M${n(x)} ${n(y)} H${n(x+w)} L${n(x+w+.08)} ${n(y+.5)} L${n(x+w-.16)} ${n(y+.44)} H${n(x+.3)} L${n(x+.02)} ${n(y+.66)} L${n(x-.1)} ${n(y+.46)}Z`,
    dish=(at,v,r,col,food)=>[P(`M${n(at-r)} ${n(v)} Q${n(at-r*.85)} ${n(v+r*.62)} ${n(at-r*.4)} ${n(v+r*.68)} H${n(at+r*.4)} Q${n(at+r*.85)} ${n(v+r*.62)} ${n(at+r)} ${n(v)}Z`,L(at-r,0,at+r,0,[0,light(col,.3)],[.5,col],[1,dark(col,.25)]),INK,.034),P(`M${n(at-r*.88)} ${n(v+r*.24)} Q${n(at)} ${n(v+r*.38)} ${n(at+r*.88)} ${n(v+r*.24)}`,undefined,c('#4f7fb0'),.03,.8),food,E(at,v,r,r*.17,undefined,INK,.03)];
  return [pool(x+w/2,y+h+.05,w*.72,.26,DIM,.5),[[x+.5,.05],[x+w-.6,.05]].map(([a,b])=>board(a,y+.3,.18,h-.45+b,dark(wood,.3),0)),[x+.1,x+w-.34].map(a=>board(a,y+.2,.25,h-.18,wood,1)),P(top,L(0,y-.46,0,y,[0,light(cloth,.2)],[1,cloth]),INK,W),P(fall,L(0,y,0,y+.6,[0,cloth],[1,dark(cloth,.16)]),INK,W),{clip:fall,g:[span(Math.ceil(w/.52),i=>bloom(x+.2+i*.52,y+.2+(i%2)*.08,.13,c)),P(`M${n(x-.2)} ${n(y+.6)} L${n(x+.02)} ${n(y+.6)} L${n(x+.3)} ${n(y+.38)} H${n(x+w-.16)} L${n(x+w+.2)} ${n(y+.46)}`,undefined,red,.06)]},{clip:top,g:span(4,i=>bloom(x+.5+i*.55,y-.12-(i%2)*.2,.1,c))},
    dish(x+w*.34,y-.42,.42,c('#eef0ea'),[P(`M${n(x+w*.34-.36)} ${n(y-.4)} Q${n(x+w*.34)} ${n(y-.95)} ${n(x+w*.34+.36)} ${n(y-.4)}Z`,L(0,y-.8,0,y-.4,[0,'#ffffff'],[1,c('#e4dccb')]),INK,.03),span(9,i=>P(`M${n(x+w*.34-.22+(i*.17)%.44)} ${n(y-.46-(i*.07)%.18)} l.05 -.02`,undefined,'#b9ae96',.018,.8))]),
    dish(x+w*.74,y-.34,.42,c('#c98a4a'),[P(`M${n(x+w*.74-.37)} ${n(y-.32)} Q${n(x+w*.74)} ${n(y-.76)} ${n(x+w*.74+.37)} ${n(y-.32)}Z`,c('#e2a23c'),INK,.03),span(7,i=>P(`M${n(x+w*.74-.28+i*.08)} ${n(y-.38)} q.07 ${n(-.14-(i%3)*.04)} .16 -.03`,undefined,i%3?c('#b8702a'):c('#5a9a4a'),.026))]),dish(x+w*.53,y-.17,.18,c('#eef0ea'))];
}
/** A plank bench or stool on splayed legs. */
const bench=(x,y,w,h,c)=>{const wood=c('#b0713c');return [pool(x+w/2,y+h,w*.62,.12,DIM,.45),board(x+.24,y+.14,.13,h-.22,dark(wood,.28),0),board(x+w-.37,y+.14,.13,h-.22,dark(wood,.28),0),board(x+.12,y+h*.62,w-.24,.11,dark(wood,.12),0),[[x+.08,-.07],[x+w-.24,.07]].map(([a,b])=>poly([[a,y+.12],[a+.17,y+.12],[a+.17+b,y+h],[a+b,y+h]],L(a,0,a+.2,0,[0,light(wood,.2)],[1,dark(wood,.25)]),INK,W)),board(x,y,w,.19,wood,1)];};
/** A picture frame standing on a shelf. */
const frame=(x,foot,w,h,c,k=2)=>{const wood=c('#5a3522');return [R(x,foot-h,w,h,L(x,foot-h,x+w,foot,[0,light(wood,.3)],[1,wood]),INK,W),R(x+.08,foot-h+.08,w-.16,h-.16,c('#e9dcc6'),INK,.022),R(x+.15,foot-h+.15,w-.3,h-.3,c('#b8a78f')),span(k,i=>{const at=x+w*(k===1?.5:.36+i*.28),r=w*(.13-i*.015);return [P(`M${n(at-r*1.3)} ${n(foot-.15)} q0 ${n(-r*2.1)} ${n(r*1.3)} ${n(-r*2.1)} t${n(r*1.3)} ${n(r*2.1)}Z`,c(i?'#7a4a4a':'#4a5a6a')),E(at,foot-.15-r*2.9,r,r*1.05,c('#8a5f45'))];})];};
function bulb(x,y,time){const on=lit(time);return [P(`M${x} -14 V${n(y-.5)}`,undefined,INK,.06),glow(x,y+.12,on?3.6:1.7,'#ffbf5e',on?.75:.3),R(x-.15,y-.55,.3,.42,'#2e2430',INK,.03,undefined,.06),P(`M${n(x-.12)} ${n(y-.14)} C${n(x-.14)} ${n(y+.04)} ${n(x-.31)} ${n(y+.1)} ${n(x-.31)} ${n(y+.34)} A.31 .31 0 0 0 ${n(x+.31)} ${n(y+.34)} C${n(x+.31)} ${n(y+.1)} ${n(x+.14)} ${n(y+.04)} ${n(x+.12)} ${n(y-.14)}Z`,Q(x,y+.32,.42,[0,'#fffef0'],[.55,'#ffe79a'],[1,'#f7ae3c']),INK,.035),P(`M${n(x-.08)} ${n(y+.1)} l.04 .2 l.04 -.1 l.04 .1 l.04 -.2`,undefined,'#e08a2a',.022)];}
/** Things close to the viewer, at the lower corners and below everybody's feet. */
const near=items=>art(1.9,items);

/** Inside a small house of boards, amakan and yero, its door open on the lane. */
export function BarangayRoom({time,effect,t=0,laid,wide}){
  const c=useArtworkTreatment().color,rain=effect==='rain'&&t+.01,y=-1.3,wood=c('#a4683a'),beam=c('#a0602f'),weave=c('#d29a52'),tin=c('#85818a'),out=[];
  // The far corner is at x -1; the roof comes down to it from both sides.
  out.push(amakan(-16,-13,15,-y*-1+13,weave),boards(-1,-13,17,13+y,wood,.5),R(-16,-13,32,13+y,L(0,-8,0,y,[0,DIM,.26],[.4,DIM,0],[1,DIM,.18])));
  const under=[[-1,-7.35],[16,-12.4]],left=[[-16,-12.6],[-1,-7.35]];
  out.push(yero([[-16,-22],[16,-22],[-1,-7.35],[16,-12.4]],[[0,.5,0,1,dark(tin,.34)],[.5,1,0,1,dark(tin,.4)]],60),yero([[-30,-22],[-1,-22],left[0],left[1]],[[0,.6,0,1,dark(tin,.44)],[.6,1,0,1,dark(tin,.36)]],70),
    [[-1,-7.4,-3.4,-13],[2.6,-8.5,.4,-13],[6.4,-9.6,4.6,-14],[-4.6,-8.7,-7.6,-13]].map(([a,b,d,e])=>{const s=.17;return [poly([[a-s,b],[a+s,b],[d+s*1.5,e],[d-s*1.5,e]],L(a-s,0,a+s*2,0,[0,light(beam,.16)],[1,dark(beam,.25)]),INK,W),P(`M${n(a)} ${b} L${n(d)} ${e}`,undefined,dark(beam,.4),.018,.5)];}),
    [under,left].map(([[a,b],[d,e]])=>[poly([[a,b-.18],[d,e-.18],[d,e+.2],[a,b+.2]],L(0,-9,0,-7,[0,light(beam,.18)],[1,beam]),INK,W),P(`M${a} ${n(b+.42)} L${d} ${n(e+.42)}`,undefined,DIM,.34,.22)]));
  // Posts and rails that hold the panels.
  out.push(board(-16,-3.12,15,.2,beam,1),board(-16,-6.78,15,.2,beam,1),[-1.14,-3.92,-7.4].map(x=>board(x,-8.6,.27,8.6+y,beam,1)),board(-.87,-3.02,2.32,.2,beam,1),board(-.87,-6.85,16.8,.24,beam,1),board(4.3,-3.02,11,.2,beam,1));
  const o=outdoors(time,rain),hour=time==='night'?['#0e1a48','#34568f']:rain?['#6f8796','#b9c7c8']:time==='sunset'?['#a878a8','#ffc98a']:['#6cc4e6','#e4f6ee'];
  const window_=x=>[jalousie(x,-6.2,1.85,2.75,c,[R(x,-6.2,1.85,2.75,L(0,-6.2,0,-3.4,[0,hour[0]],[1,hour[1]])),foliage(x+.55,-3.3,1,o('#3f8a5c'),{k:9}),foliage(x+1.4,-3.35,.8,o('#4f9a50'),{k:7}),rain&&drops(x,-6.2,1.85,2.75,rain)]),P(`M${n(x-.35)} -6.52 H${n(x+2.1)}`,undefined,INK,.12),P(`M${n(x-.35)} -6.52 H${n(x+2.1)}`,undefined,c('#c99a45'),.065),curtain(x-.28,-6.54,1.05,3.75,1,c)];
  out.push(window_(-3.35),window_(-6.8),window_(5.3));
  // The shelf: family pictures and a vine.
  const shelf=c('#7a4526');
  out.push([[-.55,0],[.95,0]].map(([x])=>P(`M${n(x)} -4.98 v.55 l.12 0 L${n(x+.42)} -4.98Z`,shelf,INK,W)),R(-.75,-4.9,2.05,.16,DIM,undefined,0,.25),board(-.8,-5.1,2.1,.15,shelf,0),frame(-.66,-5.1,.52,.68,c),frame(-.08,-5.1,.62,.98,c),
    pot(.86,-5.1,.52,c('#b5623a')),foliage(.86,-5.44,.5,c('#5fae4a'),{k:9,wide:.34}),P('M1 -5.4 C1.3 -5.3 1.14 -4.7 1.22 -4.3 S1.06 -3.9 1.12 -3.62',undefined,c('#4a8a3c'),.035),span(6,i=>{const v=-5.1+i*.27,a=i%2?1:-1;return {m:[a*.24,0,0,.24,n(1.18+(i%3)*.02),n(v)],g:[P('M0 0 C.2 -.55 1 -.5 1.1 .2 C.7 .5 .2 .5 0 0Z',c(i%2?'#6fbf52':'#5fae4a'),INK,.12)]};}));
  // Mended with whatever was at hand.
  out.push(R(-.72,-3.98,1,.42,DIM,undefined,0,.2),board(-.76,-4.03,1,.42,c('#c98f52'),2),[[-.68,-3.95],[.16,-3.95],[-.68,-3.7],[.16,-3.7]].map(([x,v])=>E(x,v,.025,.025,INK)),yero([[.5,-2.62],[1.28,-2.6],[.48,-1.72],[1.26,-1.7]],[[0,1,0,1,c('#a09a96')]],9));
  // The open door: frame, the lane outside, and the leaf swung in.
  const top=-6.55,dx=1.72,dw=1.3,foot=y;
  out.push(lane(dx,top,dw,foot-top,time,rain),R(dx,top,dw,foot-top,undefined,INK,W),board(dx-.27,top-.06,.27,foot-top+.06,beam,1),board(dx+dw,top-.06,.2,foot-top+.06,beam,1),board(dx-.38,top-.32,dw+.72,.3,beam,1));
  const lx=dx+dw+.06,far=lx+1.02,lean=c('#b0703c'),leafAt=(u,v)=>[lx+(far-lx)*u,(top+.05)+(foot-top-.05)*v+(v<.5?-1:1)*.42*u*Math.abs(v-.5)*2];
  out.push(poly([leafAt(0,0),leafAt(1,0),leafAt(1,1),leafAt(0,1)],L(lx,0,far,0,[0,dark(lean,.24)],[1,light(lean,.12)]),INK,W),[[.05,.36],[.42,.55],[.61,.95]].map(([a,b])=>[poly([leafAt(.17,a),leafAt(.83,a),leafAt(.83,b),leafAt(.17,b)],dark(lean,.16),INK,.03),P(`M${leafAt(.22,b-.01).map(n).join(' ')} L${leafAt(.22,a+.012).map(n).join(' ')} L${leafAt(.8,a+.012).map(n).join(' ')}`,undefined,light(lean,.4),.022,.6),P(`M${leafAt(.5,a).map(n).join(' ')} L${leafAt(.5,b).map(n).join(' ')}`,undefined,dark(lean,.5),.02,.6)]),R(lx+.05,-3.98,.15,.44,'#4b4a55',INK,.03,undefined,.05),P(`M${n(lx+.12)} -3.84 h-.24`,undefined,INK,.12),P(`M${n(lx+.12)} -3.84 h-.22`,undefined,'#8f8d95',.06));
  out.push(bulb(.25,-7.35,time),board(-16,y-.24,17.45,.26,beam,0),board(4.35,y-.24,12,.26,beam,0),board(dx-.27,y-.06,dw+.5,.14,beam,0));
  // What falls in through the door, and the lamp's pool on the floor.
  const floor=[];
  floor.push(poly([[dx,y+.1],[dx+dw,y+.1],[dx+dw-.7,y+2],[dx-1.3,y+2]],L(0,y,0,y+2,[0,time==='night'?'#6f94d8':time==='sunset'?'#ffb060':'#fff0bc',.3],[1,'#fff0bc',0])),lit(time)&&pool(.2,1.1,3.6,1.1,'#ffb650',.26));
  const mark=out.length;
  if(!laid)out.push(bench(-1.75,-1.02,1.35,.72,c),laidTable(-3.75,-1.6,2.35,c),bench(-4.05,-.62,.95,.82,c));
  if(lit(time))out.push(glow(.25,-6.4,7.5,'#ff8a1e',.17));
  const e=wide?3.1:0,cane=c('#c98f45');
  // Drawn a little smaller than its numbers say, so a tall picture holds the window, the shelf and the door.
  const s=.86;
  return [art(-1.9,[cement(y,c('#a5806a')),{m:[s,0,0,s,0,y*(1-s)],g:[...out.slice(0,mark),...floor,...out.slice(mark)]}]),!laid&&near([
    // The corner of a bamboo bed, and a stand with a plant in an old tin.
    pool(-3.6-e,3.5,1.5,.24,DIM,.4),board(-2.62-e,1.95,.24,2.2,cane,1),poly([[-5.4-e,1.2],[-3-e,1.36],[-2.42-e,1.78],[-5.4-e,2.35]],cane,INK,W),{clip:`M${n(-5.4-e)} 1.2 L${n(-3.05-e)} 1.4 L${n(-2.62-e)} 1.72 L${n(-5.4-e)} 2.22Z`,g:amakan(-5.6-e,1,3.2,1.4,light(cane,.1))},bamboo(-5.4-e,2.42,-2.45-e,1.86,.27,cane),bamboo(-5.4-e,1.14,-2.98-e,1.36,.15,cane),bamboo(-3.02-e,1.36,-2.42-e,1.82,.15,cane),
    board(2.55+e,1.95,.26,2.4,beam,1),boards(2.8+e,1.98,2.4,2.4,beam,.6),poly([[2.45+e,1.78],[3.2+e,1.42],[5.6+e,1.42],[5.6+e,1.78]],light(beam,.2),INK,W),board(2.42+e,1.76,3.2,.24,beam,1),{m:[1,0,0,1,e,0],g:[P('M2.62 1.76 L3.12 1.5 H4.4 V2.75 H2.62Z',c('#efe2cc'),INK,W),span(3,i=>P(`M${n(2.78+i*.42)} 1.72 V2.74 M2.62 ${n(1.98+i*.28)} H4.4`,undefined,c('#c4453c'),.05,.8)),span(9,i=>P(`M${n(2.68+i*.2)} 2.76 l-.02 .22`,undefined,c('#efe2cc'),.06))]},pot(3.12+e,1.62,.85,c('#9aa3a8')),foliage(3.12+e,1.02,1.05,c('#6fae3c'),{k:8,wide:.17})])];
}

/** Leaves of a tree reaching in from an upper corner. */
const branch=(x,y,s,c,k=16)=>{const wood=c('#7a4a30'),g=c('#5a8a3c');return {m:[s,0,0,Math.abs(s),x,y],g:[P('M0 -1.6 Q-.9 .1 -2.7 .5 M-1 -.5 Q-1.6 -1.1 -2.4 -1.2 M-1.5 .1 Q-1.8 .7 -2.3 1.3',undefined,INK,.34),P('M0 -1.6 Q-.9 .1 -2.7 .5 M-1 -.5 Q-1.6 -1.1 -2.4 -1.2 M-1.5 .1 Q-1.8 .7 -2.3 1.3',undefined,wood,.22),span(k,i=>{const [x0,y0]=[[-2.5,-1.1],[-2.6,.5],[-2.2,1.2],[-1.6,.2]][i%4],a=i*1.27;return {m:[Math.cos(a),Math.sin(a),-Math.sin(a),Math.cos(a),n(x0),n(y0)],g:[P('M0 0 Q.35 -.3 .82 0 Q.35 .3 0 0Z',i%3?g:light(g,.2),INK,.035),P('M.05 0 H.7',undefined,light(g,.45),.02,.7)]};})]};};
/** Leaves and stones close to the viewer. */
const undergrowth=(c,wide,x=1)=>{const e=(3.45+(wide?3:0))*x;return near([foliage(e,2.7,1.5,c('#5f9a3e'),{k:9,wide:.24}),foliage(e-.75*x,3.2,1.2,c('#4a8a44'),{k:9,wide:.27})]);};
const puddle=(x,y,r,time)=>({m:[1,0,0,.2,x,y],g:[P(`M${-r} 0 C${n(-r*.9)} ${n(-r*.8)} ${n(-r*.1)} ${n(-r*.5)} ${n(r*.25)} ${n(-r*.75)} C${n(r*.8)} ${n(-r*.9)} ${n(r*1.2)} ${n(-r*.2)} ${n(r*.9)} ${n(r*.3)} C${n(r*.5)} ${n(r*.9)} ${n(-r*.8)} ${n(r*.8)} ${-r} 0Z`,time==='night'?'#3a5490':time==='sunset'?'#b98aa0':'#a9ccd8',DIM,.05,.6),E(-r*.1,-.05*r,r*.55,r*.22,'#ffffff',undefined,0,.28)]});
const lampGlow=(x,y,rx,time)=>lit(time)&&[pool(x,y,rx,.42,'#ffbe5c',.55),span(6,i=>E(x-rx*.35+(i*.37%1)*rx*.7,y-.2+i*.1,.3-(i%3)*.07,.03,'#ffe2a0',undefined,0,.55))];
/** A small lamp-lit room seen from the street: a cloth on the table, a chair, a shelf with a pot. */
function parlour(x,y,w,h,c,time){
  const o=lit(time)?k=>blend(k,'#ffb650',.16):k=>dark(c(k),.3),q=y+h,wall=o('#a8703c');
  return {clip:box(x,y,w,h),g:[boards(x,y,w,h,wall,.34),span(3,i=>board(x-.2,y+.12+i*.26,w+.4,.1,o('#7a4a28'),0)),R(x+.08,y+1.25,.46,h-2.2,o('#d0685a'),INK,.03),span(3,i=>P(`M${n(x+.17+i*.13)} ${n(y+1.25)} v${n(h-2.2)}`,undefined,dark(o('#d0685a'),.35),.025,.6)),board(x+w-.62,y+1.72,.7,.08,o('#7a4a28'),0),R(x+w-.5,y+1.4,.36,.32,o('#b9bfc2'),INK,.03,undefined,.05),P(`M${n(x+w-.53)} ${n(y+1.4)} h.42`,undefined,INK,.05),
    R(x,q-.75,w,.8,L(0,q-.75,0,q,[0,dark(o('#d9b27a'),.2)],[1,o('#e4c08a')])),P(`M${n(x+.12)} ${n(q-1.55)} L${n(x+w)} ${n(q-1.55)} V${n(q-1.1)} L${n(x+.4)} ${n(q-1.12)} L${n(x+.2)} ${n(q-1)}Z`,o('#f3e2c4'),INK,.035),span(4,i=>bloom(x+.4+i*.36,q-1.34+(i%2)*.06,.07,o)),[x+.42,x+w-.2].map(a=>board(a,q-1.08,.11,.75,o('#8a5230'),0)),
    [P(`M${n(x+.16)} ${n(q-.2)} V${n(q-1.95)} M${n(x+.5)} ${n(q-.32)} V${n(q-1.95)} M${n(x+.12)} ${n(q-.95)} H${n(x+.66)} M${n(x+.64)} ${n(q-.95)} V${n(q-.25)}`,undefined,INK,.13),P(`M${n(x+.16)} ${n(q-.2)} V${n(q-1.95)} M${n(x+.5)} ${n(q-.32)} V${n(q-1.95)} M${n(x+.12)} ${n(q-.95)} H${n(x+.66)} M${n(x+.64)} ${n(q-.95)} V${n(q-.25)} M${n(x+.16)} ${n(q-1.85)} H${n(x+.5)} M${n(x+.16)} ${n(q-1.5)} H${n(x+.5)}`,undefined,o('#a8642e'),.075)],potted(x+w*.66,q-1.55,.32,o('#6fae4a'),o('#c98a5a'),{k:7}),
    P(`M${n(x+w*.55)} ${y} v.55`,undefined,INK,.04),lit(time)&&glow(x+w*.55,y+.85,1.7,'#ffc45e',.75),P(`M${n(x+w*.55-.12)} ${n(y+.55)} h.24 l.24 .3 h-.72Z`,o('#d9a04a'),INK,.035),E(x+w*.55,y+.87,.11,.09,lit(time)?'#fffbe0':'#e9dcb8',INK,.02),R(x,y,w,h,L(x,0,x+w,0,[0,DIM,.3],[.18,DIM,0],[1,DIM,.12]))]};
}
/** A front door of boards standing open: seen nearly edge-on. */
function ajar(x,top,foot,w,c){const col=c('#b0733c'),d=.16,at=(u,v)=>[x+w*u,top+(foot-top)*v+(v<.5?1:-1)*d*(1-u)*-1];return [poly([at(0,0),at(1,0),at(1,1),at(0,1)],L(x,0,x+w,0,[0,light(col,.16)],[1,dark(col,.18)]),INK,W),[[.05,.45],[.54,.95]].map(([a,b])=>[poly([at(.17,a),at(.83,a),at(.83,b),at(.17,b)],dark(col,.1),INK,.026),P(`M${at(.5,a).map(n).join(' ')} L${at(.5,b).map(n).join(' ')}`,undefined,dark(col,.45),.022,.7)]),E(x+.09,top+(foot-top)*.5,.05,.05,'#e2ae4e',INK,.022),[.14,.84].map(v=>R(x+w-.05,top+(foot-top)*v,.08,.3,'#4b4a55',INK,.02))];}
const slippers=(x,y,col,c)=>span(2,i=>({m:[1,0,0,.45,n(x+i*.4),y],g:[E(.03,.09,.2,.17,DIM,undefined,0,.35),E(0,0,.2,.17,c(col),INK,.035),E(0,-.01,.14,.11,light(c(col),.25)),P('M-.13 -.1 Q.02 -.3 .04 .02 Q.06 -.3 .15 -.08',undefined,INK,.075),P('M-.13 -.1 Q.02 -.3 .04 .02 Q.06 -.3 .15 -.08',undefined,dark(c(col),.2),.04)]}));
const heavens=(c,time,effect)=>[jsx(Sky,{c:'#8ed2dd'}),art(-1.96,[sky(time,effect),time==='sunset'&&R(-20,-14,40,13,L(0,-12,0,-3,[0,'#7d6aa8',.75],[.55,'#e88a7a',.35],[1,'#ffc98a',0]))]),moving('drift',0,0,-1.955,clouds(time,effect))];
/** Both houses stand a little back from the people, so their roof and some sky fit a tall picture. */
const setBack=(...items)=>jsx('group',{scale:.84,position:[0,.1,0]},...items);
const patched=c=>{const rust=c('#a4533f'),deep=c('#8f4638'),tin=c('#9a9ca4'),old=c('#b98a62');return {rust,deep,tin,old};};

/** The same house from the street: amakan walls under a mended yero roof, the lamp on inside. */
export function BarangayStreet({time,effect,wide}){
  const c=useArtworkTreatment().color,foot=-.62,wall=c('#d8a45c'),post=c('#8a5230'),{rust,deep,tin,old}=patched(c),on=lit(time),out=[],back=[];
  back.push(P(`M-20 ${foot} V-2.9 Q-15 -4.1 -11 -3.1 T-4 -3.3 T4 -3 T11 -3.3 T20 -3 V${foot}Z`,L(0,-3.6,0,foot,[0,light(c('#6f9a68'),.18)],[1,c('#4f7a50')])),neighbour(-8.4,-2.2,3.6,3.2,c,time,'#a08478'),neighbour(3.9,foot-.1,4.6,3.4,c,time,'#9a93a4'),neighbour(8.6,-2,3.6,3.4,c,time,'#8f8a9c'),[[-14,-9.6,2.9,-8.3],[2.9,-8.3,14,-9.4]].map(([a,b,d,e])=>span(2,i=>P(`M${a} ${n(b+i*.34)} Q${n((a+d)/2)} ${n((b+e)/2+.8+i*.3)} ${d} ${n(e+i*.3)}`,undefined,INK,.035,.85))),board(2.8,-8.8,.2,5,c('#6a5040'),1),board(2.4,-8.35,1,.12,c('#6a5040'),0),
    foliage(3.55,-2.6,1.2,c('#4a7f44'),{k:9}),fence(3.35,foot,18,c('#c9a05a'),1.5));
  // Banana leaves over the roof.
  const banana=span(6,i=>{const a=[-2.9,-2.45,-2,-1.55,-1.1,-.6][i],l=2.6-(i%2)*.4,X=Math.cos(a)*l,Y=Math.sin(a)*l,px=-Math.sin(a)*.5,py=Math.cos(a)*.5,g=c(i%2?'#5f9a48':'#4a8a44');return [P(`M0 0 Q${n(X*.5+px)} ${n(Y*.62+py)} ${n(X)} ${n(Y+.7)} Q${n(X*.5-px)} ${n(Y*.62-py)} 0 0Z`,L(0,0,X,Y,[0,dark(g,.3)],[1,light(g,.16)]),INK,W),P(`M0 0 Q${n(X*.5)} ${n(Y*.62)} ${n(X)} ${n(Y+.7)}`,undefined,light(g,.5),.05,.8),span(5,k=>{const u=.25+k*.14;return P(`M${n(X*u)} ${n(Y*u*1.05)} l${n(px*.6)} ${n(py*.6+.12)}`,undefined,dark(g,.45),.025,.6);})];});
  out.push(R(-3.05,-5.35,6.1,4.55,wall),amakan(-3.05,-5.35,3.05,4.55,wall),amakan(1.95,-5.35,1.1,2.7,wall),boards(1.95,-2.65,1.1,1.95,c('#a5714a'),.36),R(-3.05,-5.35,6.1,1,L(0,-5.35,0,-4.3,[0,DIM,.6],[1,DIM,0])),R(-3.05,-1,3.1,.4,L(0,-1,0,foot,[0,c('#a39a90')],[1,c('#7d746c')]),INK,W));
  out.push(board(-3.05,-2.42,2.95,.15,post,0),board(-1.95,-2.3,.13,1.35,post,0),[-3.12,-.1,1.84].map(x=>board(x,-5.35,.2,4.6,post,1)),board(1.95,-2.72,1.1,.14,post,0));
  const glass=[R(-2.7,-4.75,2.2,2.05,on?L(0,-4.75,0,-2.7,[0,'#ffd27a'],[1,'#e08a3a']):L(0,-4.75,0,-2.7,[0,c('#5a3826')],[1,c('#8a5a34')])),R(-1.9,-4.2,.5,.6,dark(c('#a8703c'),.2),INK,.03),curtain(-2.72,-4.78,.62,2,1,c),curtain(-1.62,-4.78,.6,2,-1,c),curtain(-1.58,-4.78,.6,2,1,c),curtain(-.48,-4.78,.62,2,-1,c)];
  out.push(on&&glow(-1.6,-3.7,2.4,'#ffbe62',.4),jalousie(-2.7,-4.75,2.2,2.05,c,glass,2));
  out.push(parlour(.12,-5.05,1.32,4.02,c,time),R(.12,-5.05,1.32,4.02,undefined,INK,W),board(.02,-5.12,.14,4.12,post,0),board(0,-5.24,1.95,.2,post,0),ajar(1.24,-5.02,-.98,.62,c));
  // The roof: sheets of two colours, one tin patch over the window and one over the door.
  const slope=[[-3.02,-7.75],[2.85,-7.55],[-3.62,-5.18],[3.72,-5.02]];
  out.push(yero(slope,[[0,.36,0,1,rust],[.36,.6,0,1,deep],[.6,.74,0,1,tin],[.74,1,0,1,rust],[.02,.42,.58,1.02,tin],[.33,.52,0,.3,tin],[.6,.82,.62,.98,old]]),span(4,i=>{const a=-3.1+i*1.52,q=-7.8+i*.052;return poly([[a,q],[a+1.6,q+.05],[a+1.56,q+.3],[a-.04,q+.25]],L(0,q,0,q+.3,[0,light(tin,.3)],[1,dark(tin,.2)]),INK,W);}));
  // In front: a planted bed, a big pot, the step, a bucket and the family's slippers.
  out.push(foliage(-2.75,-.72,.9,c('#4f8f45'),{k:9,red:c('#b0403c')}),foliage(-1.95,-.7,.72,c('#6aa84a'),{k:9}),span(6,i=>P(`M${n(-3.2+i*.34)} -.42 q-.02 -.3 .17 -.32 t.2 .3Z`,L(0,-.75,0,-.4,[0,c('#a09a98')],[1,c('#6a6468')]),INK,.035)),potted(-.55,-.4,1.02,c('#5fa83f'),c('#b9977a'),{k:11,wide:.3}),
    R(-.05,-1,2.05,.5,L(0,-1,0,-.5,[0,c('#c2b8ac')],[.25,c('#a39a90')],[1,c('#7d746c')]),INK,W,undefined,.04),P('M.3 -.7 l.3 .08 l.1 .12 M1.5 -.75 l.2 .1',undefined,dark(c('#7d746c'),.4),.025,.7),E(2.5,-.42,.45,.1,DIM,undefined,0,.35),P('M2.1 -1.15 H2.92 L2.8 -.42 H2.22Z',L(2.1,0,2.9,0,[0,c('#6fa0d8')],[.4,c('#3f78bc')],[1,c('#28507f')]),INK,W),E(2.51,-1.15,.41,.09,c('#2c5a94'),INK,W),P('M2.1 -1.1 Q2.5 -.55 2.92 -1.1',undefined,'#cfd6dc',.035),bamboo(3.05,-5.05,3.05,-.4,.21,c('#c9974a')));
  const ground=c('#a88c7a');
  return [heavens(c,time,effect),setBack(art(-1.95,back),moving('sway',-3.3,-6.2,-1.94,banana),art(-1.92,[cement(foot-.35,ground,7),lampGlow(.8,.28,1.9,time),[[-3,1.2,.9],[2.7,.75,.75],[-.4,2.6,.8],[5.4,1.4,1],[-6,.5,1]].map(([x,y,r])=>puddle(x,y,r,time)),lampGlow(.7,1.9,.9,time)]),art(-1.9,[...out,slippers(.55,-.22,'#4a5f7f',c),slippers(1.5,-.2,'#e06a80',c),fence(-8.79,foot+.2,20,c('#d0a458'),2.9),E(-3.35,foot+.24,.3,.08,DIM,undefined,0,.35),bamboo(-3.38,-9.5,-3.38,foot+.2,.3,c('#b98a4c'))]),moving('sway',wide?6.6:4.7,-8.6,-1.88,[branch(0,0,1.15,c)]),undergrowth(c,wide),undergrowth(c,wide,-1))];
}

/** A house on posts by the sea: nets drying on the veranda, the stove burning inside. */
export function SeasideHouse({time,effect,wide}){
  const c=useArtworkTreatment().color,foot=-.62,deck=-1.62,wall=c('#dba85c'),post=c('#a4683a'),{rust,tin}=patched(c),night=time==='night',wet=effect==='rain',out=[],sea=c('#3f9ac4'),horizon=-3.9;
  const back=[time==='sunset'&&[glow(-2.7,-4.75,2.4,'#fff0b0',.8),E(-2.7,-4.75,.36,.36,'#fff3c0')],P(`M-9 ${horizon+.05} Q-6.6 -5 -4.6 -4.5 T-2.2 ${horizon+.05}Z`,L(0,-5,0,horizon,[0,light(c('#5a9a62'),.2)],[1,c('#4a8058')]),INK,.03),R(-20,horizon,40,3.4,L(0,horizon,0,-1,[0,light(sea,.3)],[1,dark(sea,.12)])),span(26,i=>E(-8+(i*2.37)%9,horizon+.12+(i*.31)%2.2,.22+(i%3)*.12,.02,'#ffffff',undefined,0,night?.2:.5)),(night||time==='sunset')&&span(7,i=>E(-2.7+(i%2?.08:-.08),horizon+.12+i*.17,.3-i*.03,.028,'#ffe2a0',undefined,0,.8))];
  const boat=[P('M-.85 -.3 Q-.6 .1 -.3 .12 H.4 Q.75 .08 .95 -.4 Q.1 -.16 -.85 -.3Z',L(0,-.35,0,.12,[0,c('#f3ead6')],[.4,c('#4f86b8')],[1,c('#2f5a86')]),INK,.035),P('M-.7 -.18 Q.1 -.04 .85 -.24',undefined,c('#d8453c'),.05),P('M-.3 -.26 V-.75 M.35 -.26 V-.75 M.05 -.24 V-1.5 M.05 -1.45 L-.8 -.32 M.05 -1.45 L.9 -.4',undefined,INK,.035),P('M-.42 -.78 H.48 L.4 -.62 H-.36Z',c('#e8d8b8'),INK,.03),P('M-1 .16 H1',undefined,c('#c9974a'),.05)];
  // Palms stand behind the roof, and a second house by the shore.
  const palms=[[-1.5,-3.4,1.02],[1.1,-4.4,1.08],[4.3,-4.2,1.25]].map(([x,y,s],i)=>moving('sway',x,y,-1.945+i*.001,palm(0,0,s,c)));
  back.push({m:[.8,0,0,.8,-4.4,-1.2],g:neighbour(-4.2,0,3.4,3,c,time,'#c08a50')});
  out.push(R(-1.95,deck,8,1,L(0,deck,0,foot,[0,DIM,.72],[1,DIM,.3])),bench(-.75,-1.2,.9,.55,c));
  // Walls: the open veranda on the left, the kitchen door, then amakan.
  out.push(R(-1.95,-5.35,2.2,1,L(0,-5.35,0,-4.3,[0,dark(tin,.55)],[1,dark(tin,.55),0])),span(4,i=>board(-1.95+i*.55,-5.3,.09,.62,dark(post,.35),0)),amakan(.25,-5.4,6,3.8,wall),R(.25,-5.4,6,1,L(0,-5.4,0,-4.4,[0,DIM,.55],[1,DIM,0])));
  const dx=.5,dy=-5.02,dw=1.28,dh=-dy+deck,o=lit(time)?k=>blend(k,'#ffb650',.12):k=>dark(c(k),.18),fire=E;
  out.push({clip:box(dx,dy,dw,dh),g:[R(dx,dy,dw,dh,o('#a8743c')),amakan(dx,dy,dw,dh,o('#a8743c')),span(2,i=>board(dx-.1,dy+.12+i*.3,dw+.2,.1,o('#6f4326'),0)),board(dx+.06,dy+1.08,.72,.08,o('#7a4a28'),0),[0,.34].map(a=>[R(dx+.14+a,dy+.74,.26,.34,o('#b9c4c8'),INK,.028,undefined,.04),P(`M${n(dx+.12+a)} ${n(dy+.74)} h.3`,undefined,INK,.05)]),P(`M${n(dx+1.03)} ${n(dy+.9)} v.36`,undefined,INK,.06),E(dx+1.03,dy+1.48,.19,.21,'#2e2c34',INK,.03),
    R(dx,deck-.24,dw,.3,o('#b98a56')),R(dx+.16,deck-1.12,.96,.95,L(0,deck-1.1,0,deck-.2,[0,o('#a8a29c')],[1,o('#736c6a')]),INK,.035),R(dx+.62,deck-.82,.34,.6,'#2a1210',INK,.03),glow(dx+.79,deck-.4,.8,'#ff9a3c',.7),P(`M${n(dx+.66)} ${n(deck-.24)} q.02 -.3 .12 -.42 q.02 .16 .08 .18 q.03 -.1 .05 -.14 q.1 .2 .02 .38Z`,'#ff9a2e'),fire(dx+.8,deck-.3,.06,.08,'#ffe07a'),P(`M${n(dx+.3)} ${n(deck-1.42)} H${n(dx+1)} Q${n(dx+.98)} ${n(deck-1.12)} ${n(dx+.84)} ${n(deck-1.1)} H${n(dx+.46)} Q${n(dx+.32)} ${n(deck-1.12)} ${n(dx+.3)} ${n(deck-1.42)}Z`,'#34323c',INK,.03),P(`M${n(dx+.32)} ${n(deck-1.44)} Q${n(dx+.65)} ${n(deck-1.68)} ${n(dx+.98)} ${n(deck-1.44)}Z`,'#55525e',INK,.03),E(dx+.65,deck-1.6,.05,.04,'#8a8791',INK,.02),lit(time)&&glow(dx+.6,dy+1.6,1.7,'#ffc45e',.4),R(dx,dy,dw,dh,L(dx,0,dx+dw,0,[0,DIM,.32],[.2,DIM,0]))]},R(dx,dy,dw,dh,undefined,INK,W),board(dx-.17,dy-.04,.17,dh+.04,post,0),board(dx+dw,dy-.04,.17,dh+.04,post,0),board(dx-.26,dy-.2,dw+.52,.2,post,1));
  const view=[R(2.5,-4.7,1.7,1.85,lit(time)?L(0,-4.7,0,-2.85,[0,'#ffd27a'],[1,'#d98a3a']):c('#4a3226')),curtain(4.24,-4.75,.95,1.9,-1,c,0)];
  out.push(lit(time)&&glow(3.3,-3.8,2,'#ffbe62',.35),jalousie(2.5,-4.7,1.7,1.85,c,view,2));
  // The deck, its posts on stone feet, the rail and the net.
  out.push([-1.8,1.95,4.6].map(x=>[E(x+.14,foot+.02,.45,.12,DIM,undefined,0,.4),R(x,deck+.2,.3,.76,L(x,0,x+.3,0,[0,c('#b5afa6')],[1,c('#7d7770')]),INK,W),P(`M${n(x-.2)} ${n(foot+.06)} q-.02 -.24 .18 -.26 h.36 q.2 .02 .18 .26Z`,c('#a8a198'),INK,W)]),board(-2,deck,8.4,.26,post,1),[-1.98,.06,1.95,6.1].map(x=>board(x,-5.4,.21,3.8,post,1)),board(-1.95,-2.72,2.05,.14,post,0),span(7,i=>board(-1.68+i*.25,-2.6,.09,1,post,0)));
  const net='M-1.72 -4.2 Q-.8 -4 .02 -4.2 Q-.02 -3.2 -.3 -2.6 Q-.9 -2.2 -1.2 -2.75 Q-1.65 -2.9 -1.72 -4.2Z';
  out.push({clip:net,g:[P(net,c('#e8d8b4'),undefined,0,.35),P(span(14,i=>`M${n(-2.6+i*.17)} -4.4 l1.3 2.4 M${n(-1.2+i*.17)} -4.4 l-1.3 2.4`).join(' '),undefined,c('#f3e6c8'),.028)]},P(net,undefined,c('#b99a6a'),.04),span(6,i=>E(-1.62+i*.27,-2.72+Math.sin(i*.62)*.32,.095,.095,c('#f0e2c2'),INK,.028)),bamboo(-2.15,-4.24,.35,-4.24,.13,c('#c9974a')),potted(-.12,-2.74,.44,c('#5fa83f'),c('#b9c0c4'),{k:9,wide:.3}),[[-.3,-3.2],[.02,-3.35],[.14,-3.12]].map(([x,y])=>E(x,y,.075,.075,c('#e87a8a'),INK,.02)),
    P('M-1.05 -2.02 H.0 L-.12 -1.62 H-.93Z',L(-1,0,0,0,[0,c('#7fb0dc')],[.4,c('#4a86c0')],[1,c('#2f5f92')]),INK,W),E(-.52,-2.02,.53,.09,c('#386fa6'),INK,W));
  // The roof reaches out over the veranda.
  const slope=[[-.75,-7.55],[6.6,-8],[-2.75,-5.05],[7,-5.5]];
  out.push(yero(slope,[[0,.17,0,1,rust],[.17,.42,0,1,tin],[.42,.56,0,1,rust],[.56,.78,0,1,tin],[.78,1,0,1,rust],[.3,.5,.52,1.02,rust],[.5,.7,.6,1.02,tin]],50),span(6,i=>{const a=-.8+i*1.22,q=-7.62-i*.075;return poly([[a,q],[a+1.28,q-.08],[a+1.24,q+.16],[a-.08,q+.24]],L(0,q-.1,0,q+.24,[0,light(rust,.25)],[1,dark(rust,.15)]),INK,W);}),span(6,i=>board(-1.6+i*1.45,-5.12-i*.066,.16,.2,dark(post,.1),0)));
  // The stair, and what is kept under the floor.
  out.push(pool(1.1,foot+.12,1.1,.14,DIM,.45),span(3,i=>board(.42-i*.1,deck+.16+i*.33,1.5+i*.04,.12,light(post,.1),0)),[[.42,-.42],[1.86,.02]].map(([x,by])=>poly([[x,deck],[x+.2,deck],[x+.2+by,foot+.22],[x+by,foot+.22]],L(x-.3,0,x+.2,0,[0,light(post,.25)],[1,dark(post,.15)]),INK,W)),
    P('M2.55 -.6 Q2.45 -1.3 2.95 -1.32 Q3.45 -1.3 3.35 -.6Z',{p:'weave',a:c('#d9a860'),b:dark(c('#8a5a30'),.2),size:.34},INK,W),board(3.6,-1.12,.86,.54,c('#b98048'),2),R(3.55,-1.28,.96,.2,c('#7f9cb8'),INK,W,undefined,.03));
  const sand=c('#cfae84'),grass=c('#8aa84a');
  const floor=[R(-20,foot-.7,40,14,L(0,foot-.7,0,6,[0,dark(sand,.1)],[.16,sand],[1,dark(sand,.2)])),span(50,i=>({m:[1,0,0,.16,n(-9+(i*3.71)%18),n(foot+.1+(i*1.37)%6.2)],g:[E(0,0,.55+(i%4)*.2,.5,i%2?light(sand,.4):dark(sand,.4),undefined,0,.16)]})),!night&&!wet&&span(16,i=>({m:[1,.05,0,.3,n(-5.6+(i*.77)%4.2),n(.6+(i*.53)%2.7)],g:[E(0,0,.5+(i%3)*.2,.55,DIM,undefined,0,.16)]})),span(9,i=>P(`M${n(-6+i*1.6)} ${n(.35+(i*1.7)%3)} q.12 -.14 .28 -.03 q.1 .1 -.06 .13 h-.16Z`,c('#cfc0a8'),INK,.025)),
    span(12,i=>{const x=-6.6+(i*2.9)%13.4,y=foot+.2+(i*1.9)%4.3;return span(5,k=>P(`M${n(x)} ${n(y)} q${n((k-2)*.05)} -.12 ${n((k-2)*.12)} ${n(-.17+Math.abs(k-2)*.03)}`,undefined,k%2?grass:dark(grass,.2),.05));}),lampGlow(1.1,.3,1.2,time),wet&&[[-2.4,1.1,.9],[2.5,1.7,.8]].map(([x,y,r])=>puddle(x,y,r,time))];
  return [heavens(c,time,effect),setBack(art(-1.95,back),moving('bob',-2.5,-3.05,-1.949,[{m:[.5,0,0,.5,0,0],g:boat}]),palms,art(-1.92,floor),art(-1.9,[fence(-8.82,foot-.02,26,c('#d0a458'),1.35),...out,foliage(5,-.6,1.2,c('#5fa83f'),{k:9}),span(3,i=>P(`M${n(4.4+i*.5)} -.3 q0 -.42 .3 -.44 t.34 .42Z`,L(0,-.75,0,-.3,[0,c('#b0aaa2')],[1,c('#75706c')]),INK,W))]),moving('sway',wide?-6.6:-4.7,-8.5,-1.88,[branch(0,0,-1.15,c)]),undergrowth(c,wide,-1))];
}

/** The city by the hour: towers one behind the other, lit once it is dark. */
function skyline(x,y,w,h,time,wet){
  const night=time==='night',[a,b]=night?['#101c4a','#3c5fa0']:wet?['#6f8796','#b9c7c8']:time==='sunset'?['#d9785a','#ffd08a']:['#6cc4e6','#e4f6ee'],far=night?'#24386f':time==='sunset'?'#b0708a':'#a9c4d0',close=night?'#16264f':time==='sunset'?'#7a4a6a':'#7f9fb2',k=Math.max(4,Math.round(w/.62));
  const tower=(i,col,low,lights)=>{const each=w/k,tall=h*(low+((i*7)%5)*.085),X=x+i*each+(low>.4?-.12:.1),wide=each*.86,q=y+h;return [R(X,q-tall,wide,tall,L(X,0,X+wide,0,[0,light(col,.12)],[1,dark(col,.14)])),span(Math.floor(tall/.28),r=>span(3,j=>(i*5+r*3+j*7)%4&&R(X+wide*(.14+j*.28),q-tall+.12+r*.28,wide*.16,.12,lights?(i+r+j)%3?'#ffd98a':'#3a4a7a':light(col,.4),undefined,0,lights?.9:.6)))];};
  return {clip:box(x,y,w,h),g:[R(x,y,w,h,L(0,y,0,y+h,[0,a],[1,b])),night?span(12,i=>E(x+(i*.618%1)*w,y+(i*.37%1)*h*.4,.02,.02,'#ffffff',undefined,0,.8)):span(2,i=>[E(x+w*(.25+i*.45),y+h*.16,.5,.1,'#ffffff',undefined,0,.6),E(x+w*(.3+i*.45),y+h*.12,.25,.1,'#ffffff',undefined,0,.6)]),
    span(k+1,i=>tower(i,far,.42,false)),span(k+1,i=>tower((i*3+1)%(k+1),close,.24,night||time==='sunset'))]};
}
const wires=(c,x=3.6)=>[[[-14,-9.8],[x,-8.6]],[[x,-8.6],[14,-9.8]]].map(([[a,b],[d,e]])=>span(3,i=>P(`M${a} ${n(b+i*.3)} Q${n((a+d)/2)} ${n((b+e)/2+.7+i*.3)} ${d} ${n(e+i*.28)}`,undefined,INK,.035,.85))).concat([board(x-.1,-9.2,.22,8.6,c('#8f8a84'),0),board(x-.6,-8.75,1.2,.13,c('#6a5040'),0),R(x+.12,-8.1,.42,.7,c('#9aa3a6'),INK,W,undefined,.08)]);
const laundry=(c,x,y,w)=>[P(`M${x} ${y} q${n(w/2)} .14 ${w} 0`,undefined,INK,.035),[['#f3ead6',.42],['#d8584a',.36],['#4a86c0',.46],['#f2b134',.34]].map(([col,k],i)=>{const X=x+.15+i*w/4,h=.75+(i%2)*.2;return P(i%2?`M${n(X)} ${n(y+.08)} h${k} v${h} h${-k}Z`:`M${n(X)} ${n(y+.08)} h${k} l.14 .22 l-.14 .1 v${n(h-.32)} h${-k} v${n(-h+.32)} l-.14 -.1Z`,down(y,h,c(col),.1,.16),INK,.034);})];

export {skyline,wires,laundry,amakan,boards,yero,curtain,jalousie,cement,bulb,frame,bench,laidTable,neighbour,branch,undergrowth,puddle,lampGlow,slippers,setBack,heavens,potted,foliage,fence,lit,box,poly,pot};

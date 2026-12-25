/** Homes of people with little: put together from sheets, plywood and tarpaulin, and furnished with what can be carried. Poor, but swept and lived in. */
import {useArtworkTreatment} from './runtime.mjs';
import {light,dark,INK} from '../paint.mjs';
import {P,E,R,L,Q,n,span,glow,pool,art,board,bamboo,down,moving,plant,floorOf} from './cinematic-places.mjs';
import {boards,yero,curtain,cement,bench,neighbour,branch,undergrowth,puddle,lampGlow,slippers,setBack,heavens,potted,foliage,fence,lit,box,poly,skyline,laundry,wires} from './cinematic-homes.mjs';

const W=.045,DIM='#1a0a1c',TIN=['#8f8d95','#a4533f','#7d868c','#9a6a50'],TARP=['#4f86b8','#c9b08a','#5f9a7a','#c4705a'];
const tin=(x,y,w,h,col)=>yero([[x,y],[x+w,y],[x,y+h],[x+w,y+h]],[[0,1,0,1,col]],Math.max(3,Math.round(w/.17)));
const sheet=(x,y,w,h,col)=>[R(x,y,w,h,L(x,y,x+w,y+h,[0,light(col,.14)],[1,dark(col,.16)]),INK,W),span(3,i=>P(`M${n(x+w*(.2+i*.28))} ${n(y+.08)} q.12 ${n(h*.3)} 0 ${n(h*.55)} t.03 ${n(h*.38)}`,undefined,dark(col,.35),.025,.45)),[[.07,.07],[-.07,.07],[.07,-.07],[-.07,-.07]].map(([a,b])=>E(a>0?x+a:x+w+a,b>0?y+b:y+h+b,.025,.025,dark(col,.6)))];
const tarp=(x,y,w,h,col)=>[P(`M${n(x)} ${n(y)} H${n(x+w)} V${n(y+h)} q${n(-w/4)} -.14 ${n(-w/2)} 0 t${n(-w/2)} 0Z`,down(y,h,col,.18,.2),INK,W),R(x+.02,y+h*.3,w-.04,h*.16,light(col,.4),undefined,0,.45),span(3,i=>P(`M${n(x+w*(.18+i*.3))} ${n(y+.05)} q.1 ${n(h*.4)} -.04 ${n(h*.86)}`,undefined,dark(col,.4),.03,.5)),[x+.1,x+w-.1].map(X=>E(X,y+.1,.04,.04,'#e4e0d4',INK,.016))];
/** A wall of whatever was at hand: old roof sheets, plywood, boards and tarpaulin, never two alike side by side. */
export function quilt(x,y,w,h,c,seed=0){
  const wide=[1.75,1.3,2.1,1.5,1.9],out=[R(x,y,w,h,c('#6a5040'))];
  for(let at=x,i=seed;at<x+w-.01;i++){
    const each=Math.min(wide[i%5],x+w-at),cut=h>6?.58+(i%3)*.06:.42+(i%3)*.12;
    [[y,h*cut],[y+h*cut,h*(1-cut)]].forEach(([Y,H],j)=>{const kind=(i*2+j*3)%5;
      out.push(kind===0?tin(at,Y,each,H,c(TIN[(i+j)%4])):kind===1||kind===4?sheet(at,Y,each,H,c(['#c9a070','#b98a5c','#d0b088'][(i+j)%3])):kind===2?boards(at,Y,each,H,c('#94745a'),.36):tarp(at,Y,each,H,c(TARP[(i+j)%4])));});
    at+=each;
  }
  return {clip:box(x,y,w,h),g:out};
}
/** An opening with its shutter propped up on a stick, and a cloth on a string. */
export const flap=(x,y,w,h,c,behind,cloth)=>{const wood=c('#94745a');return [{clip:box(x,y,w,h),g:[behind]},R(x,y,w,h,undefined,INK,W),board(x-.12,y+h,w+.24,.14,wood,0),span(2,i=>board(x-.12+i*(w+.12),y,.12,h,wood,0)),P(`M${n(x-.1)} ${n(y+.12)} q${n(w/2)} .1 ${n(w+.2)} 0`,undefined,INK,.03),curtain(x,y+.1,w*.46,h-.06,1,c,0,cloth),
  poly([[x-.14,y-.06],[x+w+.14,y-.06],[x+w+.26,y-.72],[x-.26,y-.72]],down(y-.72,.66,c('#a98a68'),.18,.2),INK,W),P(`M${n(x-.2)} ${n(y-.4)} H${n(x+w+.2)}`,undefined,dark(c('#a98a68'),.4),.03,.7),P(`M${n(x+w+.02)} ${n(y+h*.6)} L${n(x+w+.2)} ${n(y-.62)}`,undefined,INK,.1),P(`M${n(x+w+.02)} ${n(y+h*.6)} L${n(x+w+.2)} ${n(y-.62)}`,undefined,light(wood,.3),.05)];};
/** A doorway closed by a cloth only. */
export const clothDoor=(x,foot,w,h,c,col,inside='#3a2622')=>{const y=foot-h,cloth=c(col);return [R(x,y,w,h,inside,INK,W),P(`M${n(x+.04)} ${n(y+.1)} H${n(x+w-.04)} Q${n(x+w-.16)} ${n(y+h*.5)} ${n(x+w*.8)} ${n(foot-.42)} q${n(-w*.2)} .12 ${n(-w*.38)} 0 t${n(-w*.36)} .02 Q${n(x+.02)} ${n(y+h*.5)} ${n(x+.04)} ${n(y+.1)}Z`,L(x,0,x+w,0,[0,dark(cloth,.14)],[.4,light(cloth,.2)],[1,dark(cloth,.2)]),INK,W),span(4,i=>P(`M${n(x+w*(.18+i*.19))} ${n(y+.14)} q.06 ${n(h*.4)} -.03 ${n(h*.8)}`,undefined,dark(cloth,.35),.028,.6)),span(3,i=>P(`M${n(x+.1)} ${n(y+h*(.26+i*.2))} q${n(w*.4)} .1 ${n(w*.72)} 0`,undefined,light(cloth,.5),.05,.6)),
  board(x-.16,y-.14,w+.32,.17,c('#94745a'),0),[x-.16,x+w].map(X=>board(X,y,.16,h,c('#94745a'),0))];};

/** A moulded plastic chair. */
const plastic=(c,x,foot,col)=>{const p=c(col);return [pool(x+.55,foot,.7,.1,DIM,.45),P(`M${n(x+.06)} ${n(foot-1.02)} L${n(x+.12)} ${n(foot-2.15)} Q${n(x+.55)} ${n(foot-2.36)} ${n(x+.98)} ${n(foot-2.15)} L${n(x+1.04)} ${n(foot-1.02)}Z`,L(x,0,x+1.1,0,[0,light(p,.3)],[1,dark(p,.14)]),INK,W),span(4,i=>P(`M${n(x+.28+i*.18)} ${n(foot-2.02)} V${n(foot-1.2)}`,undefined,dark(p,.4),.05)),R(x,foot-1.1,1.1,.18,light(p,.16),INK,W,undefined,.06),[x+.02,x+.94].map(X=>R(X,foot-.94,.14,.94,dark(p,.06),INK,.034)),[x-.06,x+1.02].map(X=>R(X,foot-1.52,.14,.5,p,INK,.034,undefined,.05))];};
const carton=(c,x,foot,w,h,col='#c49a68')=>{const k=c(col);return [R(x,foot-h,w,h,L(x,0,x+w,0,[0,light(k,.16)],[1,dark(k,.16)]),INK,W),P(`M${n(x)} ${n(foot-h*.72)} H${n(x+w)}`,undefined,dark(k,.4),.025,.7),R(x+w*.42,foot-h,w*.16,h*.4,light(k,.35),undefined,0,.7)];};
/** An old picture-tube television on a crate. */
const oldTv=(c,x,foot)=>[pool(x+.8,foot,1,.12,DIM,.45),carton(c,x+.05,foot,1.5,.85,'#94745a'),P(`M${n(x+.6)} ${n(foot-2.1)} l-.4 -.75 M${n(x+.8)} ${n(foot-2.1)} l.42 -.8`,undefined,INK,.04),R(x,foot-2.12,1.6,1.26,L(x,0,x+1.6,0,[0,'#55525e'],[1,'#33313c']),INK,W,undefined,.1),R(x+.12,foot-2,1.06,1.02,L(x,foot-2,x+1.1,foot-1,[0,'#7f98a0'],[1,'#33484f']),INK,.034,undefined,.16),span(2,i=>E(x+1.38,foot-1.8+i*.3,.08,.08,'#b9b6ac',INK,.02)),span(3,i=>P(`M${n(x+1.28)} ${n(foot-1.2+i*.08)} h.2`,undefined,'#8a8791',.025))];
/** Water is fetched: jugs, a drum and a dipper. */
export const jug=(c,x,foot,col='#3f78bc')=>{const p=c(col);return [E(x+.32,foot,.42,.07,DIM,undefined,0,.35),R(x,foot-.86,.64,.86,L(x,0,x+.64,0,[0,light(p,.35)],[.5,p],[1,dark(p,.3)]),INK,W,undefined,.1),R(x+.08,foot-1.06,.2,.22,c('#e9e2d4'),INK,.03),P(`M${n(x+.32)} ${n(foot-.88)} q.02 -.2 .24 -.16 v.2`,undefined,INK,.07),P(`M${n(x+.12)} ${n(foot-.62)} h.4 M${n(x+.12)} ${n(foot-.4)} h.4`,undefined,dark(p,.35),.03,.7)];};
export const drum=(c,x,foot,col='#3f6f9a')=>{const p=c(col);return [E(x+.55,foot,.72,.1,DIM,undefined,0,.38),R(x,foot-1.6,1.1,1.6,L(x,0,x+1.1,0,[0,light(p,.3)],[.45,p],[1,dark(p,.34)]),INK,W,undefined,.08),[.5,1.05].map(v=>R(x-.02,foot-v-.05,1.14,.1,dark(p,.12),INK,.028)),E(x+.55,foot-1.6,.55,.12,c('#8fc0d0'),INK,W),R(x+.72,foot-1.86,.3,.24,c('#d8584a'),INK,.03,undefined,.04),P(`M${n(x+1)} ${n(foot-1.76)} h.34`,undefined,INK,.07)];};
const basin=(c,x,foot,col='#d8584a')=>P(`M${n(x-.5)} ${n(foot-.34)} H${n(x+.5)} L${n(x+.36)} ${n(foot)} H${n(x-.36)}Z`,L(x-.5,0,x+.5,0,[0,light(c(col),.3)],[1,dark(c(col),.26)]),INK,W);
const calendar=(c,x,y)=>[R(x+.05,y+.06,.92,1.24,DIM,undefined,0,.22),R(x,y,.92,1.24,c('#f6efe0'),INK,.034),R(x,y,.92,.46,L(x,y,x+.92,y+.46,[0,c('#e0862f')],[1,c('#c4574a')])),span(4,r=>span(6,i=>E(x+.13+i*.133,y+.6+r*.15,.026,.026,i?'#5a5866':'#d8453c')))];
/** Clothes on nails, for there is no wardrobe. */
const hung=(c,x,y)=>[board(x-.1,y-.1,2.1,.13,c('#94745a'),0),[['#4a86c0',.62],['#e9dcc6',.7],['#c4574a',.58]].map(([col,h],i)=>{const X=x+.05+i*.66,k=c(col);return [E(X+.26,y+.03,.05,.05,INK),P(`M${n(X+.16)} ${n(y+.06)} h.2 l.24 .2 l-.1 .24 l-.08 -.04 v${n(h+.2)} h-.34 v${n(-h-.2)} l-.08 .04 l-.1 -.24Z`,down(y,h+.6,k,.14,.18),INK,.034)];})];
const drawers=(c,x,foot)=>{const p=c('#e4e8e2');return [pool(x+.7,foot,.9,.1,DIM,.45),R(x,foot-2.2,1.4,2.2,p,INK,W,undefined,.05),span(4,i=>[R(x+.08,foot-2.1+i*.52,1.24,.46,L(x,0,x+1.4,0,[0,light(c(TARP[i%4]),.35)],[1,c(TARP[i%4])]),INK,.03,undefined,.04),R(x+.55,foot-1.98+i*.52,.3,.08,'#f6f2e6',INK,.018)]),carton(c,x+.15,foot-2.2,1.1,.6)];};
/** A rough table for cooking, with the water kept under it. */
const roughTable=(c,x,foot,w)=>{const wood=c('#a07a54');return [pool(x+w/2,foot,w*.55,.13,DIM,.45),R(x+.1,foot-1.6,w-.2,1.45,DIM,undefined,0,.38),[x+.05,x+w-.25].map(X=>board(X,foot-1.7,.2,1.7,wood,0)),board(x+.1,foot-.5,w-.2,.14,wood,0),jug(c,x+.45,foot-.5),jug(c,x+1.2,foot-.5,'#d9d2c0'),basin(c,x+2.65,foot-.5),board(x-.12,foot-1.9,w+.24,.24,wood,2)];};
/** A mat on the floor with everyone's pillows on it. */
const mat=(c,x,foot,w)=>[pool(x+w/2,foot,w*.55,.2,DIM,.35),poly([[x+.5,foot-.85],[x+w-.4,foot-.85],[x+w,foot],[x,foot]],{p:'weave',a:c('#ecd094'),b:c('#b8604a'),size:.55},INK,W),span(3,i=>[R(x+.62+i*.06,foot-1.24+i*.24,.95,.36,down(foot-1.24+i*.24,.36,c(['#f3ead6','#9fc0d0','#e9b7a0'][i]),.1,.16),INK,.036,undefined,.15)]),P(`M${n(x+1.9)} ${n(foot-.8)} q.9 -.34 1.7 -.02 l.2 .56 q-1 .3 -2.1 .04Z`,down(foot-1.1,.9,c('#5f7f9a'),.2,.2),INK,W),span(3,i=>P(`M${n(x+2.2+i*.45)} ${n(foot-.86)} q.08 .3 0 .62`,undefined,light(c('#5f7f9a'),.35),.05,.7))];

/** What stands in the rooms. `kit` holds the things shared with the larger homes: window, stove, shelf and fan. */
export const poorRooms={
  sala:(c,y,b,kit)=>[kit.window(-3.05,-5.7,1.75,1.75),kit.window(4.7,-5.7,1.75,1.75),calendar(c,-.55,-5.7),clothDoor(1.9,y,1.4,4.1,c,b.cloth),oldTv(c,-1.05,y+.22),plastic(c,-2.85,y+.4,'#e9e6dc'),plastic(c,3.75,y+.45,'#4f86b8'),carton(c,-6.3,y+.2,1.5,1.2),carton(c,-6,y-1,1.1,.8,'#b08458'),drum(c,-4.5,y+.3),bench(-.75,-.72,1.5,.62,c),basin(c,2.4,-.25,'#4f86b8')],
  kitchen:(c,y,b,kit)=>[kit.window(-2.95,-5.65,1.65,1.6),roughTable(c,-3.4,y+.2,4.5),kit.stove(.15,y-1.7),kit.shelf(-.7,-5.2),drum(c,1.75,y+.35),jug(c,3,y+.5),jug(c,3.75,y+.35,'#5f9a7a'),kit.window(4.6,-5.7,1.7,1.7),kit.table(4.9,y-.05,2.4),plastic(c,-5.4,y+.35,'#d8584a'),carton(c,-7,y+.2,1.4,1.1)],
  bedroom:(c,y,b,kit)=>[kit.window(-2.55,-5.7,1.85,1.75),hung(c,.35,-5.2),drawers(c,1.95,y+.2),mat(c,-3.35,y+.95,4.9),kit.fan(4.35,y+.4),kit.window(4.9,-5.7,1.75,1.75),carton(c,5.5,y+.2,1.5,1.3),carton(c,5.7,y-1.1,1.1,.75,'#b08458'),clothDoor(-6.6,y,1.4,4.1,c,b.cloth),calendar(c,-4.6,-5.6)]
};

/** A roof of old sheets held down by tyres and stones. */
function heldRoof(slope,c,seed=0){
  const [[a,b],[d,e]]=slope,at=[TIN[seed%4],TIN[(seed+1)%4],TIN[(seed+2)%4],TIN[(seed+3)%4]].map(k=>c(k));
  return [yero(slope,[[0,.3,0,1,at[0]],[.3,.55,0,1,at[1]],[.55,.8,0,1,at[2]],[.8,1,0,1,at[3]],[.12,.4,.45,1.03,at[2]],[.62,.86,.5,1.02,at[1]]],30),
    [.24,.7].map((u,i)=>{const X=a+(d-a)*u,Y=b+(e-b)*u+.62;return i^seed%2?[E(X,Y,.42,.2,'#34323c',INK,W),E(X,Y-.03,.2,.08,'#6a6772',INK,.03)]:P(`M${n(X-.3)} ${n(Y+.14)} q-.04 -.36 .26 -.38 q.4 -.02 .36 .38Z`,c('#a49c94'),INK,W);}),tarp(a+(d-a)*.44,(b+e)/2+.1,(d-a)*.2,.8,c(TARP[seed%4]))];
}
/** One small house: a patched wall, a cloth in the door, an opening with a shutter and the roof over them. */
function shack(c,x,foot,w,h,time,seed,{door=.6,win=.12}={}){
  const y=foot-h,on=lit(time),inside=on?'#f0b45e':c('#4a3226'),ww=Math.min(1.5,w*.3),dw=Math.min(1.15,w*.24);
  return [quilt(x,y,w,h,c,seed),R(x,y,w,h,undefined,INK,W),R(x,y,w,.7,L(0,y,0,y+.7,[0,DIM,.5],[1,DIM,0])),
    win!==null&&[on&&glow(x+w*win+ww/2,y+h*.4,1.5,'#ffbe62',.4),flap(x+w*win,y+h*.3,ww,h*.28,c,R(x+w*win,y+h*.3,ww,h*.28,inside),['#c98f7a','#8fb0a0','#d9b26a'][seed%3])],door!==null&&clothDoor(x+w*door,foot,dw,h*.72,c,['#4f86b8','#c4705a','#7a9a5a'][seed%3],inside),
    heldRoof([[x+w*.08,y-1.35],[x+w*.94,y-1.2],[x-.35,y+.12],[x+w+.35,y+.2]],c,seed)];
}
const cans=(c,x,foot)=>[[0,'#d8584a','#5fa83f'],[.55,'#e4e0d4','#6aa84a'],[1.08,'#4f86b8','#4f8f45']].map(([d,can,leaf])=>[R(x+d-.17,foot-.42,.34,.42,L(x+d-.17,0,x+d+.17,0,[0,light(c(can),.3)],[1,dark(c(can),.24)]),INK,.034),foliage(x+d,foot-.4,.55,c(leaf),{k:7})]);
const hill=(c,foot)=>P(`M-20 ${foot} V-3 Q-15 -4.3 -11 -3.2 T-4 -3.5 T4 -3.1 T11 -3.5 T20 -3.1 V${foot}Z`,L(0,-3.8,0,foot,[0,light(c('#6f9a68'),.18)],[1,c('#4f7a50')]));
const earth=(c,time,col,wet=[[-3,1.3,.8],[2.7,.9,.7],[5.4,1.5,.9],[-6.2,.7,.9]])=>art(-1.92,[cement(-.97,c(col),5),lampGlow(.5,.35,1.5,time),wet.map(([x,y,r])=>puddle(x,y,r,time))]);

/** A barong-barong: one patched room with a lean-to, water drums and washing outside. */
export function BarongFront({time,effect,wide}){
  const c=useArtworkTreatment().color,foot=-.62;
  return [heavens(c,time,effect),setBack(art(-1.95,[hill(c,foot),shack(c,-8.4,-1.1,3.9,3,time,3),shack(c,4.4,-1,4.2,3.2,time,1),wires(c,wide?6.8:3.7)]),earth(c,time,'#a08468'),art(-1.9,[shack(c,-3.1,foot,6.1,4.5,time,0,{door:.58,win:.1}),
    R(-3.3,-.72,6.5,.24,L(0,-.72,0,-.48,[0,c('#a89c8c')],[1,c('#776c62')]),INK,W),drum(c,-3.05,-.3),basin(c,-1.35,-.28,'#4f86b8'),cans(c,2.2,-.36),slippers(.7,-.3,'#4a5f7f',c),laundry(c,3.3,-3.75,3.6),bamboo(6.95,-3.95,6.95,-.4,.16,c('#c9974a')),bamboo(3.25,-3.95,3.25,-.4,.16,c('#c9974a')),plastic(c,-4.6,-.3,'#e9e6dc'),jug(c,-5.6,-.35)]),moving('sway',wide?-6.8:-4.9,-8.8,-1.88,[branch(0,0,-1.1,c)]),undergrowth(c,wide))];
}
/** An old house in the fields: grey boards on short posts, a rusted roof and one wall kept up by a pole. */
export function OldWoodFront({time,effect,wide}){
  const c=useArtworkTreatment().color,foot=-.62,deck=-1.35,on=lit(time),grey=c('#9a8a78'),inside=on?'#f0b45e':c('#3f2c24'),out=[];
  out.push(R(-3.1,deck,6.2,.75,L(0,deck,0,foot,[0,DIM,.7],[1,DIM,.3])),span(4,i=>board(-3+i*1.95,deck,.2,.8,c('#7a6450'),0)),span(3,i=>span(4,k=>E(-2.4+k*.3+(i%2)*.14,-.72-i*.2,.15,.1,c('#a87a52'),INK,.028))),
    boards(-3.1,-5.4,6.2,4.05,grey,.44),R(-3.1,-5.4,6.2,4.05,undefined,INK,W),tin(1.95,-3,1.15,1.65,c('#a4533f')),sheet(-3,-2.35,1.3,.9,c('#c0a27a')),R(-3.1,-5.4,6.2,.9,L(0,-5.4,0,-4.5,[0,DIM,.55],[1,DIM,0])),on&&glow(-1.5,-3.6,1.9,'#ffbe62',.4),
    flap(-2.5,-4.2,1.75,1.4,c,R(-2.5,-4.2,1.75,1.4,inside),'#d9b26a'),clothDoor(.35,deck,1.25,3.3,c,'#c4705a',inside),board(-3.2,deck,6.4,.2,c('#7a6450'),1),span(3,i=>board(.3-i*.06,deck+.18+i*.24,1.4+i*.12,.13,c('#94745a'),0)),
    yero([[-2.5,-7.35],[2.6,-7.15],[-3.75,-5.2],[3.8,-5]],[[0,.28,0,1,c('#9a5a44')],[.28,.6,0,1,c('#a86a4c')],[.6,1,0,1,c('#8c5040')],[.1,.34,.5,1.03,c('#8f8d95')],[.66,.86,.1,.62,c('#b98a62')]],34),board(-2.6,-7.42,5.3,.2,c('#7a5040'),0),
    P('M4.2 -.4 L3.05 -4.4',undefined,INK,.26),P('M4.2 -.4 L3.05 -4.4',undefined,c('#a07a54'),.17),plant(-3.75,-.42,1,c,'#b5623a'),cans(c,2.3,-.34));
  const hen=(x,y,s,col)=>({m:[s,0,0,Math.abs(s),x,y],g:[E(0,.04,.4,.06,DIM,undefined,0,.35),P('M-.08 0 V-.22 M.1 0 V-.22',undefined,'#e0a03a',.04),P('M-.4 -.52 Q-.5 -.16 0 -.16 Q.34 -.18 .34 -.5 Q.36 -.76 .5 -.78 Q.4 -.98 .24 -.84 Q.12 -.5 -.12 -.5 T-.4 -.74Z',c(col),INK,.036),P('M.24 -.86 q.02 -.14 .1 -.06 q.06 -.12 .1 .04','#d8453c',INK,.02),P('M.48 -.8 l.14 .05 l-.14 .05Z','#e0a03a',INK,.018),E(.35,-.8,.025,.025,INK)]});
  return [heavens(c,time,effect),setBack(art(-1.95,[hill(c,foot),span(9,i=>P(`M${n(-15+i*3.6)} -2.3 h3`,undefined,light(c('#8aa84a'),.2),.07,.7)),neighbour(6.2,-2,2.8,2.2,c,time,'#94806c')]),earth(c,time,'#a88a62',[[-3.4,1.6,.7]]),art(-1.9,[fence(-9,foot,20,c('#b99a6a'),1.2),out,fence(4.6,foot+.1,18,c('#b99a6a'),1.2),time!=='night'&&[hen(-1.7,.15,.75,'#c9823f'),hen(-.75,.42,-.7,'#f0e6d2')]]),moving('sway',wide?6.8:4.8,-8.8,-1.88,[branch(0,0,1.15,c)]),undergrowth(c,wide,-1))];
}
/** A lane in a squatter area: homes on top of homes, wires and washing across the gap between them. */
export function AlleyFront({time,effect,wide}){
  const c=useArtworkTreatment().color,foot=-.62,on=lit(time),upper=(x,w,seed,y=-4.15)=>[shack(c,x,y,w,2.55,time,seed,{door:null,win:.34}),board(x-.15,y-.05,w+.3,.24,c('#7a5a40'),0),span(Math.round(w/1.1),i=>P(`M${n(x+.2+i*1.1)} ${n(y+.18)} l.24 .42`,undefined,INK,.09))];
  // The lane runs back between the houses to more houses.
  const far=[skyline(-14,-9,28,8.4,time,effect==='rain').g.slice(2),quilt(-9,-4,18,3.4,c,3),R(-9,-4,18,3.4,DIM,undefined,0,.35),shack(c,-1.5,-2.3,2.9,2.1,time,2,{door:.55,win:.12}),shack(c,-2.6,-4.3,2.6,1.6,time,1,{door:null,win:.3}),shack(c,.2,-4.35,2.4,1.5,time,4,{door:null,win:.3}),poly([[-.75,-2.3],[.75,-2.3],[1.75,foot],[-1.75,foot]],L(0,-2.3,0,foot,[0,c('#776c66')],[1,c('#978a82')]),INK,.03),P('M.45 -2.25 Q.6 -1.4 1.2 -.65',undefined,c('#4f5f62'),.12),on&&[glow(0,-3.6,1.8,'#ffc45e',.6),E(0,-3.6,.09,.12,'#fff3c4',INK,.025)]];
  const left=[quilt(-9.4,-4.1,7.9,3.5,c,2),R(-9.4,-4.1,7.9,3.5,undefined,INK,W),clothDoor(-3,foot,1.15,2.75,c,'#4f86b8',on?'#f0b45e':c('#4a3226')),flap(-4.75,-3.2,1.2,1.05,c,R(-4.75,-3.2,1.2,1.05,on?'#f0b45e':c('#4a3226')),'#c98f7a'),upper(-5.1,3.8,0),upper(-9.6,4.2,3)],
    right=[quilt(1.6,-4.1,7.9,3.5,c,4),R(1.6,-4.1,7.9,3.5,undefined,INK,W),
      // A window shop: a barred opening with packets hanging in it.
      on&&glow(2.9,-2.7,1.6,'#ffc45e',.4),R(2.05,-3.35,1.75,1.4,on?'#ffdc94':c('#5a3f30'),INK,W),span(2,r=>span(7,i=>R(2.14+i*.235,-3.25+r*.55,.17,.3,c(['#d8453c','#f2b134','#4a86c0','#5fa83f'][(i+r)%4]),INK,.018))),span(8,i=>P(`M${n(2.13+i*.225)} -3.35 v1.4`,undefined,'#4b4a55',.03)),board(1.92,-1.95,2,.18,c('#a07a54'),0),tarp(1.85,-3.95,2.15,.62,c('#c4705a')),clothDoor(4.6,foot,1.1,2.75,c,'#7a9a5a',on?'#f0b45e':c('#4a3226')),upper(1.35,4,1),upper(5.8,4.2,2)];
  const tangle=span(7,i=>P(`M-9 ${n(-7.9+i*.14)} Q${n(-2+i*.5)} ${n(-6.3+(i%3)*.3)} 9 ${n(-8.1+i*.17)}`,undefined,INK,.032,.9));
  return [heavens(c,time,effect),setBack(art(-1.95,far),earth(c,time,'#978a80'),art(-1.9,[left,right,tangle,laundry(c,-1.45,-4.55,2.9),
    // The ladder to the upper floor, and what stands along the lane.
    P('M-1.72 -.5 L-2.05 -4.1 M-1.2 -.5 L-1.62 -4.1',undefined,INK,.12),P('M-1.72 -.5 L-2.05 -4.1 M-1.2 -.5 L-1.62 -4.1',undefined,c('#b98a5c'),.07),span(8,i=>P(`M${n(-1.77-i*.042)} ${n(-.95-i*.42)} h.5`,undefined,c('#a07a54'),.075)),drum(c,-4.35,-.3),jug(c,-5.15,-.3),cans(c,1.95,-.34),basin(c,3.75,-.3,'#5f9a7a'),slippers(-2.75,-.28,'#e06a80',c),plastic(c,-6.6,-.3,'#d8584a'),plastic(c,6.2,-.3,'#e9e6dc')]))];
}
/** Homes on stilts over a river; a walk of planks is their street. */
export function RiversideFront({time,effect,wide}){
  const c=useArtworkTreatment().color,deck=-1.72,sea=c('#5f8a88'),night=time==='night',warm=night||time==='sunset';
  const stilts=(x,w,y,to)=>[R(x,y,w,to-y,L(0,y,0,to,[0,DIM,.6],[1,DIM,.12])),span(Math.max(2,Math.round(w/1.2)),i=>bamboo(x+.15+i*(w-.3)/(Math.max(2,Math.round(w/1.2))-1),y,x+.15+i*(w-.3)/(Math.max(2,Math.round(w/1.2))-1)+(i%2)*.06,to,.16,c('#94745a')))];
  const row=[[-9.6,3.3,2],[-6.2,2.8,4],[3.9,3,1],[7.1,3.2,3]].map(([x,w,seed])=>[stilts(x,w,-2.75,-1.75),shack(c,x,-2.75,w,2.2,time,seed),board(x-.1,-2.8,w+.2,.16,c('#7a6450'),0),warm&&span(3,i=>E(x+w*.4,-1.65+i*.2,.34-i*.07,.03,'#ffd98a',undefined,0,.7))]);
  const water=[R(-20,-3.1,40,2.4,L(0,-3.1,0,-.8,[0,light(sea,.26)],[1,dark(sea,.18)])),span(26,i=>E(-8+(i*2.37%17),-2.9+(i*.31%1.9),.26+(i%3)*.12,.022,'#ffffff',undefined,0,night?.2:.4))];
  const boat={m:[1,0,0,1,-4.4,-1.2],g:[P('M-1.2 -.26 Q-.9 .12 -.4 .14 H.5 Q1 .1 1.3 -.32 Q.1 -.1 -1.2 -.26Z',L(0,-.3,0,.14,[0,c('#c9a070')],[1,c('#7a5236')]),INK,W),P('M-.5 -.1 h.4 M.3 -.1 h.4',undefined,INK,.06)]};
  return [heavens(c,time,effect),setBack(art(-1.95,[skyline(-14,-9,28,6.2,time,effect==='rain').g.slice(2),water,row,boat]),art(-1.92,[floorOf(c,-.97,'wood','#94785c'),board(-20,-1.1,40,.2,c('#7a6450'),0),lampGlow(.6,.3,1.5,time)]),art(-1.9,[stilts(-3.2,6.3,deck,-.98),shack(c,-3.15,deck,6.2,3.75,time,1,{door:.58,win:.1}),board(-3.35,deck-.04,6.7,.22,c('#7a6450'),1),
    // Two planks lead to the door; a rail of bamboo keeps the children from the water.
    poly([[.55,deck+.12],[1.6,deck+.12],[1.85,-.6],[.4,-.6]],L(0,deck,0,-.6,[0,c('#a88860')],[1,c('#7f6248')]),INK,W),span(3,i=>P(`M${n(.5-i*.03)} ${n(deck+.36+i*.26)} H${n(1.68+i*.06)}`,undefined,dark(c('#7f6248'),.4),.05)),[[-9.6,6.1],[3.6,7]].map(([x,w])=>[span(Math.round(w/1.2)+1,i=>bamboo(x+i*1.2,-2.05,x+i*1.2,-.75,.13,c('#c9a05a'))),bamboo(x-.1,-1.95,x+w+.1,-1.95,.13,c('#c9a05a')),bamboo(x-.1,-1.4,x+w+.1,-1.4,.11,c('#c9a05a'))]),laundry(c,3.8,-3.3,3.1),bamboo(3.7,-3.5,3.7,-.7,.14,c('#c9a05a')),bamboo(7,-3.5,7,-.7,.14,c('#c9a05a')),
    drum(c,-3.05,-.4,'#5f7f8a'),cans(c,-1.4,-.42),jug(c,2.35,-.38),slippers(.75,-.28,'#4a5f7f',c)]),undergrowth(c,wide))];
}

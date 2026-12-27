/** Storytime Stickman people: a big round head, a tube of cloth and thin ink limbs, softly lit. They use the ordinary proportions, so every action fits them as it is. */
import {jsx} from './runtime.mjs';
import {rigPose} from '../rig.mjs';
import {mix} from '../motion.mjs';
import {light,dark,blend,INK} from '../paint.mjs';
import {comicMood,cuts,cutColors,petals,TIE} from './cuts.mjs';
import {stretch} from './prints.mjs';
import {headOf} from '../heads.mjs';

/** Ordinary proportions, with the hands resting in front instead of hanging. */
export const timeBody={hip:1.55,shoulder:2.26,head:3.3,neck:.5,narrow:.36,arm:[.6,.56],leg:[.72,.69],sit:.62,rest:[.75,-1.25],/** Where a cup goes: its mouth, seen from the front also when it sits sideways. */sip:[.2,-.85]};
/** Frame heights are [landscape, portrait]: a head this wide needs a taller portrait picture. */
// `medium` is for a portrait picture, halfway between a wide shot of one person and a close one, so a cut to either is clearly another size.
export const timeFrame={head:3,close:[3.1,5.2],tight:[4.5,6.4],medium:7.3};
const art=(items,z,o={})=>jsx('node',{node:{kind:'art',z,items,...o}});
const P=(d,f,s,w,o)=>({d,f,s,w,...(o===undefined?{}:{o})}),E=(x,y,a,b,f,s,w,o)=>({e:[x,y,a,b],f,s,w,...(o===undefined?{}:{o})});
const L=(x1,y1,x2,y2,...c)=>({l:[x1,y1,x2,y2],c}),W=.062;

// ---- hair: written for a head of radius 1, y down
const CAP='M-1.08 .3 C-1.3 -.9 -.5 -1.2 0 -1.18 C.6 -1.2 1.25 -.8 1.06 .3 L.9 .6 L-.9 .6 Z';
const SIDE='M-1.02 .08 C-1.1 -.75 -.5 -1.1 .02 -1.07 C.62 -1.1 1.08 -.62 1.01 .06 C.9 -.34 .62 -.66 .16 -.8 C-.18 -.58 -.74 -.44 -1.02 .08 Z';
const SPIKES='M-1.02 .06 C-1.16 -.5 -.9 -1 -.4 -1.1 L-.2 -1.12 C-.1 -1.45 .22 -1.4 .38 -1.52 C.34 -1.38 .44 -1.36 .56 -1.38 C.44 -1.28 .4 -1.16 .42 -1.08 C.8 -.98 1.08 -.55 1.01 .04 L.9 -.38 L.76 -.42 L.6 -.62 L.42 -.5 L.24 -.68 L.02 -.52 L-.16 -.7 L-.38 -.5 L-.56 -.62 L-.74 -.38 L-.88 -.42 Z';
const CREW='M-1.01 .02 C-1.1 -.74 -.6 -1.09 0 -1.09 C.6 -1.09 1.1 -.74 1.01 .02 L.93 -.3 C.86 -.52 .74 -.6 .56 -.6 L-.56 -.6 C-.74 -.6 -.86 -.52 -.93 -.3 Z';
const CURLS=[[-.98,.12,.33],[-1.02,-.3,.36],[-.8,-.72,.38],[-.4,-1,.4],[.08,-1.08,.4],[.54,-.94,.4],[.9,-.6,.37],[1.04,-.18,.33],[1,.2,.26],[-.94,.42,.25]],FRINGE=[[-.78,-.52,.28],[-.42,-.72,.3],[0,-.8,.3],[.42,-.72,.3],[.78,-.48,.26]];
const strands={side:['M-.9 -.22 C-.7 -.6 -.3 -.85 .08 -.9','M-.78 -.42 C-.55 -.74 -.25 -.92 .1 -.97','M.24 -.94 C.56 -.88 .8 -.62 .92 -.27','M.24 -.86 C.5 -.78 .74 -.55 .88 -.22'],spikes:['M-.7 -.52 C-.66 -.75 -.5 -.92 -.3 -1.02','M-.3 -.62 C-.28 -.78 -.16 -.94 0 -1.03','M.14 -.62 C.14 -.76 .18 -.92 .26 -1.03','M.5 -.58 C.56 -.72 .52 -.86 .46 -.98','M.78 -.45 C.8 -.6 .74 -.74 .64 -.88']};
const hairFill=c=>L(-.4,-1.2,.5,1,[0,light(c,.17)],[.5,c],[1,dark(c,.45)]),shineOf=look=>blend(look.hair,'#ffffff',look.old?.55:.34);
const curls=(list,look)=>list.map(([x,y,r])=>[E(x,y,r,r*.95,hairFill(look.hair),INK,W*.9),P(`M${(x-r*.5).toFixed(3)} ${(y-r*.12).toFixed(3)} q${(r*.45).toFixed(3)} ${(-r*.55).toFixed(3)} ${(r*.95).toFixed(3)} 0`,undefined,shineOf(look),.024)]);
export function hairBack(look,sway){
  const h=hairFill(look.hair),s=shineOf(look),x=(sway*1).toFixed(3),cut=cuts[look.cut];
  if(cut)return [cut.back.map(d=>P(d,hairFill(cutColors(cut,look.hair,look.topColor).back),INK,W)),(cut.balls??[]).map(([x,y,a,b])=>E(n(x+sway*Math.max(0,y)),y,a,b,h,INK,W*.9)),(cut.ties??[]).map(([x,y])=>E(n(x+sway*y),y,.13,.08,TIE,INK,W*.6))];
  switch(look.cut){
    case 'bald':return [];
    case 'curly':return curls(CURLS,look);
    case 'messy':case 'side':case 'crew':case 'cap':return [P('M-1.05 .2 C-1.2 -.8 -.6 -1.2 0 -1.18 C.7 -1.2 1.18 -.7 1.03 .2 Z',h,INK,W)];
    case 'long':return [P(`M-1.04 -.1 C-1.25 -.95 -.5 -1.2 0 -1.18 C.6 -1.2 1.25 -.9 1.05 -.1 C1.14 .6 ${1.16+sway} 1.3 ${1.1+sway} 1.95 L${.62+sway} 1.9 L.5 .8 L-.5 .8 L${-.62+sway} 1.92 L${-1.1+sway} 1.98 C${-1.16+sway} 1.3 -1.14 .6 -1.04 -.1 Z`,h,INK,W),P(`M-.98 .4 Q-1.02 1.1 ${-.94+sway} 1.75 M-.84 .7 Q-.86 1.3 ${-.8+sway} 1.7 M.99 .4 Q1.02 1.1 ${.96+sway} 1.7`,undefined,s,.022,.7)];
    case 'bob':return [P('M-1.05 .1 C-1.28 -.9 -.5 -1.2 0 -1.18 C.6 -1.2 1.28 -.85 1.05 .1 C1.16 .5 1.1 .8 .92 .95 L-.88 .98 C-1.12 .8 -1.16 .5 -1.05 .1 Z',h,INK,W)];
    case 'ponytail':return [[-1,1].map(k=>look.child?[P(`M${k*.92} .1 C${k*1.5+sway} .1 ${k*1.52+sway} .9 ${k*1.18+sway} 1.25 C${k*1.05+sway} .95 ${k*.92} .6 ${k*.86} .3 Z`,h,INK,W),E(k*.98,.16,.12,.12,'#d8322e',INK,W*.7)]:null),look.child?null:[P(`M-.75 -.55 C-1.6 -.6 ${-1.75+sway} .3 ${-1.35+sway} 1.2 C-1.2 .8 -1.02 .5 -.95 .1 Z`,h,INK,W),E(-.94,-.32,.12,.15,'#d8322e',INK,W*.7)],P(CAP,h,INK,W)];
    default:return [E(-.1,-1.16,.37,.33,h,INK,W),P('M-.36 -1.2 Q-.12 -1.42 .12 -1.2 M-.3 -1.1 Q-.12 -1.28 .05 -1.1',undefined,s,.024),P(CAP,h,INK,W)];
  }
}
export function hairFront(look){
  const h=hairFill(look.hair),s=shineOf(look),shine=d=>P(d,undefined,'#ffffff',.05,.62),cut=cuts[look.cut];
  if(cut){const c=cutColors(cut,look.hair,look.topColor).front;return [cut.front.map(d=>P(d,hairFill(c),INK,W)),cut.shine.map(d=>P(d,undefined,c===look.hair?s:light(c,.4),.03,.8)),cut.band&&[P(cut.band,undefined,INK,.2),P(cut.band,undefined,look.topColor??TIE,.12)],cut.bloom&&petals(cut.bloom).map(([x,y,r,c])=>E(n(x),n(y),r,r,c,INK,W*.55)),(cut.stray??[]).map(d=>P(d,undefined,INK,.03))];}
  switch(look.cut){
    case 'bald':return [shine('M-.5 -.72 Q-.3 -.86 -.05 -.88')];
    case 'curly':return curls(FRINGE,look);
    case 'crew':return [P(CREW,h,INK,W),shine('M-.74 -.72 Q-.58 -.88 -.36 -.95')];
    case 'messy':return [P(SPIKES,h,INK,W),strands.spikes.map(d=>P(d,undefined,s,.018,.75)),shine('M-.82 -.6 Q-.68 -.84 -.46 -.94')];
    case 'cap':{const c=look.topColor??'#cf3f3a';return [P('M-1.04 -.4 C-1.1 -1.12 -.5 -1.42 0 -1.42 C.6 -1.42 1.1 -1.12 1.04 -.4 Q0 -.62 -1.04 -.4 Z',L(-1,-1.4,.8,-.3,[0,light(c,.25)],[.5,c],[1,dark(c,.35)]),INK,W),P('M-.2 -.5 Q.8 -.72 1.6 -.34 Q1 -.2 -.2 -.34 Z',dark(c,.2),INK,W),E(0,-1.42,.09,.07,dark(c,.2),INK,W*.6)];}
    default:return [P(SIDE,h,INK,W),strands.side.map(d=>P(d,undefined,s,.018,.75)),shine('M-.8 -.64 Q-.62 -.86 -.42 -.94')];
  }
}
const n=v=>+v.toFixed(3);
function face(look,pose){
  const g=pose.gesture,t=pose.t,seed=pose.actor.seed??1,out=[];
  // Eyes wander a little, in small steps, the way eyes do.
  const beat=Math.floor(t/1.6+seed*.37),hop=(k)=>{const v=Math.sin((beat+k)*127.1+seed*311.7)*43758.5;return v-Math.floor(v);},glance=mix(hop(0),hop(1),Math.min(1,((t/1.6+seed*.37)%1)*9))-.5;
  const turn=Math.max(-1,Math.min(1,pose.face)),lk=turn*(.85+.35*Math.max(pose.stride,g.turn??0)),gx=turn*.7+glance*.7;
  const afraid=Math.max(0,(g.fear??0)-(g.surprised??0)*.9),sad=Math.min(1,Math.max(g.sad??0,(g.worried??0)*.75,afraid*.8,g.cry??0)),angry=g.angry??0,wide=Math.max(g.surprised??0,afraid*.6),laugh=g.laugh??0,merry=Math.max(g.smile??0,laugh),tired=g.tired??0;
  const wr=dark(look.skin,.38),open=(1-pose.blink)*(1-.4*tired)*(1-.12*angry)*(1+.14*wide)*(1-.08*sad);
  for(const s of [-1,1]){
    const x=n(s*.345+lk*.1),y=.02;
    if(laugh>.45)out.push(P(`M${n(x-.17)} .08 Q${x} -.2 ${n(x+.17)} .08`,undefined,INK,.062));
    else if(open<.28)out.push(P(`M${n(x-.18)} .03 Q${x} .13 ${n(x+.18)} .03`,undefined,INK,.055),look.fem&&P(`M${n(x+s*.16)} .06 l${n(s*.08)} .04`,undefined,INK,.03));
    else{
      const h=.215*open,px=n(x+gx*.07),py=n(y+.02*sad-.01),r=wide>.5?.75:1;
      out.push(E(x,y,.198,h,'#fffdf8',INK,.024),{clip:`M${n(x-.19)} ${y} a.19 ${n(h)} 0 1 0 .38 0 a.19 ${n(h)} 0 1 0 -.38 0Z`,g:[E(px,py,.115*r,.135*r,INK),E(n(px+.04),n(py-.05),.04,.046,'#ffffff'),sad>.35&&E(n(px-.042),n(py+.066),.028,.028,'#ffffff'),tired>.3&&{r:[x-.21,y-h-.02,.42,h*.75],f:look.skin}]});
      const inL=s>0?1:0,outer=.1-.07*sad,inner=.1+.02*sad-.13*angry,a=inL?inner:outer,b=inL?outer:inner;
      out.push(P(`M${n(x-.21)} ${n(y-a*open)} Q${x} ${n(y-h-.07+.05*angry)} ${n(x+.21)} ${n(y-b*open)}`,undefined,INK,.056));
      if(look.fem&&!look.old)out.push(P(`M${n(x+s*.19)} ${n(y-.11)} l${n(s*.08)} -.05 M${n(x+s*.15)} ${n(y-.17)} l${n(s*.07)} -.07`,undefined,INK,.03));
    }
    const lift=.09*wide+.05*merry,out_=.05*sad-.1*angry,in_=-.13*sad+.2*angry,yi=-.35-lift+in_,yo=-.33-lift+out_,l=s<0?yo:yi,r=s<0?yi:yo,bc=look.old?blend(look.hair,INK,.4):look.cut==='bald'?'#3a2a2c':INK;
    out.push(P(`M${n(x-.2)} ${n(l+.03)} Q${x} ${n((l+r)/2-.1)} ${n(x+.2)} ${n(r+.03)} Q${x} ${n((l+r)/2-.03)} ${n(x-.2)} ${n(l+.03)} Z`,bc,bc,look.fem?.014:look.child?.04:.075));
    if(look.lines&&!look.old)out.push(P(`M${n(x+s*.27)} -.02 l${n(s*.1)} -.05 M${n(x+s*.27)} .06 l${n(s*.1)} .03`,undefined,wr,.022));
    if(look.old)out.push(P(`M${n(x-.13)} .28 Q${x} .34 ${n(x+.13)} .27 M${n(x+s*.27)} -.02 l${n(s*.1)} -.05 M${n(x+s*.27)} .06 l${n(s*.1)} .03`,undefined,wr,.02));
    const cx=n(s*.57+lk*.06);out.push({e:[cx,.34,.18,.11],f:{q:[cx,.34,.17],c:[[0,'#e8503f',.38+.2*merry],[1,'#e8503f',0]]}});
    if(merry>.5)out.push(P(`M${n(cx-s*.13)} .36 q${n(s*.07)} .07 ${n(s*.03)} .16`,undefined,wr,.02));
    if(look.glasses)out.push({r:[n(x-.26),-.2,.52,.46,.12],s:INK,w:.04});
  }
  if(look.glasses)out.push(P(`M${n(lk*.1-.09)} 0 q.09 -.06 .18 0`,undefined,INK,.04));
  const nx=n(lk*.15),dir=turn<0?-1:1;out.push(P(`M${n(nx-dir*.02)} .15 q${n(dir*.1)} .08 ${n(-dir*.02)} .12`,undefined,wr,.03));
  if(look.mole)out.push(E(n(lk*.08-.56),.18,.026,.026,'#4a2a20'));
  const mx=n(lk*.1),my=.47,talk=pose.talk;
  if(look.beard)out.push(P('M-.86 .22 C-.86 .8 -.4 1.12 0 1.1 C.45 1.12 .88 .8 .87 .2 C.7 .5 .42 .38 0 .38 C-.4 .38 -.68 .5 -.86 .22 Z',hairFill(look.hair),INK,W*.7));
  if(look.moustache||look.beard)out.push(P(`M${n(mx-.32)} .46 Q${n(mx-.14)} .28 ${mx} .37 Q${n(mx+.14)} .28 ${n(mx+.32)} .46 Q${mx} .43 ${n(mx-.32)} .46 Z`,hairFill(look.hair),INK,.03));
  if(talk>.065||laugh>.45){
    const o=laugh>.45&&talk<=.065?.75:Math.min(1,talk*(.35+.75*(g.hush||Math.pow(Math.abs(Math.sin(t*13)*Math.sin(t*5.4+.7)),.7)))),down=.09+.2*o,half=.17+.07*merry+.02*o-.05*wide,up=.05*merry-.05*sad,id=`M${n(mx-half)} ${n(my-.03-up)} Q${mx} ${n(my+.02+up*.6)} ${n(mx+half)} ${n(my-.04-up)} Q${n(mx+half*.75)} ${n(my+down)} ${mx} ${n(my+down)} Q${n(mx-half*.75)} ${n(my+down)} ${n(mx-half)} ${n(my-.03-up)} Z`;
    out.push(P(id,'#7a1c2c',INK,.036),{clip:id,g:[o>.25&&{r:[mx-half,my-.1,half*2,.13],f:'#fffdf5'},E(mx,n(my+down),half*.62,down*.42,'#e2666b')]},P(id,undefined,INK,.036));
  }else if(Math.max(g.worried??0,afraid)>.35)out.push(P(`M${n(mx-.18)} ${n(my+.03)} q.06 -.09 .12 -.02 t.12 -.01 t.12 -.02`,undefined,INK,.044));
  else{const k=.035+.21*merry-.24*Math.max(sad,angry*.7);const smile=`M${n(mx-.19)} ${n(my-k*.25)} Q${mx} ${n(my+k*1.25)} ${n(mx+.2)} ${n(my-k*.25-.01)}`;if(look.fem&&!look.child)out.push(P(smile,undefined,INK,.115),P(smile,undefined,look.old?'#b5635f':'#cf3b4f',.07));else out.push(P(smile,undefined,INK,.044));}
  if((g.cry??0)>.1)for(const s of [-1,1]){const x=n(s*.345+lk*.1+s*.03),f=(t*.75+(s>0?.45:0))%1,y=n(.24+f*.55);out.push(P(`M${x} ${y} q-.1 .17 0 .2 q.1 -.03 0 -.2 Z`,L(x-.05,y,x+.05,y+.2,[0,'#e4f6ff'],[1,'#7cc4ee']),INK,.016,Math.min(1,(1-f)*4)*g.cry));}
  return out;
}
/** A comic face: ring eyes that stare, thin brows, cheeks with dots and a mouth that opens wide. */
function comicFace(look,pose){
  const m=comicMood(pose.gesture,pose),out=[],turn=Math.max(-1,Math.min(1,pose.face)),seed=pose.actor.seed??1,beat=Math.floor(pose.t/1.7+seed*.37),lk=n(turn*.09),gx=turn*.05+.05*Math.sin(beat*2.3+seed),cheek=blend(look.skin,'#e8503f',.38),dot=dark(look.skin,.42),beard=hairFill(look.hair);
  for(const s of [-1,1]){
    const x=n(s*.37+lk),y=-.02,r=.285,cx=n(s*.63+lk*.6);
    out.push(E(cx,.4,.19,.15,cheek),[[-.07,-.03],[.05,-.05],[-.01,.05],[.09,.04]].map(([a,b])=>E(n(cx+a),n(.4+b),.018,.018,dot)));
    if(m.laugh>.45)out.push(P(`M${n(x-.24)} .1 Q${x} -.3 ${n(x+.24)} .1`,undefined,INK,.075));
    else if(m.open<.28)out.push(P(`M${n(x-.25)} .02 Q${x} .15 ${n(x+.25)} .02`,undefined,INK,.07));
    else{
      const h=n(r*Math.min(1.12,m.open)),ix=n(x+gx),iy=n(y+.03*m.sad);
      out.push(E(x,y,r,h,'#ffffff',INK,.055),{clip:`M${n(x-r)} ${y} a${r} ${h} 0 1 0 ${n(r*2)} 0 a${r} ${h} 0 1 0 ${n(-r*2)} 0Z`,g:[E(ix,iy,.155,.155,'#ffffff',INK,.05),E(ix,iy,n(.075-.02*m.wide),n(.075-.02*m.wide),INK),m.tired>.3&&{r:[x-r-.02,y-h-.02,r*2+.04,h*.8],f:look.skin}]});
      if(m.tired>.3)out.push(P(`M${n(x-r)} ${n(y-h*.22)} L${n(x+r)} ${n(y-h*.22)}`,undefined,INK,.05));
      if(look.fem)out.push(P([-.5,0,.5].map(k=>{const a=-1.5708+s*(.55+k*.5);return `M${n(x+Math.cos(a)*r)} ${n(y+Math.sin(a)*h)} L${n(x+Math.cos(a)*(r+.13))} ${n(y+Math.sin(a)*(h+.13))}`;}).join(' '),undefined,INK,.045));
    }
    const lift=.1*m.wide+.05*m.merry,inner=-.14*m.sad+.2*m.angry,outer=.06*m.sad-.09*m.angry,yi=-.45-lift+inner,yo=-.43-lift+outer,l=s<0?yo:yi,q=s<0?yi:yo;
    out.push(P(`M${n(x-.2)} ${n(l)} Q${x} ${n((l+q)/2-.1)} ${n(x+.2)} ${n(q)}`,undefined,INK,look.fem?.035:.06));
    if(look.glasses)out.push(E(x,y,.35,.35,undefined,INK,.05));
    if(look.old||look.lines)out.push(P(`M${n(x+s*.36)} .12 l${n(s*.1)} .04 M${n(x-.12)} .34 q.12 .06 .24 0`,undefined,INK,.022));
  }
  const nx=n(lk*1.3),mx=n(lk),o=m.mouth,my=o>.05?.5:.56;
  out.push(P(`M${n(nx-.05)} .16 q.02 .11 .11 .04`,undefined,INK,.04));
  if(look.mole)out.push(E(n(lk-.5),.2,.028,.028,INK));
  if(look.beard)out.push(P('M-.9 .3 C-.86 .86 -.4 1.16 0 1.14 C.45 1.16 .9 .84 .9 .28 C.7 .5 .42 .36 0 .36 C-.42 .36 -.7 .5 -.9 .3 Z',beard,INK,W*.7));
  if(o>.05){
    const w=n(.27+.09*o+.04*m.merry),d=n(.08+.32*o),id=`M${n(mx-w)} ${n(my-.05+.05*m.sad)} Q${mx} ${n(my-.13)} ${n(mx+w)} ${n(my-.05+.05*m.sad)} Q${n(mx+w*1.02)} ${n(my+d)} ${mx} ${n(my+d)} Q${n(mx-w*1.02)} ${n(my+d)} ${n(mx-w)} ${n(my-.05+.05*m.sad)} Z`;
    out.push(P(id,'#7a1c2c',INK,.05),{clip:id,g:[{r:[mx-w,my-.14,w*2,n(.12+.07*o)],f:'#fffdf5'},E(mx,n(my+d),w*.7,d*.48,'#e2666b')]},P(id,undefined,INK,.05));
  }else{const k=m.worried>.35?0:.04+.2*m.merry-.24*Math.max(m.sad,m.angry*.7);out.push(P(`M${n(mx-.24)} ${n(my-k*.3)} Q${mx} ${n(my+k*1.3)} ${n(mx+.24)} ${n(my-k*.3)}`,undefined,look.beard?light(look.skin,.1):look.fem&&!look.child?'#b5303f':INK,look.fem&&!look.child?.075:.055));}
  if(look.moustache||look.beard){const up=o>.05?.1:0,y=v=>n(v-up);out.push(P(`M${n(mx-.36)} ${y(.5)} Q${n(mx-.16)} ${y(.28)} ${mx} ${y(.39)} Q${n(mx+.16)} ${y(.28)} ${n(mx+.36)} ${y(.5)} Q${mx} ${y(.45)} ${n(mx-.36)} ${y(.5)} Z`,beard,INK,.03));}
  if((pose.gesture.cry??0)>.1)for(const s of [-1,1]){const x=n(s*.37+lk),f=(pose.t*.75+(s>0?.45:0))%1,y=n(.32+f*.5);out.push(P(`M${x} ${y} q-.1 .17 0 .2 q.1 -.03 0 -.2 Z`,'#bfe6fb',INK,.03,Math.min(1,(1-f)*4)*pose.gesture.cry));}
  return out;
}
const HEAD_GLOW=c=>({q:[-.28,-.34,1.32,-.05,-.05],c:[[0,light(c,.24)],[.55,c],[1,dark(c,.3)]]});
function head(look,pose,behind){
  const sway=-.1*pose.stride*pose.face-.035*Math.sin(pose.t*2.1+(pose.actor.seed??1)),skin=HEAD_GLOW(look.skin),own=headOf(look.head);
  const skull=f=>own?P(own.d,f,INK,W):E(0,0,1,.97,f,INK,W),hair=g=>own?{m:[own.fit[0],0,0,own.fit[1],0,own.fit[2]],g}:g,wide=own?own.edge(.12)-.02:.98,lobe=own?own.edge(.34):1,shown=g=>own?{m:[own.face,0,0,1,0,0],g}:g;
  if(behind)return [hair(hairBack(look,sway)),skull(['bald','mohawk'].includes(look.cut)?skin:hairFill(cuts[look.cut]?cutColors(cuts[look.cut],look.hair,look.topColor).front:look.hair)),!['bald','mohawk'].includes(look.cut)&&P('M-.7 -.4 Q-.3 -.8 .3 -.78 M-.6 0 Q-.4 .5 -.3 .7 M.5 -.3 Q.7 .2 .5 .6',undefined,shineOf(look),.024,.7)];
  return [hair(hairBack(look,sway)),E(-wide,.12,.13,.17,look.skin,INK,W),E(wide,.12,.13,.17,dark(look.skin,.15),INK,W),look.fem&&!look.child&&look.cut!=='headscarf'&&[-1,1].map(s=>E(s*lobe,.34,.065,.065,look.old?'#fffaf0':'#f3c04a',INK,.02)),skull(skin),shown(look.face==='comic'?comicFace(look,pose):face(look,pose)),hair(hairFront(look))];
}

export const cloth={flower:c=>({p:'flower',a:'#fff0b8',b:'#ffd3ec',size:.62}),stripe:()=>({p:'stripe',a:'#fff3e0',size:.44}),dots:()=>({p:'dots',a:'#fff3e0',size:.36}),check:()=>({p:'check',a:'#fff3e0',size:.34}),plaid:c=>({p:'plaid',a:light(c,.5),b:dark(c,.4),size:.6})};
/** One shape of a print, from the design's top to this one: b is where the cloth ends. */
export function printed(shape,w,b){
  const {type,points:p,color,width,text}=shape,{k,y:up}=stretch(shape,w*2.1,(b+.84)/.8),X=x=>n(x*w*2.1),Y=y=>n(b-up(y)),xy=(i)=>`${X(p[i])} ${Y(p[i+1])}`;
  if(type==='ellipse')return E(X(p[0]),Y(p[1]),n(Math.abs(p[2])*w*2.1),n(Math.abs(p[3])*k),color);
  if(type==='text'){const wide=Math.abs(p[2]-p[0])*w*2.1,tall=Math.abs(p[3]-p[1])*k;return {t:text,x:X((p[0]+p[2])/2),y:Y((p[1]+p[3])/2),size:n(tall*.95),bold:true,align:'center',base:'middle',max:n(wide),f:color};}
  if(type==='rect')return P(`M${X(p[0])} ${Y(p[1])} L${X(p[2])} ${Y(p[1])} L${X(p[2])} ${Y(p[3])} L${X(p[0])} ${Y(p[3])} Z`,color);
  const path='M'+Array.from({length:p.length/2},(_,i)=>xy(i*2)).join(' L');return type==='line'?P(path,undefined,color,n(Math.max(.03,(width||.03)*1.2))):P(path+' Z',color);
}
function torso(look,w,drop,behind){
  const c=look.topColor,g=L(-w,0,w,0,[0,dark(c,.2)],[.22,light(c,.2)],[.55,c],[1,dark(c,.36)]),b=drop,f=n,d=`M${f(-w*.74)} -.8 Q0 -.95 ${f(w*.74)} -.8 Q${f(w*1.02)} -.4 ${f(w*1.06)} ${f(b)} Q0 ${f(b+.07)} ${f(-w*1.06)} ${f(b)} Q${f(-w*1.02)} -.4 ${f(-w*.74)} -.8 Z`,out=[P(d,g,INK,W)],pat=cloth[look.pattern]?.(c);
  if(pat)out.push(P(d,pat),P(d,L(-w,0,w,0,[0,'#1a0a1c',.3],[.25,'#ffffff',.1],[.6,'#ffffff',0],[1,'#1a0a1c',.36])),P(d,undefined,INK,W));
  if(look.print&&!behind)out.push({clip:d,g:look.print.map(s=>printed(s,w,b))},P(d,undefined,INK,W));
  out.push(P(`M${f(-w*.8)} -.42 Q${f(-w*.86)} 0 ${f(-w*.85)} ${f(b*.55)}`,undefined,'#ffffff',.045,.4));
  if(look.lower==='dress'||look.top==='coat')out.push(P(`M${f(-w*1.03)} ${f(b-.1)} Q0 ${f(b-.03)} ${f(w*1.03)} ${f(b-.1)}`,undefined,look.top==='coat'?dark(c,.3):light(c,.5),.035));
  if(behind)return out;
  const buttons=(from,to,k)=>Array.from({length:k},(_,i)=>E(.05,from+(to-from)*i/(k-1),.034,.034,'#ffffff',INK,.016));
  if(look.top==='blouse')out.push(P('M-.23 -.87 L0 -.5 L.25 -.87 Z',dark(look.skin,.16),INK,.04),P('M-.29 -.91 L-.05 -.5 L-.4 -.58 Z M.31 -.91 L.05 -.5 L.42 -.58 Z',light(c,.14),INK,.04),P(`M0 -.48 L0 ${f(b+.02)}`,undefined,INK,.028),buttons(-.3,b-.25,3));
  else if(look.top==='dress')out.push(P(`M0 -.62 L0 ${f(b+.02)}`,undefined,INK,.026),P('M-.29 -.87 Q0 -.58 .31 -.87 Q0 -.74 -.29 -.87 Z',light(c,.34),INK,.042),buttons(-.42,b-.3,4));
  // A print needs the front closed: an open one shows the shirt below it.
  else if(look.top==='coat'&&look.print)out.push(P('M-.27 -.88 Q0 -.66 .29 -.88 Q0 -.8 -.27 -.88 Z',dark(look.skin,.12),INK,.044),P('M-.29 -.91 L-.05 -.5 L-.4 -.58 Z M.31 -.91 L.05 -.5 L.42 -.58 Z',light(c,.14),INK,.04));
  else if(look.top==='coat')out.push(P(`M-.24 -.88 L-.12 ${f(b)} L.16 ${f(b)} L.27 -.88 Z`,'#f4efe4',INK,.036),P('M-.29 -.91 L-.1 -.3 L-.38 -.52 Z M.31 -.91 L.14 -.3 L.4 -.52 Z',light(c,.14),INK,.036));
  else out.push(P('M-.27 -.88 Q0 -.66 .29 -.88 Q0 -.8 -.27 -.88 Z',dark(look.skin,.12),INK,.044));
  return out;
}
/** A skirt shows below the top and swings out a little. */
function skirt(look,w,from,length){
  const c=look.lowerColor,b=from+length,f=n;
  return [P(`M${f(-w)} ${f(from-.14)} L${f(w)} ${f(from-.14)} L${f(w*1.32)} ${f(b)} Q0 ${f(b+.09)} ${f(-w*1.32)} ${f(b)} Z`,L(-w,0,w,0,[0,dark(c,.2)],[.25,light(c,.2)],[.6,c],[1,dark(c,.36)]),INK,W),
    P(`M${f(-w*.5)} ${f(from+.04)} L${f(-w*.68)} ${f(b)} M${f(w*.05)} ${f(from+.06)} L${f(w*.06)} ${f(b+.03)} M${f(w*.55)} ${f(from+.04)} L${f(w*.74)} ${f(b)}`,undefined,dark(c,.35),.028)];
}
const ball=(x,y,r=.135)=>[E(x,y,r,r*.95,INK),P(`M${n(x-r*.5)} ${n(y-r*.4)} q${n(r*.3)} ${n(-r*.35)} ${n(r*.65)} ${n(-r*.3)}`,undefined,'#6b4a62',.018)];
const flip=([x,y])=>[x,-y];
function limbs({shoulder,elbow,hand},look,side){
  const [s,e,h]=[shoulder,elbow,hand].map(flip),a=Math.atan2(e[1]-s[1],e[0]-s[0]),nx=-Math.sin(a),ny=Math.cos(a),reach=look.long?.9:.74,k=[mix(s[0],e[0],reach),mix(s[1],e[1],reach)],c=look.topColor;
  // The arm comes out at the edge of the sleeve, never over the cloth.
  const out=(p,by)=>[p[0]+Math.cos(a)*by,p[1]+Math.sin(a)*by],q=out(k,.045),bend=out(e,.1),d=`M${n(q[0])} ${n(q[1])} Q${n(bend[0])} ${n(bend[1])} ${n(h[0])} ${n(h[1])}`,at=(p,o)=>`${n(p[0]+nx*o)} ${n(p[1]+ny*o)}`;
  const shape=`M${at(s,-.13)} L${at(k,-.21)} Q${n(k[0]+Math.cos(a)*.06)} ${n(k[1]+Math.sin(a)*.06)} ${at(k,.21)} L${at(s,.13)} Q${n(s[0]-Math.cos(a)*.13)} ${n(s[1]-Math.sin(a)*.13)} ${at(s,-.13)} Z`,pat=cloth[look.pattern]?.(c);
  return {from:q[0],arm:[P(d,undefined,INK,.105),P(d,undefined,'#5d3f56',.018,.6),ball(h[0],h[1])],sleeve:[P(shape,L(k[0]-.2,k[1]-.2,k[0]+.2,k[1]+.2,[0,light(c,.2)],[.5,c],[1,dark(c,.3)]),INK,W),pat&&[P(shape,pat),P(shape,undefined,INK,W)]]};
}
export function StorytimePerson({poseState,look:given,z=.8}){
  const pose=rigPose(poseState),{x,face:turned,scale,p1,p2,left,right,hipL,hipR,ankL,ankR,kneeL,kneeR,head:at,bodyS,torsoX,hipY,nod,actor,sitting,stride}=pose,look={...given,topColor:given.topColor??pose.shirt},behind=actor.view==='back';
  const w=.6*look.build,drop=mix(look.lower==='dress'?.82:look.top==='coat'?.7:.52,.2,sitting),shown={...pose,face:turned,actor};
  const leg=(hip,knee,ank,foot)=>{const [h,k,a]=[hip,knee,ank].map(flip),dir=turned<0?-1:1;return [P(`M${n(h[0])} ${n(h[1])} L${n(k[0])} ${n(k[1])} L${n(a[0])} ${n(a[1]+.02)}`,undefined,INK,.115),{m:[Math.cos(-foot.rotation),Math.sin(-foot.rotation),-Math.sin(-foot.rotation),Math.cos(-foot.rotation),a[0],a[1]+.07],g:[P(`M${-dir*.13} .09 Q${-dir*.16} -.1 ${dir*.04} -.1 Q${dir*.32} -.08 ${dir*.33} .09 Z`,L(0,-.1,0,.1,[0,light(look.shoe,.3)],[1,look.shoe]),INK,.045)]}];};
  const l=limbs(left,look,-1),r=limbs(right,look,1);
  const reaching=poseState.reach?.weight>.3;
  // Somebody walking is seen from the side, so the far arm swings behind the body.
  const far=stride>.35&&!reaching&&(turned<0?left:right).hand[1]<2.1?turned<0?l:r:null;
  // Seen from the side or in a hug, an arm starts in front of the body, and so does its sleeve.
  const over=a=>!behind&&a!==far&&Math.abs(a.from-torsoX)<w*.8;
  const arms=behind?.015:reaching&&poseState.reach.y<1.75&&!poseState.tucked||poseState.counter?1:Math.max(left.hand[1],right.hand[1])>2.1?.08:.05;
  return jsx('group',{position:[x,0,z],scale},
    !(poseState.seat&&sitting>.3)&&art([{e:[0,-.04,.82*look.build,.13],f:{q:[0,-.04,.8],c:[[0,'#2a1424',.42],[1,'#2a1424',0]]}}],-.01),
    art([leg(hipL,kneeL,ankL,p1),leg(hipR,kneeR,ankR,p2)],.01,{part:'legs'}),
    art([!over(l)&&l.sleeve,!over(r)&&r.sleeve],.02),
    look.lower==='skirt'&&jsx('group',{position:[torsoX,hipY,.025],rotation:[0,0,bodyS]},art(skirt(look,w,drop,mix(.42,.14,sitting)),0)),
    jsx('group',{position:[torsoX,hipY,.03],rotation:[0,0,bodyS]},art(torso(look,w,drop,behind),0)),
    // Hands that take something off the table reach over it.
    far&&art(far.arm,.015),
    art([l,r].filter(a=>a!==far).map(a=>[a.arm,over(a)&&a.sleeve]),arms,{part:'arms'}),
    jsx('group',{position:[at[0],at[1],.07],rotation:[0,0,nod+bodyS]},art(head(look,shown,behind),0,{scale:1.02})));
}

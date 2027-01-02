/** Cinematic Cartoon people: a big head seen a little from the side, small dark eyes, limbs in their own skin colour and real hands,
 * with a warm edge of light on one side and a cool one on the other. They move on the same skeleton as every other figure. */
import {jsx} from './runtime.mjs';
import {rigPose} from '../rig.mjs';
import {mix} from '../motion.mjs';
import {light,dark,blend} from '../paint.mjs';
import {cuts,cutColors,petals,TIE} from './cuts.mjs';
import {cloth,printed} from './storytime.mjs';
import {headOf} from '../heads.mjs';

/** A grandfather has a face of his own: high forehead, feathered hair, a nose and wrinkles. */
const elder=look=>look.old&&!look.fem;
/** Children are mostly head. A grown-up's head is under a third of the height, over longer legs and arms, and a man's shoulders are wider. */
export const cinemaBody=look=>look.child?{hip:1.5,shoulder:2.3,head:3.2,neck:.35,narrow:.2,swing:.3,arm:[.56,.5],leg:[.68,.655],sit:.62,lap:true,rest:[.2,-.1]}
  :{hip:1.84,shoulder:2.78,head:3.54,neck:(look.fem?.35:.43)*look.build,narrow:.2,swing:.3,arm:[.65,.57],leg:[.85,.825],sit:.8,lap:true,rest:[.25,-.04]};
const headSize=look=>look.child?.0041:.0031;
const INK='#1d100e',O=.045,n=v=>+v.toFixed(3);
const art=(items,z,o={})=>jsx('node',{node:{kind:'art',z,items,...o}});
const P=(d,f,s,w,o)=>({d,f,s,w,...(o===undefined?{}:{o})}),E=(x,y,a,b,f,s,w,o,r)=>({e:[x,y,a,b,r??0],f,s,w,...(o===undefined?{}:{o})});
const L=(x1,y1,x2,y2,...c)=>({l:[x1,y1,x2,y2],c}),Q=(x,y,r,...c)=>({q:[x,y,r],c});
const flip=([x,y])=>[x,-y],at=(p,q,t)=>[mix(p[0],q[0],t),mix(p[1],q[1],t)];

/** Parts drawn as one outline: first all their ink, then the colour, so joints and wrists show no line. */
const union=(parts,c)=>[parts.map(p=>P(p.d,undefined,INK,p.w+O*2)),parts.map(p=>P(p.d,undefined,dark(c,.1),p.w)),
  {m:[1,0,0,1,-.016,-.012],g:parts.filter(p=>p.w>.1).map(p=>P(p.d,undefined,light(c,.07),p.w*.72))}];
const tube=(a,b,c,w)=>{const q=at(a,b,.55),r=at(b,c,.45);return {d:`M${n(a[0])} ${n(a[1])} L${n(q[0])} ${n(q[1])} Q${n(b[0])} ${n(b[1])} ${n(r[0])} ${n(r[1])} L${n(c[0])} ${n(c[1])}`,w};};
/** A leg of short trousers, from a to b. */
const cuff=(a,b,w1,w2)=>{const g=Math.atan2(b[1]-a[1],b[0]-a[0]),x=-Math.sin(g),y=Math.cos(g),p=(q,o,k=0)=>`${n(q[0]+x*o+Math.cos(g)*k)} ${n(q[1]+y*o+Math.sin(g)*k)}`;return `M${p(a,-w1)} L${p(b,-w2)} Q${p(b,0,.05)} ${p(b,w2)} L${p(a,w1)} Q${p(a,0,-w1*1.15)} ${p(a,-w1)} Z`;};
/** The edge light, drawn behind everything: warm from the lamp, cool from the night. */
const rim=shapes=>[[-.024,-.014,'#ffab4a',.8],[.018,-.01,'#6fa8f2',.55]].map(([x,y,c,o])=>({m:[1,0,0,1,x,y],o,g:shapes.map(s=>s.m?{m:s.m,g:s.d.map(d=>P(d,undefined,c,s.w))}:P(s.d,undefined,c,s.w))}));

/** A hand at the end of the forearm: open, pointing, or at rest around whatever it holds. `side` is where its thumb is. */
function hand(elbow,wrist,kind,side){
  const g=Math.atan2(wrist[1]-elbow[1],wrist[0]-elbow[0]),c=Math.cos(g),s=Math.sin(g),p=(x,y)=>`${n(wrist[0]+x*c-y*side*s)} ${n(wrist[1]+x*s+y*side*c)}`,F=(w,...q)=>({d:`M${p(...q[0])} ${q.length>2?'Q'+p(...q[1])+' '+p(...q[2]):'L'+p(...q[1])}`,w});
  const palm=F(.15,[-.02,0],[.075,0]);
    if(kind==='grip')return {parts:[palm,
      F(.06,[.08,-.045],[.16,-.065],[.16,-.005]),
      F(.06,[.09,-.005],[.18,-.015],[.16,.035]),
      F(.055,[.08,.035],[.15,.035],[.13,.075]),
      F(.06,[.025,-.05],[.08,-.12],[.12,-.08])],
      lines:[`M${p(.12,-.035)} L${p(.15,-.025)}`,`M${p(.11,.005)} L${p(.15,.015)}`]};
  if(kind==='open')return {parts:[palm,F(.058,[.1,-.055],[.235,-.115]),F(.06,[.11,-.02],[.27,-.035]),F(.06,[.11,.02],[.265,.045]),F(.055,[.1,.05],[.225,.115]),F(.06,[.02,-.05],[.05,-.13],[.12,-.165])],lines:[]};
  if(kind==='point')return {parts:[palm,F(.06,[.1,-.045],[.3,-.05]),F(.12,[.09,.02],[.115,.03]),F(.055,[.03,-.05],[.09,-.1],[.13,-.085])],lines:[`M${p(.13,-.005)} L${p(.16,0)}`,`M${p(.12,.04)} L${p(.155,.045)}`]};
  return {parts:[palm,F(.06,[.09,-.045],[.17,-.05],[.195,-.02]),F(.06,[.1,-.01],[.19,-.01],[.21,.015]),F(.06,[.09,.03],[.17,.035],[.19,.05]),F(.055,[.02,-.05],[.07,-.105],[.13,-.09])],lines:[`M${p(.13,-.028)} L${p(.19,-.018)}`,`M${p(.13,.012)} L${p(.19,.022)}`]};
}

// ---- head: drawn facing right, in units of its own, y down. The middle is 487,820 and the face reaches from 365 to 671.
const FACE='M372 780 C378 700 450 655 545 660 C632 668 674 756 671 842 C668 936 600 994 510 992 C430 990 372 954 365 890 Z',JAW='M545 660 C632 668 674 756 671 842 C668 936 600 994 510 992 C440 990 388 962 370 912';
/** The outline, face and jaw of a chosen head shape. The chin stands to the right, as on our own head, and the face ends at the ear. */
const shaped=new Map();
function shapeOf(name){
  const own=headOf(name);if(!own)return null;
  if(!shaped.has(name)){
    const at=([x,y])=>[n(478+190*x+32*Math.max(0,y)),n(808+184*y)],chin=own.points.findIndex((p,i)=>i&&p[0]===0),right=own.points.slice(0,chin+1).map(at),left=own.points.slice(chin+1).map(at),end=left.findIndex(p=>p[0]<372||p[1]<900),jaw=[...right,...left.slice(0,end)],line=p=>p.map(q=>q.join(' ')).join(' L');
    const [sx,sy,dy]=own.fit;
    shaped.set(name,{skull:'M'+line(own.points.map(([x,y])=>[n(478+190*x),n(808+184*y)]))+' Z',face:'M'+line(jaw)+' L365 890 L372 780 C376 730 400 690 440 664 Z',jaw:'M'+line(jaw.slice(right.findIndex(p=>p[0]>545))),fit:[sx,0,0,sy,n(478*(1-sx)),n(808*(1-sy)+184*dy)],look:[own.face,0,0,1,n(500*(1-own.face)),0]});
  }
  return shaped.get(name);
}
const EARSIDE='C368 878 352 872 338 874 C308 880 300 906 311 936 C315 950 322 960 325 966 Z';
const NAPE='M300 900 C316 960 376 1006 452 1012 L444 1000 L486 1004 L470 960 L340 860 Z';
const SWEPT='M325 966 C286 946 256 900 252 840 C244 706 340 594 490 590 C612 588 682 664 680 790 C670 736 652 702 622 684 C560 690 470 730 420 800 C400 840 390 870 384 898 '+EARSIDE;
const CREW='M325 966 C290 942 266 900 264 846 C260 730 350 620 480 612 C592 606 664 670 670 768 C658 728 642 706 622 696 C570 682 470 690 428 716 C404 740 388 790 386 830 L384 898 '+EARSIDE;
const LOCKS='M325 966 C286 956 262 910 254 850 C240 716 336 592 492 588 C616 585 690 668 688 800 C684 830 680 850 676 866 C678 806 664 744 624 700 C614 716 594 730 560 734 C569 720 571 708 566 694 C540 726 500 746 450 750 C461 738 466 730 467 720 C436 752 414 792 404 828 C396 856 390 876 384 898 '+EARSIDE;
const TOUSLED='M325 966 C282 946 258 910 252 868 L238 862 C240 830 244 800 256 774 L233 770 C246 742 268 726 292 718 L288 660 C300 684 308 696 322 696 C354 636 424 598 494 593 L484 604 C528 598 574 606 612 601 C602 614 592 620 586 626 C612 632 634 644 648 656 L632 655 C656 676 666 702 665 726 C652 702 640 690 620 678 C600 668 575 664 552 664 L570 694 C542 688 520 678 508 668 C506 690 498 708 484 722 C485 704 482 692 476 684 C450 706 428 738 420 776 C413 760 411 748 412 736 C392 766 377 802 379 842 C379 862 382 880 383 896 C366 878 352 872 338 874 C308 880 300 906 311 936 C315 950 322 960 325 966 Z';
const FEATHERED='M325 966 C290 944 262 906 252 862 L232 848 C242 832 244 814 244 796 L222 790 C238 768 250 744 258 720 L240 708 C264 690 284 670 300 650 L292 630 C322 624 348 612 370 600 L366 582 C406 580 446 572 486 576 L496 560 C526 566 552 574 572 588 L592 580 C606 596 622 608 640 616 L636 632 C656 646 668 664 674 686 L690 690 C688 712 690 730 696 748 L684 754 C688 774 686 792 680 808 C678 780 672 756 660 736 L656 712 C646 696 630 682 612 674 C590 662 564 652 536 650 L532 668 C514 656 496 652 476 654 L476 674 C454 674 436 686 424 706 L430 724 C412 742 402 766 400 792 L408 808 C396 828 392 850 390 874 L384 898 '+EARSIDE;
const LONG=s=>`M300 760 C262 860 246 960 ${n(240+s*.5)} 1060 C${n(238+s)} 1110 ${n(236+s)} 1150 ${n(226+s)} 1186 C${n(248+s)} 1190 ${n(266+s)} 1184 ${n(282+s)} 1172 C${n(286+s)} 1186 ${n(284+s)} 1198 ${n(280+s)} 1210 C${n(320+s)} 1214 ${n(372+s)} 1190 ${n(400+s*.8)} 1156 C${n(430+s*.6)} 1176 ${n(470+s*.5)} 1176 ${n(492+s*.5)} 1168 C540 1150 610 1160 ${n(668+s*.6)} 1172 C${n(656+s*.6)} 1156 ${n(652+s*.6)} 1140 ${n(656+s*.5)} 1120 C${n(690+s*.4)} 1040 704 900 684 790 L620 700 L360 700 Z`;
const sweptLines=['M284 830 C292 740 360 650 470 622','M306 860 C318 770 380 690 468 660','M520 618 C590 622 640 664 660 730','M560 640 C586 652 604 672 612 690'];
const curl=list=>list.map(([x,y,r])=>`M${x-r} ${y} a${r} ${r} 0 1 0 ${r*2} 0 a${r} ${r} 0 1 0 ${-r*2} 0Z`);
/** Hair by the names the story and the ready-made looks use. `back` goes behind the head and may sway, `front` over it. */
const hair={
  messy:{back:()=>[NAPE],front:[TOUSLED],lines:['M300 760 C326 700 380 650 452 632','M284 830 C292 790 306 762 326 742','M340 780 C360 730 400 690 452 668','M470 626 C510 616 550 622 588 640','M356 838 C358 800 370 770 388 746']},
  side:{back:()=>[NAPE],front:['M325 966 C282 946 254 900 250 840 C242 706 330 600 480 588 C612 580 684 660 676 782 C666 734 652 708 632 692 C590 712 500 718 436 686 C412 716 388 760 384 806 L384 898 '+EARSIDE],lines:['M436 686 C400 660 380 650 352 654','M444 676 C500 640 580 640 636 684','M286 826 C292 770 316 714 356 684','M460 650 C510 622 570 622 610 646']},
  elder:{back:()=>[NAPE],front:[FEATHERED],lines:['M262 848 C264 800 286 750 322 716','M284 890 C276 850 288 800 316 764','M300 700 C330 664 372 636 420 624','M330 740 C356 700 396 668 446 654','M352 800 C360 766 380 738 406 718','M322 860 C322 826 332 800 348 780','M440 606 C480 596 526 602 562 622','M470 646 C510 636 560 646 600 668','M600 618 C626 634 646 656 656 684','M340 880 C344 850 354 830 366 814']},
  crew:{back:()=>[NAPE],front:[CREW],lines:['M298 800 C312 730 356 676 412 652','M440 642 C500 628 560 632 604 656']},
  bald:{back:()=>[],front:[],lines:[]},
  cap:{back:()=>[NAPE],front:[CREW],lines:[],hat:['M258 786 C244 640 346 560 480 560 C612 560 688 640 688 728 C560 694 400 708 258 786 Z','M548 700 C636 672 752 690 812 738 C748 750 640 744 548 728 Z']},
  curly:{back:()=>curl([[330,930,54],[284,880,58],[262,810,60],[272,735,62],[312,668,62],[372,618,60],[444,592,60],[520,588,58],[592,606,56],[646,652,50],[672,712,42]]),front:curl([[352,800,46],[388,736,48],[446,696,48],[512,676,46],[576,672,44],[632,700,38]]),lines:['M286 700 q20 -40 60 -44','M400 610 q30 -20 64 -8','M530 606 q34 -10 60 16','M410 700 q20 -24 50 -20','M500 672 q28 -18 52 -2']},
  long:{back:s=>[LONG(s)],front:[LOCKS],lines:sweptLines,tails:s=>[`M290 990 C274 1060 ${n(270+s*.6)} 1110 ${n(262+s*.8)} 1150`,`M340 1010 C330 1080 ${n(330+s*.6)} 1130 ${n(326+s*.8)} 1176`]},
  bob:{back:s=>[`M300 760 C258 860 240 940 ${n(244+s*.4)} 1020 C${n(300+s*.4)} 1056 ${n(380+s*.4)} 1056 ${n(430+s*.3)} 1034 L640 1026 C${n(700+s*.3)} 1010 708 900 684 790 L620 700 L360 700 Z`],front:[LOCKS],lines:sweptLines},
  bun:{back:()=>['M214 690 a68 64 0 1 0 136 0 a68 64 0 1 0 -136 0Z',NAPE],front:[SWEPT],lines:[...sweptLines,'M236 690 q34 -44 84 -20','M242 716 q40 -30 84 -4']},
  ponytail:{back:(s,look)=>look.child?[`M300 860 C${n(214+s)} 850 ${n(196+s)} 960 ${n(236+s)} 1056 C${n(252+s)} 1000 296 960 332 930 Z`,`M668 850 C${n(752+s)} 850 ${n(768+s)} 950 ${n(728+s)} 1036 C${n(716+s)} 990 690 950 660 930 Z`,NAPE]
    :[`M300 700 C${n(180+s)} 690 ${n(150+s)} 850 ${n(196+s)} 1010 C${n(204+s)} 1040 ${n(196+s)} 1066 ${n(184+s)} 1086 C${n(262+s)} 1064 ${n(290+s*.6)} 980 316 880 Z`,NAPE],front:[SWEPT],lines:sweptLines,ties:look=>look.child?[[304,872],[668,866]]:[[280,744]]}
};
const names={fringe:'long',wavy:'long'};
// The other hairstyles are written for a round head seen from the front, radius 1; this lays them over ours.
const FIT=[204,0,0,200,468,826];
// Cuts whose sides end above the ear from the front; seen from here the hair behind the ear shows too.
const AROUND=new Set(['buzz','anime','shortcurls','swept','mushroom','curtains','messyfringe','eyefringe','afro','wavycurtains','straight','waves','lowpony','verylong','layers','sidebraid','sidepart','messyhair','spiky','slickback','undercut','receding','pixiecut','wavylong','shoulderlong','topbun','manbun','spacebuns','highpony','braids','bowl']);
const BEHIND='M325 966 C286 946 256 900 252 840 C246 740 300 660 392 640 L452 668 C412 706 388 760 384 830 L384 898 '+EARSIDE;
function hairOf(look,sway){
  const own=elder(look)&&['crew','side','messy'].includes(look.cut)?hair.elder:hair[look.cut]??hair[names[look.cut]];
  if(own)return {back:own.back(sway,look),front:own.front,lines:own.lines,tails:own.tails?.(sway)??[],hat:own.hat,ties:own.ties?.(look)??[],color:look.hair,under:look.hair,m:[1,0,0,1,0,0],w:11};
  const cut=cuts[look.cut]??cuts.quiff,c=cutColors(cut,look.hair,look.topColor),ball=([x,y,a,b])=>`M${n(x+sway/200*Math.max(0,y)-a)} ${y} a${a} ${b} 0 1 0 ${n(a*2)} 0 a${a} ${b} 0 1 0 ${n(-a*2)} 0Z`;
  return {cut,back:[...cut.back,...(cut.balls??[]).map(ball)],front:cut.front,lines:[...cut.shine,...(cut.stray??[])],tails:[],ties:[],color:c.front,under:c.back,m:FIT,w:.054,covered:cut.cloth,around:AROUND.has(look.cut)};
}
/** Hair, lit from above. The gradient is given in the units its shapes are drawn in. */
const hairFill=(c,m)=>m[0]===1?{q:[430,760,310,360,650],c:[[0,light(c,.13)],[.4,c],[1,dark(c,.5)]]}:{q:[-.2,-.35,1.55,-.5,-.85],c:[[0,light(c,.13)],[.4,c],[1,dark(c,.5)]]};
const shineOf=look=>look.old?blend(look.hair,'#ffffff',.4):blend(look.hair,'#c98a5a',.42);
function bow(c){
  const g=L(0,-46,0,46,[0,light(c,.22)],[.5,c],[1,dark(c,.35)]);
  return {m:[.86,-.5,.5,.86,300,690],g:[P('M-6 12 C-20 40 -34 62 -50 80 L-22 76 L-8 92 C0 64 4 40 6 14 Z',g,INK,9),P('M0 0 C-30 -46 -74 -50 -84 -34 C-92 -14 -90 20 -78 34 C-60 42 -26 24 0 4 Z M0 0 C30 -46 70 -48 80 -32 C88 -12 84 20 72 32 C54 40 24 22 0 4 Z',g,INK,9),P('M-18 -2 C-36 -12 -52 -14 -64 -10 M18 -2 C34 -12 48 -14 60 -10',undefined,dark(c,.45),5,.7),E(0,2,15,18,c,INK,8)]};
}
/** What the face shows now, from the gestures of the plan. */
function mood(pose){
  const g=pose.gesture,afraid=Math.max(0,(g.fear??0)-(g.surprised??0)*.9),worried=Math.max(g.worried??0,afraid),angry=g.angry??0,cry=g.cry??0,laugh=g.laugh??0;
  return {worried,angry,cry,laugh,sad:Math.min(1,Math.max((g.sad??0)-angry*.8,worried*.85,cry)),tears:cry>.3||(g.sad??0)>.8&&angry<.1&&worried<.5,wide:Math.max(g.surprised??0,afraid*.5),merry:Math.max(g.smile??0,laugh),tired:g.tired??0,up:-10*worried*(1-cry)+7*cry};
}
function brows(look,m){
  const bushy=look.old&&!look.fem,w=bushy?14:look.fem?6:look.child?10:12,c=bushy?light(look.hair,.2):look.old?blend(look.hair,INK,.35):INK,low=look.fem?14:0;
  return [-1,1].map(s=>{
    const lift=-16*m.wide-7*m.merry+m.up+low+(s<0?0:-4),xi=s<0?502:568,xo=s<0?424:636,yi=n(752+lift-20*m.sad+22*m.angry),yo=n(764+lift+15*m.sad-7*m.angry),x=(xi+xo)/2,y=(yi+yo)/2-13;
    return P(`M${xi} ${n(yi-w*.55)} Q${x} ${n(y-w)} ${xo} ${yo} Q${x} ${n(y+w*.9)} ${xi} ${n(yi+w*.55)} Z`,c,bushy?INK:c,look.fem?3:5);
  });
}
function eyes(look,pose,m){
  const t=pose.t,seed=pose.actor.seed??1,out=[],beat=Math.floor(t/1.9+seed*.37),hop=k=>{const v=Math.sin((beat+k)*127.1+seed*311.7)*43758.5;return v-Math.floor(v);};
  // Eyes wander a little, in small steps, the way eyes do.
  const gaze=(mix(hop(0),hop(1),Math.min(1,((t/1.9+seed*.37)%1)*9))-.5)*12,big=look.child?look.fem?1.06:1:look.fem?.96:.88;
  const open=(1-pose.blink)*(1-.42*m.tired)*(1-.16*m.angry)*(1+.2*m.wide);
  for(const s of [-1,1]){
    const x=n((s<0?488:606)+gaze*.5),y=n((s<0?808:801)+m.up),rx=n((s<0?20:18)*big*(1+.08*m.wide)),ry=(s<0?29:28)*big;
    if(m.laugh>.4||m.merry>.85&&pose.blink>.4)out.push(P(`M${x-25} ${y+10} Q${x} ${y-28} ${x+25} ${y+10}`,undefined,INK,9));
    else if(open<.25)out.push(P(`M${x-23} ${y+4} Q${x} ${y+19} ${x+23} ${y+3}`,undefined,INK,8));
    else{
      const h=n(ry*Math.min(1.18,open));
      out.push(E(x,y,rx,h,INK),E(x,n(y+h*.42),n(rx*.72),n(h*.46),Q(x,n(y+h*.5),rx,[0,'#8a4f2c',.85],[1,'#8a4f2c',0])),E(n(x+6+gaze*.15),n(y-h*.46),7.4*big,n(Math.min(9,h*.33)),'#ffffff'),E(n(x-7),n(y+h*.42),3.2,3.6,'#ffffff',undefined,0,.75));
      if(m.tears)out.push(E(x,n(y+h*.82),rx*.8,5,'#d9efff',undefined,0,.85));
      if(m.tired>.3||m.angry>.4){
        // A lid of skin comes down over the eye.
        const [a,b]=(m.angry>.4?s<0?[.72,.2]:[.2,.72]:[.35,.35]).map(k=>n(y-h*k));
        out.push(P(`M${x-30} ${a} L${x+30} ${b} L${x+30} ${n(y-h-12)} L${x-30} ${n(y-h-12)} Z`,light(look.skin,.04)),P(`M${x-26} ${a} L${x+26} ${b}`,undefined,INK,8));
      }
      if(look.fem&&!look.old)out.push(P(`M${n(x+s*rx*.7)} ${n(y-h*.72)} q${s*9} -3 ${s*15} -11 M${n(x+s*rx*.95)} ${n(y-h*.35)} q${s*8} 0 ${s*14} -5`,undefined,INK,5.5));
    }
    if(look.old||look.lines)out.push(P(`M${n(x+s*38)} ${y-4} l${s*13} -8 M${n(x+s*39)} ${y+8} l${s*14} 3 M${x-20} ${y+44} q20 9 40 0`,undefined,dark(look.skin,.32),4,.8));
    if(look.glasses)out.push({r:[x-45,y-38,90,80,26],f:'#dff0ff',o:.18},{r:[x-45,y-38,90,80,26],s:INK,w:7});
  }
  if(look.glasses)out.push(P('M533 800 q13 -10 28 -2 M443 804 L372 830',undefined,INK,7));
  return out;
}
function mouth(look,pose,m){
  const x=570,y=n(900+m.up*.6),t=pose.t,talk=pose.talk,out=[];
  if(m.wide>.45&&m.laugh<.4)out.push(E(x,y+10,14+3*m.wide,n(16+9*m.wide+6*Math.max(0,talk-.55)),'#6e1a22',INK,8),E(x,n(y+19+4*m.wide),9,7,'#df6a5e'));
  else if(m.laugh>.4||talk>.065||look.moustache&&m.merry>.4){
    // A closed smile would be lost under a moustache.
    const o=m.laugh>.4&&talk<.2?.85:talk<=.065?.5*m.merry:Math.min(1,talk*(.35+.8*(pose.gesture.hush||Math.pow(Math.abs(Math.sin(t*13)*Math.sin(t*5.4+.7)),.7)))),half=n(23+13*m.merry-6*m.wide+4*o),d=n(9+38*o),k=n(-9*m.merry+9*m.sad),id=`M${n(x-half)} ${n(y+k)} Q${x} ${n(y-7+k*.2)} ${n(x+half)} ${n(y+k-3)} Q${n(x+half*.92)} ${n(y+d)} ${x} ${n(y+d)} Q${n(x-half*.95)} ${n(y+d)} ${n(x-half)} ${n(y+k)} Z`;
    out.push(P(id,'#6e1a22',INK,8),{clip:id,g:[o>.3&&P(`M${n(x-half)} ${y-14} H${n(x+half)} V${n(y+5)} H${n(x-half)} Z`,'#fffaf0'),E(x,n(y+d+3),half*.7,d*.45,'#df6a5e')]},P(id,undefined,INK,8));
  }else if(m.worried>.35)out.push(P(`M${x-22} ${n(y+7)} C${x-15} ${n(y-10)} ${x+12} ${n(y-15)} ${x+22} ${n(y-4)} C${x+16} ${n(y+3)} ${x-8} ${n(y+4)} ${x-22} ${n(y+7)} Z`,'#8a3328',INK,6),P(`M${x-8} ${n(y+19)} q11 -4 21 -3`,undefined,dark(look.skin,.25),4.5,.7));
  else{
    const k=7+26*m.merry-34*Math.max(m.sad,m.angry*.65),d=`M${x-24} ${n(y-k*.3)} Q${x} ${n(y+k*1.2)} ${x+25} ${n(y-k*.35-2)}`;
    out.push(look.fem&&!look.child&&!look.old&&P(d,undefined,blend(look.skin,'#c4544a',.55),15),P(d,undefined,INK,look.fem&&!look.child?6:8));
    if(m.merry>.4)out.push(P(`M${x+28} ${n(y-k*.35-9)} q7 5 5 13`,undefined,dark(look.skin,.3),4.5,.7));
  }
  return out;
}
const tears=(pose,m)=>m.cry>.1?[-1,1].map(s=>{const f=(pose.t*.7+(s>0?.45:0))%1,x=s<0?478:616,y=n(842+f*118);return P(`M${x} ${y} c-9 15 -10 27 0 28 c10 -1 9 -13 0 -28 Z`,L(x-8,y,x+8,y+28,[0,'#f2fbff'],[1,'#8ccaf0']),'#4d86ad',3,n(Math.min(1,(1-f)*4)*m.cry));}):null;
// A short, trimmed beard on the chin and around the mouth. It stays clear of the ear and the cheeks.
const BEARD='M434 962 C460 952 482 930 494 904 C504 896 512 902 520 914 C540 888 606 890 624 914 C634 908 640 900 645 890 C658 910 656 932 646 948 Q634 970 616 982 Q596 998 570 1004 Q546 1014 512 1012 Q484 1012 462 994 Q444 980 434 962 Z',
  STRANDS='M480 946 Q486 970 494 988 M514 940 Q520 972 526 992 M566 952 Q566 974 560 992 M622 930 Q616 952 606 968',
  BUSHY='M570 868 C554 852 526 856 508 880 C502 888 494 892 486 888 C494 906 520 908 540 900 C554 894 562 888 570 886 C580 888 590 892 604 896 C622 902 642 896 648 880 C640 886 634 882 628 876 C614 854 586 852 570 868 Z';
function beard(look){
  const c=look.hair,shine=look.old?'#ffffff':blend(c,'#c98a5a',.42);
  return [P(BEARD,L(0,840,0,1014,[0,dark(c,.12)],[.35,light(c,.16)],[1,dark(c,.22)]),INK,10),P(STRANDS,undefined,shine,5,.55),P('M464 962 Q470 978 480 990 M498 930 Q504 966 510 994 M540 950 Q542 976 542 994 M594 946 Q590 968 584 982',undefined,dark(c,.4),4,.4)];
}
const nose=S=>[P('M556 846 C550 826 566 812 582 815 C602 817 610 838 600 851 C590 864 562 862 556 846 Z',{q:[580,836,34],c:[[0,light(S,.24)],[.5,S],[1,blend(S,'#a84f28',.42)]]}),P('M560 828 C548 838 550 856 564 858 M586 861 C602 861 610 846 602 832',undefined,INK,6.5)];
function moustache(look){
  const c=look.hair;
  if(!look.beard)return P('M568 868 C548 856 520 864 506 890 C530 886 552 888 568 880 C586 888 606 884 628 876 C614 856 588 856 568 868 Z',hairFill(c,[1]),INK,6);
  return [P(BUSHY,L(0,846,0,914,[0,light(c,.34)],[1,c]),INK,7),P('M554 874 Q532 872 514 892 M586 872 Q608 870 624 888',undefined,dark(c,.35),4,.5)];
}
const facing=pose=>pose.face<0?-1:1;
/** Turning narrows the head for a moment, then it looks the other way. */
const headMatrix=pose=>{const q=mix(.8,1,Math.min(1,Math.abs(pose.face)))*facing(pose);return [n(q),0,0,1,n(-487*q),-820];};
const sway=pose=>-24*pose.stride-7*Math.sin(pose.t*1.9+(pose.actor.seed??1));
/** Ruffled hair seen from behind: a round head with tufts, drawn once. */
const RUFFLED='M'+Array.from({length:44},(_,i)=>{const a=i/44*Math.PI*2,r=i%2?206:220+8*Math.sin(i*2.3);return `${n(470+r*Math.cos(a+(i%2?0:.05)))} ${n(806+r*.97*Math.sin(a+(i%2?0:.05)))}`;}).join(' L')+' Z';
/** The head in two layers: hair that hangs behind the body, and everything else. `outline` is what the edge light follows. */
function head(look,pose,behind){
  const own=shapeOf(look.head),fit=g=>own?{m:own.fit,g}:g,S=look.skin,h=hairOf(look,sway(pose)),m=mood(pose),skin=(x,y,r)=>({q:[x,y,r,x+r*.05,y-r*.2],c:[[0,light(S,.2)],[.55,S],[1,blend(S,'#a84f28',.42)]]}),fill=c=>hairFill(c,h.m),shine=h.color===look.hair?shineOf(look):light(h.color,.4),at=headMatrix(pose),hung=own?[n(at[0]*own.fit[0]),0,0,own.fit[3],n(at[0]*own.fit[4]+at[4]),n(own.fit[5]+at[5])]:at,face=own?.face??FACE,jaw=own?.jaw??JAW;
  const hairs=(list,c)=>({m:h.m,g:list.map(d=>P(d,fill(c),INK,h.w))}),lines=(list,o=.6)=>({m:h.m,g:list.map(d=>P(d,undefined,shine,h.m[0]===1?5:.026,o))}),shade=(x,y,r,c,a)=>E(x,y,r,r,Q(x,y,r,[0,c,a],[1,c,0]));
  const skull=own?P(own.skull,skin(478,808,230),INK,11):E(478,808,190,184,skin(478,808,230),INK,11),hairEdge=h.m[0]===1?[...h.back,...h.front,...(h.hat??[])]:[],outline=own?[{m:at,w:14,d:[jaw]},{m:hung,w:14,d:hairEdge}]:[{m:at,w:14,d:[jaw,...hairEdge]}];
  if(h.around)outline.push({m:hung,w:14,d:[NAPE,BEHIND]});
  if(h.m[0]!==1){const [a,,,b,x,y]=h.m,[q,,,s,ox,oy]=hung;outline.push({m:[n(a*q),0,0,n(b*s),n(x*q+ox),n(y*s+oy)],w:.07,d:[...h.back,...h.front]});}
  if(look.cut==='bald')outline.push({m:at,w:14,d:[own?.skull??'M288 808 a190 184 0 1 0 380 0 a190 184 0 1 0 -380 0Z']});
  const ties=h.ties.map(([x,y])=>E(x,y,17,21,TIE,INK,7)),hat=h.hat&&h.hat.map((d,i)=>{const c=look.topColor??TIE;return P(d,i?dark(c,.22):L(270,560,680,760,[0,light(c,.22)],[.5,c],[1,dark(c,.35)]),INK,10);});
  if(behind){
    const dome=!['bald','mohawk','mohican'].includes(look.cut),ruffled=dome&&(h.front[0]===FEATHERED||h.front[0]===TOUSLED);
    if(ruffled)outline.splice(0,own?2:1,{m:hung,w:14,d:[...h.back,RUFFLED]});
    return {back:[],outline,front:{m:at,g:[skull,fit([E(300,900,34,42,S,INK,10),hairs(h.back,h.under),ruffled?P(RUFFLED,hairFill(look.hair,[1]),INK,11):dome&&E(470,806,206,206,hairFill(h.cut?.cloth||h.cut?.hat==='cloth'?h.color:look.hair,[1]),INK,11),dome&&P('M330 700 C360 650 420 624 480 624 M310 790 C320 750 340 716 366 694 M610 690 C640 720 656 760 658 800',undefined,shine,5,.6),h.cut&&hairs(h.front.filter(()=>!!h.cut.hat),h.color),hat,ties])]}};
  }
  return {outline,
    back:[{m:at,g:[!h.covered&&skull,fit([own&&h.m[0]===1&&h.front.length>0&&P('M288 808 a190 184 0 0 1 380 0 Z',hairFill(look.hair,[1])),hairs(h.back,h.under),h.around&&P(NAPE,hairFill(look.hair,[1]),INK,11),lines(h.tails,.5)])]}],
    front:{m:at,g:[P(face,skin(540,840,215)),P(jaw,undefined,INK,11),
      // Shade under the hair and along the jaw, then warm cheeks.
      {clip:face,g:[shade(540,1070,200,'#a04c2a',.5),look.cut!=='bald'&&shade(490,650,170,'#7a3a22',.5),shade(452,n(880+m.up*.5),44,'#ea6f45',(look.child?.34:.18)+.1*m.merry),shade(632,n(880+m.up*.5),44,'#ea6f45',(look.child?.3:.15)+.1*m.merry)]},
      (list=>own?{m:own.look,g:list}:list)([look.old&&P(elder(look)?'M480 718 q58 -14 126 0 M498 694 q46 -10 94 0 M506 846 q-18 8 -24 26 M640 838 q10 6 12 16 M462 846 q14 10 32 8 M452 858 q14 9 26 8':'M486 708 q50 -12 104 0 M500 684 q40 -9 78 0 M520 872 q-12 16 -10 34',undefined,dark(S,elder(look)?.36:.28),4.5,.7),look.cut==='bald'&&P('M352 700 C380 664 420 646 460 644',undefined,'#ffffff',14,.45),
      look.beard&&beard(look),eyes(look,pose,m),(look.beard||look.moustache)&&moustache(look),elder(look)?nose(S):!look.child&&P('M566 838 C570 854 590 854 594 836',undefined,dark(S,.45),5.5,.85),mouth(look,pose,m),tears(pose,m),look.mole&&E(478,896,5,5,'#4a2a20')]),
      fit([!h.covered&&[E(345,918,39,46,skin(345,918,50),INK,11,1,-.15),P('M328 902 C336 886 362 890 366 910 M340 930 C348 916 360 920 358 934',undefined,dark(S,.3),5),look.fem&&E(338,966,8,8,'#ffe08a',INK,4)],
      h.around&&P(BEHIND,hairFill(look.hair,[1]),INK,11),
      hairs(h.front,h.color),lines(h.lines),h.cut?.band&&{m:h.m,g:[P(h.cut.band,undefined,INK,.2),P(h.cut.band,undefined,look.topColor??TIE,.12)]},h.cut?.bloom&&{m:h.m,g:petals(h.cut.bloom).map(([x,y,r,c])=>E(n(x),n(y),r,r,c,INK,.035))},
      hat,ties]),(own?{m:own.look,g:brows(look,m)}:brows(look,m)),look.fem&&look.child&&['long','bob','fringe','wavy'].includes(look.cut)&&fit([bow(TIE)])]}};
}

// ---- clothes: the shoulders are at y -.8 and the hips at 0
const NECK='C.12 -.72 -.1 -.72 -.15 -.86 Z';
const TOP=(b,fem)=>fem?`M-.15 -.86 C-.3 -.85 -.35 -.8 -.37 -.6 C-.38 -.42 -.33 -.3 -.33 -.2 C-.34 -.05 -.42 .05 ${n(-.44-.1*b)} ${b} Q0 ${n(b+.1)} ${n(.42+.1*b)} ${n(b-.01)} C.4 .05 .34 -.05 .33 -.2 C.33 -.3 .38 -.42 .37 -.6 C.35 -.8 .3 -.85 .17 -.86 ${NECK}`
  :`M-.15 -.86 C-.3 -.85 -.36 -.8 -.39 -.6 C-.43 -.3 -.46 0 ${n(-.47-.2*b)} ${b} Q0 ${n(b+.1)} ${n(.44+.2*b)} ${n(b-.01)} C.44 0 .42 -.3 .38 -.6 C.36 -.8 .3 -.85 .17 -.86 ${NECK}`;
const DRESS=(s,b,w=.4+b*.9>1?1:.4+b*.9)=>`M-.16 -.86 C-.3 -.85 -.34 -.8 -.36 -.6 C-.37 -.4 -.36 -.25 -.34 -.16 C-.42 .06 ${n(-.58*w+s)} ${n(b*.45)} ${n(-.66*w+s)} ${n(b-.04)} Q${n(-.44+s)} ${n(b+.07)} ${n(-.22+s)} ${n(b+.02)} Q${n(s)} ${n(b+.1)} ${n(.22+s)} ${n(b+.02)} Q${n(.44+s)} ${n(b+.07)} ${n(.64*w+s)} ${n(b-.05)} C${n(.56*w+s)} ${n(b*.45)} .42 .06 .34 -.16 C.36 -.25 .38 -.4 .37 -.6 C.35 -.8 .3 -.85 .18 -.86 Q0 -.74 -.16 -.86 Z`;
const SKIRT=(s,b,w=.4+b*.9>1?1:.4+b*.9)=>`M-.38 -.12 L.38 -.12 C.44 .1 ${n(.54*w+s)} ${n(b*.45)} ${n(.58*w+s)} ${n(b-.04)} Q${n(.3+s)} ${n(b+.08)} ${n(s)} ${n(b+.03)} Q${n(-.3+s)} ${n(b+.08)} ${n(-.6*w+s)} ${n(b-.03)} C${n(-.55*w+s)} ${n(b*.45)} -.44 .1 -.38 -.12 Z`;
const COLLAR='M-.18 -.87 C-.27 -.8 -.29 -.68 -.22 -.62 C-.13 -.57 -.02 -.64 .01 -.72 C.05 -.64 .16 -.57 .24 -.62 C.31 -.68 .29 -.8 .2 -.87 C.14 -.76 -.12 -.76 -.18 -.87 Z',LAPELS='M-.2 -.89 L-.02 -.52 L-.28 -.62 Z M.22 -.89 L.03 -.52 L.3 -.62 Z';
const across=c=>L(-.5,0,.5,0,[0,light(c,.2)],[.35,c],[1,dark(c,.42)]);
/** A swaying skirt, for a dress or on its own, is shorter on somebody sitting. */
const hem=(look,sitting)=>mix(look.child?.6:.66,.12,sitting);
function skirt(look,s,sitting){const c=look.lowerColor,b=hem(look,sitting),d=SKIRT(s,b);return {d,items:[P(d,across(c),INK,O*1.05),P(`M-.18 -.05 C-.22 .15 ${n(-.26+s)} .35 ${n(-.28+s)} ${n(b)} M.1 -.05 C.14 .15 ${n(.16+s)} .35 ${n(.18+s)} ${n(b)}`,undefined,dark(c,.4),.03,.5)]};}
function torso(look,s,sitting,behind,turn=0){
  const c=look.topColor,full=look.lower==='dress',coat=look.top==='coat',grown=look.fem&&!look.child,b=mix(coat?.46:look.lower==='skirt'?.06:.26,0,sitting),d=full?DRESS(s,hem(look,sitting)):TOP(b,grown),pat=look.pattern&&cloth[look.pattern]?.(c),line=INK,fold=dark(c,.5);
  const items=[P(d,full?L(-.55,0,.55,0,[0,light(c,.28)],[.35,c],[1,dark(c,.36)]):across(c),INK,O*1.05),pat&&P(d,pat),pat&&P(d,L(-.5,0,.5,0,[0,'#ffffff',.1],[.4,'#ffffff',0],[1,'#1a0a1c',.32])),look.print&&!behind&&{clip:d,g:look.print.map(p=>printed(p,.42,full?.1:.26))},
    {clip:d,g:full?[P(`M-.18 -.1 C-.24 .1 ${n(-.3+s)} .3 ${n(-.32+s)} .7 M0 -.1 C0 .15 ${n(.02+s)} .35 ${n(.02+s)} .74 M.18 -.1 C.24 .1 ${n(.32+s)} .3 ${n(.36+s)} .7`,undefined,fold,.03,.45),P(`M.2 -.2 C.3 .1 ${n(.34+s)} .3 ${n(.3+s)} .8 L.9 .8 L.6 -.5 Z`,fold,undefined,0,.26)]
      :[P('M.12 -.1 C.2 .05 .22 .2 .2 .6 L.7 .6 L.6 -.4 C.4 -.3 .2 -.2 .12 -.1 Z',fold,undefined,0,.36),P('M-.3 -.05 C-.33 .1 -.36 .2 -.39 .4 M-.12 .02 C-.13 .14 -.15 .22 -.17 .5 M.1 -.02 C.12 .1 .12 .2 .1 .5',undefined,fold,.03,.5),P('M-.37 -.1 C-.4 .05 -.42 .15 -.45 .24',undefined,light(c,.35),.022,.6)]}];
  const buttons=(from,to,k)=>Array.from({length:k},(_,i)=>E(n(.03+.12*turn),n(from+(to-from)*i/(k-1)),.026,.026,'#fff8ea',line,.014)),band='M-.35 -.17 Q0 -.09 .35 -.17';
  if(full)items.push(P(band,undefined,INK,.115),P(band,undefined,look.child?TIE:dark(c,.28),.055));
  if(behind)return {d,items};
  if(full)items.push(look.child?P(COLLAR,L(0,-.87,0,-.58,[0,'#fffdf4'],[1,'#e3cfae']),INK,O*.9):[P('M-.17 -.86 C-.12 -.6 .14 -.6 .19 -.86 C.13 -.72 -.11 -.72 -.17 -.86 Z',light(c,.32),INK,O*.8),buttons(-.52,-.26,3)]);
  else if(coat)items.push(!look.print&&P(`M-.15 -.86 L-.07 ${n(b+.06)} L.14 ${n(b+.06)} L.17 -.86 C.12 -.72 -.1 -.72 -.15 -.86 Z`,'#f4ead6',INK,O*.8),P('M-.2 -.89 L-.06 -.3 L-.3 -.56 Z M.22 -.89 L.11 -.3 L.32 -.56 Z',light(c,.14),INK,O*.9));
  else if(look.top==='blouse')items.push(elder(look)&&!look.print&&!look.pattern&&P(`M-.21 -.56 V${n(b)} M-.17 -.56 V${n(b+.02)} M-.13 -.54 V${n(b+.03)} M.17 -.54 V${n(b+.03)} M.21 -.56 V${n(b+.02)} M.25 -.56 V${n(b)}`,undefined,dark(c,.24),.013,.8),P('M-.15 -.86 L.01 -.6 L.17 -.86 Q0 -.76 -.15 -.86 Z',dark(look.skin,.12)),P(LAPELS,light(c,.2),INK,O*.85),!look.print&&P(`M.03 -.52 Q${n(.03+.12*turn)} -.44 ${n(.03+.12*turn)} -.36 V${n(b+.05)}`,undefined,line,.02),!look.print&&buttons(-.42,b-.08,4));
  else items.push(P('M-.17 -.85 C-.12 -.66 .14 -.66 .19 -.85',undefined,INK,.105),P('M-.17 -.85 C-.12 -.66 .14 -.66 .19 -.85',undefined,dark(c,.3),.062));
  return {d,items};
}
/** One arm with its hand and sleeve. The sleeve is open at the shoulder, so it grows out of the top. */
function arm(a,side,look,pose,turned){
  const S=look.skin,c=look.topColor,g=pose.gesture,[s,e,h]=[a.shoulder,a.elbow,a.hand].map(flip),raised=a.hand[1]>a.shoulder[1]+.05,way=k=>side===(pose.directions[k]??facing(pose));
    const kind=pose.worldContact?.[side<0?'left':'right']?.grip&&pose.worldContact[side<0?'left':'right'].weight>.5?'grip':g.wave>.3&&way('wave')?'open':g.point>.3&&way('point')?'point':g.surprised>.5||g.shrug>.4||pose.acting?.[side<0?'left':'right'].weight>.5?'open':'rest',hd=hand(e,h,kind,raised?side:-side);
  const len=look.long?.8:look.fem?.52:.72,end=at(s,e,len),w1=.12,w2=look.long?.1:.172,l=Math.hypot(end[0]-s[0],end[1]-s[1])||1,cx=(end[0]-s[0])/l,cy=(end[1]-s[1])/l,q=(t,o,k=0)=>{const m=at(s,end,t);return `${n(m[0]+cy*side*o+cx*k)} ${n(m[1]-cx*side*o+cy*k)}`;};
  // Somebody walking is seen from the side: the whole shoulder shows, round, with its seam on the body.
  if(turned){
    const w=look.fem?.15:.18,cap=`M${q(1,w2)} L${q(.1,w)} C${q(0,w,-.2)} ${q(0,-w,-.2)} ${q(.1,-w)} L${q(1,-w2)} Q${q(1,0,.05)} ${q(1,w2)} Z`,pat=look.pattern&&cloth[look.pattern]?.(c),skin=[tube(at(s,e,.3),e,h,.135),...hd.parts],sleeve=look.long&&tube(at(s,e,.3),e,at(e,h,.8),.2),fill=L(n(s[0]-.2),n(s[1]-.1),n(s[0]+.24),n(s[1]+.3),[0,light(c,.2)],[.6,c],[1,dark(c,.14)]);
    return {raised,outline:skin.map(p=>({d:p.d,w:p.w+.13})),items:[union(skin,S),hd.lines.map(d=>P(d,undefined,INK,.018)),sleeve&&[P(sleeve.d,undefined,INK,sleeve.w+O*2),P(sleeve.d,undefined,c,sleeve.w),pat&&P(sleeve.d,undefined,pat,sleeve.w)],
      P(cap,fill,look.long?undefined:INK,O*1.05),look.long&&P(`M${q(.7,w)} L${q(.1,w)} C${q(0,w,-.2)} ${q(0,-w,-.2)} ${q(.1,-w)} L${q(.7,-w)}`,undefined,INK,O),pat&&P(cap,pat),look.fem&&look.child&&!look.long&&P(`M${q(.94,w2-.035)} Q${q(.94,0,.05)} ${q(.94,.035-w2)}`,undefined,'#fbf0da',.045)]};
  }
  const top=`${n(s[0]-side*.07)} ${n(s[1]-.05)}`,outer=`M${top} Q${q(0,w1,-.035)} ${q(.4,mix(w1,w2,.45))}`,edge=outer+` L${q(1,w2)} Q${q(1,0,.05)} ${q(1,-w2)} L${q(.5,-mix(w1,w2,.4))}`;
  const fill=L(n(s[0]-.2),n(s[1]),n(s[0]+.24),n(s[1]+.12),...(side<0?[[0,light(c,.2)],[.6,c],[1,c]]:[[0,c],[.35,c],[1,dark(c,.36)]])),pat=look.pattern&&cloth[look.pattern]?.(c),skin=[tube(at(s,e,.3),e,h,.135),...hd.parts],sleeve=look.long&&tube(at(s,e,.42),e,at(e,h,.8),.2);
  return {raised,outline:[...skin.map(p=>({d:p.d,w:p.w+.13})),{d:edge,w:.09}],items:[union(skin,S),hd.lines.map(d=>P(d,undefined,INK,.018)),
    sleeve&&[P(sleeve.d,undefined,INK,sleeve.w+O*2),P(sleeve.d,undefined,side<0?c:dark(c,.14),sleeve.w),pat&&P(sleeve.d,undefined,pat,sleeve.w)],P(edge+` L${q(0,-w1*.7)} Z`,fill),pat&&P(edge+` L${q(0,-w1*.7)} Z`,pat),P(look.long?outer:edge,undefined,INK,O*1.05),
    look.fem&&look.child&&!look.long&&P(`M${q(.94,w2-.035)} Q${q(.94,0,.05)} ${q(.94,.035-w2)}`,undefined,'#fbf0da',.045)]};
}
/** One leg with whatever is worn on it, down to the shoe. */
function leg(hip,knee,ank,p,look,d,depth=0,behind=false){
  const S=look.skin,[h,k,a]=[hip,knee,[ank[0],ank[1]+.02]].map(flip),c=Math.cos(p.rotation),s=-Math.sin(p.rotation),f=(x,y)=>`${n(p.x+x*d*c-y*s)} ${n(-p.y+x*d*s+y*c)}`,bare=look.lower!=='trousers',sandal=look.child&&!look.fem&&bare,lc=look.lowerColor;
  const skin=tube(h,k,a,look.child?.155:.165),m=[n(c*d),n(s*d),n(-s),n(c),n(p.x),n(-p.y)],trousers=tube(h,k,[a[0],a[1]-.02],look.fem?.24:.27),shorts=look.lower==='shorts'&&cuff(h,at(h,k,.98),.2,.215);
  // A wide strap over a bare foot, with the toes out in front.
  const slippers=look.slippers&&!look.fem&&!look.child&&{m,g:[P('M-.17 .115 H.35',undefined,INK,.13),P('M-.17 .105 H.35',undefined,dark(look.shoe,.18),.06),P('M-.14 .08 C-.17 -.04 -.1 -.09 -.02 -.06 C.08 -.03 .2 0 .3 .02 C.36 .035 .36 .08 .33 .08 Z',S,INK,O*.8),P('M.24 .02 L.23 .07 M.285 .03 L.28 .075',undefined,INK,.014),P('M-.01 .085 C.0 -.0 .03 -.06 .07 -.075 C.14 -.07 .21 -.03 .24 .0 L.21 .085 Z',look.shoe,INK,O*.85)]};
  const shoe=depth>.65?{m:[1,0,0,1,p.x,-p.y],g:[
    P(behind?'M-.105 .105 L-.11 -.02 Q0 -.105 .11 -.02 L.105 .105 Q0 .15 -.105 .105 Z':
      'M-.12 .105 Q-.15 -.015 -.08 -.06 Q0 -.105 .08 -.06 Q.15 -.015 .12 .105 Q0 .15 -.12 .105 Z',
      L(0,-.08,0,.14,[0,light(look.shoe,.25)],[1,dark(look.shoe,.2)]),INK,O*.95),
    P('M-.105 .09 Q0 .12 .105 .09',undefined,dark(look.shoe,.35),.025)
  ]}:slippers||(sandal?{m,g:[P('M-.16 .115 H.33',undefined,INK,.115),P('M-.15 .11 H.32',undefined,look.shoe,.045),P('M.02 .07 C.06 -.03 .13 -.05 .2 .0 L.24 .07',undefined,INK,.075),P('M.02 .07 C.06 -.03 .13 -.05 .2 .0 L.24 .07',undefined,look.shoe,.035)]}
    :{m,g:[P('M-.13 .1 C-.16 -.02 -.1 -.06 -.02 -.03 C.06 .02 .12 -.02 .2 -.01 C.31 .01 .36 .07 .34 .14 L-.13 .14 Z',L(0,-.05,0,.14,[0,light(look.shoe,.25)],[1,dark(look.shoe,.2)]),INK,O*.95),look.fem&&P('M.04 -.07 C.09 -.03 .11 .02 .1 .06',undefined,INK,.045)]});
  const sock=look.fem&&look.child&&bare&&union([{d:`M${n(mix(a[0],k[0],.2))} ${n(mix(a[1],k[1],.2))} L${f(0,.02)}`,w:.17}],'#fbf3e2');
  return {outline:[{d:(bare?skin:trousers).d,w:(bare?skin:trousers).w+.13}],
    items:[bare?union(sandal?[skin,{d:`M${f(-.03,.03)} L${f(.2,.04)}`,w:.12}]:[skin],S):null,sock,bare&&shoe,!bare&&[shoe,P(trousers.d,undefined,INK,trousers.w+O*2)]],
    cloth:shorts?[P(shorts,INK,INK,O*2)]:[],over:shorts?P(shorts,L(-.4,0,.4,0,[0,light(lc,.16)],[.45,lc],[1,dark(lc,.4)])):!bare&&P(trousers.d,undefined,L(-.45,0,.45,0,[0,light(lc,.14)],[.45,lc],[1,dark(lc,.36)]),trousers.w)};
}
/** The part of a skirt or dress that lies over the thighs of somebody sitting, down past the knees. */
function lapOf(look,hip,knee,d,sitting){
  if(!['skirt','dress'].includes(look.lower)||sitting<.1)return null;
  const c=look.lowerColor,p=(x,y)=>`${n(d*mix(Math.max(-.36,Math.min(.36,x)),x,sitting))} ${n(-mix(hip-.12,y,sitting))}`,print=look.pattern&&cloth[look.pattern]?.(c);
  const shape=`M${p(-.36,hip+.12)} L${p(.36,hip+.12)} Q${p(.7,knee+.22)} ${p(.8,knee+.06)} L${p(.83,knee-.2)} Q${p(.64,knee-.27)} ${p(.44,knee-.22)} Q${p(.24,knee-.28)} ${p(-.04,knee-.2)} Q${p(-.36,knee-.04)} ${p(-.38,hip-.06)} Z`;
  return [P(shape,L(-.5*d,0,.75*d,0,[0,light(c,.12)],[.5,c],[1,dark(c,.28)]),INK,O*1.05),print&&P(shape,print),P(`M${p(.1,hip-.02)} Q${p(.3,knee+.06)} ${p(.3,knee-.2)} M${p(-.12,hip-.08)} Q${p(-.02,knee)} ${p(-.02,knee-.18)}`,undefined,dark(c,.45),.028,.5)];
}
export function CinematicPerson({poseState,look:given,z=.8}){
  const pose=rigPose(poseState),{x,scale,left,right,hipL,hipR,ankL,ankR,kneeL,kneeR,p1,p2,head:at_,bodyS,torsoX,hipY,nod,stride,sitting,actor}=pose,look={...given,topColor:given.topColor??pose.shirt},behind=actor.view==='back',d=facing(pose),S=look.skin,B=poseState.body??cinemaBody(look),shown={...pose,actor,acting:poseState.acting,worldContact:poseState.worldContact};
  const depth=actor.walkDepth??0,profile=stride*(1-depth);
  const legs=[leg(hipL,kneeL,ankL,p1,look,d,depth,behind),leg(hipR,kneeR,ankR,p2,look,d,depth,behind)],turned=profile>.35,arms=[arm(left,-1,look,shown,turned&&d>0),arm(right,1,look,shown,turned&&d<0)],[near,far]=d>0?arms:[arms[1],arms[0]],h=head(look,shown,behind);
  const flow=n((-.05*profile+.018*Math.sin(pose.t*2.1))*d+.05*Math.sin(pose.gait)*stride),sy=(B.shoulder-B.hip)/.8,m=[n(d*(1-.14*profile)*look.build*(look.child?1:look.fem?1.06:1.2)),0,0,n(sy),0,0],top=torso(look,flow*d,sitting,behind,profile),low=look.lower==='skirt'&&skirt(look,flow*d,sitting);
  const neck=`M${n(-.085+.02*d)} ${n(-.62*sy)} V${n(-.86*sy-.22)} H${n(.085+.02*d)} V${n(-.62*sy)} Z`,trunk={position:[torsoX,hipY],rotation:[0,0,bodyS]},crown={position:[at_[0]+.02*d,at_[1]],rotation:[0,0,nod*.8+bodyS]},size=headSize(look);
  const inTrunk=(items,z)=>jsx('group',{...trunk,position:[...trunk.position,z]},art(items,0)),inHead=(items,z)=>jsx('group',{...crown,position:[...crown.position,z]},art(items,0,{scale:size}));
  // The light's offset is given in the size of the body, so the head's own units are scaled to it.
  const lit=[[-.024,-.014,'#ffab4a',.8],[.018,-.01,'#6fa8f2',.55]].map(([a,b,c,o])=>({m:[1,0,0,1,a/size,b/size],o,g:h.outline.map(s=>({m:s.m,g:s.d.map(p=>P(p,undefined,c,s.w))}))}));
  return jsx('group',{position:[x,0,z],scale},
    !(poseState.seat&&sitting>.3)&&art([{e:[0,-.02,.72*look.build,.1],f:{q:[0,-.02,.72],c:[[0,'#1a0a10',.5],[1,'#1a0a10',0]]}}],-.02),
    art(rim([...legs,...arms].flatMap(p=>p.outline)),-.015),inTrunk(rim([{m,w:.09,d:[top.d,...(low?[low.d]:[])]}]),-.015),inHead(lit,-.015),
    h.back.length>0&&inHead(h.back,0),
    art([legs.map(l=>l.items),legs.map(l=>l.cloth),legs.map(l=>l.over),lapOf(look,hipY,(kneeL[1]+kneeR[1])/2,d,sitting)],.01,{part:'legs'}),
    inTrunk([P(neck,L(0,-1.02*sy,0,-.72*sy,[0,blend(S,'#8a3d1e',.55)],[1,S]),INK,O*2),P(neck,L(0,-1.02*sy,0,-.72*sy,[0,blend(S,'#8a3d1e',.55)],[1,S])),{m,g:[low&&low.items,top.items]}],.02),
    // Hands that take something off the table reach over it.
    // Somebody walking is seen from the side, so the far arm swings behind the body.
    [far,near].map((a,i)=>art(a.items,behind||!i&&stride>.35&&!a.raised&&!(poseState.reach?.weight>.3)?.015:poseState.reach?.weight>.3&&poseState.reach.y<1.75||poseState.counter?1:(a.raised?.08:.03)+i*.005,{part:'arms'})),
    inHead([h.front],.07));
}

/** The bodies of the rig: every measure is given once and used by all four views, so heights and limb lengths cannot differ between them.
 * Heights are above the ground, in pixels of the owner's family picture. A part is drawn hanging from its joint; angles are clockwise in degrees. */
import {light,dark,blend} from '../paint.mjs';
import {BOLD,INK,W,P,E,L,n,map,mix,form,fold,crease,limb} from './shapes.mjs';
import {HEADS,headParts} from './heads.mjs';
import {wigParts} from './wigs.mjs';
import {people} from './people.mjs';

export const VIEWS=['front','left','back','right'];
const SKIN='#f29f54',SHOE='#5a3826';
/** The three people as the owner approved them. Somebody in a story is one of them in other clothes and colours: `garment` is shirt, slit, round, coat or dress, `sleeve` rolled, short or long,
 * `lower` trousers, shorts or skirt. `bare` and `pants` are the half widths of the knee and the ankle for legs dressed the other way. */
export const FAMILY={
  father:{who:'father',garment:'shirt',sleeve:'rolled',lower:'trousers',crown:1075.8,chin:875,neckTop:895,neck:842,shoulder:788,waist:512,hip:470,knee:255,ankle:60,
    x:{shoulder:126,hip:61},armhole:.56,arm:[172,140],spread:[10.5,3],r:{shoulder:35,elbow:29,wrist:18.9,hip:60,knee:52,ankle:26},bare:[38,26],pants:[52,52],hand:.9,foot:1,cuffed:[98,48,36],top:'#7d7f8c',low:'#4a3020',cuff:'#aba199',skin:SKIN,shoe:SHOE},
  mother:{who:'mother',garment:'slit',sleeve:'short',lower:'skirt',crown:1005,chin:810,neckTop:828,neck:786,shoulder:728,waist:545,hip:490,knee:270,ankle:51,
    x:{shoulder:74,hip:45},arm:[148,122],spread:[11,1],r:{shoulder:27,elbow:20.5,wrist:14.7,hip:45,knee:31,ankle:22},bare:[31,22],pants:[38,36],hand:.7,foot:.85,cuffed:[82,35.5,27],top:'#7f7d3c',low:'#7a3f2a',skin:SKIN,shoe:SHOE},
  child:{who:'child',garment:'round',sleeve:'short',lower:'shorts',crown:838.8,chin:642,neckTop:657,neck:624,shoulder:575,waist:392,hip:340,knee:205,ankle:48,
    x:{shoulder:61,hip:43},arm:[105,114],spread:[13,3],r:{shoulder:25.5,elbow:20,wrist:14.3,hip:43,knee:29,ankle:21},bare:[29,21],pants:[36,35],hand:.68,foot:.8,cuffed:[74,33,25.5],top:'#ab2a24',low:'#c79a5c',skin:SKIN,shoe:SHOE},
  ...Object.fromEntries(Object.entries(people).map(([id,p])=>[id,p.body]))
};
/** Where a height of the family's own clothes lies on the body of one of the other people, and how much wider that body is there. */
function fitAt(p,v,side){
  let i=0;const q=p.fit;while(i<q.length-2&&v<q[i+1][0])i++;
  const [a,b]=[q[i],q[i+1]],t=(a[0]-v)/(a[0]-b[0]),c=Math.max(0,Math.min(1,t)),k=side?3:2;return [mix(a[1],b[1],t),mix(a[k],b[k],c),side?mix(a[4]??0,b[4]??0,c):0];
}
/** Moves every place of a drawing and leaves its lines as thick as they are. */
function bend(i,f){
  if(!i||typeof i!=='object')return i;if(Array.isArray(i))return i.map(q=>bend(q,f));
  const here=(x,y)=>{const [u,v]=f(x,y);return [f(x+1,y)[0]-u,f(x,y+1)[1]-v];},paint=c=>c?.l?{...c,l:[...f(c.l[0],c.l[1]),...f(c.l[2],c.l[3])]}:c;
  // A print is only put in its place and made as wide as the cloth.
  if(i.m&&(i.m[0]!==1||i.m[3]!==1)){const [a,b,c,d,x,y]=i.m,[u,v]=here(x,y);return {...i,m:[a*u,b,c,d*v,...f(x,y)]};}
  const o={...i,f:paint(i.f)};if(i.g)o.g=bend(i.g,f);if(i.clip)o.clip=map(i.clip,f);if(i.d)o.d=map(i.d,f);
  if(i.e){const [x,y,a,b,r]=i.e,[u,v]=here(x,y);o.e=[...f(x,y).map(n),n(a*u),n(b*v),r];}
  return o;
}
/** The way back: a place on the body of `p`, given as a height, in the measures of the clothes that are fitted to it. */
const heightOf=(p,y)=>{let lo=200,hi=1200;for(let i=0;i<40;i++){const m=(lo+hi)/2;if(fitAt(p,m)[0]<y)lo=m;else hi=m;}return lo;};
/** Draws something for the one of the family whose clothes `p` wears, and fits it to the body of `p`. */
function fitTo(p,view,draw,joint){
  const b=FAMILY[p.who],own=people[p.id].body,side=view==='left'||view==='right',as={...p,...Object.fromEntries(['chin','neckTop','neck','shoulder','waist','hip','knee','ankle','x','arm'].map(k=>[k,b[k]])),r:Object.fromEntries(Object.keys(b.r).map(k=>[k,b.r[k]*p.r[k]/own.r[k]])),fit:undefined,fit_:p.fit,
    // What is drawn for this body alone, forward or to the right and up from the ground, in the shirt's own measures.
    own:d=>map(d,(X,h)=>{const v=heightOf(p,h),[,k,o]=fitAt(p,v,side);return [(X+o)/k,v];}),
    // The shoulders are not stretched with the shirt: their line is made for this body and carried back into the shirt's own measures.
    shoulders:(X,H)=>{const [v,k]=fitAt(p,H),back=(x,y)=>{const m=heightOf(p,y);return [x/fitAt(p,m)[1],m];},s=p.x.shoulder,r=p.r.shoulder,h=p.shoulder;return map(`${slope(X*k,v,s,h,r).replace(' C ',' ')} ${s+r} ${h-r*.6}`,back).split(' ');}};
  return bend(draw(as,view),(x,y)=>{const [v,k,back]=fitAt(p,b[joint]-y,side);return [x*k+(view==='left'?back:-back),p[joint]-v];});
}
/** A path given with heights above the ground, laid around the joint at `x`,`h`. `f` turns it round for the other side. */
const about=(x,h,f=1)=>d=>map(d,(u,v)=>[f*u-x,h-v]);
/** Both halves of something symmetrical: the right half as points of curves from top to bottom, mirrored for the left. */
const both=(q,{neck,rest})=>{const pts=q.split(/\s*C\s*/).map(s=>s.trim().split(/\s+/).map(Number)),[start,...curves]=pts,m=v=>-v;let left='',at=start;const back=[];for(const c of curves){back.unshift([c[2],c[3],c[0],c[1],at[0],at[1]]);at=[c[4],c[5]];}
  left=back.map(c=>` C${m(c[0])} ${c[1]} ${m(c[2])} ${c[3]} ${m(c[4])} ${c[5]}`).join('');return {d:`M${start.join(' ')}`+curves.map(c=>` C${c.join(' ')}`).join('')+` ${rest(at)}`+left+` ${neck} Z`,edge:`M${start.join(' ')}`+curves.map(c=>` C${c.join(' ')}`).join('')+` ${rest(at)}`+left+(neck?` ${neck}`:'')};};

/** The line of a shoulder: straight from the neck to where it touches the ball of the arm, then round the ball to its outer side. */
function slope(x,y,s,h,r){const a=Math.atan2(y-h,x-s)-Math.acos(r/Math.hypot(x-s,y-h)),k=4/3*Math.tan(a/4)*r,u=s+r*Math.cos(a),v=h+r*Math.sin(a);return [mix(x,u,.33),mix(y,v,.33)+2,mix(x,u,.66),mix(y,v,.66)+2,u,v].map(n).join(' ')+' C '+[u+k*Math.sin(a),v-k*Math.cos(a),s+r,h+k,s+r,h].map(n).join(' ');}
/** The top of the apron over the shirt `d`, and its ties behind. The collar lies over it. */
const bib=(p,view,A,d)=>{
  const c=p.apron,q=s=>A(p.own(s)),cloth=(s,o={})=>form(q(s),c,{ink:4.4,soft:.2,size:40,...o}),both=s=>[cloth(s),cloth(map(s,(x,y)=>[-x,y]))],on=g=>[{clip:d,g},P(d,undefined,INK,W)];
  if(view==='front')return on([cloth('M-66 712 L-46 712 L-48 628 L48 628 L46 712 L66 712 C66 680 65 640 68 612 C76 590 94 560 92 511 L98 440 L-98 440 L-92 511 C-94 560 -76 590 -68 612 C-65 640 -66 680 -66 712 Z',{folds:[crease(q('M-56 614 Q0 604 56 614'),c,1.9,.6),fold(c,...q('M-92 556 L-20 530').slice(1).split(/ L| /).map(Number),12,.22)]})]);
  if(view==='back')return [on([both('M-66 716 L-44 716 L-44 500 L-66 500 Z'),cloth('M-180 512 Q0 501 180 512 L180 482 Q0 471 -180 482 Z')]),both('M-11 484 C-15 440 -26 390 -42 338 L-17 335 C-8 380 -4 440 -1 480 Z'),both('M-7 495 C-28 512 -50 482 -57 454 C-56 434 -28 438 -17 455 C-9 470 -5 482 -7 495 Z'),cloth('M-11 503 Q0 508 11 503 L12 475 Q0 470 -12 475 Z')];
  return [cloth('M-88 500 C-102 466 -110 430 -114 390 L-94 384 C-90 430 -84 466 -78 496 Z'),cloth('M-84 510 C-104 514 -128 494 -128 466 C-122 450 -108 460 -98 474 C-90 486 -84 498 -84 510 Z'),on([cloth('M60 512 L-160 512 L-160 484 L60 482 Z'),cloth('M-60 684 C10 683 39 655 57 622 C72 593 80 564 74 540 C68 519 51 511 35 509 L35 484 L190 484 L190 632 L78 626 C51 663 10 696 -60 702 Z')])];
};
/** What the cinematic sheets draw on a shirt: short pleats over the hem and one patch of shade at the lower right. */
const plainFolds=(p,A,c)=>{const q=d=>A(p.own(d)),h=p.fit_.at(-1)[1],x=p.x.shoulder;return [p.patch&&P(q(`M${x*1.3} ${h+165} L${x*.42} ${h+112} L${x*.62} ${h-20} L${x*1.3} ${h-20} Z`),dark(c,.5),undefined,0,.36),p.pleats?.map(([a,b])=>P(q(`M${a} ${h+82} Q${(a+b)/2-(a<0?1:-1)*2} ${h+42} ${b} ${h+8}`),undefined,dark(c,.42),5,.6))];};
/** A baby wrapped in a blanket, after its sheet: no arms and no legs, a border that goes round the neck and across the chest. Forward, or to the right, and up from the ground. */
function bundle(p,view){
  const c=p.top,b=p.low,side=view==='left'||view==='right',A=about(0,p.waist,view==='left'?-1:1),line=dark(b,.5);
  const [outer,rim,edge,folds,shade]=side?['M-57 351 C-20 360 32 360 68 344 C104 322 138 284 147 243 C158 222 166 196 164 170 C164 144 160 122 154 104 C142 40 96 0 36 0 C-30 0 -76 38 -84 96 C-94 122 -94 150 -88 176 C-82 206 -74 234 -67 262 C-64 292 -62 322 -57 351 Z',
      'M-57 351 C-20 360 32 360 68 344 C104 322 138 284 147 243 L158 208 C130 262 94 306 52 324 C20 332 -24 330 -61 318 Z','M-61 318 C-24 330 20 332 52 324 C94 306 130 262 158 208',
      ['M-66 258 C-6 262 92 226 156 124 C100 200 10 240 -70 244 Z','M-90 158 C-50 116 40 100 96 112 C30 114 -40 124 -86 142 Z','M-76 84 C-60 64 -40 50 -14 44 C-40 60 -60 78 -80 100 Z','M20 282 C60 268 96 244 118 214 C92 236 60 256 20 282 Z'],'M-86 96 C-30 34 100 22 158 120 L170 -10 L-90 -10 Z']
    :view==='back'?['M-76 340 C-30 356 48 358 90 348 C98 316 108 272 118 240 C130 220 138 196 137 166 C138 144 136 126 131 108 C120 40 72 0 0 0 C-74 0 -122 42 -130 106 C-138 130 -140 160 -136 190 C-132 214 -126 232 -120 246 C-114 286 -98 318 -76 340 Z',
      'M-76 340 C-30 356 48 358 90 348 L97 318 C44 328 -44 318 -108 276 C-102 304 -92 324 -76 340 Z','M-108 276 C-44 318 44 328 97 318',
      ['M-88 246 C-20 236 90 212 134 146 C92 190 -10 224 -88 246 Z','M-130 128 C-80 98 10 104 60 146 C0 122 -70 122 -134 146 Z','M14 274 C50 270 86 260 114 246 C84 254 50 262 14 274 Z','M60 60 C90 70 114 86 130 104 C116 80 94 64 60 60 Z'],'M-132 110 C-90 30 90 30 132 110 L140 -10 L-140 -10 Z']
    :['M-92 344 C-104 322 -124 286 -128 244 C-142 214 -151 186 -149 158 C-148 140 -146 124 -142 110 C-132 50 -80 0 10 0 C82 0 136 38 143 104 C152 130 152 180 146 206 C143 222 138 234 132 244 C130 286 118 322 100 348 L64 346 L8 299 L-52 340 Z',
      'M100 348 L64 346 L8 299 C-30 272 -60 254 -100 224 C-124 204 -140 186 -149 158 C-148 140 -146 124 -142 106 C-126 160 -86 196 -40 222 C10 250 60 282 107 326 Z','M-142 106 C-126 160 -86 196 -40 222 C10 250 60 282 107 326',
      ['M-88 74 C10 74 100 130 134 240 C118 160 20 96 -88 74 Z','M-58 134 C0 146 50 170 84 206 C50 156 0 134 -58 134 Z','M10 34 C70 38 120 66 146 112 C130 66 80 34 10 34 Z','M-84 272 C-66 266 -50 262 -34 264 L-56 252 Z'],'M-144 112 C-80 24 100 24 148 130 L160 -10 L-150 -10 Z'];
  const d=A(outer),fold=q=>P(A(q),blend(c,b,.75),undefined,0,.95),soft={cloth:false,gold:.35,soft:.12};
  return [form(d,c,{...soft,folds:[P(A(shade),blend(c,b,.6),undefined,0,.8),folds.map(fold),
    !side&&view!=='back'&&[P(A('M-92 344 L-52 340 L8 299 L-28 274 C-56 292 -80 310 -106 324 Z'),b),P(A('M-28 274 C-56 292 -80 310 -106 324'),undefined,line,4.4)],P(A(rim),b),P(A(edge),undefined,line,4.4),!side&&view!=='back'&&P(A('M8 299 C-30 272 -60 254 -100 224 C-124 204 -140 186 -149 158'),undefined,line,3)]})];
}
/** Dungarees over the shirt, after the sheet of the toddler: a bib with a pocket, two straps and two buttons. They go on into the shorts, so nothing is inked where those begin. Forward, or to the right, and up from the ground. */
function overalls(p,view){
  const c=p.low,side=view==='left'||view==='right',A=about(0,p.waist,view==='left'?-1:1),both=d=>[d,map(d,(x,h)=>[-x,h])].map(A),thin=d=>P(A(d),undefined,dark(c,.62),3.6),cloth=(d,o)=>form(d,c,{gold:.5,...o});
  if(side){
    const d=A('M-34 482 C-4 494 36 488 58 468 C84 446 96 420 100 392 C114 350 128 310 127 266 C126 230 98 200 60 184 L-58 184 C-100 202 -114 232 -113 268 C-110 312 -84 336 -78 372 C-74 420 -74 464 -34 482 Z'),open=A('M-58 184 C-100 202 -114 232 -113 268 C-110 312 -84 336 -78 372 C-74 420 -74 464 -34 482 C-4 494 36 488 58 468 C84 446 96 420 100 392 C114 350 128 310 127 266 C126 230 98 200 60 184');
    return [cloth(d,{edge:open,folds:[thin('M130 338 L74 338 L72 292 C74 266 90 256 130 256')]}),form(A('M-50 364 C-54 430 -40 464 -2 464 C38 464 50 430 52 396 L46 364 Z'),p.top,{ink:4.4}),{clip:d,g:[P(A('M-90 362 L-40 362'),undefined,INK,4.4)]},E((view==='left'?-1:1)*76,p.waist-398,13,16,light(c,.12),INK,4.4)];
  }
  const back=view==='back',top=back?376:410,x=back?78:84,line=`L${-x} ${top} L${x} ${top} C${x+6} 350 106 300 110 252 C112 236 112 226 112 214`,d=A(`M-112 214 C-112 226 -112 236 -110 252 C-106 300 ${-x-6} 350 ${line.slice(1)} L112 190 L-112 190 Z`),open=A(`M-112 214 C-112 226 -112 236 -110 252 C-106 300 ${-x-6} 350 ${line.slice(1)}`);
  return [both(back?'M34 366 L62 366 L78 474 C68 482 54 484 44 482 Z':'M36 398 L70 398 L78 474 C68 482 54 484 44 482 Z').map(q=>cloth(q,{ink:4.4})),cloth(d,{edge:open,folds:[P(A('M-44 216 Q0 204 44 216 Q14 190 0 172 Q-14 190 -44 216 Z'),dark(c,.5),undefined,0,.3),!back&&thin('M-61 344 Q-61 348 -57 348 L57 348 Q61 348 61 344 L60 300 C58 268 40 256 0 256 C-40 256 -58 268 -60 300 Z')]}),!back&&[-52,52].map(u=>E(u,p.waist-396,17,17,light(c,.12),INK,4.4))];
}
export function torso(p,view){
  if(p.bundle)return bundle(p,view);
  // The balls of the shoulders lie exactly under the arms, whatever the body is fitted to.
  if(p.fit)return [view!=='left'&&view!=='right'&&[-1,1].map(q=>E(q*p.x.shoulder,p.waist-p.shoulder,p.r.shoulder,p.r.shoulder,p.top,INK,W)),fitTo(p,view,torso,'waist'),p.overalls&&overalls(p,view)];
  const who=p.who,coat=p.garment==='coat',collar=coat||p.garment==='shirt',gown=p.garment==='dress',pattern=p.pattern,c=p.top,knob=p.button==='cloth'?c:p.button??'#8a6248',side=view==='left'||view==='right',f=view==='left'?-1:1,behind=view==='back',a0=about(0,p.waist,f),out=[];
  // Where the opening for the neck begins, half its width and its height. Collars and necklines are drawn once and fitted to it.
  const [X,H]=who==='father'?collar?[50,868]:[52,850]:who==='mother'?collar?[40,806]:[46,788]:collar?[31,644]:[32,630],fit=(w,h)=>d=>map(d,(u,v)=>[u*X/w,H+(v-h)*X/w]),col=fit(50,868);
  // A coat reaches over the hips and is a little wider there.
  const A=coat?d=>map(a0(d),(x,y)=>{const v=y>-60?-60+(y+60)*1.9:y;return [x*(1+.12*Math.max(0,Math.min(1,(v+20)/100))),v];}):a0;
  if(!side){
    const s=p.x.shoulder,r=p.r.shoulder,h=p.shoulder;
    const front=collar?col(p.open?'L-40 832 L0 762 L40 832 L50 868':'L-40 832 L0 792 L40 832 L50 868'):p.garment==='slit'?fit(46,788)('C-42 762 -24 748 -9 744 L0 718 L9 744 C24 748 42 762 46 788'):fit(32,630)('C-24 602 24 602 32 630'),neck=behind?`Q0 ${H-(who==='father'?30:who==='mother'?20:16)} ${X} ${H}`:front;
    // Six points of the line and its round end, and the point it leaves towards the armpit by.
    const own=p.shoulders?.(X,H),top=own?`${own.slice(0,6).join(' ')} C ${own.slice(6,12).join(' ')}`:slope(X,H,s,h,r),off=d=>own?own.slice(12).join(' '):`${s+r} ${h-d}`;
    const [q,sag]=who==='father'?[`${X} ${H} C ${top} C ${own?`${off(24)} 122 762`:`${s+r} ${h-14} ${s+10} ${h-20}`} 112 742 C 106 690 104 640 106 600 C 108 556 118 524 120 494`,-14]
      :who==='mother'?[`${X} ${H} C ${top} C ${off(18)} 82 706 76 692 C 74 670 69 630 70 594 C 72 556 88 544 91 516`,-9]
      :[`${X} ${H} C ${top} C ${off(16)} 78 552 72 538 C 72 520 74 480 76 450 C 78 420 82 400 84 368`,-9];
    // The ball of the shoulder lies under the arm: it shows only when the arm goes up.
    if(!own)out.push([-1,1].map(q=>{const x=q*s,v=p.waist-h,k=.5523*r,low=p.armhole?r*.6:r,b=.5523*low;return P(`M${n(x-r)} ${v} C${n(x-r)} ${n(v-k)} ${n(x-k)} ${n(v-r)} ${x} ${n(v-r)} C${n(x+k)} ${n(v-r)} ${n(x+r)} ${n(v-k)} ${n(x+r)} ${v} C${n(x+r)} ${n(v+b)} ${n(x+k)} ${n(v+low)} ${x} ${n(v+low)} C${n(x-k)} ${n(v+low)} ${n(x-r)} ${n(v+b)} ${n(x-r)} ${v} Z`,c,INK,W);}));
    const b=both(q,{neck,rest:([x,y])=>`Q0 ${y+sag} ${-x} ${y}`}),d=A(b.d),y=v=>p.waist-v;
    const F=(x1,y1,x2,y2,w,o)=>fold(c,x1,y(y1),x2,y(y2),w,o),hem=(v,x)=>crease(A(`M${-x} ${v+9} Q0 ${v+sag+9} ${x} ${v+9}`),c,1.9,.65);
    const folds=who==='father'?[F(-112,735,-40,700,13,.26),F(112,728,44,690,13,.3),F(-106,590,-50,560,15,.26),F(106,600,34,560,16,.3),F(-118,540,-64,512,12,.26),F(118,534,60,504,13,.26),hem(494,122)]
      :who==='mother'?[F(-76,698,-30,672,10,.24),F(76,698,30,668,10,.26),F(-70,600,-22,572,12,.26),F(70,606,6,566,13,.3),F(-86,556,-44,532,9,.26),F(88,548,30,524,10,.28),hem(516,92)]
      :[F(-72,552,-30,520,10,.26),F(72,548,26,512,11,.28),F(-76,450,-28,420,11,.26),F(77,456,10,414,12,.3),F(-82,410,-46,390,9,.26),hem(368,86)];
    out.push(form(d,c,{folds:[!behind&&p.print,folds,p.plain&&plainFolds(p,A,c)],pattern}));
    if(collar){
      const yoke=behind&&who==='father'&&!p.placket&&[crease(A('M-116 776 Q0 764 116 776'),c,2.4,.8),crease(A('M-8 768 L-7 690 M8 768 L7 690'),c,1.8,.55)],k=X/50;
      if(p.apron&&behind)out.push(bib(p,view,A,d));
      if(behind)out.push(...(yoke||[]),form(A(col('M-50 884 Q0 872 50 884 C60 872 66 858 70 842 Q0 818 -70 842 C-66 858 -60 872 -50 884 Z')),light(c,.07),{gold:.6,soft:.2}));
      else{
        const hem=p.waist-(who==='father'?23:who==='mother'?p.id?27:-1:28),V=H-76*k,wings=[-1,1].map(s=>form(map(col(p.wing??(p.round?'M44 886 C54 878 64 862 68 842 C70 812 58 780 42 779 C27 779 14 802 0 792 C6 812 24 836 34 852 C38 862 42 874 44 886 Z':'M44 886 C50 878 54 868 56 862 C68 850 78 834 84 812 L50 836 L38 824 C28 816 12 806 0 792 C6 812 24 836 34 852 C38 862 42 874 44 886 Z')),(u,v)=>[s*u,p.waist-v]),light(c,.07),{gold:.6,soft:.2,ink:4.4}));
        if(coat){
          const under=col('M-34 846 Q0 806 34 846');
          out.push({clip:d,g:[form(`${A(under)} L${26*k} 200 L${-22*k} 200 Z`,'#f4ead6',{gold:.3,soft:.16,ink:4})]},[-1,1].map(s=>form(map(col('M46 884 C62 860 74 838 78 806 L62 790 L70 772 L12 690 C16 740 24 800 34 846 Z'),(u,v)=>[s*u,p.waist-v]),light(c,.1),{gold:.6,soft:.2,ink:4.4})));
          return out;
        }
        if(who!=='father'){
          out.push(P(A(`M0 ${V} L0 ${hem}`),undefined,INK,3.2),crease(A(`M${22*k} ${V+14*k} L${22*k} ${hem+2}`),c,1.8,.6),!p.apron&&[0,1,2,3].map(i=>p.id?E(-6,y(mix(V-26*k,hem+28,i/3)),5.4,5.6,knob,INK,2.8):E(11*k,y(mix(V-26*k,hem+28,i/3)),3.4,3.8,knob,INK,2)),p.apron&&bib(p,view,A,d),wings);
          return out;
        }
        const pocket=x=>[form(A(`M${x-35} 758 L${x+35} 758 L${x+35} 700 L${x} 686 L${x-35} 700 Z`),c,{ink:2.4,gold:.35,soft:.14}),form(A(`M${x-38} 772 L${x+38} 772 L${x+38} 748 L${x} 734 L${x-38} 748 Z`),light(c,.04),{ink:2.6,gold:.4,soft:.14}),E(x,y(746),4,4.2,'#8a6248',INK,2)];
        // A polo shirt opens only down to the chest: a short strip with a button.
        if(p.open)out.push(wings);
        else if(p.placket)out.push(form(A('M-14 806 L-14 716 L15 716 L15 806 Z'),c,{ink:3,gold:.35,soft:.12}),E(1,y(746),5,5.4,knob,INK,2.4),P(A('M26 736 Q54 732 82 736 L81 672 Q54 650 28 672 Z'),undefined,INK,2.6),crease(A('M27 722 Q54 718 82 722'),c,1.8,.7),wings);
        else out.push(P(A('M0 792 L0 489'),undefined,INK,3.6),crease(A('M22 806 L22 491'),c,1.8,.6),[764,702,640,578,520].map(v=>p.id?E(11,y(v),6,6.4,knob,INK,2.4):E(11,y(v),4,4.4,knob,INK,2)),!p.id?[pocket(-66),pocket(68)]:p.pocket&&[P(A('M40 762 L98 762 L98 692 Q69 670 40 692 Z'),undefined,INK,2.6),crease(A('M40 748 L98 748'),c,1.8,.7)],wings);
      }
    }
    else if(p.garment==='slit'){const q=fit(46,788);out.push(behind?crease(A(q('M-56 780 Q0 756 56 780')),c,2,.7):crease(A(q('M-57 782 C-52 752 -32 738 -18 734 L-6 706 Q0 702 6 706 L18 734 C32 738 52 752 57 782')),c,2,.7),behind&&crease(A(q('M0 764 L0 730')),c,1.8,.5));}
    else if(p.plain){const rib=A(fit(32,630)(behind?'M-33 630 Q0 612 33 630':'M-32 630 C-24 602 24 602 32 630'));out.push(p.band&&!behind?[P(rib,undefined,INK,p.band+7),P(rib,undefined,dark(c,.26),p.band)]:P(rib,undefined,INK,W));}
    else{const rib=fit(32,630)(behind?'M-34 629 Q0 612 34 629':'M-33 628 C-24 598 24 598 33 628');out.push(P(A(rib),undefined,INK,15),P(A(rib),undefined,dark(c,.12),9.5));}
  }else{
    let [d]=who==='father'?[!collar?'M-42 852 C-70 838 -88 806 -86 760 C-84 700 -72 660 -72 610 C-72 570 -84 536 -84 494 Q0 480 84 494 C84 540 74 580 76 620 C78 680 92 716 88 764 C84 802 66 826 46 836 Q4 822 -42 852 Z':'M-42 870 C-74 852 -88 814 -86 760 C-84 700 -72 660 -72 610 C-72 570 -84 536 -84 494 Q0 480 84 494 C84 540 74 580 76 620 C78 680 92 716 88 764 C84 806 66 836 46 850 Q4 838 -42 870 Z']
      :p.straight?['M-27 794 C-46 782 -54 752 -55 714 C-56 650 -58 600 -60 560 L-62 516 Q0 507 60 516 L58 560 C56 600 55 650 54 714 C52 744 42 766 26 776 Q2 768 -27 794 Z']
      :who==='mother'?['M-27 794 C-50 782 -62 752 -61 714 C-60 672 -47 640 -47 604 C-47 566 -66 548 -68 516 Q0 507 64 516 C62 548 50 570 50 602 C52 636 70 664 68 700 C66 736 48 764 26 776 Q2 768 -27 794 Z']
      :['M-26 636 C-48 626 -58 600 -57 562 C-56 516 -50 480 -52 448 C-54 420 -62 398 -62 368 Q0 359 62 368 C62 400 58 424 58 452 C58 490 64 522 60 560 C56 594 42 614 25 622 Q2 612 -26 636 Z'];
    const y=v=>p.waist-v,k=X/50,rib=(q,x)=>P(q,undefined,INK,x),F=(x1,y1,x2,y2,w,o)=>fold(c,f*x1,y(y1),f*x2,y(y2),w,o);
    const folds=who==='father'?[F(76,640,20,596,14,.3),F(-72,600,-20,566,13,.26),F(-84,540,-30,508,12,.26),F(84,540,34,506,12,.26),crease(A('M-88 503 Q0 489 88 503'),c,1.9,.65)]
      :who==='mother'?[F(52,620,8,580,11,.3),F(-47,600,-8,572,11,.26),F(-66,546,-24,528,9,.26),crease(A('M-70 525 Q0 516 68 525'),c,1.9,.65)]
      :[F(58,470,10,430,11,.3),F(-54,446,-10,416,10,.26),F(-60,404,-24,386,8,.26),crease(A('M-64 377 Q0 368 64 377'),c,1.9,.65)];
    const wing=(q,o)=>form(A(p.id&&who==='mother'?map(col(q),(u,v)=>[u,v-26]):col(q)),o.far?dark(c,.1):light(c,.07),{gold:o.far?0:.6,soft:o.far?.1:.2,ink:o.far?4:4.4});
    if(collar&&who==='mother')d=p.id?d.replace('M-27 794','M-27 786').replace('26 776 Q2 768 -27 794','26 758 Q2 780 -27 786'):d.replace('Q2 768 -27 794','Q2 794 -27 796');
    if(coat){
      const edge=/Q\S+ \S+ (\S+ \S+)( C.*) Q\S+ \S+ \S+ \S+ Z$/.exec(d),open=A('M'+edge[1]+edge[2]);
      out.push(form(A(d),c,{folds,pattern}),{clip:A(d),g:[P(open,undefined,INK,46),P(open,undefined,'#f4ead6',36)]},P(A(d),undefined,INK,W),wing('M-46 896 C-20 888 20 868 50 846 C58 822 60 790 56 740 L22 800 C4 842 -30 856 -54 858 C-52 872 -50 884 -46 896 Z',{}));
    }else if(collar&&who!=='father')out.push(wing(p.id?'M40 848 L72 834 L77 804 L54 806 Z':'M40 854 L86 836 L93 802 L60 804 Z',{far:true}),form(A(d),c,{folds,pattern}),P(A(who==='child'?'M24 616 C42 600 50 580 48 556 C46 500 46 460 50 372':'M24 776 C44 750 58 726 58 700 C58 660 42 640 40 602 C40 570 52 548 54 518'),undefined,p.id?dark(c,.6):INK,p.id?1.9:2.8),p.id&&!p.apron&&(who==='child'?[[50,590],[52,540],[50,490],[50,440]]:[[46,742],[59,694],[46,640],[43,588],[50,540]]).map(([x,v])=>E(f*x,y(v),4,5.4,knob,INK,2.4)),p.apron&&bib(p,view,A,A(d)),wing('M-46 896 C-20 888 20 868 50 846 C56 832 58 818 56 800 L28 824 C4 842 -30 856 -54 858 C-52 872 -50 884 -46 896 Z',{}));
    else if(collar){
      // The far wing of the collar shows past the throat; the buttons are on the left half of the shirt, so only the left side has them.
      out.push(form(A(p.id?'M40 848 L74 834 L80 804 L56 806 Z':'M40 854 L86 836 L93 802 L60 804 Z'),dark(c,.1),{gold:0,soft:.1,ink:4}));
      out.push(form(A(d),c,{folds,pattern}));
      const near=view==='left'||!!p.id;
      // The pocket of a polo is on the left of the chest and goes round it.
      if(p.open);
      else if(p.placket)out.push(view==='left'&&[P(A('M32 734 Q56 740 78 736 L76 672 Q56 652 40 674 Z'),undefined,INK,2.4),crease(A('M33 720 Q56 726 79 722'),c,1.8,.7)]);
      else out.push(P(A('M60 836 C74 806 80 780 78 744 C76 700 66 670 65 620 C64 580 74 544 74 503'),undefined,near?INK:dark(c,.6),near?3:1.9,near?1:.65),near&&[[79,764],[74,702],[67,640],[68,578],[74,520]].map(([x,v])=>E(f*x,y(v),p.id?4.4:3,p.id?6.4:4.4,knob,INK,2)),
        !p.id&&[form(A('M22 758 L68 758 L66 700 L44 688 L22 700 Z'),c,{ink:2.4,gold:.35,soft:.14}),form(A('M20 772 L71 772 L71 750 L46 736 L20 748 Z'),light(c,.04),{ink:2.6,gold:.4,soft:.14}),E(f*46,y(747),3.4,4.2,knob,INK,2)]);
      out.push(form(A('M-46 896 C-20 888 20 868 50 846 C56 832 58 818 56 800 L28 824 C4 842 -30 856 -54 858 C-52 872 -50 884 -46 896 Z'),light(c,.07),{gold:.6,soft:.2,ink:4.4}));
    }else{
      out.push(form(A(d),c,{folds,pattern}));
      if(p.garment==='slit'&&who==='mother')out.push(P(A('M26 776 C34 762 42 746 50 728'),undefined,INK,3.2),crease(A('M-34 786 Q0 754 18 764 C26 752 34 738 42 722'),c,2,.7));
      else{const line=A(who==='child'?'M-28 636 Q2 611 27 621':who==='mother'?'M-29 794 Q2 766 28 775':'M-44 852 Q4 820 48 835');out.push(...(p.plain?p.band?[rib(line,p.band+7),P(line,undefined,dark(c,.26),p.band)]:[rib(line,W)]:[rib(line,15),P(line,undefined,dark(c,.12),9.5)]));}
    }
  }
  if(gown){
    // A dress is one piece: the bodice ends at the belt, and the skirt of the same cloth begins under it.
    const v=waistOf(p),y=p.waist-v,w=side?(who==='child'?54:who==='mother'?49:74):who==='child'?74:who==='mother'?70:107,line=`M${-w} ${y} Q0 ${y+7} ${w} ${y}`;
    return [{clip:`M-400 -900 L400 -900 L400 ${y+(p.seam==='none'?9:4)} L-400 ${y+(p.seam==='none'?9:4)} Z`,g:out},...(p.seam==='none'?[]:p.seam?[P(line,undefined,INK,4.4)]:[P(line,undefined,INK,20),P(line,undefined,who==='child'?'#f0b429':dark(c,.3),12)])];
  }
  return out;
}
/** The height of the belt of a dress. */
export const waistOf=p=>p.fit?fitAt(p,waistOf({who:p.who}))[0]:p.who==='father'?600:p.who==='mother'?598:446;
/** The neck reaches up into the head and down behind the neckline, wide enough to stay there when it leans. */
export function neck(p,view){
  if(p.fit)return fitTo(p,view,neck,'neck');
  const who=p.who,side=view==='left'||view==='right',f=view==='left'?-1:1,thick=d=>p.throat?map(d,(x,v)=>[x*mix(1,p.throat,Math.max(0,Math.min(1,(v-p.neck+(side?0:46))/(side?30:46)))),v]):d,A=d=>about(0,p.neck,f)(thick(d)),S=p.skin,[w,flare,low,top]=who==='father'?[40,58,742,908]:who==='mother'?[26,58,692,838]:[26,42,582,664],b=p.neck,back=view==='back';
  // It goes on up behind the ear: from the side, or under a turned head, nothing else fills the space between jaw and hair.
  const high=top+48,d=side?A(who==='father'?`M-30 ${high} L-30 ${top} C-32 880 -38 866 -44 850 L-52 800 L56 800 L46 838 C36 852 34 866 34 ${top} L34 ${high} Z`:who==='mother'?`M-20 ${high} L-20 ${top} C-22 812 -26 798 -32 786 L-46 740 L52 734 L34 768 C26 780 24 800 24 ${top} L24 ${high} Z`:`M-22 ${high} L-22 ${top} C-22 646 -26 636 -30 628 L-38 596 L38 596 L30 618 C24 628 24 644 24 ${top} L24 ${high} Z`)
    :A(`M${-w} ${high} L${-w} ${top} C${-w} ${b+22} ${-w-2} ${b+8} ${-w-8} ${b} C${-w-14} ${b-6} ${-flare} ${b-8} ${-flare} ${b-14} L${-flare} ${mix(b,low,.6)} L0 ${low} L${flare} ${mix(b,low,.6)} L${flare} ${b-14} C${flare} ${b-8} ${w+14} ${b-6} ${w+8} ${b} C${w+2} ${b+8} ${w} ${b+22} ${w} ${top} L${w} ${high} Z`);
  const under=(p.neck-p.chin)*1.06,bones=!back&&!side&&who!=='child'&&(who==='father'?'M-34 822 Q-22 822 -14 814 M34 822 Q22 822 14 814':'M-36 766 Q-22 768 -12 760 M36 766 Q22 768 12 760');
  const shadow=side?map(`M-60 -160 L60 -160 L60 ${under+34} C30 ${under+44} 10 ${under+36} -8 ${under+6} Z`,(x,y)=>[f*x,y]):`M${-w-8} -160 L${w+8} -160 L${w+8} ${n(under+(back?8:14))} Q0 ${n(under+(back?26:44))} ${-w-8} ${n(under+(back?8:14))} Z`;
  return [P(d,undefined,INK,W),P(d,S),{clip:d,g:[P(shadow,blend(S,'#8a3a12',.45),undefined,0,.75),bones&&P(A(bones),undefined,blend(S,'#8a3512',.55),2.6),P(d,undefined,light(S,.3),5,.3)]},P(d,undefined,INK,W)];
}
/** Hips. Round where a leg is hung, with the same radius as the top of the leg. */
export function pelvis(p,view){
  const who=p.who,c=p.low,side=view==='left'||view==='right',f=view==='left'?-1:1,A=about(0,p.hip,f),h=p.hip,x=p.x.hip,r=p.r.hip,k=.5523*r,top=p.waist+(who==='father'?28:who==='mother'?-4:22),y=v=>h-v;
  if(!side){
    const w=x+r,t=w-(who==='father'?12:who==='mother'?14:7),d=A(`M${-t} ${top} L${t} ${top} C${t+4} ${top-20} ${w} ${h+26} ${w} ${h} C${w} ${h-k} ${x+k} ${h-r} ${x} ${h-r} Q${x*.35} ${h-r} 0 ${h-r*(p.plain?1.1:.72)} Q${-x*.35} ${h-r} ${-x} ${h-r} C${-x-k} ${h-r} ${-w} ${h-k} ${-w} ${h} C${-w} ${h+26} ${-t-4} ${top-20} ${-t} ${top} Z`);
    return [form(d,c,{folds:[view==='back'?crease(A(`M0 ${top} L0 ${h-r}`),c,2.2,.7):crease(A(`M2 ${top} C4 ${h+20} 3 ${h-10} 0 ${h-r*.7}`),c,2.4,.8),fold(c,-w,y(h+18),-12,y(h-20),9,.26),fold(c,w,y(h+18),12,y(h-20),9,.28)]})];
  }
  const v=r-2,d=A(`M${-r+6} ${top} L${r-2} ${top} C${r+4} ${h+30} ${r+2} ${h+16} ${r} ${h} C${r} ${h-k} ${k} ${h-r} 0 ${h-r} C${-k} ${h-r} ${-v-3} ${h-k*.7} ${-v-3} ${h+6} C${-v-3} ${h+30} ${-r-2} ${top-16} ${-r+6} ${top} Z`);
  return [form(d,c,{folds:[fold(c,f*-v,y(h+4),f*-6,y(h-22),9,.28)]})];
}
const MITTEN='M21 0 C25 9 34 18 35 36 C36 56 27 70 8 72 C4 74 -4 74 -9 71 C-27 70 -36 56 -35 38 C-35 22 -27 11 -21 0';
/** The hand of the owner's sheets hanging loose, thumb towards +x. */
export const hand=(p,turn)=>p.plain?hanging(p,turn,MITTEN,'M-9 71 L-8 51 M8 72 L9 52'):hanging(p,turn,'M21 0 C23 14 34 20 40 32 C46 44 50 52 54 64 C57 76 48 81 41 73 C35 66 31 56 28 46 C30 60 32 78 32 90 C32 102 19 102 18 93 C17 108 2 108 2 96 C0 102 -13 102 -14 88 C-17 90 -30 88 -30 76 C-31 60 -32 46 -30 34 C-27 22 -21 12 -21 0','M18 93 C17 80 16 70 14 60 M2 96 C1 82 0 70 -1 60 M-14 88 C-15 76 -15 68 -15 60');
/** The same hand at rest on a thigh or a table: the fingers together, the thumb along them. */
export const restingHand=(p,turn)=>p.plain?hand(p,turn):hanging(p,turn,'M21 0 C24 14 31 22 33 36 C35 48 35 58 31 65 C28 71 24 70 22 64 C26 74 27 85 26 94 C25 104 13 105 11 97 C10 107 -4 108 -5 98 C-7 106 -18 105 -19 94 C-22 98 -31 93 -30 82 C-32 64 -31 48 -29 34 C-26 22 -21 12 -21 0','M11 97 C10 86 9 77 8 68 M-5 98 C-6 87 -6 78 -6 69 M-19 94 C-20 84 -19 76 -18 68 M22 64 C21 55 19 49 15 44');
function hanging(p,turn,outline,lines){
  const q=d=>map(d,(x,y)=>[turn*x*p.hand,y*p.hand]),S=p.skin,edge=q(outline),r=21*p.hand-(p.plain?W*BOLD:W)/2+.5,cap=Array.from({length:13},(_,i)=>`${n(-turn*r*Math.cos(Math.PI*i/12))} ${n(-r*Math.sin(Math.PI*i/12))}`).join(' L'),d=`${edge} L${cap} Z`;
  return [P(edge,undefined,INK,W),P(d,S),{clip:d,g:[{m:[1,0,0,1,-3,-3],g:[P(edge,undefined,blend(S,'#a0461a',.6),9,.26)]},{m:[1,0,0,1,2,2],g:[P(edge,undefined,light(S,.45),4,.5)]}]},P(q(lines),undefined,INK,2.9),P(edge,undefined,INK,W)];
}
/** A closed shoe with a light sole: laced from the front and the side, plain from behind. */
function shoe(p,view,s){
  const c=p.shoe,z=p.foot,side=view==='left'||view==='right',e=n(p.r.ankle/z+2),t=p.lower==='trousers'?34:0,k=side?view==='left'?-1:1:-s,q=d=>map(d,(x,y)=>[k*x*z,y*z]),lace=light(c,.55);
  if(side)return [form(q(`M${-e} ${-t-4} L${e} ${-t-4} L${e} 2 C${e+12} 12 66 18 92 22 C112 28 122 38 120 50 L-36 50 C-42 34 -36 14 ${-e} ${-t-4} Z`),c,{cloth:false,size:40}),form(q('M-38 45 L122 45 C126 54 122 60 112 60 L-28 60 C-38 60 -42 54 -38 45 Z'),'#e9dcc4',{cloth:false,ink:3.6,soft:.2}),P(q(`M${e+4} 14 L${e+16} 3 M${e+16} 18 L${e+28} 8`),undefined,INK,7),P(q(`M${e+4} 14 L${e+16} 3 M${e+16} 18 L${e+28} 8`),undefined,lace,3.4)];
  const back=view==='back',o=back?0:8;
  return [form(q(`M${-e} ${-t-4} L${e} ${-t-4} C${e+1} 10 ${38-o} 20 ${39-o} 48 L${-39-o} 48 C${-38-o} 20 ${-e-1} 10 ${-e} ${-t-4} Z`),c,{cloth:false,size:40}),form(q(`M${-41-o} 44 L${41-o} 44 C${44-o} 54 ${40-o} 60 ${32-o} 60 L${-32-o} 60 C${-40-o} 60 ${-44-o} 54 ${-41-o} 44 Z`),'#e9dcc4',{cloth:false,ink:3.6,soft:.2}),
    back?crease(q('M0 -2 L0 42'),c,2.4,.8):[P(q('M-15 10 L9 10 M-19 21 L9 21'),undefined,INK,7),P(q('M-15 10 L9 10 M-19 21 L9 21'),undefined,lace,3.4)]];
}
/** The closed shoe of the cinematic sheets: one round shape, the toe a little outwards. */
function loafer(p,view,s){
  const z=p.foot,side=view==='left'||view==='right',e=n(p.r.ankle/z+(p.lower==='trousers'?0:5)),t=p.lower==='trousers'?34:2,k=side?view==='left'?-1:1:s,q=d=>map(d,(x,y)=>[k*x*z,y*z]);
  return [form(q(side?`M${-e} ${-t} L${e} ${-t} C${e+14} 8 74 8 100 22 C120 34 126 60 108 60 L-42 60 C-58 60 -58 22 ${-e} ${-t} Z`:`M${-e} ${-t} L${e} ${-t} C${e+10} 4 74 8 84 34 C90 50 86 60 72 60 L-34 60 C-50 60 -52 46 -46 32 C-42 18 ${-e-3} 8 ${-e} ${-t} Z`),p.shoe,{cloth:false,size:40,gold:.3})];
}
/** The sneaker of the teenagers: a light sole and toe, and laces. */
function sneaker(p,view,s){
  const z=p.foot,side=view==='left'||view==='right',e=n(p.r.ankle/z+(p.lower==='trousers'?0:5)),t=p.lower==='trousers'?34:2,k=side?view==='left'?-1:1:s,q=d=>map(d,(x,y)=>[k*x*z,y*z]),white=(d,o)=>form(q(d),'#f7ecd8',{cloth:false,size:40,soft:.2,...o}),laces=q(side?`M${e+2} 8 L${e+16} -4 M${e+17} 14 L${e+31} 2 M${e+33} 18 L${e+46} 7`:'M-4 2 L18 -1 M-2 14 L20 10');
  return [form(q(side?`M${-e} ${-t} L${e} ${-t} C${e+12} 2 70 8 98 20 C124 28 138 40 138 50 L-48 50 C-54 28 -50 8 ${-e} ${-t} Z`:`M${-e} ${-t} L${e} ${-t} C${e+10} 2 74 8 86 34 C90 42 90 48 86 52 L-50 52 C-52 30 -44 12 ${-e} ${-t} Z`),p.shoe,{cloth:false,size:40}),
    view!=='back'&&[white(side?'M88 13 C122 22 139 38 138 52 L72 52 C72 34 78 20 88 13 Z':'M40 16 C62 6 84 14 88 40 L88 52 L6 52 C10 36 22 22 40 16 Z',{ink:4}),P(laces,undefined,INK,9),P(laces,undefined,'#f7ecd8',4.6)],white(side?'M-51 38 L139 38 C144 53 140 61 128 61 L-42 61 C-54 61 -56 48 -51 38 Z':'M-52 40 L90 40 C95 54 88 61 76 61 L-40 61 C-53 61 -57 51 -52 40 Z')];
}
/** Slippers of the other five: one broad strap over the foot with a band across it, and the toes in front. */
function slide(p,view,s,skin,sole){
  const S=p.skin,c=p.shoe,z=p.foot,e=n(p.r.ankle/z),side=view==='left'||view==='right',k=side?view==='left'?-1:1:-s,q=d=>map(d,(x,y)=>[k*x*z,y*z]),strap=(d,o={})=>form(q(d),c,{cloth:false,ink:3.8,gold:.5,soft:.2,size:40,...o});
  if(side)return [sole(q('M-42 42 C-46 54 -40 60 -28 60 L112 60 C128 60 132 52 128 43 C118 49 104 50 90 49 L-18 49 C-30 49 -38 47 -42 42 Z')),skin(q(`M${-e} 0 C${-e} 14 -33 24 -34 36 C-34 47 -20 49 0 49 L92 49 C114 49 122 42 119 32 C116 22 105 18 95 15 C70 9 ${e+12} 4 ${e} 0`),-k*p.r.ankle,k*p.r.ankle),P(q('M100 48 C96 40 98 30 104 25 M111 47 C107 40 108 32 113 28'),undefined,INK,2.6),strap('M26 51 C28 32 40 12 56 3 L88 12 C76 22 66 36 64 51 Z'),strap('M60 17 L96 26 C92 32 88 36 86 41 L52 31 Z',{gold:.8,ink:3})];
  if(view==='back')return null;
  const toe=(x,y,a,b)=>E(k*x*z,y*z,a*z,b*z,S,INK,2.6);
  return [sole(q('M-46 38 C-52 52 -44 60 -30 60 L32 60 C46 60 52 52 46 38 Z')),skin(q(`M${-e} 0 C${-e} 10 -38 18 -38 36 C-38 50 -26 53 0 53 C28 53 40 50 40 36 C40 18 ${e} 10 ${e} 0`),-k*p.r.ankle,k*p.r.ankle),toe(28,43,8,9),toe(14,45,8.5,10),toe(-1,46,9,10.5),toe(-20,45,13,12),strap('M-48 44 C-48 22 -30 8 -2 6 C28 6 48 20 49 42 C42 40 38 36 34 32 C18 24 -16 24 -32 34 C-36 38 -42 42 -48 44 Z')];
}
/** Slippers as in the family picture: a strap on both sides of the foot that meets between the big toe and the next. */
export function foot(p,view,s){
  const S=p.skin,SHOE=p.shoe,z=p.foot,side=view==='left'||view==='right',a=p.r.ankle,f=view==='left'?-1:1,up=p.lower==='trousers'?34:0,thong=(d,w=1)=>[P(d,undefined,INK,15.5*w),P(d,undefined,SHOE,9.6*w),{m:[1,0,0,1,-1,-1.6],g:[P(d,undefined,light(SHOE,.25),2.4*w,.8)]}];
  const i=W/2-.5,cap=(l,r)=>up?`L${r-i*Math.sign(r-l)} ${-up} L${l+i*Math.sign(r-l)} ${-up} Z`:'L'+Array.from({length:13},(_,j)=>{const w=Math.PI*j/12,h=Math.abs(r-l)/2-i,m=(l+r)/2;return `${n(m+h*Math.cos(w)*Math.sign(r-l))} ${n(-h*Math.sin(w))}`;}).join(' L')+' Z';
  const skin=(edge,l,r)=>{const d=`${edge} ${cap(l,r)}`;return [P(edge,undefined,INK,W),P(d,S),{clip:d,g:[{m:[1,0,0,1,-3,-3],g:[P(edge,undefined,blend(S,'#a0461a',.6),10,.26)]},{m:[1,0,0,1,2,2],g:[P(edge,undefined,light(S,.45),4,.5)]}]},P(edge,undefined,INK,W)];},sole=d=>[form(d,dark(SHOE,.12),{gold:.5,soft:.2,size:40})];
  if(p.barefoot){
    const k=side?f:s,q=d=>map(d,(x,y)=>[k*x*z,y*z]),e=n(a/z);
    return [skin(q(side?`M${-e} 0 C${-e-2} 20 ${-e-10} 60 -24 60 L${e+16} 60 C${e+42} 60 ${e+44} 36 ${e+26} 24 C${e+12} 16 ${e} 10 ${e} 0`:`M${-e} 0 C${-e} 12 -58 18 -59 38 C-60 54 -46 60 -24 60 L46 60 C72 60 80 46 74 32 C68 18 ${e} 12 ${e} 0`),-k*a,k*a),view!=='back'&&P(q(side?`M${e+2} 40 L${e+3} 57 M${e+18} 39 L${e+20} 56`:'M12 42 L10 57 M31 40 L31 57 M50 38 L53 54'),undefined,INK,2.9)];
  }
  if(p.slippers===false)return p.sneaker?sneaker(p,view,s):p.plain?loafer(p,view,s):shoe(p,view,s);
  if(p.slide&&view!=='back')return slide(p,view,s,skin,sole);
  if(side){
    const q=d=>map(d,(x,y)=>[f*x*z,y*z]),e=n(a/z),edge=q(`M${-e} 0 C${-e} 14 -34 24 -35 36 C-35 47 -20 49 0 49 L92 49 C114 49 122 42 119 31 C116 21 105 17 95 15 C70 9 ${e+14} 4 ${e} 0`);
    return [sole(q('M-41 40 C-46 54 -40 60 -26 60 L106 60 C124 60 132 52 129 42 C122 49 108 50 90 49 L-18 49 C-30 49 -38 46 -41 40 Z')),skin(edge,-f*a,f*a),P(q('M100 47 C97 39 99 31 105 26 M110 46 C107 40 109 34 114 30'),undefined,INK,2.6),P(q('M-14 20 Q-9 27 -13 34'),undefined,blend(S,'#8a3512',.5),2.4,.7),thong(q('M8 47 C20 26 48 12 86 24 L93 33'),z**.5)];
  }
  // Toes point outwards a little; `s` is the side of the picture this foot is on.
  const q=d=>map(d,(x,y)=>[-s*x*z,y*z]),e=n(a/z);
  if(view==='back')return [sole(q('M-46 36 C-52 52 -44 60 -30 60 L30 60 C42 60 47 50 41 34 L-40 30 Z')),thong(q('M-42 42 C-46 26 -40 14 -30 10'),z**.5),thong(q('M39 40 C41 26 36 16 29 12'),z**.5),skin(q(`M${-e} 0 C${-e} 10 -36 16 -37 33 C-37 52 37 52 37 33 C36 16 ${e} 10 ${e} 0`),s*a,-s*a),P(q('M-12 14 Q-9 24 -12 32 M12 14 Q9 24 12 32'),undefined,blend(S,'#8a3512',.5),2.2,.55)];
  const T=d=>map(d,(x,y)=>[-s*(x-1173)*.549*z,(y-396)*.549*z]),edge=map(`M${1173-e/.549} 396 C${1167-e/.549} 404 1102 408 1085 414 C1062 424 1048 442 1050 460 C1054 478 1085 476 1120 478 C1160 482 1185 472 1200 457 C1225 442 1255 434 1258 420 C1254 408 ${1179+e/.549} 404 ${1173+e/.549} 396`,(x,y)=>[-s*(x-1173)*.549*z,(y-396)*.549*z]);
  const toe=(x,y,rx,ry)=>E(-s*(x-1173)*.549*z,(y-396)*.549*z,rx*.549*z,ry*.549*z,S,INK,2.6);
  return [sole(T('M1046 452 C1034 476 1040 499 1070 503 C1110 508 1160 508 1190 500 C1225 488 1252 470 1264 448 C1271 432 1268 420 1258 415 L1080 436 Z')),skin(edge,s*a,-s*a),toe(1062,457,12,14),toe(1079,460,12,16),toe(1098,462,12,17),toe(1117,464,12,17),toe(1153,462,27,18),P(T('M1142 452 Q1152 446 1162 453'),undefined,blend(S,'#8a3512',.6),2,.8),thong(T('M1072 434 C1084 408 1112 408 1128 428 L1136 444'),z**.5),thong(T('M1136 444 C1146 418 1190 402 1254 430'),z**.5)];
}
const SKIRT={
  /** Standing, striding and sitting are three drawings of the same skirt: a skirt cannot be bent like a limb. */
  front:{stand:['M-72 534 L72 534 C94 494 112 380 122 290 C130 224 136 186 139 152 Q122 146 104 140 Q86 124 44 128 Q20 128 4 136 Q-24 124 -60 130 Q-88 132 -100 144 Q-120 146 -139 152 C-136 186 -130 224 -122 290 C-112 380 -94 494 -72 534 Z',['M-56 530 C-72 400 -92 250 -98 146','M-26 530 C-36 400 -50 250 -56 132','M10 530 C10 400 8 250 5 138','M44 530 C54 400 70 250 78 130','M64 530 C80 400 98 250 106 142'],['M10 530 C10 400 8 250 5 138 L44 128 C40 250 30 400 10 530 Z','M64 530 C80 400 98 250 106 142 L139 152 C130 240 110 400 64 530 Z']]},
  side:{stand:['M-58 548 L52 548 C66 500 76 400 84 300 C92 220 100 180 104 150 Q84 138 62 140 Q36 126 6 132 Q-26 126 -56 138 Q-80 138 -106 150 C-102 200 -94 260 -86 330 C-80 420 -78 500 -58 548 Z',['M-36 530 C-52 400 -66 250 -74 144','M-6 530 C-12 400 -22 250 -28 132','M22 530 C28 400 36 250 40 134'],['M-6 530 C-12 400 -22 250 -28 132 L6 132 C6 250 4 400 -6 530 Z']],
    stride:['M-58 548 L52 548 C78 500 104 400 124 300 C140 230 158 188 166 158 Q130 142 100 146 Q56 124 6 132 Q-46 124 -96 144 Q-130 142 -166 158 C-154 200 -134 270 -116 340 C-98 430 -84 500 -58 548 Z',['M-40 530 C-70 400 -104 250 -118 148','M-8 530 C-20 400 -40 250 -50 132','M22 530 C44 400 76 250 88 144'],['M-8 530 C-20 400 -40 250 -50 132 L6 132 C6 250 4 400 -8 530 Z']]}
};
/** The same skirts with a straight hem and no folds, as on the cinematic sheets. */
const SMOOTH={front:{stand:['M-72 534 L72 534 C96 470 126 300 139 156 Q0 136 -139 156 C-126 300 -96 470 -72 534 Z',[],[]]},side:{stand:['M-58 548 L52 548 C66 480 92 300 104 156 Q0 136 -106 156 C-94 300 -72 480 -58 548 Z',[],[]],stride:['M-58 548 L52 548 C78 480 144 300 166 160 Q0 136 -166 160 C-146 300 -84 480 -58 548 Z',[],[]]}};
/** Where the skirt of one of the other people begins and ends, and how much wider than the mother's it is there. */
export function skirtSpan(p,side){
  const gown=p.garment==='dress',[a,b]=p.seam&&!gown?[.9,.8]:p.skirt[side?'side':'front'];return {top:gown?waistOf(p):p.waist-11,hem:p.skirt.hem,a:gown&&!p.seam?fitAt(p,598,side)[1]:a,b};
}
/** The skirt of the mother fitted to a person: from the waist, or from the belt of a dress, to over the ankles; a child's ends under the knees. */
const skirtFit=(p,side)=>{if(p.skirt){const {top,hem,a,b}=skirtSpan(p,side);return ([x,v])=>{const t=(534-v)/382;return [x*mix(a,b,Math.max(0,Math.min(1,t))),t<=0?top+(v-534):mix(top,hem,t)];};}const top=p.garment==='dress'?waistOf(p):p.waist-11,hem=p.who==='child'?168:p.skirtHem??152,wide=p.who==='child'?.86:p.who==='father'?1.3:1,waist=p.garment==='dress'&&p.who==='child'?1.02:wide;return ([x,v])=>{const t=(534-v)/382;return [x*mix(waist,wide,Math.max(0,Math.min(1,t*3))),t<=0?top+(v-534):mix(top,hem,t)];};};
/** The lower half of the apron, from the crease under the bib to over the hem of the skirt, whose measures it has. There is none behind. */
export function apron(p,view,variant,reshape=q=>q){
  const c=p.apron,side=view==='left'||view==='right',f=view==='left'?-1:1,knee=p.hip-p.knee,line=(d,w,o)=>P(d,undefined,dark(c,.62),w,o),hang=(d,open,folds)=>form(d,c,{edge:open,ink:4.4,soft:.22,folds});
  if(variant==='sit'){
    const k=(p.x.hip+p.r.hip)/90,T=n((p.waist+71-p.hip)/k),q=side?d=>map(d,(x,y)=>[f*x,y]):d=>d;
    if(side){const o=`L48 -58 C100 -54 160 -52 ${knee+8} -49 C${knee+50} -46 ${knee+52} -10 ${knee+50} 30 L${knee+54} 92 Q${knee+30} 102 ${knee+4} 94 C${knee} 60 ${knee-16} 36 ${knee-40} 26 C110 14 60 4 24 -4`;return hang(q(`M20 ${-T} L64 ${-T} ${o} Z`),q(`M64 ${-T} ${o} L20 ${-T}`),[crease(q(`M60 -30 C100 -34 150 -34 ${knee+4} -28`),c,2.2,.5)]);}
    const o=`L66 ${-T} C76 -46 88 -10 92 30 C96 80 98 116 99 146 Q50 160 0 156 Q-50 160 -99 146 C-98 116 -96 80 -92 30 C-88 -10 -76 -46 -66 ${-T}`;
    return [{m:[n(k),0,0,n(k),0,0],g:hang(`M-66 ${-T} ${o} Z`,`M66 ${-T} ${o.slice(o.indexOf('C'))}`,[P('M-90 24 Q-46 54 0 32 Q46 54 90 24 L92 48 Q46 76 0 54 Q-46 76 -92 48 Z',dark(c,.5),undefined,0,.22),line('M-52 60 Q0 70 52 60 L50 112 Q48 126 34 128 Q0 134 -34 128 Q-48 126 -50 112 Z',2.6,.85),line('M-90 134 Q-46 146 0 142 Q46 146 90 134',1.8,.5)])}];
  }
  const fitted=skirtFit(p,side),q=d=>map(about(0,p.hip,f)(map(d,(x,v)=>reshape(fitted([x,v])))),(x,y)=>[x,y]);
  if(side){const [a,b,e]=variant==='stride'?[78,112,134]:[68,79,89],o=`C56 590 55 560 54 540 C${a} 490 ${b} 380 ${e} 268 Q${e-28} 250 32 258`;return hang(q(`M20 616 L55 616 ${o} C30 380 22 500 20 616 Z`),q(`M55 616 ${o} C30 380 22 500 20 616`),[line(q(`M${a-8} 552 L30 548 M30 548 L36 440 C38 420 50 410 ${b} 410`),2.6,.85),line(q(`M${e} 284 Q${e-28} 268 34 274`),1.8,.5)]);}
  const o='C66 590 72 560 76 534 C86 460 98 340 102 262 Q52 240 0 240 Q-52 240 -102 262 C-98 340 -86 460 -76 534 C-72 560 -66 590 -59 616';
  return hang(q(`M-59 616 L59 616 ${o} Z`),q(`M59 616 ${o}`),[line(q('M-59 614 Q0 604 59 614'),2,.45),line(q('M-53 552 Q0 544 53 552 L57 446 C57 424 46 414 34 411 Q0 404 -34 411 C-46 414 -57 424 -57 446 Z'),2.8,.9),line(q('M-96 284 Q0 256 96 284'),1.8,.5)]);
}
export function skirt(p,view,variant,reshape=q=>q){
  const c=p.low,pattern=p.garment==='dress'?p.pattern:undefined,side=view==='left'||view==='right',fitted=skirtFit(p,side),f=view==='left'?-1:1,A=about(0,p.hip,f),mirror=view==='back'?-1:1;
  if(variant!=='sit'){const [d,lines,shades]=p.plain?SMOOTH[side?'side':'front'][variant]:SKIRT[side?'side':'front'][variant],B=q=>map(A(map(q,(x,v)=>reshape(fitted([x,v])))),(x,y)=>[mirror*x,y]);return form(B(d),c,{pattern,folds:[shades.map(q=>P(B(q),dark(c,.5),undefined,0,.3)),lines.map(q=>crease(B(q),c,2.6,.75)),p.seam&&p.garment==='dress'?[-60,-44,-30,-14,4,20,36,50,64].map(x=>crease(B(`M${x*.8} 534 Q${x*.9} 500 ${x} ${470-Math.abs(x)*.4}`),c,2.2,.6)):view==='back'&&crease(A('M0 540 L0 470'),c,2,.6)]});}
  // Sitting: over the thighs to the knees, then down in front of the shins. The heights are those of the hip, y down.
  // `k` fits it to the width of the hips. A dress has no waistband: its skirt goes on up to the belt.
  const knee=p.hip-p.knee,k=p.skirt?(p.x.hip+p.r.hip)/90:p.who==='child'?.86:1,rise=p.garment==='dress'?waistOf(p)-p.hip+6:0,T=n(Math.max(56,rise/k)),drop=p.skirt?.drape??1,falls=q=>drop===1?q:map(q,(x,y)=>[x,y>24?24+(y-24)*drop:y]);// `drape`: how far it hangs down in front of short shins.
  if(side){const B=q=>map(falls(q),(x,y)=>[f*x,y]);return form(B(`${rise>58?`M-46 ${-rise} L46 ${-rise} L48 -58`:'M-52 -58 L48 -58'} C100 -52 160 -50 ${knee+8} -47 C${knee+48} -44 ${knee+50} -10 ${knee+48} 30 L${knee+54} 132 Q${knee+30} 142 ${knee+4} 134 Q${knee-24} 142 ${knee-52} 130 C${knee-46} 100 ${knee-54} 66 ${knee-70} 50 C120 46 40 48 -20 46 C-58 44 -64 10 -58 -20 Z`),c,{folds:[crease(B(`M-30 -44 C60 -36 150 -34 ${knee+4} -28 C${knee+24} -20 ${knee+24} 30 ${knee+26} 128`),c,2.6,.7),crease(B(`M-40 0 C40 8 130 4 ${knee-20} 14 C${knee-4} 30 ${knee-8} 80 ${knee-6} 130`),c,2.6,.7),P(B(`M-58 20 C40 30 130 26 ${knee-60} 34 L${knee-50} 130 L-60 60 Z`),dark(c,.5),undefined,0,.28)]});}
  const waist=T>56?[`M-72 ${-T} L72 ${-T} C76 ${-T*.7} 98 -46 106 30`,`C-98 -46 -76 ${-T*.7} -72 ${-T} Z`]:['M-80 -56 L80 -56 C96 -40 104 -10 106 30','C-104 -10 -96 -40 -80 -56 Z'];
  return [{m:[n(k),0,0,n(k),0,0],g:form(falls(p.plain?`${waist[0]} C112 90 116 140 118 176 Q0 194 -118 176 C-116 140 -112 90 -106 30 ${waist[1]}`:`${waist[0]} C112 90 116 140 118 176 Q92 188 66 182 Q30 194 0 180 Q-34 194 -70 182 Q-94 188 -118 176 C-116 140 -112 90 -106 30 ${waist[1]}`),c,{folds:[P('M-96 24 Q-48 58 0 34 Q48 58 96 24 L98 50 Q48 80 0 56 Q-48 80 -98 50 Z',dark(c,.5),undefined,0,.3),crease('M-92 20 Q-48 52 -6 30 M92 20 Q48 52 6 30',c,2.6,.7),!p.plain&&crease('M-60 50 C-66 100 -68 140 -70 180 M-6 50 C-4 100 -2 140 0 178 M56 50 C62 100 66 140 66 180',c,2.6,.7)]})}];
}
/** One arm part. `s` is the side of the picture, `near` says whether it is seen from outside against the body. The lengths are those of the person unless a pose needs others. */
/** `lift` is 0 for a hanging arm and 1 for one held out from the shoulder. */
export function armParts(p,view,s,[up,fore]=p.arm,lift=0){
  // The sleeve is cut to the armhole: on its inner side it is narrower, most of all at the top, so it hangs beside the chest and what is on it.
  const hole=p.armhole??1,cap=mix(hole<1?.74:1,.2,lift),slim=view==='left'||view==='right'?1:hole,inside=(q,w,t=0)=>{const v=hole<1?hole+.18*t:1;return slim===hole?q*s<0?w*v:w:w*(1+v)/2;};
  // From the front the shoulder runs on into the sleeve; only the seam up from the armpit shows. The higher the arm, the further it goes round the armhole, and the sleeve ends there instead of on the chest.
  const seam=len=>{const u=-s*r*slim,m=(u+s*r)/2,to=mix(.29,1,lift)*Math.PI,arc=Array.from({length:13},(_,i)=>`${n(m+(u-m)*Math.cos(to*i/12))} ${n(-Math.abs(u-m)*cap*Math.sin(to*i/12))}`);return !side&&P(`M${n(-s*inside(-s,r+(hole<1?1.4:0),.36))} ${n(len*.36)} L${arc.join(' L')}`,undefined,INK,3.4);};
  const who=p.who,side=view==='left'||view==='right',f=view==='left'?-1:1,{shoulder:r,elbow:e,wrist:w}=p.r,c=p.top,pattern=p.pattern,thumb=side?f:-s,S=p.skin,rings=side?4.4:0,skinFold=blend(S,'#8a3512',.55),ends=s<0||side,rolled=p.sleeve==='rolled';
  if(p.sleeve==='long'){
    const q=mix(r,e+5,.9),z=w+5.5,at=v=>v*fore/(who==='father'?140:122);
    return {upper:[limb({bold:p.plain,len:up,left:[[0,inside(-1,r)],[.5,mix(inside(-1,r),q,.4)],[1,q]],right:[[0,inside(1,r)],[.5,mix(inside(1,r),q,.4)],[1,q]],color:c,pattern,cloth:true,cap,ring:rings,inkFrom:ends?[0,side?0:.3]:[.3,0],folds:[fold(c,-r,up*.42,6,up*.3,10,.28),fold(c,r,up*.6,-8,up*.48,11,.3),fold(c,-r,up*.86,2,up*.78,8,.26)]}).items,seam(up)],
      forearm:limb({bold:p.plain,len:fore-5,left:[[0,q-1],[.6,mix(q,z,.6)],[1,z]],right:[[0,q-1],[.6,mix(q,z,.6)],[1,z]],color:c,pattern,cloth:true,end:4,folds:[fold(c,-q,at(40),5,at(28),9,.28),fold(c,q,at(76),-5,at(66),8,.28),crease(`M${-z-3} ${fore-20} Q0 ${fore-12} ${z+3} ${fore-20}`,c,2.4,.8)]}).items,hand:hand(p,thumb),cloth:true};
  }
  const forearm=limb({bold:p.plain,len:fore,left:[[0,e],[.3,e+(p.plain?0:who==='father'?3.5:1.8)],[1,w]],right:[[0,e],[.34,e+(p.plain?0:who==='father'?1.5:.6)],[1,w]],color:S,ring:rolled?W:0}).items;
  let upper;
  if(rolled){
    const k=r/40,a=v=>v*k,sleeve=limb({bold:p.plain,len:up-a(22),left:[[0,inside(-1,r)],[.5,inside(-1,r+2,.5)],[1,inside(-1,r+4,1)]],right:[[0,inside(1,r)],[.5,inside(1,r+2,.5)],[1,inside(1,r+4,1)]],color:c,pattern,cloth:true,cap,end:4,ring:rings,inkFrom:ends?[0,side?0:.2]:[.2,0],folds:[fold(c,-r,a(70),6,a(52),11,.28),fold(c,r,a(96),-8,a(78),12,.3),fold(c,-r,a(124),2,a(112),9,.26)]}).items;
    const cuff=((l,r)=>`M${-l-5} ${up-a(54)} C${-l-9} ${up-a(38)} ${-l-9} ${up-a(22)} ${-l-4} ${up-a(9)} Q0 ${up+a(4)} ${r+4} ${up-a(9)} C${r+9} ${up-a(22)} ${r+9} ${up-a(38)} ${r+5} ${up-a(54)} Q0 ${up-a(42)} ${-l-5} ${up-a(54)} Z`)(inside(-1,r+2,1),inside(1,r+2,1));
    upper=[sleeve,seam(up),form(cuff,p.cuff??blend(light(c,.4),'#c9a98a',.35),{gold:.6,soft:.26,folds:[crease(`M${-r} ${up-a(34)} Q-6 ${up-a(20)} ${r-8} ${up-a(28)} M${-r+14} ${up-a(22)} Q6 ${up-a(12)} ${r} ${up-a(20)} M${-r+4} ${up-a(44)} Q0 ${up-a(32)} ${r-16} ${up-a(40)}`,p.cuff??c,2.2,.6)]})];
  }else{
    const [len,outer,inner]=p.cuffed,h=(outer+inner)/2,z=len/84,b=Math.max(40,h+9),bare=limb({bold:p.plain,len:up,left:[[0,e+1],[.7,e+1.5],[1,e]],color:S,up:0,inkFrom:[.4,.4],folds:[P(`M${-b} ${len-6} L${b} ${len-6} L${b} ${len+9} Q0 ${len+18} ${-b} ${len+9} Z`,blend(S,'#8a3a12',.5),undefined,0,.6)]}).items;
    // A light edge, or one turned up in the cloth of the shirt.
    const t=p.trim,trim=t&&P(`M${-b-8} ${len-t.h} Q0 ${len-t.h+10} ${b+8} ${len-t.h} L${b+8} ${len+24} L${-b-8} ${len+24} Z`,t.color??light(c,.06),INK,3.8);
    // The sleeve widens all the way down, from the front more on its outer side; it is as wide in every view.
    // A broad chest leaves more of a short sleeve in sight when the arm goes up.
    const free=p.overalls?.1:.3,edge=q=>{const w=side?h:q*s>0?outer:inner;return [[0,r],[.5,mix(r,w,.55)],[1,w]];};
    const sleeve=limb({bold:p.plain,len,left:edge(-1),right:edge(1),color:c,pattern,cloth:true,end:5,ring:rings,inkFrom:ends?[0,side?0:free]:[free,0],folds:[fold(c,-r,48*z,4,34*z,8,.28),fold(c,r,66*z,-4,52*z,9,.3),trim||crease(`M${-h-2} ${len-10} Q0 ${len} ${h+2} ${len-10}`,c,1.8,.65)]}).items;
    upper=[bare,sleeve,seam(len)];
  }
  if(!p.plain)forearm.push(P(`M${-e*.35} ${fore*.12} q${e*.35} 5 ${e*.7} 0`,undefined,skinFold,2.2,view==='back'?.7:.3));
  return {upper,forearm,hand:hand(p,thumb),cloth:rolled};
}
/** Hands that do something, each in one outline from one side of the wrist to the other; the units are their own. A pointing hand is drawn along its finger. */
const HANDS={
  open:{at:[138,530],d:'M168 522 C171 550 187 566 196 585 C205 602 217 618 215 630 C211 646 196 645 190 634 C183 621 176 607 166 596 C163 622 162 650 160 680 C157 699 138 699 137 680 C136 660 136 642 133 628 C130 646 126 665 121 684 C114 701 96 696 97 680 C99 660 103 642 104 626 C99 642 93 658 87 672 C79 688 63 682 66 666 C70 650 77 634 81 618 C76 627 72 635 66 641 C55 650 45 640 50 628 C58 610 70 595 78 578 C88 558 105 550 108 522',lines:'M166 596 Q163 588 157 584'},
  fist:{at:[577,556],d:'M607 545 C606 573 621 575 635 591 C646 604 636 628 628 645 C624 657 614 659 610 654 C608 668 595 677 584 672 C580 686 562 690 552 684 C536 688 522 676 516 660 C510 640 512 612 524 596 C536 580 548 575 547 545',lines:'M588 595 C602 602 614 610 612 622 C606 634 605 644 610 654 M566 604 C576 622 592 640 610 654 M545 616 C552 640 566 660 584 672 M528 634 C534 654 542 670 555 683'},
  point:{at:[736,600],along:true,d:'M722 570 C745 570 762 562 782 562 C802 559 815 566 830 566 L900 565 C918 566 918 590 900 591 L846 595 C863 602 862 620 850 624 C863 632 859 648 846 650 C851 662 838 673 824 670 C800 675 762 662 746 644 C738 633 735 630 722 630',lines:'M846 595 C828 598 812 588 802 574 M784 600 C798 594 814 606 838 601 M850 624 C830 629 806 628 797 616 M846 650 C824 655 798 648 794 634'}
};
/** A hand that waves, holds or points, hanging from the wrist like the other one, thumb towards `turn`. */
export function busyHand(p,kind,turn){
  const h=HANDS[kind],k=.64*p.hand,S=p.skin,q=d=>map(d,(x,y)=>{const u=x-h.at[0],v=y-h.at[1];return h.along?[-turn*v*k,u*k]:[turn*u*k,v*k];}),edge=q(h.d),r=p.r.wrist-W/2+.5;
  return [P(edge,undefined,INK,W),P(edge+' Z',S),E(0,0,r,r,S),{clip:edge+' Z',g:[{m:[1,0,0,1,-3,-3],g:[P(edge,undefined,blend(S,'#a0461a',.6),9,.26)]},{m:[1,0,0,1,2,2],g:[P(edge,undefined,light(S,.45),4,.5)]}]},P(q(h.lines),undefined,INK,2.9),P(edge,undefined,INK,W)];
}
/** One leg part. */
export function legParts(p,view,s,variant,[thigh,shin]=[p.hip-p.knee,p.knee-p.ankle]){
  const who=p.who,dressed=p.lower,long=dressed==='trousers',side=view==='left'||view==='right',f=view==='left'?-1:1,h=p.r.hip,[k,a]=long?p.pants:p.bare,S=p.skin,c=p.low,inner=who==='father'?.2:.24,ink=side?[0,0]:s<0?[0,inner]:[inner,0],bow=(l,r)=>f>0||!side?[l,r]:[r,l];
  // From the front somebody who sits points the thighs at the viewer: a short thigh with a round knee takes the place of the long one.
  if(variant==='sit'){
    const len=Math.min(thigh,who==='father'?50:who==='mother'?44:36);
    if(long||dressed==='shorts'&&view==='back')return {thigh:limb({bold:p.plain,len,left:[[0,h],[1,k+7]],color:c,cloth:true,inkFrom:ink,folds:[crease(`M${-k*.7} ${len-8} Q0 ${len+14} ${k*.7} ${len-8}`,c,2.4,.6),fold(c,-h,6,14,18,10,.26)]}).items,len};
    if(dressed!=='shorts')return {thigh:limb({bold:p.plain,len,left:[[0,h-6],[1,k+4]],color:S,inkFrom:ink}).items,len};
    return {thigh:[limb({bold:p.plain,len,left:[[0,k+6],[1,k+5]],color:S,inkFrom:[.5,.5]}).items,limb({bold:p.plain,len:p.overalls?34:24,left:[[0,h],[1,h+3]],color:c,cloth:true,end:9,inkFrom:ink,folds:[crease(`M${-h} 14 Q0 32 ${h} 14`,c,1.9,.65)]}).items],len};
  }
  if(long){
    const [l,r]=p.plain?[[[0,h],[1,k]],[[0,h],[1,k]]]:bow([[0,h],[.55,k+4],[1,k]],[[0,h],[.55,k+3],[1,k]]),[cl,cr]=p.plain?[[[0,k],[1,a]],[[0,k],[1,a]]]:bow([[0,k],[.35,k+(side?4:1)],[1,a]],[[0,k],[.35,k-1],[1,a+(side?-1:0)]]),q=thigh/215;
    return {thigh:limb({bold:p.plain,len:thigh,left:l,right:r,color:c,cloth:true,inkFrom:ink,folds:[fold(c,-h,58*q,10,96*q,9,.24),crease(`M${-h*.1} ${40*q} Q${h*.12} ${110*q} ${h*.02} ${thigh-14}`,c,2,.5),fold(c,k,thigh-34,-6,thigh-10,9,.24)]}).items,
      shin:limb({bold:p.plain,len:shin+10,left:cl,right:cr,color:c,cloth:true,end:7,inkFrom:[0,0],folds:[!p.plain&&P(`M${-k*.72} ${shin-32} Q0 ${shin-58} ${k*.62} ${shin-24} Q0 ${shin-42} ${-k*.72} ${shin-32} Z`,dark(c,.5),dark(c,.6),1.6,.75),fold(c,k,shin-74,-4,shin-52,9,.3),fold(c,-k,shin-98,4,shin-84,8,.24),crease(`M${-k-2} ${shin-2} Q0 ${shin+11} ${k+2} ${shin-2}`,c,1.8,.6)]}).items};
  }
  const [cl,cr]=p.plain?[[[0,k],[1,a]],[[0,k],[1,a]]]:side?bow([[0,k],[.34,k+(who==='mother'?1:4.5)],[1,a]],[[0,k],[.4,k-5],[1,a]]):[[[0,k],[.34,k+2],[1,a]],[[0,k],[.34,k+1],[1,a]]],cap=blend(S,'#8a3512',.45);
  // A thick knee is flat on top, or it would lie over the hem of the shorts.
  const shinItems=limb({bold:p.plain,len:shin,cap:dressed==='shorts'&&who==='child'&&k>32?28/k:1,left:cl,right:cr,color:S,inkFrom:[0,0],folds:p.plain?[]:view==='back'?[P(`M${-k*.5} 0 Q0 9 ${k*.5} 0`,undefined,cap,2.4,.7)]:[P(`M${-k*.44} -8 Q${-k*.36} 13 0 15 Q${k*.36} 13 ${k*.44} -8`,undefined,cap,2.4,side?.35:.6)]}).items;
  if(dressed!=='shorts')return {thigh:limb({bold:p.plain,len:thigh,left:[[0,h-2],[.6,k+7],[1,k]],color:S,inkFrom:ink}).items,shin:shinItems};
  const hem=thigh-(who==='child'?32:46),wide=h+7,b=Math.max(60,h+12);
  return {thigh:[limb({bold:p.plain,len:thigh,left:[[0,k+6],[1,k]],color:S,up:-60,inkFrom:[.6,.6],folds:[P(`M${-b} ${hem} L${b} ${hem} L${b} ${hem+12} Q0 ${hem+22} ${-b} ${hem+12} Z`,blend(S,'#8a3a12',.5),undefined,0,.6)]}).items,
    limb({bold:p.plain,len:hem,left:[[0,h],[1,wide]],right:[[0,h],[1,wide]],color:c,cloth:true,end:6,inkFrom:ink,folds:[fold(c,-h,24,10,44,8,.24),fold(c,h,34,-6,52,8,.26),crease(`M${-wide-2} ${hem-10} Q0 ${hem+2} ${wide+2} ${hem-10}`,c,1.9,.65)]}).items],shin:shinItems};
}

/** Everything one view of one person is made of. `at` is where the joint lies from the parent's joint, y down; `rest` is how far the part is turned when the person stands.
 * `order` counts from the back to the front. A `variant` takes the place of the part of the same slot while somebody strides or sits. */
export function rigParts(who,view){
  const p=FAMILY[who],side=view==='left'||view==='right',f=view==='left'?-1:1,parts=[],add=(name,parent,at,items,order,o={})=>parts.push({name,slot:o.slot??name,parent,at:at.map(n),rest:0,items,order,...o});
  add('pelvis',null,[0,0],p.bundle?[]:pelvis(p,view),30);
  add('torso','pelvis',[0,p.hip-p.waist],torso(p,view),50);
  add('neck','torso',[side?-4*f:0,p.waist-p.neck],neck(p,view),46);
  add('head','neck',[side?6*f:0,p.neck-p.neckTop],[],0);const head=parts.pop(),above=p.neckTop-p.chin,k=HEADS[who].k,own=p.id?wigParts(people[who].hair.id,view,W/k,{hair:p.hair,old:p.grey}).map(h=>({...h,items:[{m:[k,0,0,k,0,above],g:h.items}]})):[];
  for(const h of [...headParts(who,view,p.skin,above),...own]){const place={head:62,hair_front:64,ear:68,ears:68,hair_back:h.layer==='back'?44:64,hair_bun:h.layer==='back'?44:66,hair_tail:people[who]?.hair.tail?.over?view==='front'?72:view==='back'?48:74:view==='front'?43:view==='back'?78:66}[h.name];if(h.name==='head')parts.push({...head,items:h.items,order:place});else add(h.name,'head',[0,0],h.items,place,{layer:h.layer});}
  if(p.bundle){add('foot_L','pelvis',[0,p.hip-p.ankle],[],32);return parts;}
  if(['skirt','dress'].includes(p.lower))for(const v of side?['stand','stride','sit']:['stand','sit'])add('skirt_'+v,'pelvis',[0,0],skirt(p,view,v),44,{slot:'skirt',variant:v});
  if(p.apron&&view!=='back')for(const v of side?['stand','stride','sit']:['stand','sit'])add('apron_'+v,'pelvis',[0,0],apron(p,view,v),52,{slot:'apron',variant:v});
  for(const body of ['L','R']){
    // The left of the person is on the right of the picture from the front, and on the left from behind.
    const s=(body==='L')===(view==='front')?1:-1,near=side&&(body==='L')===(view==='left'),depth=side?near?'near':'far':undefined,tag=side?depth:body,o={side:body,...(depth?{depth}:{})},z=side&&!near?0:1;
    const arm=armParts(p,view,s),leg=legParts(p,view,s),[a,b]=p.spread,out=side?f*a:-s*a,down=side?0:-s*b;
    // Seen from the side the arm hangs back by as much as it stands off from the front, so elbows and wrists stay at the same height.
    const arms=z?70:4,legs=side?z?36:14:32,cloth=p.who==='father',cuffs=cloth&&p.sleeve==='rolled',reach=i=>view==='back'?{forward:4+i}:{};
    add('upper_arm_'+tag,'torso',[side?-3*f:s*p.x.shoulder,p.waist-p.shoulder],arm.upper,arms+(cuffs?3:0),{...o,...reach(cuffs?3:0),rest:side&&!near?-out:out});
    add('forearm_'+tag,'upper_arm_'+tag,[0,p.arm[0]],arm.forearm,arms+1,{...o,...reach(1),rest:side&&!near?out:down-out});
    add('hand_'+tag,'forearm_'+tag,[0,p.arm[1]],arm.hand,arms+2,{...o,...reach(2),rest:0});
    // The far leg of the other people stands a little before the near one, turned at the hip so that nothing shows at the waist.
    const hip=[side?0:s*p.x.hip,0],turn=side?p.id?f*(near?1.3:-2.4):0:-s*2.4;
    add('thigh_'+tag,'pelvis',hip,leg.thigh,legs+(cloth?1:0),{...o,rest:turn,slot:'thigh_'+tag,variant:'stand'});
    if(!side){const sit=legParts(p,view,s,'sit');add('thigh_'+tag+'_sit','pelvis',hip,sit.thigh,legs+4,{...o,slot:'thigh_'+tag,variant:'sit',length:sit.len});}
    add('lower_leg_'+tag,'thigh_'+tag,[0,p.hip-p.knee],leg.shin,legs+2,{...o,rest:-turn*.6});
    add('foot_'+tag,'lower_leg_'+tag,[0,p.knee-p.ankle],foot(p,view,s),legs+(cloth?0:3),{...o,rest:-turn*.4});
  }
  return parts;
}

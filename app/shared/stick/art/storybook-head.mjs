/** Heads of Storybook Cartoon 3D that act: the approved heads of the rig with twelve feelings, the mouth shapes of speech and the eyes, after the owner's face sheets.
 * A head is about 1 up and down from the eyes, y down. The heads of the rig have a size of their own, given by `u`: that many units of the rig make 1. */
import {light,dark,blend} from '../paint.mjs';
import {mix} from '../motion.mjs';
import {cuts,cutColors,TIE} from './cuts.mjs';
import {hairBack,hairFront} from './storytime.mjs';
import {headOf} from '../heads.mjs';
import {HEADS,dotEye,headParts,eyesOver,sideFace,sidePoint,stacheOf} from '../bookrig/heads.mjs';
import {kindOf,people} from '../bookrig/people.mjs';
import {map} from '../bookrig/shapes.mjs';
import {wigs,wigParts} from '../bookrig/wigs.mjs';

const INK='#1b0f0a',INKED=.058,GOLD='#f7a94a',n=v=>+v.toFixed(3),clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
const P=(d,f,s,w,o)=>({d,f,s,w,...(o===undefined?{}:{o})}),E=(x,y,a,b,f,s,w,o,r)=>({e:[x,y,a,b,r??0],f,s,w,...(o===undefined?{}:{o})});
const L=(x1,y1,x2,y2,...c)=>({l:[x1,y1,x2,y2],c}),glow=(x,y,r,c,a)=>E(x,y,r,r,{q:[x,y,r],c:[[0,c,a],[1,c,0]]});

/** `w`: half the width of the face. An eye is given by its place, half width and half height; a brow by its place, length and thickness; an ear by its place and size. `side`: the front of the eye and of the lips. */
const kin=(who,o,eye,mouth)=>{const p=q=>{const [x,y]=sidePoint(who,q);return [x/o.u,(y+eyesOver(who))/o.u];};return {who,...o,side:{eye:p(eye),size:eye.slice(2).map(v=>v/o.k),mouth:p(mouth)}};};
/** The same, measured from the head itself. */
const kinFrom=id=>{
  const h=HEADS[id],u=+((h.chin-h.eye)*h.k/1.01).toFixed(1),s=v=>v*h.k/u,[[ex,rx,ry,,pr,ps]]=h.eyes,q=h.brow.match(/-?\d+/g).map(Number),xs=q.filter((_,i)=>!(i%2)),ys=q.filter((_,i)=>i%2),face=h.face.match(/-?\d+/g).map(Number).filter((_,i)=>!(i%2));
  return kin(id,{u,k:u/h.k,w:s((Math.max(...face)-Math.min(...face))/2),eye:[s(h.x-ex),s(rx),s(ry)],pupil:[s(pr),s(ps)],brow:[s((Math.min(...ys)+Math.max(...ys))/2-h.eye)-.04,s(Math.max(...xs)-Math.min(...xs)),h.browed],nose:s(h.nose[0]-h.eye),wide:s(h.nose[1]*28)/.122,mouth:s(+h.mouth.match(/-?\d+/g)[1]+9-h.eye)},h.side.eye,h.side.mouth.match(/-?\d+/g).slice(-2).map(Number));
};
export const KIN={
  father:kin('father',{u:87,k:228,w:.684,eye:[.368,.175,.18],pupil:[.108,.134],brow:[-.405,.395,.12],nose:.265,mouth:.53,ear:[.83,.25,.18,.25]},[1118,427,54,36,10.5,28],[1167,546]),
  mother:kin('mother',{u:80,k:203,w:.79,eye:[.424,.187,.202],pupil:[.122,.152],brow:[-.46,.39,.09],nose:.33,mouth:.62,ear:[.89,.3,.175,.265]},[1126,1242,52,35,10,27],[1169,1362]),
  child:kin('child',{u:72.5,k:195,w:.82,eye:[.44,.213,.238],pupil:[.137,.173],brow:[-.5,.4,.105],nose:.315,mouth:.58,ear:[.95,.31,.2,.28]},[1168,2131,68,42,12,32],[1209,2251]),
  ...Object.fromEntries(Object.keys(people).map(id=>[id,kinFrom(id)]))
};
const kinOf=look=>KIN[kindOf(look)];
/** Wrinkles and moustache of a head of its own, over a face around the middle of the eyes. */
function aged(look,kin,side){
  const h=HEADS[kin.who],v=side?h.side:h,k=h.k/kin.u,at=side?([x,y])=>{const [a,b]=sidePoint(kin.who,[x,y]);return [a/kin.u,(b+eyesOver(kin.who))/kin.u];}:([x,y])=>[(x-h.x)*k,(y-h.eye)*k],on=d=>map(d,(x,y)=>at([x,y]).map(q=>q*100)),line=d=>P(d,undefined,blend(look.skin,'#8a3512',.6),4*k*100,.75),mirror={m:[-1,0,0,1,0,0]};
  return {m:[.01,0,0,.01,0,0],g:[h.folds&&[v.lines&&line(on(v.lines)),line(on(v.folds)),!side&&{...mirror,g:[line(on(v.folds))]},v.wing&&line(on(v.wing))]]};
}
const whiskers=(look,kin,side)=>{const h=HEADS[kin.who],v=side?h.side:h;if(!v.stache||look.beard||!look.moustache)return null;const k=h.k/kin.u,on=d=>map(d,(x,y)=>{if(!side)return [(x-h.x)*k*100,(y-h.eye)*k*100];const [a,b]=sidePoint(kin.who,[x,y]);return [a/kin.u*100,(b+eyesOver(kin.who))/kin.u*100];});return {m:[.01,0,0,.01,0,0],g:stacheOf(on(v.stache),on(v.hairs),4.6,light(look.hair,.5))};};
/** Lays drawing units over the head. */
const over=(k,[x,y],wide=1)=>[+(wide/k).toFixed(6),0,0,+(1/k).toFixed(6),n(-x*wide/k),n(-y/k)];
/** Hair in the light: the edge at the upper left is gold, the strands are a little lighter than the hair. */
const lock=(d,c,line,shine,way=1)=>[P(d,c,INK,line),{clip:d,g:[{m:[1,0,0,1,line*.75*way,line*.75],g:[P(d,undefined,shine,line*2)]}]},P(d,undefined,INK,line)];
const shineOf=(look,x1,y1,x2,y2)=>{const c=look.old?'#ffffff':GOLD;return L(x1,y1,x2,y2,[0,c,.95],[.5,c,.5],[.8,c,0]);};
/** How far the forehead lies before the neck, from the side. */
const forehead=who=>Math.max(...[...HEADS[who].side.face.matchAll(/(-?[\d.]+)[ ,]+(-?[\d.]+)/g)].filter(([,,y])=>+y<HEADS[who].ys[1][0]-20).map(([,x])=>+x-HEADS[who].sx))*HEADS[who].k;
/** The drawing of the hair sheets for a cut: the one a look asks for, or the one that belongs to the hair a story describes. */
// Loose long hair has no drawing from behind on the storybook rig, so the cinematic people wear the straight one.
const wigOf=look=>[look.book,look.cinema&&look.cut==='long'?'straight':look.cut].find(name=>wigs[name]);
const own=look=>['messy','side','bun'].includes(look.cut)||!!wigOf(look);
// From the side these ragged cuts share the tufts of messy hair.
const ragged=new Set(['spiky','anime','messyhair','messyfringe','eyefringe','pixiecut','pixie','crop','swept','quiff','wolf','shag','fluffy','sketch','undercut']);
/** The head of the rig for one view, without its face: skin, ears, and hair in front of and behind the neck. `tucked`: from the front the hair lies over the ears, `covers`: from the side too. Hair made for another face is fitted to this one. */
function rigHead(look,kin,view){
  const {who}=kin,wig=look.cut==='bun'?'mother':look.child?'child':'father',o={hair:look.hair,old:look.old,bare:true},at=(w,parts)=>parts.map(p=>({...p,items:{m:[1/kin.u,0,0,1/kin.u,0,eyesOver(w)/kin.u],g:p.items}})),mine=at(who,headParts(who,view,look.skin,0,o)),isHair=p=>p.name.startsWith('hair');
  const other=Object.values(KIN).find(q=>q.who===wig),k=kin.w*kin.u/(other.w*other.u),over=v=>(v.ys[0][1]-v.eye)*v.k,/* On a cinematic head the hair is as high as its own crown, or a hole shows over the forehead. */fit=look.cinema?Math.min(1,over(HEADS[who])/(over(HEADS[wig])*k)):1,hair=wig===who?mine.filter(isHair):at(wig,headParts(wig,view,look.skin,0,o)).filter(isHair).map(p=>({...p,items:{m:[k,0,0,k*fit,0,0],g:[p.items]}})),get=(list,f)=>list.filter(f).map(p=>p.items);
  if(wigOf(look)){
    // Fitted to the width of this face and to its crown. A wide face with a low forehead gets lower hair, or it would hang over the eyes.
    const id=wigOf(look),w=wigs[id].who,H=HEADS[w],K=H.k,q=Object.values(KIN).find(v=>v.who===w),crown=over,k=kin.w*kin.u/(q.w*q.u),/* The higher forehead of a teenager stretches the hair of the others: lifted, it would leave the nape bare. */tall=crown(HEADS[who])/(crown(H)*k),low=HEADS[who].young&&H.dot?tall:Math.min(1,tall),top=(crown(HEADS[who])-crown(H)*k*low)/kin.u,reach=Math.min(1.1,Math.max(.7,forehead(who)/(forehead(w)*k))),parts=wigParts(id,view,5.2/K,{low,reach,hair:look.hair,old:look.old,skin:look.skin}).map(p=>({...p,items:{m:[k*K/kin.u,0,0,k*K/kin.u,0,top+k*eyesOver(w)/kin.u],g:p.items}}));
    return {skin:get(mine,p=>p.name==='head'),back:get(parts,p=>p.layer==='back'),front:get(parts,p=>p.layer!=='back'),ears:wigs[id].hides?[]:get(mine,p=>/^ears?$/.test(p.name)),covers:w==='mother'&&!wigs[id].ears,tucked:!wigs[id].ears};
  }
  return {skin:get(mine,p=>p.name==='head'),ears:get(mine,p=>/^ears?$/.test(p.name)),back:get(hair,p=>p.layer==='back'),front:get(hair,p=>p.layer!=='back'),tucked:own(look)&&look.cut!=='bun'};
}
const LONG=new Set(['long','fringe','headband','wavy','wavylong','shoulderlong','straight','waves','verylong','layers','sidebraid','braids','lowpony','shoulder','wavycurtains','flower']);
const DOME='M746 1384 C742 1340 750 1296 770 1262 C800 1246 846 1240 872 1216 C880 1180 850 1146 800 1134 C720 1112 630 1136 582 1200 C536 1262 544 1360 610 1436 C630 1458 650 1468 672 1474 L690 1440 C676 1400 680 1356 714 1346 Z';
// shortcut: from the side every short cut is one smooth shape and every long one another; give a cut its own profile when somebody misses it.
function sideHair(look,kin,sway){
  const M=KIN.father,m=over(look.child?138:160,[738,1345]),c=look.hair,line=7.4,cut=cuts[look.cut],top=cut?cutColors(cut,look.hair,look.topColor).front:look.topColor??TIE,shine=shineOf(look,560,1130,800,1360),s=sway*60,strands=['M590 1370 C570 1300 600 1220 670 1180','M650 1420 C620 1350 640 1260 720 1200','M706 1330 C700 1280 730 1230 800 1200'].map(d=>P(d,undefined,blend(c,look.old?'#ffffff':'#a8683a',.4),6,.7));
  if(['bald','mohawk','mohican'].includes(look.cut))return {back:{m,g:[P('M872 1240 C860 1150 780 1112 706 1120 C620 1130 574 1210 584 1320 C594 1400 640 1444 716 1450 L780 1300 Z',look.skin,INK,line),look.cut!=='bald'&&P('M860 1160 L876 1096 L826 1112 L810 1052 L762 1092 L726 1036 L694 1096 L640 1056 L632 1120 L574 1110 L592 1170 L546 1190 L590 1240 C640 1130 780 1110 860 1160 Z',c,INK,line)]},front:{m,g:[P('M856 1180 C800 1130 700 1126 640 1180 C596 1230 600 1330 640 1392 L690 1420 L760 1390 L800 1300 L868 1236 Z',look.skin),look.cut==='bald'&&P('M640 1190 C664 1160 700 1146 740 1144',undefined,'#ffffff',12,.4)]}};
  const curls=['curly','afro','shortcurls','dreads'].includes(look.cut),short=[lock(DOME,c,line,shine),strands,curls&&[[560,1350,38],[556,1280,42],[590,1210,44],[650,1160,44],[720,1136,44],[790,1146,40],[846,1184,34],[610,1410,38]].map(([x,y,r])=>[E(x,y,r,r,c,INK,line),P(`M${x-r*.5} ${y-r*.2} q${r*.4} ${-r*.5} ${r*.9} 0`,undefined,blend(c,GOLD,.5),6)])],back=[];
  if(LONG.has(look.cut)||look.cut==='headscarf'){const cloth=look.cut==='headscarf'?top:c,d=`M560 1290 C530 1400 ${n(520+s)} 1540 ${n(500+s)} 1680 Q${n(600+s)} 1720 ${n(704+s*.6)} 1670 C730 1580 730 1480 716 1400 Z`;back.push(lock(d,cloth,line,shineOf(look,500,1300,640,1600)),P(`M590 1440 C570 1520 ${n(566+s)} 1590 ${n(556+s)} 1660 M640 1470 C636 1540 ${n(630+s)} 1600 ${n(620+s)} 1670`,undefined,blend(cloth,GOLD,.25),6,.7));}
  else if(/bob/.test(look.cut))back.push(lock('M560 1290 C530 1380 540 1470 576 1520 Q660 1540 726 1500 C740 1460 730 1420 716 1390 Z',c,line,shine));
  else if(/pony/.test(look.cut))back.push(lock(`M600 1230 C${n(500+s)} 1200 ${n(450+s)} 1330 ${n(480+s)} 1500 C${n(500+s)} 1470 ${n(570+s)} 1420 620 1330 Z`,c,line,shine),E(600,1270,22,26,TIE,INK,8));
  else if(/bun|topknot/.test(look.cut))back.push(E(look.cut==='manbun'?560:640,look.cut==='manbun'?1200:1120,62,56,c,INK,line));
  const CROWN='M560 1262 C560 1160 650 1096 740 1100 C830 1104 884 1160 884 1236 C800 1214 680 1226 560 1262 Z',lit=L(560,1100,880,1260,[0,light(top,.22)],[.5,top],[1,dark(top,.25)]);
  const hat=look.cut==='cap'?[P(CROWN,lit,INK,line),P('M790 1226 C860 1206 940 1214 990 1246 C940 1262 860 1262 796 1250 Z',dark(top,.2),INK,line)]:look.cut==='beanie'?[P(CROWN,lit,INK,line),P('M560 1262 Q720 1206 884 1238',undefined,INK,46),P('M560 1262 Q720 1206 884 1238',undefined,light(top,.12),28)]
    :look.cut==='strawhat'?[P(CROWN,'#e4bd6c',INK,line),E(724,1246,240,30,'#edca80',INK,line)]:look.cut==='headscarf'?P('M756 1420 C742 1340 756 1270 800 1240 C840 1226 868 1222 884 1226 C880 1150 800 1100 710 1110 C600 1124 540 1210 548 1330 C556 1420 620 1480 700 1500 Z',lit,INK,line):null;
  return {back:back.length?{m,g:back}:null,front:{m,g:[short,hat,look.cut==='headband'&&P('M600 1200 Q740 1180 864 1196',undefined,look.topColor??TIE,20)]},covered:look.cut==='headscarf'};
}

/** The mouths of speech, after the sheets: half width, depth, how the corners go, and what shows inside. */
export const MOUTHS={rest:{w:.2,d:0},M:{w:.19,d:0},A:{w:.17,d:.34,teeth:.35},E:{w:.29,d:.19,teeth:1},O:{w:.1,d:.24,round:1},F:{w:.19,d:.09,teeth:1.6},S:{w:.24,d:.13,teeth:2},L:{w:.23,d:.25,teeth:.7,tongue:1}};
/** The mouths of the face atlas of Cinematic Cartoon 3D: smaller, a red tongue instead of teeth when open, a full row of teeth for E and O. */
const ATLAS={rest:{w:.1,d:0},M:{w:.13,d:0},A:{w:.165,d:.21,tongue:1},E:{w:.2,d:.12,teeth:2},O:{w:.13,d:.125,teeth:2},F:{w:.155,d:.08,teeth:2},S:{w:.17,d:.085,teeth:2},L:{w:.145,d:.12,tongue:1}};
/** Its feelings, one mouth each. */
const FELT={laugh:{w:.2,d:.2,k:-.05,tongue:1},merry:{w:.17,d:0,k:-.06,line:1},cry:{w:.2,d:.19,flat:1,tongue:1},afraid:{w:.145,d:.14,flat:1,tongue:1},wide:{w:.072,d:.15,k:0,round:1},angry:{w:.155,d:.14,flat:1,tongue:1},worried:{w:.13,d:.1,flat:1,tongue:1,skew:.012},confused:{w:.09,d:.06,flat:1,skew:.022},tired:{w:.068,d:.13,k:0,round:1},sad:{w:.11,d:0,k:.045,line:1},proud:{w:.11,d:0,k:-.035,line:1},none:{w:.115,d:0,k:-.035,line:1}};
const blendMouth=(a,b,t)=>{const v=k=>mix(a[k]??0,b[k]??0,t);return {w:v('w'),d:v('d'),round:v('round'),teeth:v('teeth'),tongue:v('tongue')};};
/** What the face shows now, from the feelings of the plan. */
export function feelings(pose){
  const g=pose.gesture,v=k=>g[k]??0,laugh=v('laugh'),wide=v('surprised'),angry=v('angry'),cry=v('cry'),worried=v('worried'),confused=v('confused'),tired=v('tired'),proud=v('proud');
  return {laugh,wide,angry,cry,worried,confused,tired,proud,afraid:clamp(v('fear')-.9*wide),sad:clamp(v('sad')-.8*angry-cry-.25*confused-.4*worried-.25*tired),merry:clamp(v('smile')-laugh-.6*proud)};
}
/** A mouth at rest: how its corners go. Without a mood it is the friendly one. */
const RESTS={warm:-.035,calm:.004,confused:.008,fear:.02,worried:.022,angry:.024,sad:.04};
const restingMouth=r=>r?mix(RESTS[r.from]??0,RESTS[r.to]??0,r.p):RESTS.warm;
/** The brows and eyes of the mood, under whatever is felt more. */
function inMood(f,r){
  if(!r?.on)return f;
  const out={...f},add=(mood,w)=>{const k=mood==='fear'?'afraid':mood;if(k in out)out[k]=Math.max(out[k],.55*w*r.on);};
  add(r.from,1-r.p);add(r.to,r.from===r.to?1:r.p);return out;
}
function mouthNow(look,pose,f,felt=f){
  const dot=HEADS[kindOf(look)].dot,SHAPES=dot?ATLAS:MOUTHS;
  const t=pose.t,shown=pose.gesture.mouth,corner=-.075*f.merry-.1*f.laugh+.07*f.sad+.09*f.cry+.05*f.afraid+.07*f.angry+.03*f.worried,held=Math.max(.55*f.wide,f.laugh,.2*f.cry),
    // A laugh, a cry or a fright without words holds the mouth in its own shape.
    talk=pose.gesture.hush||held>.05&&pose.talk<=held+.01?0:pose.talk;
  if(shown||talk>.065){
    // Without the words the mouth goes from one shape to the next, a new one eight times a second.
    const seq=['A','E','M','O','L','S','A','M','E','L','O','F'],u=t*8+(pose.actor.seed??1)*3.1,i=Math.floor(u),pick=k=>SHAPES[seq[((k*7+(k>>2)*5)%12+12)%12]],q=shown?blendMouth(SHAPES[shown.a]??SHAPES.rest,SHAPES[shown.b]??SHAPES.rest,shown.p):blendMouth(pick(i),pick(i+1),clamp((u-i-.55)/.45)),loud=shown?1:.55+.6*clamp(talk);
    const rest=pose.gesture.resting,down=clamp(Math.max(f.sad,f.worried,f.angry,f.afraid,f.cry)*4-.6)*clamp(1-2*f.merry),plain=rest&&!f.merry?rest.p>.5?rest.to!=='warm':rest.from!=='warm':false;
    // Wide open with all teeth is a grin: whoever is down, or just calm, speaks with a smaller mouth, and the corners of the first hang.
    if((down>.5||plain)&&!(q.round>.5))return {...q,w:q.w*.8,d:q.d*loud,...(down>.5?{flat:1}:{}),teeth:Math.min(q.teeth??0,.6),k:.02,line:q.d*loud<.045};
    return {...q,d:q.d*loud,k:corner*.7-(q.round>.5?0:.02),line:q.d*loud<.045};
  }
  const best=[['laugh',felt.laugh],['cry',felt.cry],['afraid',felt.afraid],['wide',felt.wide],['angry',felt.angry],['worried',felt.worried],['confused',felt.confused],['tired',felt.tired],['merry',felt.merry-.4],['sad',felt.sad],['proud',felt.proud]].reduce((a,b)=>b[1]>a[1]?b:a,['none',.3])[0],s=v=>clamp(v*1.15);
  // A smile that stays is seen on the friendly mouth.
  const rest=mix(restingMouth(pose.gesture.resting),RESTS.warm,clamp(felt.merry*2.5));
  // The mouth of a feeling opens with it.
  if(dot){const m=FELT[best],on=s(felt[best]??1);return {...m,d:m.d*on,...(best==='none'?{k:rest}:{})};}
  if(best==='laugh')return {w:.37,d:.4*s(f.laugh),k:-.12,teeth:.75,tongue:1};
  if(best==='merry')return {w:.35,d:.31*s(f.merry),k:-.1,teeth:.8,tongue:1};
  if(best==='cry')return {w:.3,d:.36*s(f.cry)*(.9+.1*Math.sin(t*9)),flat:1,teeth:.5,tongue:1};
  if(best==='afraid')return {w:.26,d:.29*s(f.afraid),flat:1,teeth:.6,tongue:1};
  if(best==='wide')return {w:.1,d:.25*s(f.wide),k:0,round:1};
  if(best==='angry')return {w:.24,d:.2*s(f.angry),flat:1,teeth:look.fem||look.child?.7:2,tongue:look.fem||look.child?1:0};
  if(best==='worried')return {w:.17,d:.13*s(f.worried),flat:1,teeth:1,skew:.02};
  if(best==='confused')return {w:.13,d:.12*s(f.confused),flat:1,teeth:.8,skew:.045};
  // Somebody sleepy yawns now and then.
  if(best==='tired'){const y=clamp(Math.sin(t*1.5+(pose.actor.seed??1))*3-.6);if(y>.15)return {w:.115,d:.29*y,k:0,round:1};return {w:.17,d:0,k:.01,line:1};}
  return {w:.2,d:0,k:best==='sad'?.06*f.sad:rest-.05*f.merry-.03*f.proud,line:1};
}
function mouthShape(q,look,x,y,side){
  const own=KIN[kindOf(look)],dot=HEADS[own.who].dot;if(dot){const v=148/own.u;q={...q,w:q.w*v,d:q.d*v,...(q.k===undefined?{}:{k:q.k*v})};}
  const {w,skew=0}=q,k=q.k??(side?q.d*.55:0),d=q.d/.75,S=look.skin,out=[];
  if(q.line){const a=side?`M${n(x-w*1.1)} ${n(y+k)} Q${n(x-w*.4)} ${n(y-k*.7+.01)} ${n(x+.01)} ${n(y)}`:`M${n(x-w)} ${n(y+k)} Q${n(x)} ${n(y-k*1.5)} ${n(x+w)} ${n(y+k)}`;
    return [!side&&!dot&&P(`M${n(x-w*.8)} ${n(y+k*.7)} Q${n(x)} ${n(y-k*1.5+.0)} ${n(x+w*.8)} ${n(y+k*.7)} Q${n(x)} ${n(y-k*1.5+.13)} ${n(x-w*.8)} ${n(y+k*.7)} Z`,blend(S,'#c8541c',.3)),P(a,undefined,INK,.046)];}
  // A small round mouth is as round from the side.
  if(dot&&side&&q.round>.5)return [E(n(x-w*.35),n(y+q.d*.35),n(w*.8),n(q.d*.62),'#6a2220',INK,.045)];
  const id=side?`M${n(x-w*1.15)} ${n(y+k)} Q${n(x-w*.5)} ${n(y-k*.9-.02)} ${n(x+.012)} ${n(y-.03-q.d*.12)} L${n(x-.05-q.d*.12)} ${n(y+q.d*.86)} C${n(x-w*.6)} ${n(y+q.d*1.05)} ${n(x-w*(q.flat?1.15:.95))} ${n(y+q.d*(q.flat?1.05:.7))} ${n(x-w*1.15)} ${n(y+k)} Z`
    :q.round>.5?`M${n(x-w)} ${n(y+q.d*.35)} C${n(x-w)} ${n(y-q.d*.3)} ${n(x+w)} ${n(y-q.d*.3)} ${n(x+w)} ${n(y+q.d*.35)} C${n(x+w)} ${n(y+q.d*1.05)} ${n(x-w)} ${n(y+q.d*1.05)} ${n(x-w)} ${n(y+q.d*.35)} Z`
    :q.flat?`M${n(x-w)} ${n(y+q.d*.62+skew)} C${n(x-w*.95)} ${n(y-q.d*.32+skew)} ${n(x+w*.95)} ${n(y-q.d*.32-skew)} ${n(x+w)} ${n(y+q.d*.62-skew)} C${n(x+w*1.04)} ${n(y+q.d*1.12-skew)} ${n(x+w*.55)} ${n(y+q.d*.93)} ${n(x)} ${n(y+q.d*.93)} C${n(x-w*.55)} ${n(y+q.d*.93)} ${n(x-w*1.04)} ${n(y+q.d*1.12+skew)} ${n(x-w)} ${n(y+q.d*.62+skew)} Z`
    :`M${n(x-w)} ${n(y+k+skew)} Q${n(x)} ${n(y-k*1.1)} ${n(x+w)} ${n(y+k-skew)} C${n(x+w*.86)} ${n(y+d+k*.25)} ${n(x-w*.86)} ${n(y+d+k*.25)} ${n(x-w)} ${n(y+k+skew)} Z`;
  const teeth=q.teeth??0,clench=teeth>1.3,top=y-Math.max(0,k)*.6-.03;
  out.push(P(id,clench?'#fdf3e2':dot?'#6a2220':'#5e160c',INK,.045),{clip:id,g:[!clench&&(q.round>.5||(q.tongue??0)>.3||q.d>.16)&&E(side?n(x-w*.35):x,n(y+q.d*1.02),n(w*(side?.6:.7)),n(q.d*.42),dot?'#cf5f5c':'#e2683c'),!clench&&teeth>.2&&(!side&&!q.flat&&!(q.round>.5)&&k<-.04?P(`M${n(x-w)} ${n(y+k)} Q${x} ${n(y-k*1.1)} ${n(x+w)} ${n(y+k)} Q${x} ${n(y-k*1.1+.23)} ${n(x-w)} ${n(y+k)} Z`,'#fdf3e2'):P(`M${n(x-w*1.2)} ${n(top-.1)} H${n(x+w)} V${n(top+.05+.09*Math.min(1,teeth))} Q${x} ${n(top+.1+.09*Math.min(1,teeth))} ${n(x-w*1.2)} ${n(top+.05+.09*Math.min(1,teeth))} Z`,'#fffaf0')),
    clench&&dot&&P(`M${n(x-w*1.2)} ${n(y+q.d*.42)} H${n(x+w)}`,undefined,'#8a6a58',.018,.6),clench&&!dot&&P(`M${n(x-w*1.2)} ${n(y+q.d*.45)} H${n(x+w)} M${n(x-w*.55)} ${n(y-.1)} V${n(y+q.d+.1)} M${n(x)} ${n(y-.1)} V${n(y+q.d+.1)} M${n(x+w*.55)} ${n(y-.1)} V${n(y+q.d+.1)}`,undefined,'#8a6a58',.018,.75)]},P(id,undefined,INK,.042));
  if(!side&&!dot&&(q.k??0)<-.05)out.push(P(`M${n(x-w-.045)} ${n(y+k-.045)} q-.03 .045 .0 .1 M${n(x+w+.045)} ${n(y+k-.045)} q.03 .045 0 .1`,undefined,dark(S,.4),.028));
  return out;
}
/** The upper lid: a dark band, thickest above the outer corner and gone before the inner one. */
const upper=(x,y,rx,ry,s)=>{const p=(a,b)=>`${n(x+s*a*rx)} ${n(y+b*ry)}`;return `M${p(1,.32)} C${p(1.12,-.5)} ${p(.68,-1.16)} ${p(-.02,-1.16)} C${p(-.5,-1.16)} ${p(-.88,-.84)} ${p(-.94,-.46)} C${p(-.7,-.8)} ${p(-.34,-.93)} ${p(0,-.92)} C${p(.5,-.9)} ${p(.93,-.5)} ${p(1,.32)} Z`;};
/** The eye of the face atlas: a dark dot that looks aside a little, closes to a curved line and is cut by its lid when half open. */
function dotted(look,kin,pose,f,x,y,s,side,open){
  const [rx,ry]=kin.pupil,wide=rx*1.75,g=pose.gaze??{},ahead=side?0:pose.face<0?-1:1,to=side?0:clamp((g.x??.15*ahead)+(pose.quarter?.4*ahead:0)+.4*ahead*f.confused,-1,1),px=n(x+to*rx*.75),py=n(y+clamp(g.y??0,-1,1)*ry*.3),line=(d,w=.062)=>P(d,undefined,INK,w),tall=ry*(1+.1*f.wide+.06*f.afraid);
  // A laugh and a cry press the eyes to an arch, sleep and pride lower the lids.
  if(f.laugh>.45||f.cry>.4)return [line(`M${n(x-wide)} ${n(y+.06)} Q${n(x)} ${n(y-.17)} ${n(x+wide)} ${n(y+.06)}`,.066)];
  if(open<.24||f.proud>.4&&!HEADS[kin.who].young)return [line(`M${n(x-wide)} ${n(y+.01)} Q${n(x)} ${n(y+.15)} ${n(x+wide)} ${n(y+.01)}`),!HEADS[kin.who].young&&line(`M${n(x+s*wide*.55)} ${n(y+.075)} l${n(s*.05)} .045 M${n(x+s*wide)} ${n(y+.01)} l${n(s*.055)} .02`,.036)];
  const lash=HEADS[kin.who].lash&&!(open<.8)&&line(`M${n(px+s*rx*.75)} ${n(py-tall*.62)} l${n(s*.085)} -.055 M${n(px+s*rx)} ${n(py-tall*.25)} l${n(s*.085)} -.02`,.036);
  if(open>.8)return [dotEye(px,py,n(rx),n(tall)),lash];
  const lid=n(py-tall+2*tall*(1-open));
  return [{clip:`M${n(px-.4)} ${lid} H${n(px+.4)} V${n(py+.5)} H${n(px-.4)} Z`,g:[dotEye(px,py,n(rx),n(tall))]},line(`M${n(px-wide)} ${n(lid+.012)} Q${px} ${n(lid-.012)} ${n(px+wide)} ${n(lid+.012)}`)];
}
/** One eye with its brow. `s` is its side; from the side there is one, looking ahead. */
function eye(look,kin,pose,f,x,y,s,side){
  const [,RX,RY]=kin.eye,rx=side?kin.side.size[0]/2+.01:RX,S=look.skin,out=[],g=pose.gaze??{},t=pose.t,seed=pose.actor.seed??1,man=!look.fem&&!look.child;
  const closed=f.cry>.4||f.proud>.4&&look.child,open=(1-pose.blink)*(1-.48*f.tired)*(1-.1*f.sad)*(1-.1*f.angry)*(1+.1*f.wide+.1*f.afraid)*(1-(look.child||HEADS[kin.who].young?0:.42)*f.proud);
  const dot=HEADS[kin.who].dot,lash=look.fem&&!look.old&&!look.mid&&!look.cousin&&P(`M${n(x+s*rx*.88)} ${n(y-RY*.42)} l${n(s*.06)} -.05`,undefined,INK,.035);
  if(dot)out.push(dotted(look,kin,pose,f,x,y,s,side,open));
  else if(f.laugh>.45&&!closed)out.push(P(`M${n(x-rx*1.05)} ${n(y+.07)} Q${n(x)} ${n(y-.2)} ${n(x+rx*1.05)} ${n(y+.07)}`,undefined,INK,.065));
  else if(f.cry>.4)out.push(P(`M${n(x-rx*1.05)} ${n(y+(s<0?.09:.0))} Q${n(x)} ${n(y-.09)} ${n(x+rx*1.05)} ${n(y+(s<0?.0:.09))} M${n(x+s*rx*.5)} ${n(y+.1)} l${n(s*.1)} .03`,undefined,INK,.055));
  else if(closed||open<.24)out.push(P(`M${n(x-rx*1.1)} ${n(y)} Q${n(x)} ${n(y+.11)} ${n(x+rx*1.1)} ${n(y)} Q${n(x)} ${n(y+.24)} ${n(x-rx*1.1)} ${n(y)} Z`,INK,INK,.018),look.fem&&P(`M${n(x+s*rx)} ${n(y+.02)} l${n(s*.06)} .04`,undefined,INK,.035));
  else{
    const h=(side?kin.side.size[1]:RY)*(1+.08*f.wide+.08*f.afraid),lid=clamp(1-open),pr=kin.pupil.map(v=>v*(1-.28*f.afraid-.1*f.wide)),beat=Math.floor(t/1.9+seed*.37),hop=k=>{const v=Math.sin((beat+k)*127.1+seed*311.7)*43758.5;return v-Math.floor(v);},wander=(mix(hop(0),hop(1),clamp(((t/1.9+seed*.37)%1)*9))-.5)*.35;
    const ahead=side?.62:(pose.face<0?-1:1),gx=side?ahead:clamp((g.x??((pose.quarter?.5:.22)*ahead+wander))+ahead*(.5*f.worried+.5*f.confused),-1,1),gy=clamp((g.y??0)-.55*f.confused+.25*f.sad,-1,1),pw=side?kin.side.size[2]:pr[0],px=n(side?x+rx-pw*.72:x+gx*(rx-pr[0])*.95),py=n(y+.01+gy*(h-pr[1])*.9),q=(a,b)=>`${n(x+rx+a*2*rx)} ${n(y+b*h)}`,white=side?`M${q(-.02,-.94)} C${q(.15,-.5)} ${q(.15,.5)} ${q(-.05,.92)} C${q(-.42,1)} ${q(-.8,.55)} ${q(-1,.06)} C${q(-.78,-.55)} ${q(-.42,-1)} ${q(-.02,-.94)} Z`:`M${n(x-rx)} ${n(y)} C${n(x-rx)} ${n(y-h*1.33)} ${n(x+rx)} ${n(y-h*1.33)} ${n(x+rx)} ${n(y)} C${n(x+rx)} ${n(y+h*1.33)} ${n(x-rx)} ${n(y+h*1.33)} ${n(x-rx)} ${n(y)} Z`;
    // A lid of skin comes down for a tired, sad or proud look, and slants over an angry eye.
    const slope=s*.3*f.angry*h*(side?-1:1),drop=2*h*Math.max(lid,.34*f.angry),ly=y-h+drop,a=n(ly-slope),b=n(ly+slope),covered=drop>.03;
    const open_=covered?`M${n(x-rx-.06)} ${a} L${n(x+rx+.06)} ${b} V${n(y+h+.1)} H${n(x-rx-.06)} Z`:`M${n(x-rx-.1)} ${n(y-h-.1)} H${n(x+rx+.1)} V${n(y+h+.1)} H${n(x-rx-.1)} Z`;
    out.push({clip:open_,g:[P(white,'#fdf3e2',blend(S,'#7a3210',.6),.016),{clip:white,g:[E(px,py,n(pw),n(pr[1]),'#2a130c'),E(px,n(py-pr[1]*.08),n(pw*.86),n(pr[1]*.84),'#120706'),E(n(px+pw*.08),n(py-pr[1]*.45),n(pw*.27),n(pr[1]*.23),'#fffaf0')]},]},covered?[P(`M${n(x-rx-.01)} ${n(a+.005)} Q${n(x)} ${n((a+b)/2-.02)} ${n(x+rx+.01)} ${n(b+.005)}`,undefined,INK,.055),f.angry<.4&&P(`M${n(x-rx*.75)} ${n(y-h*.72)} Q${n(x)} ${n(y-h*1.12)} ${n(x+rx*.75)} ${n(y-h*.72)}`,undefined,dark(S,.45),.025,.8)]:P(side?`M${q(-1.06,.12)} C${q(-.86,-.72)} ${q(-.4,-1.2)} ${q(.08,-1.08)} L${q(.09,-.72)} C${q(-.36,-.92)} ${q(-.76,-.46)} ${q(-1.06,.12)} Z`:upper(x,y,rx,h,s),INK,INK,.012),side?look.fem&&!look.old&&!look.mid&&!look.cousin&&P(`M${q(.06,-.94)} l.055 -.04`,undefined,INK,.05):lash);
    if(f.tired>.3||look.old&&!HEADS[kin.who].folds)out.push(P(`M${n(x-rx*.7)} ${n(y+h+.05)} q${n(rx*.7)} .05 ${n(rx*1.4)} 0`,undefined,dark(S,.3),.025,.8));
  }
  // A teenager is proud with sharp brows and open eyes.
  const young=HEADS[kin.who].young,cross=young?1.6*(f.angry+.7*f.proud):f.angry;
  // Brows with a colour of their own have an outline and lie as high as on the sheet.
  const drawn=!!HEADS[kin.who].brows,[by,len,thick]=drawn?[kin.brow[0]-.05,kin.brow[1],kin.brow[2]*.85]:kin.brow,lift=dot?.6:1,inner=lift*(-.13*f.sad-.17*f.cry-.17*f.worried-.1*f.afraid+.25*cross-.13*f.wide-.05*f.merry-.07*f.laugh+(s<0||side?-.12:.12)*f.confused-.05*f.tired),outer=lift*(.08*f.sad+.11*f.cry+.08*f.worried-.09*f.afraid+.02*f.angry-.13*f.wide-.05*f.merry-.07*f.laugh+(s<0||side?-.03:.03)*f.confused-.05*f.tired),xi=n(x-s*len*(side?.36:.48)),xo=n(x+s*len*(side?.4:.52)),yi=n(y+by+.03+inner),yo=n(y+by+.07+outer),mx=n((xi+xo)/2+s*.02),my=n((yi+yo)/2-.09+.06*cross),bc=dot?'#2a1512':drawn?blend(look.hair,INK,.42):look.old?blend(look.hair,INK,.4):blend(look.hair,'#2a140c',.5),tk=look.old&&man?thick*1.15:thick;
  // From the side the brow runs the other way: its inner end is at the forehead.
  const [ax,ay,cx,cy]=side?[xo,yi,xi,yo]:[xi,yi,xo,yo];
  const bw=cx-ax;out.push(P(`M${ax} ${n(ay-tk*.1)} C${n(ax+bw*.04)} ${n(ay-tk*.75)} ${n(mix(ax,cx,.55))} ${n(my-tk*.75)} ${cx} ${n(cy+.02)} C${n(mix(ax,cx,.7))} ${n(my+tk*.42)} ${n(mix(ax,cx,.35))} ${n((my+ay)/2+tk*.45)} ${n(ax+bw*.06)} ${n(ay+tk*.5)} Q${n(ax-bw*.05)} ${n(ay+tk*.4)} ${ax} ${n(ay-tk*.1)} Z`,bc,drawn?INK:bc,drawn?.022:.03));
  if(look.old&&!HEADS[kin.who].folds||look.lines)out.push(P(`M${n(x-s*(rx+.05)*(side?1:-1))} ${n(y-.02)} l${n(s*.09)} -.05 M${n(x-s*(rx+.05)*(side?1:-1))} ${n(y+.06)} l${n(s*.09)} .03`,undefined,dark(S,.34),.026));
  if(look.glasses)out.push({r:[n(x-rx-.07),n(y-RY-.05),n(rx*2+.14),n(RY*2+.12),.15],f:'#dff0ff',o:.16},{r:[n(x-rx-.07),n(y-RY-.05),n(rx*2+.14),n(RY*2+.12),.15],s:INK,w:.05});
  if(f.cry>.1){const T='#c9e8fb',B='#7fc0ee',u=(t*1.3+(s>0?.4:0))%1,q=n(x+(side?-.02:s*.06));out.push({o:n(Math.min(1,f.cry*1.4)),g:[P(`M${n(q-.055)} ${n(y+.06)} C${n(q-.1)} ${n(y+.3)} ${n(q-.08)} ${n(y+.5)} ${n(q-.05)} ${n(y+.66)} Q${n(q)} ${n(y+.74)} ${n(q+.045)} ${n(y+.64)} C${n(q+.03)} ${n(y+.46)} ${n(q+.075)} ${n(y+.26)} ${n(q+.065)} ${n(y+.06)} Z`,T,B,.022),P(`M${n(q+s*.1)} ${n(y+.55+u*.5)} c-.03 .06 -.07 .1 -.07 .14 c0 .09 .14 .09 .14 0 c0 -.04 -.04 -.08 -.07 -.14 Z`,B,'#1f5078',.022,n(1-u*.8))]});}
  return out;
}
/** A nose from the front: a soft round tip with its two wings and a hint of the nostrils. */
const nose=(S,x,y,w=1)=>{const p=(a,b)=>`${n(x+a*w)} ${n(y+b*w)}`,c=blend(S,'#7a2c0c',.78);return [glow(x,n(y+.01),n(.17*w),'#e8662a',.42),P(`M${p(-.055,-.15)} C${p(-.06,-.08)} ${p(-.12,-.05)} ${p(-.115,.02)} C${p(-.1,.09)} ${p(.1,.09)} ${p(.115,.02)} C${p(.12,-.05)} ${p(.06,-.08)} ${p(.055,-.15)} Z`,L(0,n(y-.15*w),0,n(y+.08*w),[0,S,0],[.5,light(S,.1),.9],[1,blend(S,'#f0702c',.35)])),E(n(x-.015),n(y-.035),n(.045*w),n(.026*w),light(S,.45),undefined,0,.8),P(`M${p(-.105,-.035)} C${p(-.145,.0)} ${p(-.13,.055)} ${p(-.09,.055)} M${p(.105,-.035)} C${p(.145,.0)} ${p(.13,.055)} ${p(.09,.055)}`,undefined,c,.024),P(`M${p(-.08,.055)} Q${p(-.045,.03)} ${p(-.022,.065)} Q${p(0,.085)} ${p(.022,.065)} Q${p(.045,.03)} ${p(.08,.055)}`,undefined,c,.022)];};
const stubble=(look,x1,x2,y,up)=>!look.cinema&&!look.fem&&!look.child&&!look.teen&&!look.mid&&!look.beard&&!look.old&&P(Array.from({length:26},(_,i)=>{const u=i/25,v=u*2-1;return `M${n(mix(x1,x2,u))} ${n(y-up*v*v-.05*(i%3))} l.004 .02`;}).join(' '),undefined,blend(look.skin,'#5a2408',.75),.018,.6);
const wrinkles=(look,kin)=>people[kin.who]?aged(look,kin):look.old&&P('M-.26 -.72 q.26 -.07 .52 0 M-.2 -.84 q.2 -.05 .4 0 M-.36 .4 q-.08 .13 -.05 .26 M.36 .4 q.08 .13 .05 .26',undefined,dark(look.skin,.3),.026,.75);
const hairFill=c=>L(-.7,-1.2,.7,.9,[0,light(c,.2)],[.4,c],[1,dark(c,.35)]),thick=i=>!i?i:Array.isArray(i)?i.map(thick):{...i,...(i.w?{w:i.w*1.4}:{}),...(i.g?{g:thick(i.g)}:{})};

/** The head as somebody looks now, around the middle of the eyes: `back` is behind the neck and the body, `front` over them. */
export function storybookHead(look,pose,behind){
  const kin=kinOf(look),S=look.skin,felt=feelings(pose),f=inMood(felt,pose.gesture.resting),d=pose.face<0?-1:1,sway=-.08*pose.stride-.03*Math.sin(pose.t*2.1+(pose.actor.seed??1)),q=mouthNow(look,pose,f,felt),beard=look.beard,mine=own(look),strand=blend(look.hair,look.old?'#ffffff':'#a8683a',.4);
  if(pose.profile??(!behind&&pose.stride>.35&&!pose.lying)){
    // From the side: the head of the rig for that side, with a face that is drawn looking right and turned round for the other way.
    const h=rigHead(look,kin,d>0?'right':'left'),turned=g=>({m:[d,0,0,1,0,0],g}),near=mine||ragged.has(look.cut),other=near?null:sideHair(look,kin,sway),[ex,ey]=kin.side.eye,[mx,my]=kin.side.mouth;
    return {back:h.back.length&&near?h.back:[],front:[!near&&turned([other.back]),h.skin,turned([
      beard&&{m:[1/kin.u,0,0,1/kin.u,0,0],g:[{clip:sideFace(kin.who),g:[{m:[kin.u,0,0,kin.u,0,0],g:[P(`M${n(mx-.75)} ${n(my-.27)} C${n(mx-.53)} ${n(my)} ${n(mx-.4)} ${n(my-.03)} ${n(mx-.17)} ${n(my-.06)} L${n(mx+.14)} ${n(my-.05)} L${n(mx+.1)} ${n(my+.6)} L${n(mx-.9)} ${n(my+.6)} Z`,look.hair,INK,.04)]}]}]},
      eye(look,kin,{...pose,face:1},f,n(ex-kin.side.size[0]/2),n(ey),1,true),people[kin.who]&&aged(look,kin,true),mouthShape(q,look,n(mx-.01),n(my),true),whiskers(look,kin,true)||(beard||look.moustache)&&P(`M${n(mx+.01)} ${n(my-.11)} Q${n(mx-.2)} ${n(my-.14)} ${n(mx-.32)} ${n(my+.05)} Q${n(mx-.14)} ${n(my-.02)} ${n(mx+.01)} ${n(my-.03)} Z`,look.hair,INK,.04),
      stubble(look,mx-.66,mx-.1,my+.36,.1)]),h.covers&&h.ears,near?h.front:turned([other.front]),!h.covers&&!other?.covered&&h.ears]};
  }
  const shape=headOf(look.head),wide=shape?shape.fit[0]:1,fx=n(kin.w/.86*wide),shared=g=>({m:[fx,0,0,1.12,0,look.child?-.1:-.04],g}),fit=g=>shape?{m:[wide,0,0,1,0,0],g}:g,h=rigHead(look,kin,behind?'back':'front'),ears=look.cut!=='headscarf'&&fit(h.ears);
  if(behind){
    if(mine)return {back:fit(h.back),front:[fit(h.skin),fit(h.front)]};
    const c=cuts[look.cut]?cutColors(cuts[look.cut],look.hair,look.topColor).front:look.hair,bald=['bald','mohawk'].includes(look.cut),W=v=>n(v*wide*kin.w/.75);
    return {back:[],front:[shared(thick(hairBack(look,sway))),fit(h.skin),P(`M${W(-1.02)} -.3 C${W(-1.02)} -1.75 ${W(1.02)} -1.75 ${W(1.02)} -.3 C${W(1)} .4 .5 .92 0 .92 C-.5 .92 ${W(-1)} .4 ${W(-1.02)} -.3 Z`,bald?S:c,INK,INKED*1.3),!bald&&P('M-.5 -1.05 Q-.8 -.4 -.62 .4 M-.2 -1.2 Q-.42 -.3 -.3 .66 M.15 -1.2 Q.24 -.3 .12 .72 M.5 -1.05 Q.74 -.3 .54 .5',undefined,strand,INKED*.5,.8)]};
  }
  // The face is turned a little to where somebody looks.
  const turn=n(d*(look.child?.03:.025)*(1+Math.min(1,pose.gesture.turn??0)+(pose.quarter?2.6:0))),skin=shape?[{m:[kin.w,0,0,1.02,0,.02],g:[P(shape.d,S,INK,.085),{clip:shape.d,g:[{m:[1,0,0,1,-.1,-.06],g:[P(shape.d,undefined,blend(S,'#a0461a',.55),.2,.3)]}]}]},[-1,1].map(s=>glow(n(s*(kin.eye[0]+.1)),.36,.25,'#f0653c',.26))]:h.skin;
  // Other cuts leave more of the skull bare than the hair of the rig does.
  const W=n(kin.w*wide),skull=!mine&&`M${-W} -.1 C${n(-W*1.16)} -.82 ${n(-W*.72)} -1.2 0 -1.2 C${n(W*.72)} -1.2 ${n(W*1.16)} -.82 ${W} -.1`;
  return {back:mine?fit(h.back):[shared(thick(hairBack(look,sway)))],front:[h.tucked&&ears,skull&&P(skull+' Z',S,INK,INKED),skin,skull&&[P(skull+' Z',S),P(skull,undefined,INK,INKED)],
    {m:[1,0,0,1,turn,0],g:[[-1,1].map(s=>glow(n(s*(kin.eye[0]+.1)),.36,.25,'#f0653c',.14*f.merry+.14*f.laugh)),wrinkles(look,kin),
      beard&&P(`M${n(-kin.w*.98)} .3 C${n(-kin.w)} .8 -.4 1.14 0 1.13 C.4 1.14 ${kin.w} .8 ${n(kin.w*.98)} .3 C${n(kin.w*.7)} .52 .4 .42 0 .42 C-.4 .42 ${n(-kin.w*.7)} .52 ${n(-kin.w*.98)} .3 Z`,hairFill(look.hair),INK,.06),stubble(look,-.52,.52,.88,.3),
      HEADS[kin.who].dot?HEADS[kin.who].nosed&&P(`M-.045 ${n(kin.nose-.02)} C-.05 ${n(kin.nose+.05)} .05 ${n(kin.nose+.05)} .05 ${n(kin.nose-.03)}`,undefined,blend(S,'#7a3a1c',.6),.034):nose(S,0,kin.nose,kin.wide??(look.old?1.25:1.12)),mouthShape(q,look,0,kin.mouth,false),whiskers(look,kin)||(look.moustache||beard)&&P('M-.32 .54 Q-.16 .36 0 .45 Q.16 .36 .32 .54 Q0 .5 -.32 .54 Z',hairFill(look.hair),INK,.045),
      [-1,1].map(s=>eye(look,kin,pose,f,n(s*kin.eye[0]),0,s,false)),look.glasses&&P(`M${n(-kin.eye[0]+kin.eye[1]+.06)} -.02 Q0 -.08 ${n(kin.eye[0]-kin.eye[1]-.06)} -.02`,undefined,INK,.05),look.mole&&E(-.42,.36,.03,.03,'#4a2a20')]},
    mine?fit(h.front):shared(thick(hairFront(look))),!h.tucked&&ears]};
}
/** How many units of the rig make 1 of the head. */
export const headUnits=look=>kinOf(look).u;
/** Where the lips are, from the middle of the eyes: from the front and from the side. */
export const mouthOf=look=>{const kin=kinOf(look);return {front:kin.mouth,side:kin.side.mouth};};

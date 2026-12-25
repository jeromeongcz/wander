/** The rooms of every ready-made home, and the fronts of the apartments and larger houses. One home keeps its walls, floor, windows, wood and cloth in all its rooms. */
import {useArtworkTreatment} from './runtime.mjs';
import {light,dark,INK} from '../paint.mjs';
import {P,E,R,L,Q,n,span,glow,pool,art,board,bamboo,down,drops,moving,outlook,windowOf,picture,clock,lamp,plant,wallOf,floorOf,panel,nipaCeiling} from './cinematic-places.mjs';
import {amakan,boards,yero,curtain,jalousie,cement,bulb,frame,bench,laidTable,neighbour,branch,undergrowth,skyline,wires,laundry,puddle,lampGlow,slippers,setBack,heavens,potted,foliage,fence,lit,box,poly,pot} from './cinematic-homes.mjs';
import {AlleyFront,BarongFront,OldWoodFront,RiversideFront,flap,poorRooms,quilt} from './cinematic-shanties.mjs';

const W=.045,DIM='#1a0a1c';
/** How each home is built and furnished. `view` is what its windows look out on. */
const builds={
  barangay:{wall:'amakan',col:'#d29a52',wood:'#a0602f',floor:'cement',ground:'#a5806a',roof:'yero',window:'jalousie',cloth:'#f3e2c4',print:1,cushion:'#c8564b',stove:'gas',bed:'wood',light:'bulb'},
  seaside:{wall:'amakan',col:'#dba85c',wood:'#a4683a',floor:'wood',ground:'#b08a5c',roof:'yero',window:'jalousie',cloth:'#cfe0ea',cushion:'#4a86c0',stove:'clay',bed:'papag',light:'bulb',view:'sea'},
  kubo:{wall:'amakan',col:'#d9a257',wood:'#b98542',floor:'wood',ground:'#b07a42',roof:'nipa',window:'wood',cloth:'#2f8f86',cushion:'#2f8f86',stove:'clay',bed:'papag',light:'lamp'},
  walkup:{wall:'plaster',col:'#b9cdb2',band:'#7d9f88',wood:'#8a5a3a',floor:'tile',ground:'#c4b08a',roof:'flat',window:'jalousie',cloth:'#e9b7a0',cushion:'#c98a4a',stove:'gas',bed:'wood',light:'bulb',fridge:'#dfe6e4',view:'city'},
  condo:{wall:'plaster',col:'#e8dfd0',wood:'#a8784e',floor:'wood',ground:'#c09a70',roof:'flat',window:'glass',cloth:'#9fb0be',cushion:'#5b7f96',stove:'hob',bed:'soft',light:'spot',fridge:'#a9b0b6',view:'city',modern:true},
  concrete:{wall:'plaster',col:'#f0dcae',band:'#d8b27a',wood:'#8f5630',floor:'tile',ground:'#c98f6a',roof:'flat',window:'grill',cloth:'#7fae80',cushion:'#5f9a6a',stove:'gas',bed:'wood',light:'lamp',fridge:'#e9ece6'},
  ancestral:{wall:'boards',col:'#93603a',wood:'#6b3a20',floor:'wood',ground:'#7a4526',roof:'beams',window:'capiz',cloth:'#f3ead6',cushion:'#a8453c',stove:'clay',bed:'poster',light:'lamp'},
  barong:{wall:'quilt',wood:'#8f6a48',floor:'cement',ground:'#8f7260',roof:'yero',window:'flap',cloth:'#c4705a',cushion:'#d8584a',stove:'clay',light:'bulb',poor:true},
  oldwood:{wall:'boards',col:'#a08d78',wood:'#7a6450',floor:'wood',ground:'#94785c',roof:'yero',window:'flap',cloth:'#d9b26a',cushion:'#5f9a7a',stove:'clay',light:'lamp',poor:true},
  alley:{wall:'quilt',seed:3,wood:'#94745a',floor:'cement',ground:'#8a7f80',roof:'yero',window:'flap',cloth:'#4f86b8',cushion:'#4a86c0',stove:'gas',light:'bulb',view:'city',poor:true},
  riverside:{wall:'quilt',seed:1,wood:'#8f6a48',floor:'wood',ground:'#94785c',roof:'yero',window:'flap',cloth:'#7a9a5a',cushion:'#d9a03f',stove:'clay',light:'bulb',view:'river',poor:true}
};

function seaView(x,y,w,h,time,wet){
  const night=time==='night',m=y+h*.55,[a,b,sea]=night?['#101c4a','#3c5fa0','#1e3a70']:wet?['#6f8796','#b9c7c8','#56808e']:time==='sunset'?['#f08a4a','#ffd98a','#a8707a']:['#6cc4e6','#e4f6ee','#3f9ac4'];
  return {clip:box(x,y,w,h),g:[R(x,y,w,h,L(0,y,0,m,[0,a],[1,b])),time==='sunset'&&E(x+w*.62,m-.2,.24,.24,'#fff3c0'),P(`M${x} ${n(m)} q${n(w*.22)} ${n(-h*.14)} ${n(w*.5)} 0Z`,night?'#16264f':'#5a9a72'),R(x,m,w,y+h-m,L(0,m,0,y+h,[0,light(sea,.25)],[1,sea])),span(7,i=>E(x+(i*.618%1)*w,m+.14+(i*.29%1)*(y+h-m-.2),.2,.018,'#ffffff',undefined,0,.5)),P(`M${n(x+w*.6)} ${n(m+.3)} q.24 .16 .62 -.02 l-.1 .16 h-.42Z M${n(x+w*.6+.3)} ${n(m+.3)} v-.5 l.26 .42`,night?'#0f1a38':'#f3ead6',INK,.02)]};
}
/** A river through the city, seen from a home on its bank. */
function riverView(x,y,w,h,time,wet){const water=time==='night'?'#1e3a56':time==='sunset'?'#94706a':'#5f8a88',m=y+h*.66;return [skyline(x,y,w,h*.68,time,wet),R(x,m,w,y+h-m,L(0,m,0,y+h,[0,light(water,.25)],[1,water])),span(6,i=>E(x+(i*.618%1)*w,m+.1+(i*.29%1)*(y+h-m-.15),.18,.018,'#ffffff',undefined,0,.5))];}
const seen=(view,...at)=>(view==='city'?skyline:view==='river'?riverView:view==='sea'?seaView:outlook)(...at);

/** A window as this home has them. */
function window_(b,c,x,y,w,h,time,rain){
  const behind=[seen(b.view,x,y,w,h,time,rain),rain&&drops(x,y,w,h,rain)],cloth=(k=1)=>[P(`M${n(x-.4)} ${n(y-.3)} H${n(x+w+.4)}`,undefined,INK,.12),P(`M${n(x-.4)} ${n(y-.3)} H${n(x+w+.4)}`,undefined,c('#c99a45'),.065),curtain(x-.3,y-.32,w*.42,h+.85,1,c,b.print??0,b.cloth),k>1&&curtain(x+w+.3,y-.32,w*.42,h+.85,-1,c,b.print??0,b.cloth)];
  if(b.window==='flap')return flap(x,y,w,h,c,behind,b.cloth);
  if(b.window==='wood')return windowOf(x,y,w,h,c,time,{curtain:c(b.cloth),rain});
  if(b.window==='jalousie')return [jalousie(x,y,w,h,c,behind,w>2.4?2:1),cloth(w>2.4?2:1)];
  if(b.window==='capiz'){
    // Two sliding frames of pearly shell, pushed apart on the open middle.
    const side=w*.33,shell=X=>[R(X,y,side,h,lit(time)?'#e8cf9a':'#efe8d6',INK,W),span(3,i=>span(Math.round(h/.36),j=>R(X+.05+i*(side-.1)/3,y+.05+j*(h-.1)/Math.round(h/.36),(side-.1)/3,(h-.1)/Math.round(h/.36),(i+j)%3?'#fffaf0':'#e6dcc4',c(b.wood),.035,.55)))];
    return [R(x-.18,y-.18,w+.36,h+.36,L(x,0,x+w,0,[0,light(c(b.wood),.2)],[1,dark(c(b.wood),.2)]),INK,W),behind,shell(x),shell(x+w-side),R(x,y,w,h,undefined,INK,W),board(x-.34,y+h+.12,w+.68,.2,c(b.wood),1),board(x-.34,y-.36,w+.68,.2,c(b.wood),1)];
  }
  const metal=c(b.window==='glass'?'#4a5058':'#f3efe4'),panes=Math.max(2,Math.round(w/1.2));
  return [R(x-.14,y-.14,w+.4,h+.42,DIM,undefined,0,.2),R(x-.14,y-.14,w+.28,h+.28,metal,INK,W),behind,span(panes,i=>P(`M${n(x+w*(i+.12)/panes)} ${n(y+h*.94)} L${n(x+w*(i+.7)/panes)} ${n(y+h*.1)}`,undefined,'#ffffff',.09,.18)),span(panes-1,i=>[P(`M${n(x+w*(i+1)/panes)} ${y} v${h}`,undefined,INK,.13),P(`M${n(x+w*(i+1)/panes)} ${y} v${h}`,undefined,metal,.07)]),
    b.window==='grill'&&[span(Math.round(w/.3),i=>P(`M${n(x+.15+i*.3)} ${y} v${h}`,undefined,'#4b4a55',.04)),[.3,.7].map(k=>P(`M${x} ${n(y+h*k)} h${w}`,undefined,'#4b4a55',.045)),span(Math.round(w/.6),i=>E(x+.3+i*.6,y+h*.5,.14,.14,undefined,'#4b4a55',.04))],R(x,y,w,h,undefined,INK,W),board(x-.22,y+h+.12,w+.44,.15,metal,0),cloth(2)];
}
/** A closed door with panels; a screen of sawali in the homes of bamboo. */
function shutDoor(b,c,x,foot,w=1.45,h=4.6){
  const wood=c(b.wood),d=light(wood,.08),y=foot-h,g=.16;
  return [R(x-.2,y-.2,w+.4,h+.2,L(x-.2,0,x+w+.2,0,[0,light(wood,.24)],[1,dark(wood,.16)]),INK,W),R(x,y,w,h,L(x,0,x+w,0,[0,light(d,.12)],[1,dark(d,.18)]),INK,W),b.modern?P(`M${n(x+.1)} ${n(y+h*.33)} h${n(w-.2)} M${n(x+.1)} ${n(y+h*.66)} h${n(w-.2)}`,undefined,dark(d,.4),.03,.7)
    :b.wall==='amakan'?[.05,.53].map(k=>R(x+g,y+h*k,w-g*2,h*.42,{p:'weave',a:light(d,.45),b:dark(d,.42),size:.46},INK,.03)):[.06,.52].map(k=>span(2,i=>panel(x+g+i*(w-g)/2,y+h*k,(w-g*3)/2,h*.4,d))),
    R(x+w-.24,foot-h*.47,.11,.4,'#c99a45',INK,.024,undefined,.04),E(x+w-.185,foot-h*.47+.12,.085,.085,'#f0cf7a',INK,.024)];
}

/** A long seat: carved wood with cushions, or a soft sofa. */
function sofa(b,c,x,foot,w=3.5){
  const wood=c(b.wood),col=c(b.cushion),k=b.modern?2:3,seat=(w-.5)/k,cushion=(X,y,W2,h,r)=>[R(X,y,W2,h,down(y,h,col,.22,.2),INK,W,undefined,r),P(`M${n(X+.12)} ${n(y+.1)} H${n(X+W2-.12)}`,undefined,light(col,.5),.03,.6)];
  if(b.modern)return [pool(x+w/2,foot,w*.62,.16,DIM,.5),R(x+.1,foot-2,w-.2,1.5,down(foot-2,1.5,col,.1,.25),INK,W,undefined,.22),span(k,i=>cushion(x+.3+i*(w-.6)/k,foot-1.86,(w-.6)/k-.04,.92,.16)),R(x+.2,foot-.55,w-.4,.4,dark(col,.25),INK,W,undefined,.05),span(k,i=>cushion(x+.3+i*(w-.6)/k,foot-1.02,(w-.6)/k-.04,.42,.12)),[x,x+w-.42].map(X=>R(X,foot-1.42,.42,1.3,L(X,0,X+.42,0,[0,light(col,.2)],[1,dark(col,.2)]),INK,W,undefined,.16)),R(x+.55,foot-1.6,.62,.6,c('#e2b34e'),INK,.035,undefined,.1),[x+.2,x+w-.32].map(X=>R(X,foot-.15,.12,.17,dark(wood,.3),INK,.03))];
  return [pool(x+w/2,foot,w*.62,.16,DIM,.5),board(x+.08,foot-2.35,w-.16,.24,wood,1),span(Math.round(w/.3),i=>board(x+.2+i*(w-.4)/Math.round(w/.3),foot-2.14,.1,1.2,wood,0)),span(k,i=>cushion(x+.26+i*seat,foot-1.92,seat-.06,.86,.1)),b.print&&span(k,i=>E(x+.26+i*seat+seat/2-.03,foot-1.5,.16,.16,c('#f6dfae'),undefined,0,.8)),board(x+.1,foot-.86,w-.2,.18,wood,0),span(k,i=>cushion(x+.26+i*seat,foot-1.1,seat-.06,.28,.08)),
    [x,x+w-.22].map(X=>[board(X,foot-2.4,.2,2.4,wood,1),board(X-.05,foot-1.52,.3,.16,wood,0)])];
}
function television(b,c,x,foot){
  const wood=c(b.wood),w=2.5;
  return [pool(x+w/2,foot,w*.6,.14,DIM,.45),R(x,foot-1.15,w,1.05,L(x,0,x+w,0,[0,light(wood,.14)],[1,dark(wood,.2)]),INK,W),span(2,i=>panel(x+.12+i*1.17,foot-1,1.08,.74,wood)),board(x-.08,foot-1.28,w+.16,.17,wood,1),R(x+w/2-.3,foot-1.42,.6,.14,'#2a2830',INK,.03),R(x+.2,foot-2.85,w-.4,1.42,'#23212a',INK,W,undefined,.05),R(x+.29,foot-2.76,w-.58,1.2,L(x,foot-2.8,x+w,foot-1.5,[0,'#5f7f96'],[.5,'#34506a'],[1,'#22344a']),undefined,0),P(`M${n(x+.5)} ${n(foot-1.62)} l.7 -1.1 h.3 l-.7 1.1Z`,'#ffffff',undefined,0,.14)];
}
/** A standing electric fan. */
const fan=(c,x,foot)=>{const blue=c('#4f8fb0'),y=foot-2.35;return [E(x,foot-.04,.46,.12,blue,INK,W),board(x-.05,foot-1.8,.1,1.7,c('#e4e6e2'),0),R(x-.13,foot-1.98,.26,.3,blue,INK,.035,undefined,.05),span(3,i=>{const a=i*2.094-.5;return {m:[Math.cos(a),Math.sin(a),-Math.sin(a),Math.cos(a),n(x),n(y)],g:[P('M0 0 C.1 -.34 .5 -.34 .52 -.08 C.44 .1 .2 .1 0 0Z',light(blue,.3),INK,.025)]};}),E(x,y,.64,.64,undefined,INK,.06),E(x,y,.64,.64,undefined,c('#dfe4e4'),.03),span(14,i=>P(`M${n(x+.12*Math.cos(i*.449))} ${n(y+.12*Math.sin(i*.449))} L${n(x+.62*Math.cos(i*.449))} ${n(y+.62*Math.sin(i*.449))}`,undefined,c('#e9eeee'),.016,.7)),E(x,y,.13,.13,blue,INK,.03)];};
const rug=(c,x,y,w,col)=>{const cloth=c(col);return [P(`M${n(x-w*.42)} ${y} H${n(x+w*.42)} L${n(x+w*.52)} ${n(y+.72)} H${n(x-w*.52)}Z`,cloth,INK,.035),P(`M${n(x-w*.38)} ${n(y+.1)} H${n(x+w*.38)} L${n(x+w*.45)} ${n(y+.6)} H${n(x-w*.45)}Z`,undefined,light(cloth,.55),.045),P(`M${n(x-w*.3)} ${n(y+.35)} H${n(x+w*.3)}`,undefined,light(cloth,.35),.1,.7)];};
const lowTable=(b,c,x,foot,w=1.7)=>{const wood=light(c(b.wood),.06);return [pool(x,foot,w*.62,.12,DIM,.45),[x-w/2+.1,x+w/2-.24].map(X=>board(X,foot-.62,.14,.62,wood,0)),board(x-w/2,foot-.78,w,.2,wood,1),E(x-.3,foot-.84,.2,.05,'#fffaf0',INK,.025),potted(x+.35,foot-.76,.3,c('#5fa83f'),c('#d98a5a'),{k:7})];};

function counter(b,c,x,foot,w){
  const front=b.modern?c('#f1eee6'):b.stove==='clay'?c(b.wood):light(c(b.wood),.16),k=Math.max(1,Math.round(w/1.05)),each=w/k,top=b.stove==='clay'?c('#a39a90'):b.modern?c('#5a5f66'):c('#d9d4c6');
  return [pool(x+w/2,foot,w*.55,.14,DIM,.45),R(x,foot-1.85,w,1.72,down(foot-1.85,1.72,front,.1,.2),INK,W),R(x+.05,foot-.18,w-.1,.18,'#3a2a2c'),span(k,i=>[b.modern?R(x+i*each+.05,foot-1.72,each-.1,1.5,front,INK,.03):panel(x+i*each+.08,foot-1.7,each-.16,1.46,front),R(x+(i%2?i*each+.14:(i+1)*each-.2),foot-1.2,.06,.34,'#8a8791',INK,.02)]),R(x-.1,foot-2.03,w+.2,.2,down(foot-2.03,.2,top,.3,.2),INK,W,undefined,.03)];
}
/** What cooks: a clay stove with its fire, two gas rings, or a flat hob with a hood. `top` is where it stands. */
function stove(b,c,x,top){
  const cooking=(X,y,r,col)=>[P(`M${n(X-r)} ${n(y-r*.95)} H${n(X+r)} Q${n(X+r*.98)} ${y} ${n(X+r*.6)} ${y} H${n(X-r*.6)} Q${n(X-r*.98)} ${y} ${n(X-r)} ${n(y-r*.95)}Z`,L(X-r,0,X+r,0,[0,light(col,.35)],[.4,col],[1,dark(col,.35)]),INK,W),P(`M${n(X-r*1.04)} ${n(y-r*.98)} Q${X} ${n(y-r*1.62)} ${n(X+r*1.04)} ${n(y-r*.98)}Z`,light(col,.16),INK,W),E(X,y-r*1.42,.07,.05,dark(col,.3),INK,.025),[-1,1].map(s=>P(`M${n(X+s*r)} ${n(y-r*.6)} q${n(s*.16)} 0 ${n(s*.1)} .16`,undefined,INK,.06)),P(`M${n(X-.1)} ${n(y-r*1.75)} q-.12 -.2 0 -.36 t0 -.34 M${n(X+.16)} ${n(y-r*1.7)} q.12 -.18 0 -.34`,undefined,'#ffffff',.05,.4)];
  if(b.stove==='clay')return [P(`M${n(x-.95)} ${top} L${n(x-.82)} ${n(top-.62)} H${n(x+.82)} L${n(x+.95)} ${top}Z`,L(x-1,0,x+1,0,[0,light(c('#b5603a'),.2)],[1,dark(c('#b5603a'),.3)]),INK,W),[-.42,.42].map(d=>[P(`M${n(x+d-.24)} ${top} v-.26 q.24 -.26 .48 0 v.26Z`,'#2a1210',INK,.03),glow(x+d,top-.14,.6,'#ff9a3c',.7),P(`M${n(x+d-.13)} ${n(top-.02)} q.02 -.22 .1 -.3 q.02 .1 .06 .12 q.03 -.08 .04 -.12 q.1 .16 .04 .3Z`,'#ffb23c')]),cooking(x-.42,top-.62,.38,c('#4a4650')),cooking(x+.44,top-.62,.32,c('#c98a5a'))];
  if(b.stove==='hob')return [R(x-.85,top-.05,1.7,.08,'#23212a',INK,.03),cooking(x-.35,top-.05,.36,c('#c4574a')),P(`M${n(x-.75)} ${n(top-3.3)} L${n(x-.3)} ${n(top-3.9)} V-9 H${n(x+.3)} V${n(top-3.9)} L${n(x+.75)} ${n(top-3.3)}Z`,L(x-.8,0,x+.8,0,[0,c('#d4d9dc')],[1,c('#8f979d')]),INK,W),R(x-.8,top-3.34,1.6,.16,c('#b9c0c4'),INK,W)];
  return [R(x-.95,top-.24,1.9,.24,L(0,top-.24,0,top,[0,c('#e4e8e8')],[1,c('#9aa3a6')]),INK,W,undefined,.04),[-.5,.5].map(d=>[E(x+d,top-.27,.32,.05,'#34323c',INK,.025),E(x+d,top-.1,.07,.07,'#34323c',INK,.02)]),span(5,i=>P(`M${n(x-.7+i*.1)} ${n(top-.28)} q.03 -.07 .05 -.02`,undefined,'#5ab4f0',.035)),cooking(x-.48,top-.3,.4,c('#b9c0c4')),[E(x+.5,top-.36,.36,.07,'#34323c',INK,.03),P(`M${n(x+.84)} ${n(top-.36)} l.5 -.1`,undefined,INK,.11),E(x+.46,top-.4,.17,.05,'#fffaf0'),E(x+.46,top-.42,.07,.035,'#f7ac2e')]];
}
/** A basin with plates drying beside it; no tap in the kitchens that cook on clay. */
const sink=(c,x,top,tap)=>[R(x-.62,top-.02,1.24,.14,c('#b9c0c4'),INK,.035,undefined,.05),tap&&[[INK,.13],[c('#c9d0d4'),.07]].map(([col,w])=>P(`M${x} ${n(top)} v-.5 q0 -.24 .24 -.24 t.22 .2`,undefined,col,w)),span(4,i=>E(x-1.25+i*.15,top-.3,.05,.27,'#ffffff',INK,.026)),P(`M${n(x-1.4)} ${n(top-.03)} h.78 M${n(x-1.4)} ${n(top-.22)} h.78`,undefined,c('#8f979d'),.05)];
function fridge(b,c,x,foot){const col=c(b.fridge),w=1.6;return [pool(x+w/2,foot,1.1,.14,DIM,.5),R(x,foot-4.1,w,4,L(x,0,x+w,0,[0,light(col,.35)],[.4,col],[1,dark(col,.24)]),INK,W,undefined,.1),P(`M${x} ${n(foot-2.75)} h${w}`,undefined,INK,W),[-3.4,-2.45].map(v=>R(x+.14,foot+v,.09,.5,'#7d858b',INK,.022,undefined,.03)),R(x+.62,foot-2.4,.42,.5,'#fff3c4',INK,.02),E(x+1.2,foot-2.2,.09,.09,c('#d8453c'),INK,.018),E(x+.72,foot-3.4,.09,.09,c('#f2b134'),INK,.018),[x+.12,x+w-.3].map(X=>R(X,foot-.12,.18,.12,'#34323c'))];}
/** An earthen water jar on a wooden stand. */
const jar=(c,x,foot)=>{const clay=c('#b5603a');return [bench(x-.62,foot-.6,1.24,.6,c),P(`M${n(x-.2)} ${n(foot-.62)} C${n(x-.8)} ${n(foot-.8)} ${n(x-.76)} ${n(foot-1.8)} ${n(x-.28)} ${n(foot-1.95)} V${n(foot-2.12)} H${n(x+.28)} V${n(foot-1.95)} C${n(x+.76)} ${n(foot-1.8)} ${n(x+.8)} ${n(foot-.8)} ${n(x+.2)} ${n(foot-.62)}Z`,L(x-.7,0,x+.7,0,[0,light(clay,.3)],[.45,clay],[1,dark(clay,.4)]),INK,W),E(x,foot-2.14,.36,.09,dark(clay,.1),INK,W),P(`M${n(x-.6)} ${n(foot-1.4)} Q${x} ${n(foot-1.2)} ${n(x+.6)} ${n(foot-1.4)}`,undefined,light(clay,.45),.05,.7),P(`M${n(x+.2)} ${n(foot-2.2)} q.1 -.36 .5 -.42`,undefined,INK,.12),P(`M${n(x+.2)} ${n(foot-2.2)} q.1 -.36 .5 -.42`,undefined,c('#8a5a3a'),.06)];};
/** Plates standing on a shelf and pans on hooks under it. */
function kitchenShelf(b,c,x,y,w=2.4){
  const wood=c(b.wood);
  if(b.modern)return span(3,i=>[R(x+i*w/3,y-1.55,w/3,1.6,down(y-1.55,1.6,c('#f1eee6'),.1,.16),INK,W),R(x+(i+1)*w/3-.14,y-.4,.05,.3,'#8a8791',INK,.018)]);
  return [R(x+.05,y+.2,w,.16,DIM,undefined,0,.24),span(3,i=>[E(x+.36+i*.5,y-.27,.26,.27,Q(x+.3+i*.5,y-.34,.34,[0,'#ffffff'],[1,'#cdd6d6']),INK,.028),E(x+.36+i*.5,y-.27,.16,.17,undefined,c(b.cushion),.04)]),[['#e0572f',1.76],['#2f9d76',2.12]].map(([col,d])=>d<w&&[R(x+d-.13,y-.46,.28,.46,L(x+d-.13,0,x+d+.15,0,[0,light(c(col),.4)],[1,dark(c(col),.3)]),INK,.028,undefined,.05),R(x+d-.15,y-.55,.32,.12,'#ead9b6',INK,.022)]),board(x,y,w,.16,wood,0),
    [.4,1.05,1.7].map((d,i)=>[P(`M${n(x+d)} ${n(y+.16)} v${n(.34+i*.05)}`,undefined,INK,.05),i===1?[P(`M${n(x+d)} ${n(y+.5)} v.34`,undefined,INK,.07),E(x+d,y+.95,.13,.14,c('#b9c0c4'),INK,.028)]:E(x+d,y+.78+i*.05,.26,.28,Q(x+d-.08,y+.7,.36,[0,'#6a6772'],[1,'#2e2c34']),INK,.034)])];
}

/** A bed seen from its side, its head to the left. */
function bed(b,c,x,foot,w=4.1){
  const wood=c(b.wood),sheet=c('#fbf3e2'),spread=c(b.cushion),top=foot-1.15;
  const pillow=(X,y)=>[R(X,y,.95,.42,down(y,.42,'#ffffff',0,.14),INK,W,undefined,.18),P(`M${n(X+.16)} ${n(y+.12)} q.3 .08 .62 0`,undefined,'#cfc6b6',.025)];
  if(b.bed==='papag'){
    const cane=c('#c98f45'),t=foot-.95;
    return [pool(x+w/2,foot,w*.55,.18,DIM,.5),[x+.12,x+w-.12].map(X=>bamboo(X,t-.1,X,foot,.2,cane)),P(`M${n(x+.35)} ${n(t-.5)} H${n(x+w-.1)} L${n(x+w)} ${t} H${x}Z`,{p:'weave',a:c('#f0d49a'),b:c('#c4574a'),size:.5},INK,W),bamboo(x-.05,t,x+w+.05,t,.2,cane),span(Math.round(w/.3),i=>E(x+.15+i*.3,t+.17,.09,.08,cane,INK,.02)),pillow(x+.45,t-.78),R(x+w-1.45,t-.66,1,.34,down(t-.66,.34,spread,.2,.2),INK,W,undefined,.08),P(`M${n(x+w-1.4)} ${n(t-.5)} h.9`,undefined,light(spread,.5),.05)];
  }
  const post=b.bed==='poster',high=post?4.7:2.3;
  return [pool(x+w/2,foot,w*.56,.2,DIM,.5),post&&P(`M${n(x+.2)} ${n(foot-4.6)} h${n(w-.4)} v.6 ${span(6,()=>`q${n((.4-w)/12)} .24 ${n((.4-w)/6)} 0`).join(' ')}Z`,down(foot-4.6,.7,c(b.cloth),.1,.16),INK,.036),
    b.bed==='soft'?R(x-.1,foot-2.2,.5,2.1,L(x,0,x+.5,0,[0,light(spread,.1)],[1,dark(spread,.25)]),INK,W,undefined,.12):[board(x-.04,foot-high,.22,high,wood,1),!post&&board(x-.1,foot-high-.1,.34,.2,wood,0)],
    R(x+.14,top+.35,w-.2,.42,down(top+.35,.42,wood),INK,W),R(x+.16,top-.1,w-.3,.5,down(top-.1,.5,sheet,.1,.16),INK,W,undefined,.1),pillow(x+.34,top-.42),
    P(`M${n(x+1.45)} ${n(top-.2)} Q${n(x+w*.6)} ${n(top-.42)} ${n(x+w-.1)} ${n(top-.16)} L${n(x+w-.06)} ${n(top+.72)} Q${n(x+w*.62)} ${n(top+.9)} ${n(x+1.35)} ${n(top+.7)}Z`,down(top-.4,1.2,spread,.2,.24),INK,W),P(`M${n(x+1.45)} ${n(top-.2)} Q${n(x+1.62)} ${n(top+.2)} ${n(x+1.35)} ${n(top+.7)} l.34 .04 Q${n(x+1.92)} ${n(top+.2)} ${n(x+1.76)} ${n(top-.26)}Z`,sheet,INK,.03),span(3,i=>P(`M${n(x+2.2+i*.6)} ${n(top-.24)} q.12 .4 -.04 .96`,undefined,dark(spread,.35),.03,.5)),
    board(x+w-.2,foot-(post?4.7:1.35),.2,post?4.7:1.35,wood,1),board(x,foot-.12,.18,.12,wood,0)];
}
function wardrobe(b,c,x,foot,w=1.75,h=4.3){
  const wood=b.modern?c('#efe9de'):c(b.wood),y=foot-h,half=w/2-.14;
  return [R(x+.1,y+.1,w,h-.05,DIM,undefined,0,.24),R(x,y,w,h-.12,L(x,0,x+w,0,[0,light(wood,.14)],[1,dark(wood,.22)]),INK,W),!b.modern&&board(x-.1,y-.14,w+.2,.24,wood,1),R(x+.1,y+.25,half,h-1.1,wood,INK,.03),b.modern?R(x+.1+half+.08,y+.25,half,h-1.1,wood,INK,.03):panel(x+.1+half+.08,y+.25,half,h-1.1,wood),R(x+.2,y+.38,half-.2,h-1.4,L(x,y,x+half,y+h,[0,'#dfeef0'],[.5,'#a9c6d0'],[1,'#dfeef0']),INK,.03),P(`M${n(x+.3)} ${n(y+h-1.4)} L${n(x+half-.1)} ${n(y+.7)}`,undefined,'#ffffff',.09,.5),panel(x+.1,y+h-.72,w-.2,.46,wood),[x+w/2-.09,x+w/2+.09].map(X=>E(X,y+h*.5,.045,.045,'#e9bd62',INK,.018)),[x+.05,x+w-.2].map(X=>R(X,foot-.13,.15,.13,dark(wood,.3),INK,.025))];
}
const bedside=(b,c,x,foot,time)=>{const wood=c(b.wood),on=lit(time);return [R(x,foot-1.15,.95,1.1,L(x,0,x+.95,0,[0,light(wood,.14)],[1,dark(wood,.2)]),INK,W),panel(x+.1,foot-.98,.75,.36,wood),board(x-.06,foot-1.26,1.07,.15,wood,0),glow(x+.48,foot-1.95,on?1.9:.7,'#ffc45e',on?.7:.25),board(x+.43,foot-1.72,.1,.46,'#c99a45',0),P(`M${n(x+.3)} ${n(foot-2.25)} h.36 l.18 .56 h-.72Z`,on?'#ffe9b0':c('#f3dcae'),INK,.035)];};

/** The empty room: wall, ceiling and what divides them. */
function shell(b,c,y){
  const col=c(b.col),wood=c(b.wood),out=[b.wall==='amakan'?amakan(-16,-13,32,13+y,col):b.wall==='quilt'?quilt(-16,-13,32,13+y,c,b.seed):b.wall==='boards'?boards(-16,-13,32,13+y,col,.7):wallOf('plaster',c,col,-16,-13,32,y)];
  if(b.band)out.push(R(-16,-3.3,32,3.3+y,down(-3.3,3.3+y,c(b.band),.1,.12)),board(-16,-3.4,32,.14,light(c(b.band),.4),0));
  if(b.roof==='nipa')out.push(nipaCeiling(c,c('#c9974a')));
  else if(b.roof==='yero')out.push(yero([[-16,-17],[16,-17],[-16,-8.25],[16,-8.25]],[[0,.46,0,1,dark(c('#85818a'),.4)],[.46,1,0,1,dark(c('#85818a'),.32)]],80),span(7,i=>board(-9.6+i*3.1,-13,.3,4.8,wood,1)),board(-16,-8.35,32,.36,wood,1));
  else if(b.roof==='beams')out.push(R(-16,-13,32,4.8,dark(wood,.4)),span(12,i=>board(-13+i*2.2,-13,.34,4.7,wood,1)),board(-16,-8.4,32,.44,wood,2),P(`M-16 -7.92 ${span(40,()=>'q.2 .26 .4 0 t.4 0').join(' ')}`,undefined,light(wood,.25),.08,.8));
  else out.push(R(-16,-13,32,4.7,L(0,-10.5,0,-8.3,[0,c('#d9d3c4')],[1,c('#f4efe2')])),board(-16,-8.42,32,.24,c('#fbf7ec'),0));
  out.push(R(-16,-8.1,32,.7,L(0,-8.1,0,-7.4,[0,DIM,.34],[1,DIM,0])));
  if(b.wall==='amakan')out.push([-7.6,-3.75,3.75,7.6].map(x=>b.roof==='nipa'?bamboo(x,-8.2,x,y,.24,c('#c9974a')):board(x-.13,-8,.27,8+y,wood,1)),b.roof==='nipa'?bamboo(-16,-3.1,16,-3.1,.14,c('#c9974a')):board(-16,-3.1,32,.18,wood,1));
  return [...out,board(-16,y-.26,32,.28,b.modern||b.wall==='plaster'?c('#f3ecdc'):wood,0)];
}
const ceilingLight=(b,c,time)=>b.light==='bulb'?bulb(.1,-7.2,time):b.light==='lamp'?lamp(.1,-7.1,c,time):[-2.2,0,2.2].map(x=>[E(x,-8.3,.34,.09,'#fffbe8',INK,.03),glow(x,-8,lit(time)?2.6:1.3,'#ffe2a0',lit(time)?.6:.3)]);
const rooms={
  sala:(b,c,y,time,rain)=>[window_(b,c,-3.15,-6.3,b.window==='glass'?2.6:1.9,2.5,time,rain),window_(b,c,4.55,-6.3,2.1,2.5,time,rain),shutDoor(b,c,1.95,y),b.window==='glass'?picture(.35,-5.7,1,.82,c):[picture(-.62,-5.9,1.1,.9,c),clock(.98,-5.45,.36,c)],
    television(b,c,-7,y+.25),sofa(b,c,-1.85,y+.32),plant(3.95,y+.3,1.05,c,'#c4623a'),fan(c,-4,y+.35),rug(c,-.1,-.62,3.6,b.cushion),lowTable(b,c,-.1,-.2)],
  kitchen:(b,c,y,time,rain)=>{const top=y-1.93;return [window_(b,c,-2.95,-6.05,1.75,2,time,rain),counter(b,c,-3.6,y+.1,4.95),sink(c,-2,top,b.stove!=='clay'),b.modern?kitchenShelf(b,c,2.2,-5.55,1.6):kitchenShelf(b,c,-.55,-5.35),stove(b,c,b.modern?.55:.35,top),b.stove==='gas'&&[R(1.5,y-.95,.62,1.05,L(1.5,0,2.12,0,[0,light(c('#4a86c0'),.3)],[.5,c('#3f78bc')],[1,dark(c('#3f78bc'),.3)]),INK,W,undefined,.2),R(1.68,y-1.14,.26,.2,'#8a8791',INK,.03),P(`M1.8 ${n(y-1.1)} q.1 -.7 -.4 -.76`,undefined,c('#d8584a'),.06)],b.fridge?fridge(b,c,2.2,y+.15):jar(c,b.stove==='gas'?3.3:2.75,y+.35),
    window_(b,c,5,-6.2,1.8,2.2,time,rain),laidTable(4.6,y-.25,2.5,c),bench(4.3,y+.55,.95,.82,c),clock(b.modern?-.65:2.35,-6.15,.36,c),frame(-5.6,-4.6,.9,1.1,c),plant(-4.6,y+.3,.95,c,'#3f7f8a')];},
  bedroom:(b,c,y,time,rain)=>[window_(b,c,-2.1,-6.4,b.window==='glass'?2.8:2,2.3,time,rain),wardrobe(b,c,1.75,y+.18),picture(-4.75,-5.7,1,.82,c),bed(b,c,-3.15,y+.55),b.window!=='glass'&&b.bed!=='poster'&&frame(.75,-4.9,.62,.8,c,1),bedside(b,c,.95-.2,y+.2,time),
    window_(b,c,4.8,-6.4,1.9,2.3,time,rain),fan(c,4.35,y+.4),television(b,c,5.1,y+.25),shutDoor(b,c,-6.9,y),rug(c,.4,-.35,2.8,b.cloth==='#f3e2c4'?'#c4574a':b.cloth)]
};
const furnish=(b,c,y,time,rain,room)=>!b.poor?rooms[room](b,c,y,time,rain):poorRooms[room](c,y,b,{window:(...at)=>window_(b,c,...at,time,rain),stove:(x,top)=>stove(b,c,x,top),shelf:(x,q)=>kitchenShelf(b,c,x,q),table:(x,q,w)=>[laidTable(x,q,w,c),bench(x-.3,q+.8,.95,.82,c)],fan:(x,foot)=>fan(c,x,foot)});
/** One room of a home. */
const roomOf=(home,room)=>({time,effect,t=0,laid})=>{
  const b=builds[home],c=useArtworkTreatment().color,rain=effect==='rain'&&t+.01,y=-1.3,s=.86,ground=c(b.ground);
  return art(-1.9,[b.floor==='cement'?cement(y,ground):floorOf(c,y,b.floor,b.ground),{m:[s,0,0,s,0,y*(1-s)],g:[shell(b,c,y),furnish(b,c,y,time,rain,room).slice(0,laid&&room==='sala'?-2:undefined),ceilingLight(b,c,time),lit(time)&&[pool(.1,.9,4,1,'#ffb650',.24),glow(.1,-6.2,7,'#ff9a30',.13)]]}]);
};

/** Curved clay tiles between the ridge and the eave. */
function clayRoof([[a,b],[d,e],[x1,y1],[x2,y2]],col,rows=7){
  const shape=`M${a} ${b} L${d} ${e} L${x2} ${y2} L${x1} ${y1}Z`,k=Math.round((x2-x1)/.36);
  return [P(shape,L(0,b,0,y1,[0,light(col,.16)],[1,dark(col,.16)]),INK,W),{clip:shape,g:span(rows,r=>{const v=(r+1)/rows,l=a+(x1-a)*v,w=(d+(x2-d)*v)-l,y=b+(y1-b)*v,each=w/k;return P(`M${n(l)} ${n(y-.14)} ${span(k,()=>`q${n(each/2)} .3 ${n(each)} 0`).join(' ')}`,undefined,dark(col,.5),.045,.8);})},span(k,i=>P(`M${n(a+(d-a)*i/k)} ${b} L${n(x1+(x2-x1)*i/k)} ${y1}`,undefined,dark(col,.4),.022,.4)),board(a-.12,b-.16,d-a+.24,.26,col,0),R(x1-.05,y1-.05,x2-x1+.1,.2,down(y1,.2,dark(col,.2)),INK,W)];
}
const lights=(time,i)=>lit(time)&&i%3!==1;
/** A window in the front of a building; lit from inside in some of the homes once it is dark. */
const front=(c,x,y,w,h,time,i,cloth='#e9b7a0')=>[lights(time,i)&&glow(x+w/2,y+h/2,w,'#ffbe62',.35),R(x-.1,y-.1,w+.2,h+.2,c('#f3efe4'),INK,W),R(x,y,w,h,lights(time,i)?L(0,y,0,y+h,[0,'#ffe2a0'],[1,'#f0a850']):L(x,y,x+w,y+h,[0,c('#8fb4c4')],[1,c('#4f7484')]),INK,.035),i%2===0&&{clip:box(x,y,w,h),g:[curtain(x,y-.05,w*.45,h+.1,1,c,0,cloth),curtain(x+w,y-.05,w*.45,h+.1,-1,c,0,cloth)]},P(`M${n(x+w/2)} ${y} v${h}`,undefined,INK,.05)];
/** The air conditioner that hangs under a window. */
const cooler=(c,x,y)=>[R(x,y,.95,.62,c('#dfe2de'),INK,.036,undefined,.04),span(4,i=>P(`M${n(x+.1)} ${n(y+.13+i*.12)} h.5`,undefined,'#7d858b',.03)),E(x+.77,y+.3,.1,.1,'#7d858b',INK,.02)];
const railing=(c,x,y,w,col='#5a6068')=>[span(Math.round(w/.24),i=>board(x+i*.24,y-1.05,.06,1.05,c(col),0)),board(x-.05,y-1.14,w+.1,.13,c(col),0)];
const ground=(c,time,col='#a49a90')=>art(-1.92,[cement(-.97,c(col),6),lampGlow(.2,.4,1.7,time),[[-3,1.3,.8],[2.7,.9,.7],[5.4,1.5,.9],[-6.2,.7,.9]].map(([x,y,r])=>puddle(x,y,r,time))]);

/** A walk-up of three floors: open corridors, washing on the line, jalousies and meters by the stairs. */
function WalkupFront({time,effect,wide}){
  const c=useArtworkTreatment().color,foot=-.62,wall=c('#a9c4ae'),band=c('#f0e4cc'),low=c('#6f927c'),out=[],l=-4.5,w=8.7;
  out.push(R(l,-13,w,12.4,L(l,0,l+w,0,[0,light(wall,.16)],[1,dark(wall,.14)]),INK,W),R(l,-2.1,w,1.48,down(-2.1,1.48,low,.08,.12),INK,W),span(5,i=>P(`M${n(l+.6+i*1.9)} ${n(-3+(i%3)*-3.1)} q.3 .5 .1 1.1 t.12 .8`,undefined,dark(wall,.35),.03,.35)));
  for(const [f,y] of [[1,-4.45],[2,-7.95]]){
    // Each floor: a corridor in the shade, two homes with a door and a window, then the railing.
    out.push(R(l+.15,y-2.95,w-.3,2.95,L(0,y-2.95,0,y,[0,dark(wall,.42)],[.4,dark(wall,.12)],[1,wall]),INK,W),[[-4.1,0],[.35,1]].map(([x,i])=>[front(c,x+1.55,y-2.35,1.75,1.4,time,f*2+i,i?'#e9b7a0':'#9fc0d0'),shutDoor(builds.walkup,c,x+.2,y,.98,2.55)]),R(l-.12,y-.02,w+.24,.42,down(y,.42,band),INK,W),railing(c,l+.1,y-.02,w-.2),[l+.02,-.15,l+w-.24].map(x=>board(x,y-3,.24,3,band,0)));
  }
  out.push(laundry(c,-3.7,-6.7,2.9),potted(1.2,-5.55,.4,c('#5fa83f'),c('#c4623a'),{k:7}),potted(2.6,-5.55,.42,c('#4f8f45'),c('#3f7f8a'),{k:7}),laundry(c,.6,-10.2,2.6),cooler(c,2.75,-5.2+3.3));
  // The ground floor: a home on each side of the stairs.
  const on=lit(time);
  out.push(front(c,-3.7,-3.75,2.05,1.55,time,0),jalousieBars(c,-3.7,-3.75,2.05,1.55),front(c,2.3,-3.75,1.5,1.45,time,3),R(-1,-3.98,2.2,3.36,L(0,-3.98,0,foot,[0,on?'#c98a4a':dark(c('#7d746c'),.5)],[1,on?'#e8b06a':c('#8f867c')]),INK,W),
    {clip:box(-1,-3.98,2.2,3.36),g:[span(8,i=>[R(-.75+i*.24,-.95-i*.34,2.6,.36,L(0,-.95-i*.34,0,-.6-i*.34,[0,c('#d6cdbf')],[1,c('#8f867c')]),INK,.03)]),P('M-.8 -1.9 L1.3 -4.8',undefined,INK,.12),P('M-.8 -1.9 L1.3 -4.8',undefined,c('#4a86a0'),.065),span(6,i=>P(`M${n(-.62+i*.27)} ${n(-1.1-i*.36)} V${n(-2.12-i*.37)}`,undefined,INK,.05)),on&&glow(.1,-3.7,2.2,'#ffc45e',.6)]},board(-1.16,-4.02,.18,3.4,band,0),board(1.18,-4.02,.18,3.4,band,0),R(-1.2,-4.32,2.6,.36,c('#3f7f8a'),INK,W),{t:'APARTMENT',x:.1,y:-4.04,size:.27,f:'#fff3cf',align:'center',bold:true,max:2.3},
    // Meters, post box and the things people leave at the door.
    span(3,i=>[R(1.52+(i%2)*.34,-3.6+Math.floor(i/2)*.52,.28,.42,c('#c9cec9'),INK,.028),E(1.66+(i%2)*.34,-3.45+Math.floor(i/2)*.52,.09,.09,'#ffffff',INK,.02)]),R(-1.3,-.78,2.8,.24,c('#b9b0a4'),INK,W),potted(-1.65,-.5,.8,c('#5fa83f'),c('#b5623a'),{k:9}),potted(1.95,-.5,.72,c('#6aa84a'),c('#9aa3a8'),{k:9,red:c('#b0403c')}),slippers(-.3,-.36,'#4a5f7f',c),slippers(.6,-.33,'#e06a80',c),
    [2.75].map(x=>[pool(x+.75,-.45,1,.12,DIM,.4),[x,x+1.45].map(X=>[E(X,-.85,.4,.4,undefined,INK,.1),E(X,-.85,.4,.4,undefined,'#5a5866',.04)]),P(`M${x} -.85 L${n(x+.5)} -1.5 H${n(x+1.2)} L${n(x+.62)} -.85 Z M${n(x+.62)} -.85 L${n(x+.42)} -1.7 h-.2 h.36 M${n(x+1.45)} -.85 L${n(x+1.15)} -1.75 h.3`,undefined,c('#c8453c'),.075)]));
  return [heavens(c,time,effect),setBack(art(-1.95,[skylineBehind(time,effect),neighbour(-8.8,foot,4,4.6,c,time,'#b09a88'),neighbour(5,foot,4.4,5,c,time,'#9a93a4')]),ground(c,time),art(-1.9,[out,wires(c,wide?6.4:3.95)]),undergrowth(c,wide,-1))];
}
/** Steel bars over a window. */
const jalousieBars=(c,x,y,w,h)=>[span(Math.round(w/.26),i=>P(`M${n(x+.12+i*.26)} ${y} v${h}`,undefined,'#4b4a55',.04)),[.33,.67].map(k=>P(`M${x} ${n(y+h*k)} h${w}`,undefined,'#4b4a55',.04))];
const skylineBehind=(time,effect)=>skyline(-14,-9,28,8.4,time,effect==='rain').g.slice(2);

/** A tower of homes: the lobby at the street, balconies and glass above it. */
function CondoFront({time,effect,wide}){
  const c=useArtworkTreatment().color,foot=-.62,on=lit(time),wall=c('#d9d4c8'),trim=c('#6b7278'),out=[],l=-3.9,w=7.8;
  out.push(R(l,-14,w,13.4,L(l,0,l+w,0,[0,light(wall,.2)],[1,dark(wall,.16)]),INK,W));
  for(let f=0;f<4;f++){const y=-5.1-f*2.75;
    [0,1,2].forEach(i=>{const x=l+.35+i*2.45;out.push(front(c,x,y-2.05,2.2,1.85,time,f*2+i,'#cfd8dc'),i!==1&&[R(x-.12,y-.12,2.44,.24,down(y,.24,wall),INK,W),P(`M${n(x-.05)} ${n(y-.95)} h2.3 v.86 h-2.3Z`,'#a9c8d4',INK,.034,.5),board(x-.1,y-1.02,2.4,.1,trim,0),(f+i)%2===0&&foliage(x+.5,y-.95,.42,c('#5fa83f'),{k:7})]);});
    out.push(R(l-.06,y+.12,w+.12,.18,trim,INK,.035));}
  // The lobby: glass from floor to ceiling, a desk, and a canopy over the doors.
  out.push(R(l+.2,-4.55,w-.4,3.93,on?L(0,-4.55,0,foot,[0,'#ffe9b8'],[1,'#eab468']):L(0,-4.55,0,foot,[0,c('#6f98a6')],[1,c('#a9c4c8')]),INK,W),on&&glow(0,-2.8,4,'#ffc45e',.4),
    span(3,i=>[P(`M${n(-2.6+i*2.6)} -4.5 v.35`,undefined,INK,.04),E(-2.6+i*2.6,-4,.2,.2,on?'#fffbe0':'#f3e6c0',INK,.03)]),R(-3.1,-1.95,1.5,1.33,c('#a8784e'),INK,W),board(-3.2,-2.06,1.7,.16,c('#6b4630'),0),E(-2.35,-2.62,.22,.25,c('#c98a5c'),INK,.03),P('M-2.75 -2.06 q.02 -.36 .4 -.36 t.4 .36Z',c('#3a4a6a'),INK,.034),P('M-2.58 -2.72 q.2 -.3 .46 0Z','#241714'),foliage(2.75,-1.25,1.1,c('#4f8f45'),{k:9}),pot(2.75,-.62,1,c('#e9e2d4')),
    span(4,i=>board(l+.2+i*(w-.52)/3,-4.55,.12,3.93,trim,0)),R(-1.05,-3.95,2.1,3.33,'#cfe4ea',INK,W,.35),[-1.05,0].map(x=>[R(x,-3.95,1.05,3.33,undefined,INK,.06),R(x,-3.95,1.05,3.33,undefined,trim,.03)]),[-.16,.1].map(x=>R(x,-2.6,.07,.8,'#e4e8ea',INK,.022)),span(2,i=>P(`M${n(-.85+i*1.05)} -.9 L${n(-.25+i*1.05)} -3.7`,undefined,'#ffffff',.1,.35)),
    poly([[-2.3,-4.95],[2.3,-4.95],[2.55,-4.5],[-2.55,-4.5]],L(0,-4.95,0,-4.5,[0,light(trim,.25)],[1,trim]),INK,W),{t:'TOWER ONE',x:0,y:-4.6,size:.3,f:'#fff6dc',align:'center',bold:true,max:3},[-2.2,2.05].map(x=>board(x,-4.5,.16,3.88,trim,0)),
    R(-2.7,-.82,5.4,.3,down(-.82,.3,c('#c9c2b6')),INK,W),R(-.95,-.86,1.9,.1,c('#7a3a34'),INK,.03),[[-4.5,1.5],[3.05,1.5]].map(([x,k])=>[R(x,-1.15,k,.7,down(-1.15,.7,c('#b9b0a2')),INK,W),foliage(x+.4,-1.1,.72,c('#4f9a50'),{k:9}),foliage(x+1.1,-1.1,.6,c('#6aa84a'),{k:9,red:c('#c4574a')})]));
  return [heavens(c,time,effect),setBack(art(-1.95,[skylineBehind(time,effect)]),ground(c,time,'#a8a49e'),art(-1.9,[out,[wide?-6.6:-3.4,6.2].map(x=>[board(x,-5.4,.12,4.8,'#4b4a55',0),E(x+.06,-5.5,.24,.24,on?'#fff3c4':c('#e9e2d0'),INK,.035),on&&glow(x+.06,-5.5,1.6,'#ffd98a',.7)]).slice(wide?0:1)]))];
}

/** A concrete family house with a clay roof, a porch and a steel gate. */
function ConcreteFront({time,effect,wide}){
  const c=useArtworkTreatment().color,foot=-.62,on=lit(time),wall=c('#f2dcae'),stone=c('#c9a27a'),white=c('#f6efe0'),out=[];
  out.push(R(-3.5,-5.25,7,4.65,L(-3.5,0,3.5,0,[0,light(wall,.16)],[1,dark(wall,.1)]),INK,W),R(-3.5,-1.75,7,1.13,down(-1.75,1.13,stone,.1,.14),INK,W),span(13,i=>span(2,r=>P(`M${n(-3.4+i*.55+r*.26)} ${n(-1.72+r*.55)} v.52`,undefined,dark(stone,.4),.028,.6))),P('M-3.5 -1.18 H3.5',undefined,dark(stone,.4),.028,.6),R(-3.5,-5.25,7,.9,L(0,-5.25,0,-4.35,[0,DIM,.45],[1,DIM,0])),
    front(c,-3,-4.5,2.45,2,time,0,'#7fae80'),jalousieBars(c,-3,-4.5,2.45,2),board(-3.2,-2.36,2.85,.2,white,0),span(3,i=>potted(-2.6+i*.82,-2.36,.34,c('#5fa83f'),c('#c4623a'),{k:7})),
    // The porch: a door of solid wood between two white posts.
    R(.1,-4.95,3.2,4.33,L(0,-4.95,0,foot,[0,dark(wall,.35)],[.5,dark(wall,.06)]),INK,W),shutDoor(builds.concrete,c,.55,-.95,1.35,3.55),on&&glow(1.2,-4.5,2.4,'#ffc45e',.75),P('M2.32 -4.9 v.3',undefined,INK,.05),E(2.32,-4.42,.18,.2,on?'#fffbe0':'#f3e6c0',INK,.03),front(c,2.25,-3.75,.75,1.3,time,3),[-.02,3.1].map(x=>[R(x,-5.05,.32,4.3,L(x,0,x+.32,0,[0,'#ffffff'],[1,dark(white,.2)]),INK,W),R(x-.1,-.98,.52,.36,white,INK,W)]),R(-.15,-.98,3.75,.42,down(-.98,.42,c('#c9beb0')),INK,W),R(.55,-1.03,1.35,.1,c('#8a5a3a'),INK,.03),
    clayRoof([[-2.5,-7.75],[2.5,-7.75],[-4,-5.05],[4,-5.05]],c('#b5573c')),poly([[1.7,-6.6],[3.95,-5.05],[-.55,-5.05]],down(-6.6,1.5,wall),INK,W),clayRoof([[1.68,-6.72],[1.74,-6.72],[-.7,-4.98],[1.05,-4.98]].map(([x,y],i)=>[i===3?-.35:x,y]),c('#b5573c'),1).slice(0,1),P('M1.7 -6.78 L4.1 -5 M1.7 -6.78 L-.7 -5',undefined,INK,.32),P('M1.7 -6.78 L4.1 -5 M1.7 -6.78 L-.7 -5',undefined,c('#a04a34'),.22),E(1.7,-5.7,.3,.3,c('#8fb4c4'),INK,W),
    foliage(-3.05,-.6,.95,c('#4f8f45'),{k:9,red:c('#c4574a')}),foliage(-2.1,-.55,.75,c('#6aa84a'),{k:9}),foliage(-1.2,-.55,.7,c('#4f9a50'),{k:9}),span(10,i=>E(-3.4+i*.34,-.45,.19,.14,c('#b9b0a4'),INK,.032)));
  // The wall round the garden, with a gate on the right.
  const garden=(x,w)=>[R(x,-2.15,w,1.75,down(-2.15,1.75,wall,.05,.16),INK,W),board(x-.05,-2.3,w+.1,.2,white,0),span(Math.floor(w/.34),i=>P(`M${n(x+.2+i*.34)} -2.3 v-.75 l.07 -.14 l.07 .14 v.75`,undefined,'#4b4a55',.05)),board(x,-2.86,w,.07,'#4b4a55',0)];
  out.push(garden(-9.4,5.3),garden(6.9,4),[4.35,6.55].map(x=>[R(x,-3.1,.42,2.7,L(x,0,x+.42,0,[0,light(wall,.2)],[1,dark(wall,.16)]),INK,W),R(x-.08,-3.28,.58,.22,white,INK,W)]),span(8,i=>board(4.86+i*.22,-2.95,.07,2.5,'#4b4a55',0)),[-2.7,-1.6,-.65].map(y=>board(4.78,y,1.78,.09,'#4b4a55',0)));
  return [heavens(c,time,effect),setBack(art(-1.95,[hedge(c,foot),neighbour(-8.2,-2,3.6,3.3,c,time,'#b9a48a'),neighbour(8.2,-2,3.8,3.6,c,time,'#a4b0a0')]),ground(c,time,'#b0a294'),art(-1.9,out),moving('sway',wide?-6.6:-4.7,-8.7,-1.88,[branch(0,0,-1.15,c)]),undergrowth(c,wide))];
}
const hedge=(c,foot)=>P(`M-20 ${foot} V-3 Q-15 -4.4 -11 -3.2 T-4 -3.5 T4 -3.1 T11 -3.5 T20 -3.1 V${foot}Z`,L(0,-3.8,0,foot,[0,light(c('#6f9a68'),.18)],[1,c('#4f7a50')]));

/** A bahay na bato: stone below, an upper floor of dark wood with sliding windows of shell. */
function AncestralFront({time,effect,wide}){
  const c=useArtworkTreatment().color,foot=-.62,on=lit(time),stone=c('#cdb794'),wood=c('#8a5230'),deep=c('#5f3520'),out=[];
  out.push(R(-3.7,-4.1,7.4,3.5,L(-3.7,0,3.7,0,[0,light(stone,.18)],[1,dark(stone,.12)]),INK,W),{clip:box(-3.7,-4.1,7.4,3.5),g:[span(6,r=>span(8,i=>R(-3.9+i*1.05+(r%2)*.5,-4.1+r*.6,1.05,.6,(i*3+r)%4?light(stone,.12):dark(stone,.14),dark(stone,.4),.03,.55))),span(5,i=>E(-3+i*1.5,-1+(i%2)*-.6,.5,.24,'#6f8a5a',undefined,0,.18))]},
    // The great door, wide enough for a carriage, with a small one cut into it.
    P('M-.75 -.62 V-2.7 Q.45 -4.3 1.65 -2.7 V-.62Z',light(stone,.2),INK,W),P('M-.5 -.62 V-2.62 Q.45 -3.95 1.4 -2.62 V-.62Z',L(-.5,0,1.4,0,[0,light(wood,.1)],[1,dark(wood,.24)]),INK,W),P('M.45 -3.28 V-.62',undefined,INK,.05),span(2,i=>[0,1].map(r=>panel(-.36+i*.96,-2.5+r*.95,.68,.82,wood))),span(6,i=>E(-.4+(i%2)*1.7,-2.5+Math.floor(i/2)*.8,.05,.05,'#e2ae4e',INK,.018)),E(.32,-1.55,.09,.09,undefined,'#e2ae4e',.04),
    [-3.1,2.1].map((x,i)=>[on&&glow(x+.6,-2.8,1.3,'#ffbe62',.4),R(x-.12,-3.52,1.4,1.62,light(stone,.24),INK,W),R(x,-3.4,1.16,1.38,on?'#f0b45e':c('#4a3226'),INK,W),span(5,k=>P(`M${n(x+.12+k*.23)} -3.4 v1.38`,undefined,'#34323c',.05)),[.33,.67].map(k=>P(`M${x} ${n(-3.4+1.38*k)} h1.16`,undefined,'#34323c',.045))]));
  // The upper floor stands out over the stone on carved brackets.
  out.push(span(6,i=>P(`M${n(-3.7+i*1.44)} -4.1 h.3 q-.04 .4 -.3 .5Z`,wood,INK,.035)),boards(-4,-8,8,3.8,wood,.6),R(-4,-8,8,3.8,undefined,INK,W),board(-4.15,-4.3,8.3,.3,deep,1),R(-4,-8,8,.8,L(0,-8,0,-7.2,[0,DIM,.55],[1,DIM,0])),on&&glow(0,-6.3,4.4,'#ffbe62',.35));
  for(const [i,x] of [-3.65,-1.15,1.35].entries()){
    const w=2.3,shell=on?'#ffdc94':c('#efe8d6'),pane=(X,k)=>[R(X,-7.3,k,1.75,shell,INK,W),span(4,a=>span(5,q=>R(X+.04+a*(k-.08)/4,-7.26+q*.334,(k-.08)/4,.334,(a+q)%3?light(shell,.3):dark(shell,.06),deep,.028,.8)))];
    out.push(R(x-.08,-7.4,w+.16,1.95,deep,INK,W),R(x,-7.3,w,1.75,on?L(0,-7.3,0,-5.5,[0,'#ffd27a'],[1,'#d98a3a']):c('#4a2c1c'),INK,W),i===1?[pane(x,w*.3),pane(x+w*.7,w*.3),curtain(x+w*.32,-7.3,.5,1.75,1,c,0,'#f3ead6')]:[pane(x,w*.5),pane(x+w*.5,w*.5)],
      // Small balusters below the sill let the air in along the floor.
      R(x,-5.32,w,.72,c('#3a2216'),INK,W),span(9,k=>P(`M${n(x+.13+k*.255)} -5.3 q-.08 .2 0 .34 t0 .34`,undefined,light(wood,.2),.07)),board(x-.14,-5.5,w+.28,.18,wood,0));
  }
  out.push([-4.05,-1.32,1.18,3.82].map(x=>board(x,-8,.2,3.7,deep,0)),clayRoof([[-2.7,-10.1],[2.7,-10.1],[-4.8,-7.85],[4.8,-7.85]],c('#a8553c'),6),R(-.95,-.8,2.8,.3,down(-.8,.3,light(stone,.1)),INK,W),[-1.35,2.15].map((x,i)=>potted(x,-.42,.95,c(i?'#4f8f45':'#5fa83f'),c('#b5623a'),{k:11,wide:.3})),
    P('M-.62 -4.05 v.3 M1.52 -4.05 v.3',undefined,INK,.04),[-.62,1.52].map(x=>[on&&glow(x,-3.5,1.2,'#ffd07a',.75),P(`M${n(x-.14)} -3.75 h.28 l.05 .44 h-.38Z`,on?'#fff3c4':c('#e9d8ae'),INK,.035)]));
  return [heavens(c,time,effect),setBack(art(-1.95,[hedge(c,foot),neighbour(-9,-1.6,3.9,4,c,time,'#a08468'),neighbour(5.2,-1.6,4.2,3.8,c,time,'#94806c')]),ground(c,time,'#a8957e'),art(-1.9,[out,garden(c,-9.6,5.6),garden(c,4.2,6)]),moving('sway',wide?6.8:4.9,-9.2,-1.88,[branch(0,0,1.15,c)]),undergrowth(c,wide,-1))];
}
/** A low wall of old stone with plants behind it. */
const garden=(c,x,w)=>{const stone=c('#c4ae8c');return [span(Math.floor(w/1.1),i=>foliage(x+.6+i*1.1,-1.9,.8,c(i%2?'#4f8f45':'#5f9a50'),{k:9})),R(x,-2,w,1.5,down(-2,1.5,stone),INK,W),span(3,r=>P(`M${x} ${n(-1.6+r*.4)} h${w}`,undefined,dark(stone,.4),.028,.6)),board(x-.05,-2.14,w+.1,.2,light(stone,.2),0)];};

const rest=home=>['sala','kitchen','bedroom'].map(room=>roomOf(home,room));
/** The views numbered from 5 on in `readyPlaces`. */
export const homesDrawn=[...rest('barangay').slice(1),...rest('seaside'),...rest('kubo').slice(1),WalkupFront,...rest('walkup'),CondoFront,...rest('condo'),ConcreteFront,...rest('concrete'),AncestralFront,...rest('ancestral'),BarongFront,...rest('barong'),OldWoodFront,...rest('oldwood'),AlleyFront,...rest('alley'),RiversideFront,...rest('riverside')];

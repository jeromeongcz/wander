/** A black cellphone after the user's picture: its home screen, its back, and four things that can be on the screen. Who is on a video call is drawn by the shot, with the story's own people. */
import {tools} from './ready-draw.mjs';
const STEP=118.4,CENTRE=212,FOOT=593,SCREEN=[87,127,338,528],cream='#fbeedc',brown='#33241f';
const phone=tools(x=>(x-CENTRE)/STEP,y=>(FOOT-y)/STEP,STEP,true);
/** Drawing tools for a picture of the screen in steps of its own: `box` is the screen there. */
const screenOf=([x1,y1,x2,y2])=>{const kx=(SCREEN[2]-SCREEN[0])/(x2-x1),ky=(SCREEN[3]-SCREEN[1])/(y2-y1);return tools(x=>(SCREEN[0]+(x-x1)*kx-CENTRE)/STEP,y=>(FOOT-SCREEN[1]-(y-y1)*ky)/STEP,STEP/kx,true);};
const area=(t,color,...points)=>({...t.line(color,0,...points),type:'polygon'}),flat=(...a)=>({...area(...a),plain:true});
const slab=(t,color,x1,y1,x2,y2,r=0,shape=flat)=>shape(t,color,...(r?[[x2-r,y1+r,-90],[x2-r,y2-r,0],[x1+r,y2-r,90],[x1+r,y1+r,180]].flatMap(([x,y,from])=>[0,15,30,45,60,75,90].map(d=>{const a=(from+d)*Math.PI/180;return [x+r*Math.cos(a),y+r*Math.sin(a)];})):[[x1,y1],[x2,y1],[x2,y2],[x1,y2]]));
const words=(t,color,text,x1,y1,x2,y2)=>({...t.line(color,0,[x1,y1],[x2,y2]),type:'text',text});
const dot=(t,color,x,y,r,ry=r)=>t.disc(color,x,y,r,ry,true);
/** What reaches past the screen is cut off at its edge. */
const [LEFT,RIGHT]=[SCREEN[0],SCREEN[2]].map(x=>(x-CENTRE)/STEP),[TOP,BOTTOM]=[SCREEN[1],SCREEN[3]].map(y=>(FOOT-y)/STEP);
function cut(shape){
  const p=shape.points,[xs,ys]=[0,1].map(k=>shape.type==='ellipse'?[p[k]-p[k+2],p[k]+p[k+2]]:p.filter((_,i)=>i%2===k).flatMap(v=>shape.type==='line'?[v-shape.width/2,v+shape.width/2]:[v]));
  if(Math.min(...xs)>=LEFT&&Math.max(...xs)<=RIGHT&&Math.min(...ys)>=BOTTOM&&Math.max(...ys)<=TOP||shape.type==='text')return [shape];
  if(shape.type==='line'){
    // Every piece of a thick line is an area of its own at the edge.
    const at=p.flatMap((v,i)=>i%2?[]:[[v,p[i+1]]]);
    return at.slice(1).flatMap((b,i)=>{const a=at[i],l=Math.hypot(b[0]-a[0],b[1]-a[1])||1,u=(a[1]-b[1])/l*shape.width/2,w=(b[0]-a[0])/l*shape.width/2;return cut({...shape,type:'polygon',width:.02,plain:true,points:[a[0]+u,a[1]+w,b[0]+u,b[1]+w,b[0]-u,b[1]-w,a[0]-u,a[1]-w]});});
  }
  let at=shape.type==='ellipse'?Array.from({length:28},(_,i)=>[p[0]+p[2]*Math.cos(i*Math.PI/14),p[1]+p[3]*Math.sin(i*Math.PI/14)]):p.flatMap((v,i)=>i%2?[]:[[v,p[i+1]]]);
  for(const [axis,edge,way] of [[0,LEFT,1],[0,RIGHT,-1],[1,BOTTOM,1],[1,TOP,-1]]){
    const inside=p=>(p[axis]-edge)*way>=0;
    at=at.flatMap((p,i)=>{const q=at[(i+1)%at.length],k=(edge-p[axis])/(q[axis]-p[axis]);return [...(inside(p)?[p]:[]),...(inside(p)!==inside(q)?[p.map((v,j)=>Math.round((v+(q[j]-v)*k)*1000)/1000)]:[])];});
  }
  return at.length>2?[{...shape,type:'polygon',points:at.flat().map(v=>Math.round(v*1000)/1000)}]:[];
}
/** The receiver of a phone, lying like a bridge; `turn` in degrees. */
const receiver=(t,color,x,y,size,turn=0)=>{const a=turn*Math.PI/180;return t.tint(color,...[[-1,.05],[-.68,-.3],[0,-.45],[.68,-.3],[1,.05],[.97,.36],[.62,.33],[.5,.02],[0,-.1],[-.5,.02],[-.62,.33],[-.97,.36]].map(([u,v])=>[x+size*(u*Math.cos(a)-v*Math.sin(a)),y+size*(u*Math.sin(a)+v*Math.cos(a))]));};
const arc=(t,color,width,x,y,r,from,to,ry=r)=>t.line(color,width,...Array.from({length:to-from>180?25:11},(_,i)=>{const a=(from+(to-from)*i/(to-from>180?24:10))*Math.PI/180;return [x+r*Math.cos(a),y+ry*Math.sin(a)];}));
const mic=(t,x,y,s)=>[slab(t,cream,x-s*.32,y-s,x+s*.32,y+s*.28,s*.31),arc(t,cream,s*.16,x,y-s*.05,s*.62,0,180),t.line(cream,s*.16,[x,y+s*.57],[x,y+s*.92]),t.line(cream,s*.16,[x-s*.35,y+s*.92],[x+s*.35,y+s*.92])];
const buttons=[[63,165,72,203],[63,208,72,248],[352,165,361,231]];
const wear=[[[92,86],[120,82]],[[300,82],[326,90]],[[346,300],[347,352]],[[76,420],[77,470]],[[96,578],[130,585]],[[318,572],[336,560]],[[345,470],[344,505]]];
const body=(sides=buttons)=>[...sides.map(b=>slab(phone,'#101115',...b,4)),slab(phone,'#131418',70,72,354,593,46,area),slab(phone,'#3b3c42',73.5,75.5,350.5,589.5,43),slab(phone,'#191a1f',77,79,347,586,40),...wear.map(l=>phone.line('#55555a',1.4,...l))];
/** The phone from the front with `picture` on its screen, over the colour `base`; `bar` is the colour of the strip with the battery. */
const front=(base,bar,picture)=>[...body(),
  slab(phone,'#4d4d4d',181,93,251,107,6),slab(phone,'#121213',183,95,249,105,5),dot(phone,'#4d4d4d',268,100,6),dot(phone,'#121213',268,100,4.4),
  slab(phone,'#6a6a6a',180,545,247,572,13),slab(phone,'#131418',182.5,547.5,244.5,569.5,11),
  slab(phone,'#0b0b0c',83,123,342,532,8),slab(phone,base,...SCREEN,4),...picture.flat(9).flatMap(s=>cut(s)),slab(phone,bar,SCREEN[0],SCREEN[1],SCREEN[2],152,3),
  ...[4,7,10.5,14].map((h,i)=>slab(phone,cream,97+i*6,146-h,101+i*6,146,1.4)),dot(phone,cream,281,145,2.1),arc(phone,cream,2.3,281,146,6.5,-135,-45),arc(phone,cream,2.3,281,146,11,-135,-45),
  slab(phone,cream,303,134,328,147,3),slab(phone,bar,304.7,135.7,326.3,145.3,2),slab(phone,cream,306.3,137.3,324.7,143.7,1),slab(phone,cream,328.6,138,331,143,1)];

const home=(()=>{
  const t=screenOf([28,28,1032,1635]),leaf=(color,[x,y],[u,v],wide,sag=0)=>{const l=Math.hypot(u-x,v-y),[nx,ny]=[-(v-y)/l,(u-x)/l],at=(k,w)=>[x+(u-x)*k+nx*w,y+(v-y)*k+ny*w+sag*4*k*(1-k)];return t.tint(color,[x,y,1],at(.3,wide*.8),at(.62,wide),[u,v,1],at(.62,-wide),at(.3,-wide*.8));};
  const bumps=(color,from,to,y,size,foot,seed=0)=>{const n=Math.max(2,Math.round((to-from)/size/1.5)),w=(to-from)/n;return t.tint(color,[from,foot,1],...Array.from({length:n},(_,i)=>{const h=size*(.75+.5*Math.sin(i*2.3+seed)**2);return [[from+w*(i+.08),y,1],[from+w*(i+.25),y-h*.75],[from+w*(i+.5),y-h],[from+w*(i+.78),y-h*.7]];}).flat(),[to,y,1],[to,foot,1]);};
  const palm=([x,y],tips,wide,[u,v],trunk)=>[t.curve('#6f4a35',trunk+6,[x,y],[x+(u-x)*.45+6,y+(v-y)*.45],[u,v]),t.curve('#96694a',trunk-4,[x,y],[x+(u-x)*.45+6,y+(v-y)*.45],[u,v]),...tips.flatMap(([a,b],i)=>[leaf(i%2?'#3f7d43':'#55953f',[x,y],[a,b],wide,-wide*.9),t.line('#2f6638',5,[x,y],[x+(a-x)*.5,y+(b-y)*.5-wide*.9],[a,b])])];
  const flower=(x,y,r,turn)=>[...[0,1,2,3,4].map(i=>{const a=(turn+i*72)*Math.PI/180;return [t.oval('#b93c33',x+Math.cos(a)*r*.56,y+Math.sin(a)*r*.56,r*.5,r*.39,a,true),t.oval(i%2?'#ef6a55':'#f57a62',x+Math.cos(a)*r*.56,y+Math.sin(a)*r*.56,r*.46,r*.35,a,true),t.line('#d14a40',r*.03,[x+Math.cos(a)*r*.2,y+Math.sin(a)*r*.2],[x+Math.cos(a)*r*.75,y+Math.sin(a)*r*.75])];}),dot(t,'#a8302c',x,y,r*.13),t.line('#f3a63a',r*.08,[x,y],[x+r*.45,y-r*.32]),...[[.5,-.4],[.56,-.3],[.42,-.42]].map(([a,b])=>dot(t,'#f9c74c',x+r*a,y+r*b,r*.055))];
  const tuft=(x,y,s)=>[[-1,-.55],[-.6,-.95],[-.1,-1.15],[.45,-1],[.95,-.6]].map(([a,b],i)=>leaf(i%2?'#3f8a48':'#357a44',[x,y],[x+a*s,y+b*s],s*.13));
  const app=(color,edge,x)=>[slab(t,edge,x-4,1368,x+206,1580,50),slab(t,color,x+3,1375,x+199,1573,45)];
  return front('#4e86dd','#1a2c4d',[
    [['#5489de',230],['#5a8ee0',300],['#6294e1',360],['#6b9ae3',420],['#76a2e5',475],['#81aae6',530],['#8db1e7',585],['#99b9e8',640]].map(([c,y])=>flat(t,c,[28,y],[1032,y],[1032,960],[28,960])),
    t.tint('#fac9bb',[28,667,1],[28,540],[52,520],[62,480],[115,463],[180,478],[216,525],[215,575],[262,568],[312,582],[330,625],[400,650],[300,665]),t.tint('#fddccf',[40,560],[80,505],[125,487],[170,505],[185,560],[120,590]),
    t.tint('#fbdcae',[28,900,1],[28,775],[95,755],[143,762],[162,728],[212,720],[252,735],[268,703],[315,690],[362,705],[420,720],[440,900,1]),
    t.tint('#fbd3b4',[420,900,1],[442,700],[482,664],[540,665],[546,620],[602,597],[662,606],[701,650],[692,704],[746,705],[782,680],[832,690],[882,720],[960,690],[1040,692,1],[1040,900,1]),t.tint('#fde3cb',[560,655],[592,620],[640,622],[668,655],[640,690],[590,690]),
    t.tint('#86a3cb',[700,870,1],[800,795],[905,812],[1040,860,1],[1040,960,1],[700,960,1]),t.tint('#6076b6',[28,864,1],[205,800],[322,745],[408,697,1],[474,697,1],[560,757],[682,815],[840,868,1],[840,960,1],[28,960,1]),
    t.tint('#7186c2',[408,697,1],[440,699,1],[420,770],[360,850],[230,905],[90,925],[120,850],[250,790],[335,745]),...[[[428,705],[405,770],[350,830]],[[452,705],[455,770],[440,850]],[[468,706],[520,780],[590,850]]].map(l=>t.curve('#51669f',7,...l)),
    bumps('#6fa58c',28,1040,915,42,1000),bumps('#5d9a74',28,1040,945,34,1010,2),flat(t,'#b7c545',[28,940],[1032,940],[1032,1640],[28,1640]),
    [[250,985,240,13],[760,1000,250,12],[420,1050,380,16],[300,1110,280,14],[700,1160,330,22],[480,1215,260,16]].map(([x,y,a,b],i)=>dot(t,i%2?'#a9bd40':'#d3d254',x,y,a,b)),
    bumps('#4f8f52',158,292,1008,62,1012,1),bumps('#5a9a55',310,432,1026,40,1030),bumps('#4f8f52',478,590,1026,38,1030,3),bumps('#4a8a4e',535,650,1112,40,1116,1),
    palm([922,568],[[1003,384],[748,498],[738,664],[852,722],[1040,480],[1050,640],[938,650]],30,[1035,930],26),palm([897,826],[[944,718],[790,780],[797,878],[868,888],[985,782],[1012,850]],19,[935,905],16),
    flat(t,'#a96f42',[655,1000],[868,1000],[868,1112],[655,1108]),flat(t,'#8c5a37',[862,1010],[962,893],[1040,965],[1040,1112],[862,1116]),flat(t,'#5f3b26',[742,1026],[776,1026],[776,1110],[742,1110]),[[690,1022,712,1068],[800,1022,832,1068],[930,1018,970,1062]].map(b=>slab(t,'#4a3022',...b)),
    [660,725,782,858].map(x=>t.line('#7a4a2c',9,[x,1015],[x,1112])),t.line('#7a4a2c',7,[870,1005],[1040,1005]),t.line('#7a4a2c',6,[870,1075],[1040,1072]),
    flat(t,'#8d5327',[604,1020],[732,893],[964,879],[858,1020]),flat(t,'#d58b45',[612,1013],[735,899],[956,886],[852,1013]),Array.from({length:9},(_,i)=>t.line(i%2?'#b56f33':'#e7a75e',5,[735+i*24,903-i*1.3],[632+i*25,1006])),t.line('#8d5327',24,[964,884],[1040,962]),t.line('#cf8540',15,[964,884],[1040,962]),
    bumps('#47894a',860,1040,1125,34,1135,2),bumps('#3a7f49',28,1040,1385,66,1450),bumps('#2c6845',28,1040,1450,60,1640,2),bumps('#22563f',28,1040,1560,50,1640,1),
    tuft(690,1345,130),tuft(880,1350,130),tuft(1010,1350,110),[[70,1080,135,978],[130,1090,205,1036],[250,1130,396,1078],[290,1220,398,1148],[410,1270,516,1186],[60,1130,20,1040],[430,1330,560,1290],[90,1290,40,1370],[230,1290,190,1375]].flatMap(([x,y,u,v],i)=>[leaf(i%2?'#4a9050':'#3a8049',[x,y],[u,v],30),t.line('#2c6640',4,[x,y],[x+(u-x)*.85,y+(v-y)*.85])]),
    flower(158,1182,128,-108),flower(368,1272,72,-95),
    // The clock, drawn with a thin pen: letters of the app are always bold.
    [[401,262,46,38],[401,338,54,45]].map(([x,y,a,b])=>arc(t,'#ffffff',17,x,y,a,0,360,b)),dot(t,'#ffffff',497,266,13),dot(t,'#ffffff',497,344,13),t.line('#ffffff',17,[548,252],[584,226],[584,374]),t.line('#ffffff',17,[550,374],[619,374]),t.curve('#ffffff',17,[650,266],[664,234],[698,224],[730,240],[731,280],[700,322],[652,373]),t.line('#ffffff',17,[652,374],[744,374]),
    words(t,'#ffffff','Tue, Jan 14',350,424,728,488),
    app('#6fc24d','#4d9a37',72),receiver(t,cream,174,1472,72,-135),app('#f8ab2c','#d98a1a',318),t.tint(cream,[356,1465],[372,1428],[420,1412],[470,1425],[488,1465],[468,1505],[420,1518],[398,1515],[374,1536,1],[380,1502]),
    app('#c5e2f6','#8db9dc',566),slab(t,'#6db9ea',587,1396,742,1542,18),dot(t,'#fbe08a',628,1436,17),t.tint('#4c9a5c',[590,1540,1],[590,1515,1],[634,1474,1],[672,1512,1],[706,1540,1]),t.tint('#3c8650',[628,1540,1],[692,1446,1],[740,1500,1],[740,1524],[726,1541]),
    app('#e2cbdd','#bd9fb8',807),slab(t,'#5a463f',840,1428,972,1528,16),slab(t,'#5a463f',876,1416,934,1450,10),dot(t,cream,905,1480,31),dot(t,'#5a463f',905,1480,24),dot(t,'#7d665c',905,1480,15),dot(t,cream,952,1450,6)
  ]);
})();
const back=[...body([[63,165,72,231],[352,165,361,203],[352,208,361,248]]),dot(phone,'#4f4f50',125,132,24),dot(phone,'#151516',125,132,21),dot(phone,'#3a3a3b',125,132,14),dot(phone,'#0c0c0d',125,132,11),dot(phone,'#565658',121,128,3.4),dot(phone,'#4f4f50',125,171,9),dot(phone,'#e6b04c',125,171,7),dot(phone,'#fbe0a0',123.5,169.5,3),
  ...[[[275,170],[291,150]],[[286,176],[290,168]],[[315,220],[326,195]],[[124,300],[127,265]],[[200,352],[224,340]],[[120,385],[132,372]],[[284,528],[316,505]],[[296,536],[312,524]],[[278,512],[288,502]],[[92,540],[104,556]]].map(l=>phone.line('#4b4a49',1.5,...l))];
const messages=(()=>{
  const t=screenOf([903,127,1163,528]),key=(label,x1,x2,y,dark)=>[slab(t,'#b9ada6',x1,y+1.5,x2,y+30,5),slab(t,dark?'#a99d97':'#fdf4e8',x1,y,x2,y+28,5),label&&words(t,'#2c211d',label,x1-3,label.length>1?y+6:y+2,x2+3,label.length>1?y+23:y+27)].filter(Boolean),row=(letters,x,y)=>[...letters].map((l,i)=>key(l,x+i*25.7,x+i*25.7+23,y));
  return front('#fdf3e4','#33271f',[slab(t,'#df8447',903,150,1163,188),t.line('#fff6e8',2.6,[933,171],[916,171]),t.line('#fff6e8',2.6,[924,163],[916,171],[924,179]),[163,171,179].map(y=>dot(t,'#fff6e8',1144,y,2.2)),
    [['#d2c5be',920,197,1075,230,[[921,214],[912,234],[936,229]]],['#f9ab4f',1005,242,1150,274,[[1149,258],[1157,278],[1134,273]]],['#d2c5be',920,288,1070,322,[[921,306],[912,326],[936,321]]]].map(([c,x1,y1,x2,y2,tail])=>[flat(t,c,...tail),slab(t,c,x1,y1,x2,y2,10)]),
    t.line('#8d7d70',1.4,[903,342],[1163,342]),t.curve('#4a3b34',2.2,[934,357],[921,372],[917,370],[918,364],[929,351],[935,352],[935,358],[921,375],[914,376]),slab(t,'#9c8c80',946,350,1115,382,10),slab(t,'#fdf3e4',947.6,351.6,1113.4,380.4,9),dot(t,'#ee8b45',1139,366,17),flat(t,'#fff6e8',[1131,357],[1150,366],[1131,375],[1135,366]),
    slab(t,'#dbd1cb',903,390,1163,530),row('QWERTYUIOP',907,396),row('ASDFGHJKL',920,430),key('',907,940,464,true),t.tint('#2c211d',[923,470,1],[932,479,1],[927,479,1],[927,487,1],[919,487,1],[919,479,1],[914,479,1]),row('ZXCVBNM',945,464),key('',1127,1160,464,true),t.line('#2c211d',2,[1140,472],[1153,472],[1153,485],[1140,485],[1133,478.5],[1140,472]),t.line('#2c211d',1.8,[1143,475],[1150,482]),t.line('#2c211d',1.8,[1150,475],[1143,482]),
    key('123',907,942,498,true),key(',',950,977,498),key('',985,1084,498),key('.',1092,1119,498),key('',1127,1160,498,true),t.line('#2c211d',2,[1152,505],[1152,513],[1137,513]),t.line('#2c211d',2,[1142,508],[1136.5,513],[1142,518])]);
})();
const video=(()=>{
  const t=screenOf([5,12,1097,1757]),round=(color,x)=>dot(t,color,x,1613,105);
  const leaves=Array.from({length:74},(_,i)=>{const x=(i*.618%1)*1090+5,y=330+(i*.371%1)*1110;return t.oval(['#6fa647','#8dbb55','#b9d679','#4f8c42','#dbe9a8'][i%5],x,y,34+i%3*13,20+i%4*5,i*1.3,true);});
  const pane=(who,color,...box)=>({...t.line(color,0,...box),type:'rect',person:who});
  return front('#93b864',brown,[leaves,
    flat(t,'#6e4527',[5,120],[1097,120],[1097,360],[900,345],[640,352],[380,330],[210,345],[5,400]),Array.from({length:9},(_,i)=>t.line(i%2?'#8d5b34':'#a87043',34,[330+i*105,120],[190+i*100,275+i*4])),t.line('#5a371f',40,[5,300],[1097,372]),t.line('#96643a',26,[5,298],[1097,370]),
    flat(t,'#5f3a20',[128,170],[242,170],[186,870],[66,870]),flat(t,'#a8733f',[138,170],[232,170],[176,870],[76,870]),t.line('#8a5a30',6,[168,190],[112,850]),flat(t,'#5f3a20',[5,838],[300,868],[300,960],[5,945]),flat(t,'#8d5b34',[5,850],[300,880],[300,935],[5,920]),
    pane('them','#80838b',[5,130],[1097,1450]),
    slab(t,'#fffaf0',733,147,1081,617,48),slab(t,'#d9bb8b',747,161,1067,603,36),pane('me','#8d9098',[747,161],[1067,603]),
    slab(t,brown,5,1450,1097,1760),round('#66503f',163),round('#66503f',426),round('#66503f',692),round('#f2593f',955),
    slab(t,cream,107,1578,188,1650,14),flat(t,cream,[196,1604],[224,1586],[224,1642],[196,1624]),mic(t,426,1613,62),
    [[200,325],[20,145]].map(([a,b])=>arc(t,cream,15,692,1613,52,a,b,44)),flat(t,cream,[629,1574],[633,1616],[668,1606]),flat(t,cream,[755,1652],[751,1610],[716,1620]),receiver(t,cream,955,1616,66)]);
})();
const voice=(()=>{
  const t=screenOf([485,742,750,1178]);
  return front('#3a2a23',brown,[dot(t,'#7f6459',617,872,70),dot(t,'#f3e4d3',618,855,22.5),t.tint('#f3e4d3',[575,925,1],[581,898],[598,884],[618,880],[638,884],[655,898],[662,925,1],[641,938],[618,942],[596,938]),
    [[559,'#6b5247'],[675,'#6b5247']].map(([x,c])=>[dot(t,'#8a7064',x,1008,35.5),dot(t,c,x,1008,33.5)]),mic(t,559,1006,16),t.line('#6b5247',7,[546,992],[573,1022]),t.line(cream,2.6,[546,994],[572,1022]),
    flat(t,cream,[657,1001],[665,1001],[676,991],[676,1025],[665,1015],[657,1015]),[6,12,18].map(r=>arc(t,cream,2.6,677,1008,r,-48,48)),dot(t,'#f2593f',616,1107,38),receiver(t,cream,616,1109,24)]);
})();
const dialer=(()=>{
  const t=screenOf([897,742,1166,1178]);
  return front('#fdf0e0',brown,[t.curve('#b5a596',2,[908,850],[914,846],[1031,846],[1148,846],[1155,850]),
    ['123','456','789','*0#'].flatMap((row,j)=>[...row].map((label,i)=>{const x=912+i*84.6,y=[865,919,971,1024][j];return [slab(t,'#b5a596',x,y,x+72,y+46,14),slab(t,'#fbeedc',x+1.6,y+1.6,x+70.4,y+44.4,12.5),words(t,'#2c211d',label,x+10,label==='*'?y+9:y+3,x+62,label==='*'?y+53:y+43)];})),
    slab(t,'#3f9142',963,1091,1104,1154,29),receiver(t,cream,1033,1122,21,-135)]);
})();
/** `words` say for which story things it is offered first. */
export const cellphone={name:'Cellphone',words:/\b(?:cell|smart|mobile ?|i)?phones?\b|telepono|selpon/i,size:'palm',category:'object',shapes:home,sides:{back:{shapes:back},messages:{shapes:messages},video:{shapes:video},voice:{shapes:voice},dialer:{shapes:dialer}}};

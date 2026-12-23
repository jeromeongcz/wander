/** Storytime Stickman places: a painted home, the cloth-covered table people stand behind, and the light over it all. */
import {jsx,useArtworkTreatment} from './runtime.mjs';
import {light,dark,INK} from '../paint.mjs';

const P=(d,f,s,w,o)=>({d,f,s,w,...(o===undefined?{}:{o})}),E=(x,y,a,b,f,s,w,o)=>({e:[x,y,a,b],f,s,w,...(o===undefined?{}:{o})}),R=(x,y,w,h,f,s,k,o,r)=>({r:[x,y,w,h,r??0],f,s,w:k,...(o===undefined?{}:{o})});
const L=(x1,y1,x2,y2,...c)=>({l:[x1,y1,x2,y2],c}),span=(n,f)=>Array.from({length:n},(_,i)=>f(i));
const palettes=[['#eecf95','#b0603a','#1fa08f'],['#7fbfae','#a4553a','#e58a2c'],['#a9c7dc','#8c5a3c','#c8564b']];

function wood(x,y,w,h,c){return [R(x,y,w,h,L(x,y,x,y+h,[0,light(c,.14)],[1,dark(c,.32)]),INK,.045),span(Math.max(1,Math.min(6,Math.floor(h/.2))),i=>P(`M${x+.05} ${y+.1+i*.2} q${w*.3} ${i%2?.05:-.04} ${w*.55} 0 t${w*.36} .02`,undefined,dark(c,.5),.016,.5))];}
function cabinet(x,c){
  const jar=(at,col)=>[R(at,-3.42,.3,.5,L(at,0,at+.3,0,[0,light(col,.3)],[1,dark(col,.25)]),INK,.03,undefined,.04),R(at-.02,-3.5,.34,.11,'#e9d8b8',INK,.025)];
  return [wood(x,-5.2,2,3.9,c('#7a3d20')),R(x+.16,-4.95,1.68,.75,c('#3f1c14'),INK,.04),span(4,i=>[E(x+.4+i*.4,-4.5,.17,.24,L(0,-4.75,0,-4.25,[0,c('#ffffff')],[1,c('#cfd8dc')]),INK,.03),E(x+.4+i*.4,-4.5,.1,.15,c('#dcecf4'),c('#3a78b8'),.03)]),
    R(x+.16,-3.95,1.68,1.03,c('#3f1c14'),INK,.04),[['#e0572f',.3],['#2f9d76',.75],['#f1b32c',1.2]].map(([col,at])=>jar(x+at,c(col))),
    R(x+.16,-2.68,.8,1.2,L(0,-2.7,0,-1.4,[0,c('#9a5630')],[1,c('#7a4022')]),INK,.035),R(x+1.04,-2.68,.8,1.2,L(0,-2.7,0,-1.4,[0,c('#9a5630')],[1,c('#7a4022')]),INK,.035),E(x+.86,-2.1,.05,.05,c('#e8b94e'),INK,.02),E(x+1.14,-2.1,.05,.05,c('#e8b94e'),INK,.02)];
}
function windowAt(x,c,time,curtain){
  const dim=time==='night',sky=dim?['#1c2a52','#3a4c82']:time==='sunset'?['#ffb066','#f27a4c']:['#fff0b4','#f9c169'],out=[R(x,-7.5,2.6,3.2,L(0,-7.5,0,-4.3,[0,sky[0]],[1,sky[1]]),INK,.06)];
  // Capiz-shell panes: small squares that let the light through.
  out.push(span(5,i=>span(6,j=>R(x+.09+i*.5,-7.42+j*.52,.42,.44,dim?'#8fa3cf':'#fffbe6',undefined,0,dim?.16+.05*((i+j)%2):.42+.2*((i+j)%2),.05))),span(4,i=>P(`M${x+.55+i*.5} -7.5 V-4.3`,undefined,c('#8a5a32'),.05)),span(5,j=>P(`M${x} ${-6.94+j*.52} H${x+2.6}`,undefined,c('#8a5a32'),.05)));
  if(dim)out.push(E(x+1.9,-6.7,.28,.28,'#f8f1d2',undefined,0,.9));
  const drape=(a,dir)=>{const d=`M${a} -7.62 L${a+dir*1.1} -7.62 Q${a+dir*1.1} -5.8 ${a+dir*.62} -4.1 Q${a+dir*.4} -4 ${a+dir*.28} -4.12 Q${a+dir*.1} -4 ${a} -4.1 Z`;return [P(d,L(a,0,a+dir*1.1,0,[0,light(curtain,.12)],[.5,curtain],[1,dark(curtain,.25)])),{clip:d,g:[span(4,i=>R(Math.min(a+dir*(.14+i*.27),a+dir*(.24+i*.27)),-7.7,.1,3.8,dark(curtain,.3),undefined,0,.4)),span(20,i=>E(a+dir*(.12+(i*.37)%.95),-7.45+(i*.61)%3.3,.075,.09,'#fff4d2'))]},P(d,undefined,INK,.055)];};
  return [...out,drape(x-.35,1),drape(x+2.95,-1),R(x-.5,-7.85,3.6,.24,c('#7a4022'),INK,.05)];
}
function room(c,time,pick){
  const [wallColor,board,curtain]=palettes[pick].map(c),out=[R(-16,-12,32,10.8,L(0,-9,0,-1.3,[0,light(wallColor,.12)],[1,dark(wallColor,.1)]))];
  out.push(span(46,i=>R(-15+(i*4.37)%30,-8.4+(i*1.73)%5.4,.9+(i%4)*.4,.13,light(wallColor,.55),undefined,0,.2,.06)));
  out.push(R(-16,-3.4,32,2.12,L(0,-3.4,0,-1.3,[0,board],[1,dark(board,.2)])),span(56,i=>P(`M${-15.6+i*.58} -3.34 V-1.3`,undefined,dark(board,.42),.026,.6)),R(-16,-3.5,32,.17,c('#f7e8c2'),INK,.04));
  out.push(windowAt(.75,c,time,curtain),windowAt(-9.6,c,time,curtain),cabinet(-4.6,c),cabinet(5.4,c));
  // A family picture, a clock, a calendar and a woven fan.
  out.push({m:[.9986,-.052,.052,.9986,-1.35,-6.35],g:[R(-.82,-.7,1.64,1.4,L(0,-.7,0,.7,[0,c('#d58a3c')],[1,c('#9a5423')]),INK,.055),R(-.64,-.53,1.28,1.06,c('#bfe3dc'),INK,.035),[['#8b45ad',0,.2],['#12988e',-.36,.15],['#ef7a1f',.36,.15]].map(([col,x,q])=>[P(`M${x-q} .53 q0 -${q*1.5} ${q} -${q*1.5} q${q} 0 ${q} ${q*1.5}Z`,c(col),INK,.028),E(x,.53-q*2,q*.78,q*.78,c('#cf8e60'),INK,.028),P(`M${x-q*.78} ${.53-q*2.05} q${q*.78} -${q*1.1} ${q*1.56} 0Z`,c('#33182b'))])]});
  out.push(E(-2.9,-6.5,.52,.52,c('#fff8e6'),INK,.075),P('M-2.9 -6.5 V-6.84 M-2.9 -6.5 L-2.68 -6.38',undefined,INK,.05),span(12,i=>E(-2.9+.4*Math.sin(i*.5236),-6.5-.4*Math.cos(i*.5236),.022,.022,INK)));
  out.push(E(4.6,-5.7,.6,.72,L(0,-6.4,0,-5,[0,c('#e6bd6a')],[1,c('#b07a34')]),INK,.05),span(5,i=>P(`M${4.1+i*.25} -6.2 L${4.6} -5`,undefined,c('#8a5a26'),.03,.7)),R(4.55,-5,.1,.7,c('#8a5a26'),INK,.03));
  out.push(R(-6,-6.7,1.1,1.5,c('#fffdf5'),INK,.045),R(-6,-6.7,1.1,.4,c('#cf3f3a'),INK,.04),span(4,j=>span(5,i=>R(-5.88+i*.18,-6.18+j*.22,.11,.1,c('#8a8178'),undefined,0,.7))));
  return out;
}
function floor(c){
  const tiles=[],rows=[-1.3,-.95,-.4,.45,1.7,3.6,6.6],X=(k,y)=>k*(1+(y+1.3)*.3);
  for(let j=0;j<rows.length-1;j++)for(let i=-14;i<14;i++){const [a,b]=[rows[j],rows[j+1]];tiles.push(P(`M${X(i,a)} ${a} L${X(i+1,a)} ${a} L${X(i+1,b)} ${b} L${X(i,b)} ${b}Z`,(i+j)&1?c('#c0402e'):c('#efd9a7'),c('#6d2a22'),.022));}
  return [...tiles,R(-16,-1.3,32,8,L(0,-1.3,0,5,[0,'#2a1424',.45],[.35,'#2a1424',.04],[1,'#2a1424',.34]))];
}
export function StoryRoom({time,pick=0}){
  const c=useArtworkTreatment().color;
  return jsx('node',{node:{kind:'art',z:-1.9,items:[room(c,time,pick),floor(c)]}});
}
/** The cloth-covered table in front of everyone. `lo` and `hi` are its ends and `top` the height things rest at. */
export function StoryTable({lo,hi,top,plain}){
  const c=useArtworkTreatment().color;
  // A shop or an office has a bare counter instead of a cloth.
  if(plain){const y=-(top+.34),f=-(top-.42),wood_=c('#b98556'),front=c('#7d5138');return jsx('node',{node:{kind:'art',z:1.55,items:[P(`M${lo} ${y} L${hi} ${y} L${hi+.15} ${f} L${lo-.15} ${f}Z`,L(0,y,0,f,[0,light(wood_,.18)],[1,wood_]),INK,.055),R(lo-.15,f,hi-lo+.3,.16,dark(wood_,.12),INK,.05),R(lo,f+.16,hi-lo,2.1,L(0,f,0,f+2.2,[0,front],[1,dark(front,.35)]),INK,.055),span(Math.max(1,Math.round((hi-lo)/1.6)),(i)=>{const n=Math.max(1,Math.round((hi-lo)/1.6)),w=(hi-lo)/n;return R(lo+i*w+.14,f+.36,w-.28,1.55,dark(front,.12),dark(front,.45),.03);})]}});}
  const mid=(lo+hi)/2,y0=-(top+.34),y1=-(top-.42),out=[],cloth=c('#fff0c4'),line=c('#f0a92a'),n=Math.ceil((hi-lo)/.62),at=(x,y)=>mid+(x-mid)*(1+(y-y0)/(y1-y0)*.07),id=`M${at(lo,y0)} ${y0} L${at(hi,y0)} ${y0} L${at(hi,y1)} ${y1} L${at(lo,y1)} ${y1}Z`,wide=(hi-lo)/n;
  for(const x of [at(lo,y1)+.12,at(hi,y1)-.42])out.push(wood(x,y1+.5,.3,2.1,c('#6d3a20')));
  out.push(P(id,L(0,y0,0,y1,[0,cloth],[1,dark(cloth,.06)]),INK,.055),{clip:id,g:[span(n,i=>P(`M${at(lo+i*wide,y0)} ${y0} L${at(lo+(i+.5)*wide,y0)} ${y0} L${at(lo+(i+.5)*wide,y1)} ${y1} L${at(lo+i*wide,y1)} ${y1}Z`,line,undefined,0,.5)),[[0,.1],[.22,.13],[.5,.16],[.82,.18]].map(([k,h])=>R(lo-2,y0+(y1-y0)*k,hi-lo+4,h,line,undefined,0,.5)),
    span(n,i=>{const x=lo+(i+.5)*wide+.13*(i%2?1:-1),y=y0+.16+((i*5)%4)*.14;return {m:[1,0,0,.6,x,y],g:[[-.085,.085,0].map((q,k)=>E(q,k===2?.08:0,.09,.09,c(i%2?'#d0342c':'#e8622f'),INK,.02)),P('M-.17 -.09 Q-.07 -.2 0 -.09 Q.08 -.2 .18 -.09 Q.05 -.04 0 -.09 Q-.05 -.04 -.17 -.09Z',c('#3c9a4c'),INK,.02)]};})]},P(id,undefined,INK,.055));
  const a=at(lo,y1),b=at(hi,y1),m=Math.round((b-a)/.36),step=(b-a)/m;
  out.push(R(a,y1,b-a,.62,L(0,y1,0,y1+.62,[0,cloth],[1,dark(cloth,.2)]),INK,.05),span(Math.floor((b-a)/.54),i=>R(a+.1+i*.54,y1+.03,.27,.57,line,undefined,0,.55)),span(m,i=>P(`M${a+i*step} ${y1+.61} q${step/2} .24 ${step} 0Z`,c('#fff8e4'),INK,.032)),R(a,y1,b-a,.2,L(0,y1,0,y1+.2,[0,'#2a1424',.22],[1,'#2a1424',0])));
  return jsx('node',{node:{kind:'art',z:1.55,items:out}});
}
/** Light on the finished picture: a window's glow indoors, dust in it, and dark corners. */
export function storyLight(ctx,w,h,{inside,time,t}){
  const night=time==='night',big=Math.hypot(w,h);
  ctx.save();
  if(night){
    ctx.fillStyle=inside?'rgba(28,30,84,.07)':'rgba(28,30,84,.08)';ctx.fillRect(0,0,w,h);
    // The lamp overhead keeps faces warm after dark.
    if(inside){ctx.globalCompositeOperation='soft-light';const lamp=ctx.createRadialGradient(w/2,h*.22,0,w/2,h*.38,big*.42);lamp.addColorStop(0,'rgba(255,196,96,.85)');lamp.addColorStop(1,'rgba(255,170,80,0)');ctx.fillStyle=lamp;ctx.fillRect(0,0,w,h);ctx.globalCompositeOperation='source-over';}
  }
  else if(inside){
    ctx.globalCompositeOperation='soft-light';const beam=ctx.createLinearGradient(w,0,w*.1,h*.6);beam.addColorStop(0,time==='sunset'?'rgba(255,150,70,.75)':'rgba(255,232,150,.7)');beam.addColorStop(1,'rgba(255,232,150,0)');ctx.fillStyle=beam;
    ctx.beginPath();ctx.moveTo(w*.62,0);ctx.lineTo(w,0);ctx.lineTo(w*.5,h*.62);ctx.lineTo(-w*.1,h*.62);ctx.closePath();ctx.fill();ctx.globalCompositeOperation='source-over';
  }
  const warm=ctx.createLinearGradient(0,0,0,h);warm.addColorStop(0,night?'rgba(120,140,230,.08)':'rgba(255,207,106,.07)');warm.addColorStop(1,'rgba(226,88,58,.04)');ctx.fillStyle=warm;ctx.fillRect(0,0,w,h);
  const edge=ctx.createRadialGradient(w/2,h*.44,big*.2,w/2,h*.48,big*.6);edge.addColorStop(0,'rgba(42,16,36,0)');edge.addColorStop(1,night?'rgba(14,8,34,.52)':'rgba(33,10,30,.5)');ctx.fillStyle=edge;ctx.fillRect(0,0,w,h);
  if(inside){ctx.fillStyle='#fff4c0';for(let i=0;i<18;i++){const r=big*(.0011+.0007*(i%3)),x=((i*.271+.012*t*(1+i%3)+.02*Math.sin(t*.6+i))%1)*w,y=((i*.397-.009*t*(1+i%2)+7)%1)*h*.75;ctx.globalAlpha=.3+.2*Math.sin(t*.9+i*2);ctx.beginPath();ctx.arc(x,y,r,0,7);ctx.fill();}}
  ctx.restore();
}

/** Close-ups with a hand in them: a page of notes being pointed at, a calendar being circled, a ringing phone being held.
 * `page` gives the still card like every other insert; `live` gives what moves on top of it. */
import {drawItems,INK} from './paint.mjs';

const months=[['JANUARY','ENERO'],['FEBRUARY','PEBRERO'],['MARCH','MARSO'],['APRIL','ABRIL'],['MAY','MAYO'],['JUNE','HUNYO'],['JULY','HULYO'],['AUGUST','AGOSTO'],['SEPTEMBER','SETYEMBRE'],['OCTOBER','OKTUBRE'],['NOVEMBER','NOBYEMBRE'],['DECEMBER','DISYEMBRE']];
const text=(x,y,t,size,color,o={})=>({kind:'text',x,y,text:t,size,color,weight:o.bold?'bold':'normal',align:o.align??'left',maxWidth:o.max??80,maxLines:o.lines??1,...(o.hand?{hand:true}:{}),...(o.quiet?{quiet:true}:{})});
const rect=(x,y,w,h,fill,o={})=>({kind:'rect',x,y,w,h,radius:o.r??0,fill,stroke:o.stroke??null,lineWidth:o.width??0});
const line=(x,y,x2,y2,color,lineWidth)=>({kind:'line',x,y,x2,y2,color,lineWidth});
export const isScene=o=>o.preset==='notebook'||o.preset==='calendar'||o.preset==='phone'&&o.layout==='call';
const size=(o,wide)=>o.preset==='notebook'?(wide?[150,94]:[100,132]):o.preset==='calendar'?(wide?[116,86]:[100,108]):[56,112];
const rowAt=(i,wide)=>(wide?31:36)+i*(wide?9.5:13);
const weekday=(year,month)=>new Date(Date.UTC(year,month-1,1)).getUTCDay(),days=(year,month)=>new Date(Date.UTC(year,month,0)).getUTCDate();
const cell=(o,day,[w,h])=>{const at=weekday(o.year??2026,o.month)+day-1,rows=Math.ceil((weekday(o.year??2026,o.month)+days(o.year??2026,o.month))/7),cw=(w-10)/7,ch=(h-36)/rows;return [5+cw*(at%7+.5),34+ch*(Math.floor(at/7)+.5),cw,ch];};

export function page(o,wide){
  const [w,h]=size(o,wide);
  if(o.preset==='notebook'){
    const rows=o.rows??[],top=wide?9.5:13,items=[rect(-3.5,-3.5,w+7,h+7,'#1d4fa3',{r:3,stroke:INK,width:1.4}),rect(0,0,w,h,'#fdf6df',{stroke:INK,width:.7})];
    for(let y=rowAt(0,wide)+2.4;y<h-3;y+=top)items.push(line(1,y,w-1,y,'#9fc0dd',.4));
    if(o.mark)items.push(rect(6,rowAt(o.mark-1,wide)-top*.62,w-12,top*.82,'#ffe45c'));
    items.push(text(w/2,wide?17:19,o.title??'',Math.max(6,Math.min(10,(w-14)/Math.max(1,(o.title??'').length)/.66)),'#b71c1c',{bold:true,align:'center',max:w-12,hand:true}),line(w*.16,wide?20:22.5,w*.84,wide?19.4:21.8,'#b71c1c',.7));
    // With a hand on one row, that is the row to read; the rest is there to be seen.
    rows.forEach((r,i)=>items.push(text(9,rowAt(i,wide),r.label,6.4,'#1f3a80',{max:w*.49,hand:true,quiet:!!o.mark&&o.mark!==i+1}),text(w-9,rowAt(i,wide),r.value,6.6,'#1f3a80',{bold:true,align:'right',max:w*.3,hand:true,quiet:!!o.mark&&o.mark!==i+1})));
    if(o.text){const y=rowAt(rows.length,wide)-3;items.push(rect(14,y,w-28,18,'#ffffff',{stroke:INK,width:.6}),rect(w/2-9,y-3,18,6,'#f5dc85'),text(w/2,y+11.4,o.text,Math.max(4.2,Math.min(6.4,(w-36)/o.text.length/.68)),'#1b5e3a',{bold:true,align:'center',max:w-34}));}
    return {size:[w,h],items};
  }
  if(o.preset==='calendar'){
    const year=o.year??2026,filipino=months.some(([,f])=>f===String(o.title??'').trim().toUpperCase()),items=[rect(0,0,w,h,'#fffdf4',{stroke:INK,width:1}),rect(0,0,w,24,'#bf3018',{stroke:INK,width:1}),rect(-2,-3,w+4,5,'#5a2c1c',{r:1,stroke:INK,width:.8}),text(w/2,17.5,(o.title||months[o.month-1][0]).toUpperCase(),13,'#ffffff',{bold:true,align:'center',max:w-10})];
    (filipino?['L','L','M','M','H','B','S']:['S','M','T','W','T','F','S']).forEach((d,i)=>items.push(text(5+(w-10)/7*(i+.5),31,d,4.6,i?'#4a4048':'#b3261e',{bold:true,align:'center',max:10,quiet:true})));
    for(let d=1;d<=days(year,o.month);d++){const [x,y]=cell(o,d,[w,h]);items.push(text(x,y+2.4,String(d),6.8,(weekday(year,o.month)+d-1)%7?INK:'#b3261e',{bold:true,align:'center',max:12,quiet:true}));}
    return {size:[w,h],items};
  }
  const name=o.title??'';
  return {size:[w,h],items:[rect(0,0,w,h,'#111114',{r:8}),rect(3,3,w-6,h-6,'#1d3557',{r:6}),rect(w/2-8,5,16,2.4,'#111114',{r:1.2}),text(w/2,20,o.text||'Incoming call',4.8,'#dbe7f7',{align:'center',max:w-12}),
    rect(w/2-13,30,26,26,'#f0a64a',{r:13,stroke:'#ffffff',width:1}),text(w/2,48,name.trim().slice(0,1).toUpperCase(),14,'#3a1c10',{bold:true,align:'center',max:20,quiet:true}),text(w/2,68,name,Math.max(5.4,Math.min(9,(w-10)/Math.max(1,name.length)/.66)),'#ffffff',{bold:true,align:'center',max:w-10}),
    {kind:'ellipse',x:16,y:92,rx:7,ry:7,fill:'#d6332a',stroke:null,lineWidth:0},line(13.4,89.4,18.6,94.6,'#ffffff',1.6),line(18.6,89.4,13.4,94.6,'#ffffff',1.6),
    {kind:'ellipse',x:w-16,y:92,rx:7,ry:7,fill:'#2f9e44',stroke:null,lineWidth:0},line(w-19.4,92.2,w-16.8,94.8,'#ffffff',1.6),line(w-16.8,94.8,w-12.4,89.4,'#ffffff',1.6)]};
}

const step=p=>{const c=Math.max(0,Math.min(1,p));return c*c*(3-2*c);},mix=(a,b,k)=>a+(b-a)*k,n=v=>+v.toFixed(2);
/** A thin ink arm from the lower right corner to `x,y`, with a round hand and perhaps a pen. */
function hand(x,y,[w,h],pen){
  const hx=pen?x+4.6:x+3.6,hy=pen?y+6.4:y+4.2;
  return [pen&&[{d:`M${n(x)} ${n(y)} L${n(x+7.4)} ${n(y-1+-9.5)}`,s:INK,w:4},{d:`M${n(x+.5)} ${n(y-.8)} L${n(x+7)} ${n(y-10)}`,s:pen,w:2.4}],
    {d:`M${n(hx)} ${n(hy)} Q${n(mix(hx,w*1.25,.4))} ${n(mix(hy,h*1.5,.42))} ${n(w*1.25)} ${n(h*1.55)}`,s:INK,w:5.2},{d:`M${n(hx-.8)} ${n(hy)} Q${n(mix(hx,w*1.25,.4)-.9)} ${n(mix(hy,h*1.5,.42))} ${n(w*1.25-.9)} ${n(h*1.55)}`,s:'#5d3f56',w:.7,o:.7},
    {e:[hx,hy,6,5.7],f:INK},{d:`M${n(hx-3)} ${n(hy-2.4)} q1.6 -2 4 -1.8`,s:'#6b4a62',w:.8}];
}
/** What moves over the card `t` seconds after it appears. */
export function live(o,wide,t){
  const dims=size(o,wide),[w,h]=dims,away=[w*1.15,h*1.12];
  if(o.preset==='notebook'){
    const to=o.mark??o.rows?.length;if(!to)return [];
    const k=step((t-.35)/.5),x=w-(wide?26:22)+Math.sin(t*2.2)*.8,y=rowAt(to-1,wide)+3+Math.abs(Math.sin(t*3.1))*-1.2;
    return hand(mix(away[0],x,k),mix(away[1],y,k),dims);
  }
  if(o.preset==='calendar'){
    const list=o.circles??[],each=Math.min(1.5,Math.max(.7,(o.duration-1)/Math.max(1,list.length))),out=[];
    let at=away;
    list.forEach((day,i)=>{
      const [x,y,cw,ch]=cell(o,day,dims),start=.35+i*each,draw=step((t-start-.3)/.45),colour=i%2?'#2f6fd0':'#d3261c',rx=cw*.5,ry=Math.min(ch*.56,cw*.5),point=a=>[x+rx*Math.cos(a),y+ry*Math.sin(a)];
      if(draw>0){const steps=Math.ceil(30*draw),pts=Array.from({length:steps+1},(_,j)=>point(-.9+j/30*6.7).map((v,q)=>n(v+(q?j*.02:0))));out.push({d:'M'+pts.map(q=>q.join(' ')).join(' L'),s:colour,w:1.5});}
      const tip=point(-.9+draw*6.7),k=step((t-start)/.3);
      if(t>=start)at=[mix(at[0],tip[0],k),mix(at[1],tip[1],k)];
    });
    const done=step((t-.35-list.length*each)/.5);
    if(list.length)out.push(hand(mix(at[0],away[0],done),mix(at[1],away[1],done),dims,list.length>1&&t>.35+each?'#2f6fd0':'#d3261c'));
    return out;
  }
  // Two hands hold the phone from below.
  return [-1,1].map(s=>{const x=s<0?-1:w+1;return [{d:`M${x} ${h*.72} Q${x+s*17} ${h*.92} ${x+s*9} ${h*1.6}`,s:INK,w:5.2},{e:[x,h*.72,6.4,7],f:INK},{d:`M${x} ${h*.7} L${x-s*5.4} ${h*.655}`,s:INK,w:4.6},{d:`M${x-3} ${h*.72-3} q2 -2.4 4.6 -2`,s:'#6b4a62',w:.8}];});
}
/** A ringing phone trembles; a page or calendar is slowly leaned towards. */
export const lean=(o,t)=>({scale:.95+.05*Math.min(1,t/Math.max(1,o.duration)),turn:o.preset==='phone'&&o.layout==='call'&&t%1.6<.8?.012*Math.sin(t*46):o.preset==='notebook'?-.02:0});
/** The surface behind a full-frame page or calendar. */
export function behind(ctx,w,h,o){
  if(o.preset==='phone'){ctx.fillStyle='#1a0f22';ctx.globalAlpha*=.62;ctx.fillRect(0,0,w,h);return;}
  if(o.preset==='calendar'){const g=ctx.createLinearGradient(w,0,0,h);g.addColorStop(0,'#a9d3bf');g.addColorStop(1,'#5f9c8b');ctx.fillStyle=g;ctx.fillRect(0,0,w,h);return;}
  const s=Math.min(w,h)/6;ctx.fillStyle='#ffedb8';ctx.fillRect(0,0,w,h);ctx.fillStyle='rgba(240,169,42,.5)';
  for(let x=0;x<w;x+=s)ctx.fillRect(x,0,s/2,h);
  for(let y=0;y<h;y+=s)ctx.fillRect(0,y,w,s/2);
}
export const drawLive=(ctx,o,wide,t)=>drawItems(ctx,live(o,wide,t));

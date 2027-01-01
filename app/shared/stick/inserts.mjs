/** Inserts: a drawn paper, phone, sign or card shown over a shot for a few seconds. Data only: the app draws it, nothing is uploaded or generated. */
import {behind,drawLive,isScene,lean,page} from './insert-scenes.mjs';
import {chatApps,chatItems} from './chat-apps.mjs';
export const presets=['document','phone','sign','card','notebook','calendar','custom'];
export const presentations=['overlay','fullFrame'];
export const phoneLayouts=['message','post','comments','call'];
export const signStyles=['plain','banner','celebration'];
export const elementKinds=['rect','text','line','ellipse','stamp','model'];
const MAX_ITEMS=60;
const colour=(v,fallback)=>typeof v==='string'&&/^#[0-9a-f]{6}$/i.test(v)?v:fallback;
const within=(v,lo,hi,fallback)=>Number.isFinite(v)?Math.min(hi,Math.max(lo,v)):fallback;
const text=(v,n=160)=>typeof v==='string'?v.slice(0,n):'';
const list=v=>Array.isArray(v)?v:[];

/** Cleans one element of a custom card. Anything not drawable is refused by name. */
function element(raw,fail,at,modelIds){
  if(!raw||typeof raw!=='object')fail(`item ${at} is not an object.`);
  if(!elementKinds.includes(raw.kind))fail(`item ${at} has unknown kind "${raw.kind}".`);
  const n=(k,lo,hi,d)=>within(raw[k],lo,hi,d),base={kind:raw.kind,x:n('x',-500,500,0),y:n('y',-500,500,0)};
  switch(raw.kind){
    case 'rect':return {...base,w:n('w',0,1000,10),h:n('h',0,1000,10),radius:n('radius',0,200,0),fill:raw.fill?colour(raw.fill,'#ffffff'):null,stroke:raw.stroke?colour(raw.stroke,'#222222'):null,lineWidth:n('lineWidth',0,20,1)};
    case 'text':return {...base,text:text(raw.text),size:n('size',1,80,5),color:colour(raw.color,'#222222'),weight:raw.weight==='bold'?'bold':'normal',align:['left','center','right'].includes(raw.align)?raw.align:'left',maxWidth:n('maxWidth',1,1000,100),mono:raw.mono===true};
    case 'line':return {...base,x2:n('x2',-500,500,0),y2:n('y2',-500,500,0),color:colour(raw.color,'#222222'),lineWidth:n('lineWidth',.1,20,.5),dash:raw.dash===true};
    case 'ellipse':return {...base,rx:n('rx',0,500,5),ry:n('ry',0,500,5),fill:raw.fill?colour(raw.fill,'#ffffff'):null,stroke:raw.stroke?colour(raw.stroke,'#222222'):null,lineWidth:n('lineWidth',0,20,1)};
    case 'stamp':return {...base,text:text(raw.text,40),size:n('size',2,60,9),color:colour(raw.color,'#c0392b'),angle:n('angle',-90,90,-12)};
    default:{
      if(modelIds&&!modelIds.includes(raw.model))fail(`item ${at} uses unknown design "${raw.model}".`);
      return {...base,model:text(raw.model,80),w:n('w',1,1000,40),h:n('h',1,1000,40),bg:colour(raw.bg,'#ffffff')};
    }
  }
}

const aspectOf=(w,h)=>w/h;
const cardSize={document:(wide)=>wide?[130,112]:[100,130],phone:()=>[56,112],sign:()=>[110,44],card:(wide)=>wide?[130,88]:[100,120]};
const words=t=>String(t??'').trim().split(/\s+/).filter(Boolean).length;
/** Rough text width in card units: good enough to refuse text that cannot fit, checked again by eye in the samples. */
const widthOf=(t,size,bold)=>String(t).length*size*(bold?.66:.58);
const linesFor=(t,size,bold,max)=>{let n=1,line=0;for(const w of String(t).split(/\s+/)){const cw=widthOf(w,size,bold),sp=line?widthOf(' ',size,bold):0;if(line&&line+sp+cw>max){n++;line=cw;}else line+=sp+cw;}return n;};

/** The cleaned inserts of a stage, or a refusal naming the shot. Fit, contrast and reading time are checked here; size on screen is checked by `readability`. */
export function validateInserts(raw,{seconds,title='',modelIds}={}){
  const fail=reason=>{throw new Error(`Shot ${title}: insert ${reason}`)};
  if(raw===undefined||raw===null)return undefined;
  if(!Array.isArray(raw))fail('must be a list.');
  if(raw.length>6)fail('too many inserts (6 at most).');
  const out=raw.map((r,i)=>{
    const where=`${i+1}`;
    if(!r||typeof r!=='object')fail(`${where} is not an object.`);
    if(!presets.includes(r.preset))fail(`${where} has unknown preset "${r.preset}".`);
    const presentation=r.presentation??(r.fill===true?'fullFrame':'overlay');
    if(!presentations.includes(presentation))fail(`${where} has unknown presentation "${r.presentation}". Use overlay or fullFrame; placing an insert inside the 3D scene is not supported yet.`);
    const purpose=text(r.purpose,120).trim();
    if(!purpose)fail(`${where} needs a purpose, for example "reveals the exam result".`);
    if(!(r.start>=0&&r.duration>0&&r.start+r.duration<=seconds+1e-6))fail(`${where} must start and end inside the ${seconds}s shot.`);
    if(r.model&&modelIds&&!modelIds.includes(r.model))fail(`${where} uses unknown design "${r.model}".`);
    const o={preset:r.preset,presentation,purpose,start:r.start,duration:r.duration};
    if(r.beat)o.beat=text(r.beat,120);
    if(r.edited===true)o.edited=true;
    for(const k of ['title','text','stamp','paper','author','stats'])if(r[k]!==undefined&&r[k]!==null&&r[k]!=='')o[k]=k==='paper'?colour(r[k],'#fbf7ea'):text(r[k],k==='text'?240:80);
    if(r.layout!==undefined&&r.layout!==null)o.layout=phoneLayouts.includes(r.layout)?r.layout:fail(`${where} has unknown phone layout "${r.layout}".`);
    if(r.app!==undefined&&r.app!==null&&r.app!=='')o.app=chatApps.includes(r.app)?r.app:fail(`${where} has unknown messaging app "${r.app}".`);
    if(r.style!==undefined&&r.style!==null)o.style=signStyles.includes(r.style)?r.style:fail(`${where} has unknown sign style "${r.style}".`);
    if(r.model)o.model=text(r.model,80);
    if(r.device)o.device=text(r.device,80);
    const lines=list(r.lines).slice(0,4).map(x=>text(x,60)).filter(Boolean);if(lines.length)o.lines=lines;
    const rows=list(r.rows).slice(0,7).map(x=>({label:text(x?.label,40),value:text(x?.value,80)}));if(rows.length)o.rows=rows;
    if(list(r.rows).length>6)fail(`${where} has too many rows (6 at most).`);
    const messages=list(r.messages).slice(0,8).map(x=>({from:x?.from==='me'?'me':'them',text:text(x?.text,140),...(x?.note?{note:text(x.note,24)}:{})}));if(messages.length)o.messages=messages;
    const comments=list(r.comments).slice(0,6).map(x=>({author:text(x?.author,30),text:text(x?.text,120)}));if(comments.length)o.comments=comments;
    if(r.preset==='notebook'&&Number.isInteger(r.mark)&&r.mark>=1&&r.mark<=(o.rows?.length??0))o.mark=r.mark;
    if(r.preset==='calendar'){
      if(!(Number.isInteger(r.month)&&r.month>=1&&r.month<=12))fail(`${where} is a calendar and needs a month from 1 to 12.`);
      o.month=r.month;if(Number.isInteger(r.year)&&r.year>=1900&&r.year<=2200)o.year=r.year;
      const last=new Date(Date.UTC(o.year??2026,o.month,0)).getUTCDate(),circles=[...new Set(list(r.circles))].slice(0,4);
      for(const day of circles)if(!(Number.isInteger(day)&&day>=1&&day<=last))fail(`${where} circles day ${day}, which that month does not have.`);
      if(circles.length)o.circles=circles;
    }
    if(r.preset==='custom'){
      const items=list(r.items);if(!items.length)fail(`${where} is custom and needs items.`);if(items.length>MAX_ITEMS)fail(`${where} has too many items (${MAX_ITEMS} at most).`);
      o.items=items.map((x,j)=>element(x,reason=>fail(`${where}: ${reason}`),j+1,modelIds));
      o.size=[within(r.size?.[0],10,300,100),within(r.size?.[1],10,300,130)];
    }
    // The text must fit its card, be readable against its background, and stay up long enough to read.
    for(const wide of [true,false]){
      const {problems}=checkLayout(o,wide);
      if(problems.length)fail(`${where} (${o.purpose}): ${problems[0]}`);
    }
    const need=readingSeconds(o);
    if(o.duration<need-1e-6)fail(`${where} needs at least ${need.toFixed(1)}s on screen to be read (it has ${o.duration}s).`);
    return o;
  });
  return out.length?out:undefined;
}

const phones=[[390,219],[390,693]];
const shorter=t=>{const w=String(t).replace(/…$/,'').trim().split(/\s+/);return (w.length>1?w.slice(0,-1).join(' '):w[0].slice(0,-1)).replace(/[\s.,;:!?-]+$/,'')+'…';};
/** Makes what is written on a card fit it, and short enough to read in `room` seconds: words that are too long are cut first, then the last lines. */
function fitWords(o,room){
  const did=new Set();
  for(let n=0;n<80;n++){
    const found=[true,false].map(wide=>checkLayout(o,wide)),long=found.flatMap(f=>f.long)[0],lists=['rows','messages','comments'].filter(k=>o[k]?.length>1).sort((a,b)=>o[b].length-o[a].length);
    if(long){const cut=shorter(long),swap=v=>v===long?cut:Array.isArray(v)?v.map(swap):v&&typeof v==='object'?Object.fromEntries(Object.entries(v).map(([k,x])=>[k,swap(x)])):v;o={...swap(o),purpose:o.purpose,beat:o.beat};did.add('its words were shortened');}
    else if(found.some(f=>f.full)||readingSeconds(o)>room){
      if(lists[0]){o={...o,[lists[0]]:o[lists[0]].slice(0,-1)};did.add('its last lines were left out');}
      else if(o.text){o={...o,text:shorter(o.text)};did.add('its words were shortened');}
      else break;
    }
    else if(found.some(f=>f.problems.length)&&o.paper){o={...o,paper:undefined};did.add('its colour was changed');}
    else if(o.presentation!=='fullFrame'&&phones.some(([w,h])=>readability(o,w,h).problems.length)){o={...o,presentation:'fullFrame'};did.add('it fills the frame');}
    else break;
  }
  return {o,did};
}
/** The inserts of an AI answer, made to work: shown long enough to read, words fitted to their space. One that still cannot be shown is left out. What a person writes is never changed here; `validateInserts` tells them. */
export function fitInserts(raw,{seconds,title='',modelIds,notes=[]}={}){
  if(!Array.isArray(raw))return raw;
  const out=[];let last=null;
  for(const r of raw.filter(x=>x&&typeof x==='object').sort((a,b)=>a.start-b.start).slice(0,6)){
    const name=r.preset??'card';
    try{
      const given=Object.fromEntries(Object.entries(r).filter(([,v])=>v!==null&&v!==undefined));if(given.model&&modelIds&&!modelIds.includes(given.model))delete given.model;
      if(given.rows?.length>6)given.rows=given.rows.slice(0,6);
      // A chat with no app the app can draw is a plain text message.
      if(given.preset==='phone'&&(given.layout??'message')==='message'&&!chatApps.includes(given.app))given.app='text';
      const free=last&&last.was<=r.start?last.end:0,{o,did}=fitWords(given,Math.floor((seconds-free)*100)/100),need=Math.ceil(readingSeconds(o)*100)/100;
      let duration=o.duration>=need?o.duration:need,start=Math.max(free,o.start>=0?o.start:0);
      if(start+duration>seconds){duration=Math.max(need,Math.min(duration,seconds-start));start=Math.max(free,Math.floor((seconds-duration)*100)/100);}
      if(start!==o.start||duration!==o.duration)did.add('its time was changed so it can be read');
      const [fit]=validateInserts([{...o,start,duration}],{seconds,title,modelIds}),small=phones.flatMap(([w,h])=>readability(fit,w,h).problems)[0];if(small)throw new Error(small);
      last={was:r.start+r.duration,end:start+duration};out.push(fit);
      if(did.size)notes.push(`${title}: a ${name} was fitted: ${[...did].join(', ')}.`);
    }catch(e){notes.push(`${title}: a ${name} was left out because it cannot be shown: ${e.message.replace(/^Shot .*?: insert \d*\s*/,'')}`);}
  }
  return out.length?out:null;
}

/** Seconds a viewer needs: about three words a second plus time to notice it. */
export function readingSeconds(o){
  const {items}=expand(o,true);
  const n=items.filter(x=>!x.quiet&&(x.kind==='text'||x.kind==='stamp')).reduce((sum,x)=>sum+words(x.text),0);
  return Math.min(12,1.2+n/3.2);
}

const ink='#2a2630',muted='#6b655a';
const wrapN=(t,size,bold,max)=>linesFor(t,size,bold,max);
const text1=(x,y,t,size,color,{bold=false,align='left',max=80,lines=1}={})=>({kind:'text',x,y,text:t,size,color,weight:bold?'bold':'normal',align,maxWidth:max,maxLines:lines});
/** A title keeps its line: a longer one is set smaller, down to a size that still reads. */
const titled=(t,size,max)=>Math.max(5.2,Math.min(size,max/Math.max(1,widthOf(t??'',1,true))*.99));
/** A longer name at the top of a phone is set smaller on two lines. */
const phoneTitle=(t,w)=>{const one=widthOf(t,5.5,true)<=w-16;return text1(w/2,one?14:11.6,t,one?5.5:4.6,'#1c1c1e',{bold:true,align:'center',max:w-16,lines:one?1:2});};
const rowsOf=(o,x,y,w,gap,size)=>(o.rows??[]).flatMap((r,i)=>[
  text1(x,y+i*gap,r.label,size-1,muted,{max:w*.3}),text1(x+w,y+i*gap,r.value,size,ink,{bold:true,align:'right',max:w*.68}),
  {kind:'line',x,y:y+i*gap+gap*.3,x2:x+w,y2:y+i*gap+gap*.3,color:'#d9d2c0',lineWidth:.3,dash:true}]);
/** The drawable elements of an insert in card units and the card's size. Presets are generators; custom uses its own items. `wide` is a landscape frame. */
export function expand(o,wide=true){
  if(o.preset==='custom')return {size:o.size,items:o.items};
  if(isScene(o))return page(o,wide);
  let [w,h]=cardSize[o.preset](wide);
  // A paper is only as tall as what is written on it, up to its full size.
  if(o.preset==='document'||(o.preset==='card'&&!o.model)){
    const top=o.preset==='document'?(wide?30:34):34,gap=o.preset==='document'?(wide?10:12):10,n=o.rows?.length??0,note=o.text?4+linesFor(o.text,6,false,w-20)*7.5:0;
    h=Math.min(h,Math.max(56,top+n*gap+note+(o.stamp?26:8)));
  }
  const stamp=o.stamp?[{kind:'stamp',x:w-32,y:h-20,text:o.stamp,size:h>100?11:9,color:'#c0392b',angle:-14}]:[];
  if(o.preset==='document'){
    const gap=wide?10:12,sz=6.5,top=wide?30:34;
    return {size:[w,h],items:[{kind:'rect',x:0,y:0,w,h,radius:2,fill:o.paper??'#fbf7ea',stroke:'#b8ad94',lineWidth:.6},
      text1(w/2,wide?13:15,o.title??'',titled(o.title,7.5,w-16),ink,{bold:true,align:'center',max:w-16}),{kind:'line',x:8,y:wide?19:21,x2:w-8,y2:wide?19:21,color:ink,lineWidth:.6},
      ...rowsOf(o,10,top,w-20,gap,sz),
      ...(o.text?[text1(10,top+(o.rows?.length??0)*gap+(o.rows?.length?4:0),o.text,6,ink,{max:w-20,lines:wide?3:5})]:[]),...stamp]};
  }
  if(o.preset==='phone'){
    const layout=o.layout??'message',sw=w-6;let y=24;const items=[];
    // One saved before apps were known keeps the look it was approved with.
    if(layout==='message'&&o.app)return {size:[w,h],items:[...chatItems(o,w,h,{text1,widthOf}),...stamp]};
    items.push({kind:'rect',x:0,y:0,w,h,radius:8,fill:'#111114'},{kind:'rect',x:3,y:3,w:sw,h:h-6,radius:6,fill:'#ffffff'},{kind:'rect',x:3,y:3,w:sw,h:17,radius:6,fill:'#f2f2f7'},
      phoneTitle(o.title??o.author??'',w),{kind:'rect',x:w/2-8,y:5,w:16,h:2.4,radius:1.2,fill:'#111114'});
    if(layout==='message')for(const m of o.messages??[]){
      const mine=m.from==='me',bw=Math.min(42,8+m.text.length*2.3),n=linesFor(m.text,4.6,false,bw-6),bh=4+n*5.6,bx=mine?w-5-bw:5;
      items.push({kind:'rect',x:bx,y,w:bw,h:bh,radius:3,fill:mine?'#1f6fe5':'#e5e5ea'},text1(bx+3,y+6.4,m.text,4.6,mine?'#ffffff':'#1c1c1e',{max:bw-6,lines:n}));y+=bh+3;
      // When it was sent, or that it never was.
      if(m.note){items.push({...text1(mine?w-6:6,y+1.8,m.note,4.5,muted,{align:mine?'right':'left',max:sw-6}),quiet:true});y+=5.5;}
    }
    if(layout==='post'){
      items.push(text1(8,y+5,o.author??'',5,'#1c1c1e',{bold:true,max:sw-10}),
        ...(o.model?[{kind:'model',model:o.model,x:6,y:y+9,w:sw-6,h:36,bg:'#eef0f4'}]:[]),
        text1(8,y+(o.model?54:12),o.text??'',4.6,'#1c1c1e',{max:sw-10,lines:5}),text1(8,y+(o.model?54:12)+(wrapN(o.text??'',4.6,false,sw-10)*5.6)+4,o.stats??'',4.2,muted,{max:sw-10}));
    }
    if(layout==='comments'){
      for(const c of o.comments??[]){const n=linesFor(c.text,4.4,false,sw-14);
        items.push({kind:'ellipse',x:10,y:y+3,rx:3,ry:3,fill:'#c8ccd6'},text1(16,y+2.4,c.author,4.2,'#1c1c1e',{bold:true,max:sw-16}),text1(16,y+7.6,c.text,4.4,'#1c1c1e',{max:sw-14,lines:n}));y+=9+n*5.4;}
    }
    if(o.text&&layout==='message')items.push(text1(w/2,h/2+4,o.text,5.4,'#1c1c1e',{bold:true,align:'center',max:w-16,lines:4}));
    return {size:[w,h],items:[...items,...stamp]};
  }
  if(o.preset==='sign'){
    const lines=o.lines??[o.text??o.title??''],style=o.style??'plain',big=lines.length===1?12:lines.length===2?9:7.5;
    const fill=style==='celebration'?'#ffd84d':style==='banner'?'#c0392b':(o.paper??'#f1e3b8'),color=style==='banner'?'#ffffff':ink;
    const items=[{kind:'rect',x:0,y:0,w,h,radius:3,fill,stroke:ink,lineWidth:1.2}];
    if(style==='celebration')for(let i=0;i<8;i++)items.push({kind:'ellipse',x:8+i*13.5,y:i%2?5:h-5,rx:2.2,ry:2.2,fill:['#e8567a','#2f9bd8','#4caf50','#ff8a3d'][i%4]});
    lines.forEach((l,i)=>items.push(text1(w/2,h/2+big*.35-(lines.length-1)*big*.55+i*big*1.15,l,big,color,{bold:true,align:'center',max:w-14,lines:1})));
    return {size:[w,h],items};
  }
  // With nothing listed under it, the drawing gets the whole card.
  const model=!!o.model,shown=o.rows?.length?(wide?44:52):h-30;
  return {size:[w,h],items:[{kind:'rect',x:0,y:0,w,h,radius:4,fill:o.paper??'#ffffff',stroke:'#cfc8b8',lineWidth:.6},
    ...(model?[{kind:'model',model:o.model,x:8,y:6,w:w-16,h:shown,bg:o.paper??'#ffffff'}]:[]),
    text1(w/2,model?shown+(wide?18:22):16,o.title??'',titled(o.title,8,w-14),ink,{bold:true,align:'center',max:w-14}),
    ...rowsOf(o,10,model?(wide?72:86):34,w-20,wide?8:10,6),...stamp]};
}

const lum=c=>{const v=[1,3,5].map(i=>parseInt(c.slice(i,i+2),16)/255).map(x=>x<=.03928?x/12.92:((x+.055)/1.055)**2.4);return .2126*v[0]+.7152*v[1]+.0722*v[2];};
export const contrast=(a,b)=>{const [x,y]=[lum(a),lum(b)].sort((p,q)=>q-p);return (x+.05)/(y+.05);};
/** Does every text fit its box and the card, and is it readable against what is behind it? Returns the problems found, the texts that are too long, and whether the card is too full. */
export function checkLayout(o,wide=true){
  const {size:[cw,ch],items}=expand(o,wide),problems=[],long=[];
  let bottom=0,full=false;
  items.forEach((it,i)=>{
    if(it.kind!=='text')return;
    const bold=it.weight==='bold',n=linesFor(it.text,it.size,bold,it.maxWidth*(it.hand?1.35:1)),max=it.maxLines??6;
    if(n>max)long.push(it.text),problems.push(`the text "${String(it.text).slice(0,24)}…" is too long for its space (${n} lines, ${max} allowed); shorten it.`);
    bottom=Math.max(bottom,it.y+(Math.min(n,max)-1)*it.size*1.2);
    let back='#ffffff';for(let j=0;j<i;j++){const b=items[j];if(b.kind==='rect'&&b.fill&&it.x>=b.x-.01&&it.x<=b.x+b.w+.01&&it.y>=b.y&&it.y<=b.y+b.h)back=b.fill;}
    if(contrast(it.color,back)<4.5)problems.push(`the text "${String(it.text).slice(0,24)}…" has too little contrast (${contrast(it.color,back).toFixed(1)}, needs 4.5).`);
  });
  for(const it of items)if(it.kind==='stamp'&&it.y-it.size*.75<bottom+3)full=true,problems.push(`the stamp "${it.text}" would cover the text; use fewer or shorter rows.`);
  if(bottom>ch-(o.app?6:3))full=true,problems.push('there is more text than the card can hold; use fewer or shorter rows.');
  return {problems,long,full};
}

/** Where the card sits in a frame. Overlay keeps to the middle band so captions underneath stay clear; full frame covers the rest of it. Both leave the bottom to the captions. */
export function placement(o,w,h,wide=w>=h){
  const {size:[cw,ch]}=expand(o,wide),full=o.presentation==='fullFrame';
  const fit=full?Math.min(w*.94/cw,h*.81/ch):Math.min(w*.8/cw,h*.62/ch),sw=cw*fit,sh=ch*fit;
  const top=full?h*.03+(h*.81-sh)/2:h*.11+(h*.62-sh)/2;
  return {x:(w-sw)/2,y:top,s:fit,cw,ch};
}
/** Checks what only the frame size can show: text size on a phone screen, and the caption area. */
export function readability(o,w,h){
  const wide=w>=h,{x,y,s,ch}=placement(o,w,h,wide),{items}=expand(o,wide),problems=[],warnings=[];
  const min=Math.min(...items.filter(i=>i.kind==='text').map(i=>i.size*s));
  const px=min*(390/w);
  if(px<7)problems.push(`the smallest text would be ${px.toFixed(1)}px on a phone, too small to read; use fullFrame or shorten it.`);
  else if(px<10)warnings.push(`the smallest text would be ${px.toFixed(1)}px on a phone; fullFrame would be easier to read.`);
  if(o.presentation==='overlay'&&y+ch*s>h*.78)problems.push('the card reaches the caption area.');
  if(o.preset==='phone'&&(o.layout??'message')==='message'&&o.messages?.length&&!o.title)warnings.push('it does not say whose messages these are; fill in the name at the top.');
  return {problems,warnings,minTextPx:px};
}

const ease=p=>p*p*(3-2*p);
/** How visible and how far in an insert is at a time: it comes in and goes out over 0.3s. */
export const phase=(o,t)=>{const IN=.3;if(t<o.start||t>o.start+o.duration)return 0;return ease(Math.min(1,Math.min(t-o.start,o.start+o.duration-t)/IN));};

function wrap(ctx,s,max){
  const words=s.split(/\s+/),lines=[];let line='';
  for(const w of words){const test=line?line+' '+w:w;if(line&&ctx.measureText(test).width>max){lines.push(line);line=w;}else line=test;}
  if(line)lines.push(line);return lines;
}
function paint(ctx,item,renderModel){
  ctx.save();
  switch(item.kind){
    case 'rect':{ctx.beginPath();ctx.roundRect(item.x,item.y,item.w,item.h,item.radius);if(item.fill){ctx.fillStyle=item.fill;ctx.fill();}if(item.stroke){ctx.strokeStyle=item.stroke;ctx.lineWidth=item.lineWidth;ctx.stroke();}break;}
    case 'ellipse':{ctx.beginPath();ctx.ellipse(item.x,item.y,item.rx,item.ry,0,0,Math.PI*2);if(item.fill){ctx.fillStyle=item.fill;ctx.fill();}if(item.stroke){ctx.strokeStyle=item.stroke;ctx.lineWidth=item.lineWidth;ctx.stroke();}break;}
    case 'line':{ctx.beginPath();ctx.moveTo(item.x,item.y);ctx.lineTo(item.x2,item.y2);ctx.strokeStyle=item.color;ctx.lineWidth=item.lineWidth;if(item.dash)ctx.setLineDash([1,1]);ctx.stroke();break;}
    case 'text':{
      ctx.fillStyle=item.color;ctx.font=`${item.weight==='bold'?'bold ':''}${item.size}px ${item.hand?'"Segoe Print", "Bradley Hand", "Comic Sans MS", cursive':item.mono?'monospace':'Arial, sans-serif'}`;ctx.textAlign=item.align;ctx.textBaseline='alphabetic';
      // Handwriting keeps its one line and is squeezed to fit it.
      if(item.hand){ctx.fillText(item.text,item.x,item.y,item.maxWidth);break;}
      wrap(ctx,item.text,item.maxWidth).slice(0,item.maxLines??6).forEach((line,i)=>ctx.fillText(line,item.x,item.y+i*item.size*1.2));break;}
    case 'stamp':{
      ctx.translate(item.x,item.y);ctx.rotate(item.angle*Math.PI/180);ctx.font=`bold ${item.size}px Arial, sans-serif`;ctx.textAlign='center';ctx.textBaseline='middle';
      const w=ctx.measureText(item.text).width+item.size*.8;ctx.globalAlpha=.85;ctx.strokeStyle=item.color;ctx.lineWidth=item.size*.14;ctx.strokeRect(-w/2,-item.size*.75,w,item.size*1.5);ctx.fillStyle=item.color;ctx.fillText(item.text,0,0);break;}
    case 'model':{const picture=renderModel?.(item.model,item.w,item.h,item.bg);if(picture){ctx.drawImage(picture,item.x,item.y,item.w,item.h);}break;}
  }
  ctx.restore();
}

/** Draws every insert that is showing at `time` over the finished picture. `renderModel(id,w,h,bg)` returns a canvas of a designed model. */
export function drawInserts(ctx,w,h,inserts,time,renderModel){
  for(const o of inserts??[]){
    const p=phase(o,time);if(!p)continue;
    const {x,y,s:fit,cw,ch}=placement(o,w,h),{items}=expand(o,w>=h),full=o.presentation==='fullFrame',linkedPhone=o.preset==='phone'&&!!o.device,scene=isScene(o)||linkedPhone,moved=scene?lean(o,time-o.start):{scale:1,turn:0},s=fit*(.92+.08*p)*moved.scale;
    ctx.save();
    if(scene&&full){ctx.globalAlpha=p;behind(ctx,w,h,o);}
    else{ctx.fillStyle=full?'#0b0b10':'#000000';ctx.globalAlpha=(full?.92:.5)*p;ctx.fillRect(0,0,w,h);}
    ctx.globalAlpha=p;ctx.translate(x+cw*fit/2-cw*s/2,y+ch*fit/2-ch*s/2+(1-p)*h*.05);ctx.scale(s,s);
    if(moved.turn){ctx.translate(cw/2,ch/2);ctx.rotate(moved.turn);ctx.translate(-cw/2,-ch/2);}
    ctx.shadowColor='rgba(0,0,0,.45)';ctx.shadowBlur=14;ctx.shadowOffsetY=4;
    for(const item of items){paint(ctx,linkedPhone&&o.frameColor&&item.kind==='rect'&&item.x===0&&item.y===0?{...item,fill:o.frameColor}:item,renderModel);ctx.shadowColor='transparent';}
    if(scene)drawLive(ctx,o,w>=h,time-o.start);
    ctx.restore();
  }
}

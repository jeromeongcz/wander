import {drawStage} from '../shared/stick/draw.ts';
import {buildStage,isPainted} from '../shared/stick/build.mjs';
import {paintNodes} from '../shared/stick/paint.mjs';
import {framedView} from '../shared/stick/view.mjs';
import {viewOf} from '../shared/stick/views.mjs';
import {worldOf} from '../shared/stick3d/looks.mjs';
import {frameThumb,mainFaces,textArea,thumbSize,type ThumbChoice,type ThumbShot} from '../shared/thumbnail.ts';

// Heavy slanted serif letters, thickened with a stroke of their own colour, so any computer's serif looks like a poster.
const FONT='Georgia, "Times New Roman", serif',GOLD='#ffc23d',HEAVY=.045;
const canvasOf=(w:number,h:number)=>{const c=document.createElement('canvas');c.width=w;c.height=h;return c;};
const fontOf=(size:number)=>'italic 900 '+size+'px '+FONT;
type Line={words:string[];first:number;size:number;width:number};

/** Breaks the words into the lines that can be drawn largest. Each line fills the width by itself, so a short line is taller. */
function layText(ctx:CanvasRenderingContext2D,text:string,w:number,h:number,most:number):Line[]{
  const words=text.toUpperCase().split(/\s+/).filter(Boolean).slice(0,12);if(!words.length)return [];
  ctx.font=fontOf(100);const wide=(list:string[])=>ctx.measureText(list.join(' ')).width/100+HEAVY*2;
  let best:Line[]=[],score=0;
  for(let cuts=0;cuts<1<<words.length-1;cuts++){
    const lines:string[][]=[[words[0]!]];for(let i=1;i<words.length;i++)if(cuts>>i-1&1)lines.push([words[i]!]);else lines.at(-1)!.push(words[i]!);
    if(lines.length>most)continue;
    const widths=lines.map(wide),fit=widths.map(n=>w/n),low=Math.min(...fit),sizes=fit.map(n=>Math.min(n,low*1.3)),k=Math.min(1,h/sizes.reduce((n,s)=>n+s*1.02,0)),smallest=low*k;
    if(smallest>score){score=smallest;let first=0;best=lines.map((list,i)=>{const line={words:list,first,size:sizes[i]!*k,width:widths[i]!*sizes[i]!*k};first+=list.length;return line;});}
  }
  return best;
}

/** Draws the thumbnail at the canvas's own size and says what would make it hard to read. */
export function drawThumb(canvas:HTMLCanvasElement,source:ThumbShot,c:ThumbChoice,format:string):string[]{
  const w=canvas.width,h=canvas.height,ctx=canvas.getContext('2d',{willReadFrequently:true})!,short=Math.min(w,h),[fw,fh]=thumbSize(format),k=w/fw;
  const {shot,faces:framed}=frameThumb(source,c,format),at=Math.max(.01,Math.min(c.at,shot.seconds-.01)),flat=!shot.stick.town&&!!viewOf(shot.stick.stage,shot.stick.designs)||!worldOf(shot.stick.world3d);
  const faces=framed.map(f=>({...f,cx:f.cx*k,cy:f.cy*h/fh,rx:f.rx*k,ry:f.ry*h/fh})),main=mainFaces(faces,c);
  const plain=canvasOf(w,h);drawStage(plain.getContext('2d')!,w,h,shot,at);
  ctx.save();ctx.filter=c.pop?'saturate(1.15) contrast(1.08)':'none';ctx.drawImage(plain,0,0);ctx.restore();
  const middle=main.length?{x:main.reduce((n,f)=>n+f.cx,0)/main.length,y:main.reduce((n,f)=>n+f.cy,0)/main.length,r:Math.max(...main.map(f=>f.ry))}:{x:w/2,y:h/2,r:h*.12};
  const shade=(inner:number,outer:number,alpha:number)=>{const g=ctx.createRadialGradient(middle.x,middle.y,inner,middle.x,middle.y,outer);g.addColorStop(0,'rgba(7,6,20,0)');g.addColorStop(1,'rgba(7,6,20,'+alpha+')');ctx.fillStyle=g;ctx.fillRect(0,0,w,h);};
  // The people keep their own colours; the light falls on what is around them.
  let alone:HTMLCanvasElement|null=null;
  if(c.pop&&flat&&main.length){
    const {stick,seconds}=shot,built=buildStage(stick.stage,stick.designs,stick.style,at,seconds,stick.speech,w,h,false,true),view={...framedView(built.view,shot.camera,at,w,h),background:undefined};
    alone=canvasOf(w,h);for(const f of built.faces)if(main.some(m=>m.id===f.id))paintNodes(alone.getContext('2d')!,w,h,view,f.nodes(),isPainted(stick.style));
  }
  if(c.pop){
    // Warm lamp light from one side, a cold night from the other.
    const warm=middle.x>w*.6?1:0,g=ctx.createLinearGradient(warm?w:0,0,warm?0:w,0);g.addColorStop(0,'rgb(255,150,50)');g.addColorStop(.45,'rgb(150,110,110)');g.addColorStop(1,'rgb(20,50,130)');
    ctx.save();ctx.globalCompositeOperation='multiply';ctx.globalAlpha=.55;ctx.fillStyle=g;ctx.fillRect(0,0,w,h);
    ctx.globalCompositeOperation='screen';ctx.globalAlpha=1;const lamp=ctx.createRadialGradient(warm?w:0,h*.4,0,warm?w:0,h*.4,Math.max(w,h)*.6);lamp.addColorStop(0,'rgba(255,150,60,.34)');lamp.addColorStop(1,'rgba(255,150,60,0)');ctx.fillStyle=lamp;ctx.fillRect(0,0,w,h);ctx.restore();
    if(alone){
      // A thin edge of light on the lamp's side, inside the figure's own outline.
      const rim=canvasOf(w,h),r=rim.getContext('2d')!,d=short*.012*(warm?-1:1);r.drawImage(alone,0,0);r.globalCompositeOperation='destination-out';r.drawImage(alone,d,d*.35*(warm?-1:1));
      r.globalCompositeOperation='source-in';r.fillStyle='#ffb04d';r.fillRect(0,0,w,h);
      ctx.save();ctx.globalCompositeOperation='screen';ctx.globalAlpha=.75;ctx.drawImage(rim,0,0);ctx.restore();
    }
  }
  if(c.layout==='mystery')shade(middle.r*1.8,middle.r*5,.93);else if(c.pop)shade(middle.r*2.4,Math.hypot(w,h)*.62,.6);
  // The people come forward out of the dark.
  if(alone){ctx.save();ctx.globalAlpha=.3;ctx.drawImage(alone,0,0);ctx.restore();}
  const warnings:string[]=[],text=c.text.trim();
  if(main.some(f=>f.cx-f.rx<0||f.cx+f.rx>w||f.cy-f.ry<0||f.cy+f.ry>h))warnings.push('A face is partly outside the picture.');
  if(!text)return warnings;
  const area=textArea(c,format),ax=area.x*w,ay=area.y*h,aw=area.w*w,ah=area.h*h,lines=layText(ctx,text,aw,ah,area.lines);
  if(!lines.length)return warnings;
  const block=lines.reduce((n,l)=>n+l.size*1.02,0),beside=(c.layout==='face'||c.layout==='poster')&&format==='16:9',top=beside||c.layout==='title'?ay+(ah-block)/2:c.place==='end'?ay+ah-block:ay;
  let y=top;const boxes=lines.map(l=>{const box={l:ax+(aw-l.width)/2,t:y,w:l.width,h:l.size*1.02};y+=box.h;return box;});
  // A soft darkness behind the words instead of a box.
  const glow=(x:number,at:number,width:number,height:number,alpha:number)=>{ctx.save();ctx.translate(x,at);ctx.scale(1,height/width);const g=ctx.createRadialGradient(0,0,0,0,0,width);g.addColorStop(0,'rgba(6,5,18,'+alpha+')');g.addColorStop(.55,'rgba(6,5,18,'+alpha*.7+')');g.addColorStop(1,'rgba(6,5,18,0)');ctx.fillStyle=g;ctx.fillRect(-width,-width,width*2,width*2);ctx.restore();};
  const wide=Math.max(...lines.map(l=>l.width));glow(ax+aw/2,top+block/2,wide*.72,block*.95,.8);
  let sum=0,count=0;for(const b of boxes){const d=ctx.getImageData(Math.max(0,Math.round(b.l)),Math.max(0,Math.round(b.t)),Math.max(1,Math.round(b.w)),Math.max(1,Math.round(b.h))).data;for(let i=0;i<d.length;i+=64){sum+=(.2126*d[i]!+.7152*d[i+1]!+.0722*d[i+2]!)/255;count++;}}
  ctx.save();ctx.textAlign='left';ctx.textBaseline='middle';ctx.lineJoin='round';ctx.translate(ax+aw/2,top+block/2);ctx.rotate(-.014);ctx.translate(-ax-aw/2,-top-block/2);
  lines.forEach((line,i)=>{
    ctx.font=fontOf(line.size);const gap=ctx.measureText(' ').width;let x=boxes[i]!.l+line.size*HEAVY;const at=boxes[i]!.t+line.size*.54;
    line.words.forEach((word,n)=>{
      const ink=line.first+n===c.highlight?(c.color==='#ffd24a'?'#ffffff':GOLD):c.color;ctx.lineWidth=line.size*HEAVY;ctx.strokeStyle=ink;ctx.fillStyle=ink;
      ctx.shadowColor='rgba(0,0,0,.75)';ctx.shadowBlur=line.size*.12;ctx.shadowOffsetY=line.size*.05;ctx.strokeText(word,x,at);
      ctx.shadowColor='transparent';ctx.fillText(word,x,at);x+=ctx.measureText(word).width+gap;
    });
  });
  ctx.restore();
  const small=c.subtitle.trim().toUpperCase();
  if(small&&c.layout!=='title'){
    // The story's title, small and spaced out between two thin lines.
    const cx=beside?ax+aw/2:w/2,most=beside?aw:w*.86,cy=beside?h*.9:c.place==='end'?h*.06:h*.94;let size=short*(format==='16:9'?.045:.04);
    ctx.save();ctx.textAlign='center';ctx.textBaseline='middle';
    const letters=[...small].join('\u200a\u200a');ctx.font='700 '+size+'px '+FONT;let width=ctx.measureText(letters).width;
    if(width>most*.78){size*=most*.78/width;ctx.font='700 '+size+'px '+FONT;width=ctx.measureText(letters).width;}
    glow(cx,cy,width*.8,size*2.6,.7);ctx.shadowColor='rgba(0,0,0,.8)';ctx.shadowBlur=size*.3;ctx.fillStyle='#fdf0cf';ctx.fillText(letters,cx,cy);
    const line=Math.min(w*.09,(most-width)/2-size*.6);if(line>size)for(const side of [-1,1])ctx.fillRect(side<0?cx-width/2-size*.6-line:cx+width/2+size*.6,cy-size*.03,line,Math.max(1,size*.07));
    ctx.restore();
  }
  const smallest=Math.min(...lines.map(l=>l.size));
  // A list of videos on a phone shows a wide picture about 168 points across, a tall one about 110.
  if(smallest*(format==='16:9'?168:110)/w<9)warnings.push('The words are too small to read on a phone. Use fewer or shorter words.');
  if(faces.some(f=>boxes.some(b=>f.cx-f.rx*.8<b.l+b.w&&f.cx+f.rx*.8>b.l&&f.cy-f.ry*.8<b.t+b.h&&f.cy+f.ry*.8>b.t)))warnings.push('The words cover a face. Move the words or the face.');
  if((c.color==='#ff7a66'?.55:.85)-sum/Math.max(1,count)<.2)warnings.push('The words look much like the picture behind them. Try another colour.');
  return warnings;
}
/** True when hardly anything can be seen in the picture. */
export function tooDark(canvas:HTMLCanvasElement){
  const d=canvas.getContext('2d',{willReadFrequently:true})!.getImageData(0,0,canvas.width,canvas.height).data;let sum=0,n=0;
  for(let i=0;i<d.length;i+=64){sum+=.2126*d[i]!+.7152*d[i+1]!+.0722*d[i+2]!;n++;}
  return sum/n<14;
}

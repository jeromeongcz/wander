/** One frame of a stage-drawn shot on the 2D canvas preview and export share: scene, weather, paper and shade. */
import {buildStage} from './build.mjs';
import {renderNodes,type View} from './render.ts';
import {drawTransition} from './transitions.mjs';
import type {SequenceShot} from '../sequence-frame.ts';

export type Designs={characters:{id:string}[];models:{id:string}[];movements:object[];effects:object[];approved?:Record<string,string>};
export type StickData={stage:{effect?:string;transition?:string};designs:Designs;style:string;speech?:object[];previous?:Omit<StickData,'previous'>&{seconds:number}};
const TRANSITION_SECONDS=.6;
const drops=Array.from({length:65},(_,i)=>({x:(i*73.83)%100,y:(i*41.73)%100,len:20+(i*19)%45,op:.12+(i%4)*.045}));
const limit=(v:number,lo:number,hi:number)=>Math.max(lo,Math.min(hi,v));

function weather(ctx:CanvasRenderingContext2D,w:number,h:number,kind:string,t:number,mono:boolean){
  const unit=w/1280;
  ctx.save();
  if(kind==='rain'){
    ctx.strokeStyle=mono?'#f4f4f4':'#eff9fa';ctx.lineWidth=2*unit;
    for(const [i,r] of drops.entries()){
      const x=(((r.x+t*3.6)%102)-1)/100*w,y=(((r.y+t*(33+i%3*4.2))%105)-4)/100*h,len=r.len*1.35*unit;
      ctx.globalAlpha=Math.min(1,r.op*1.8);ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x-len*.22,y+len);ctx.stroke();
    }
  }else if(kind==='snow'){
    ctx.fillStyle='#ffffff';
    for(const [i,r] of drops.entries()){ctx.globalAlpha=.5+r.op;ctx.beginPath();ctx.arc((r.x+Math.sin(t+i)*2+100)%100/100*w,(r.y+t*(6+i%3*2))%105/100*h,(1.5+i%3)*unit,0,Math.PI*2);ctx.fill();}
  }else if(kind==='fog'||kind==='smoke'){
    ctx.fillStyle=mono?'#d9d9d9':'#d5dcd8';ctx.filter=`blur(${27*unit}px)`;ctx.globalAlpha=.12;
    for(const r of drops.slice(0,8)){
      const x=(((r.x+t*(kind==='smoke'?4:7))%125)-15)/100*w,y=(kind==='smoke'?70-((r.y+t*10)%55):55+r.y*.3)/100*h;
      ctx.beginPath();ctx.ellipse(x+w*.215,y+h*.06,w*.215,h*.06,0,0,Math.PI*2);ctx.fill();
    }
  }else if(kind==='flicker'){ctx.globalAlpha=.04+.025*Math.sin(t*7);ctx.fillStyle='#dca360';ctx.fillRect(0,0,w,h);}
  else if(kind!=='none'){
    ctx.fillStyle=mono?'#d6d6d6':kind==='water'?'#d0e4e3':'#e2ddad';ctx.globalAlpha=.3;
    for(const [i,r] of drops.slice(0,18).entries())ctx.fillRect((((r.x+t*9)%110)-5)/100*w,(kind==='water'?77+(r.y%23):r.y)/100*h,r.len*(kind==='water'?1.4:.7)*unit,(kind==='water'?2:4)*unit);
  }
  ctx.restore();
}

let grain:HTMLCanvasElement|null=null;
// A fixed, seeded paper tile: it never jitters, whatever order frames are drawn in.
function paper(ctx:CanvasRenderingContext2D,w:number,h:number){
  if(!grain){
    grain=document.createElement('canvas');grain.width=grain.height=128;
    const tile=grain.getContext('2d')!;let seed=3927;
    const next=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296};
    const pixels=tile.createImageData(128,128);
    for(let i=0;i<pixels.data.length;i+=4){const v=95+Math.round(next()*85);pixels.data[i]=v;pixels.data[i+1]=v-8;pixels.data[i+2]=v-18;pixels.data[i+3]=Math.round(next()*64)}
    tile.putImageData(pixels,0,0);tile.strokeStyle='rgba(83,64,45,.15)';tile.lineWidth=.6;
    for(let i=0;i<145;i++){const x=next()*128,y=next()*128,l=1+next()*5;tile.beginPath();tile.moveTo(x,y);tile.lineTo(x+l,y-l*.68);tile.stroke()}
  }
  ctx.save();ctx.fillStyle=ctx.createPattern(grain,'repeat')!;ctx.fillRect(0,0,w,h);ctx.restore();
}

function picture(ctx:CanvasRenderingContext2D,w:number,h:number,stick:StickData,seconds:number,time:number,camera?:SequenceShot['camera']){
  const {view,nodes}=buildStage(stick.stage,stick.designs,stick.style,time,seconds,stick.speech??[],w,h);
  let framed:View=view;
  // The saved camera adjustment sits on top of the stage's own camera.
  if(camera){
    const linear=limit((time-camera.start)/Math.max(.001,camera.end-camera.start),0,1),p=linear*linear*(3-2*linear);
    const jitter=Math.sin(time*19)*camera.shake*Math.sin(Math.PI*linear);
    framed={...view,zoom:view.zoom*(1+camera.zoom*p),x:view.x+(camera.pan*(p-.5)+jitter)*w/view.zoom,y:view.y-camera.tilt*(p-.5)*h/view.zoom};
  }
  renderNodes(ctx,w,h,framed,nodes);
  weather(ctx,w,h,stick.stage.effect??'none',time,stick.style==='Monochrome Stickman');
  if(stick.style==='Hand-Drawn Stickman')paper(ctx,w,h);
  const mono=stick.style==='Monochrome Stickman',shade=ctx.createLinearGradient(0,0,0,h);
  shade.addColorStop(0,mono?'rgba(25,25,25,.10)':'rgba(32,51,59,.08)');shade.addColorStop(.25,'rgba(0,0,0,0)');
  shade.addColorStop(.68,'rgba(0,0,0,0)');shade.addColorStop(1,mono?'rgba(15,15,15,.24)':'rgba(20,37,44,.20)');
  ctx.fillStyle=shade;ctx.fillRect(0,0,w,h);
}

let before:HTMLCanvasElement|null=null;
export function drawStage(ctx:CanvasRenderingContext2D,w:number,h:number,shot:SequenceShot&{stick:StickData},time:number){
  const {stick,seconds}=shot,kind=stick.stage.transition??'Cut',progress=time/Math.min(TRANSITION_SECONDS,seconds/3);
  picture(ctx,w,h,stick,seconds,time,shot.camera);
  if(kind==='Cut'||progress>=1)return;
  let old:HTMLCanvasElement|null=null;
  // The last picture of the shot before is drawn again here, so scrubbing straight to this moment matches playing into it.
  if(stick.previous&&kind!=='Dip to black'){
    before??=document.createElement('canvas');before.width=w;before.height=h;
    picture(before.getContext('2d')!,w,h,stick.previous,stick.previous.seconds,Math.max(0,stick.previous.seconds-1/30));
    old=before;
  }
  drawTransition(ctx,w,h,kind,progress,old);
}

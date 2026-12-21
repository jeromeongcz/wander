import {isSubjectMotion,type SubjectMotionKind,type SubjectMotionOptions} from './subject-motion.ts';
import {subjectMotionFrame} from './subject-motion-render.ts';
import {renderNodes} from './stick/render.ts';
import {maskEffectBounds} from './mask-effect-bounds.ts';
import {drawSubjectEffect,isSubjectRenderKind,type SubjectEffectKind} from './subject-effects.ts';
export type Crop={x:number;y:number;width:number;height:number;w:number;h:number};
export type PreparedFrame={src:string;duration:number;crop:Crop;digest:string;anchor?:{x:number;y:number;contactX?:number;contactY?:number}};
export type ActionFrameState={startFrame:number;endFrame:number;frame:PreparedFrame;anchorIndex:number;state:string;priority?:number};
export type ActionFrameTransition={startFrame:number;frames:number;from:PreparedFrame;to:PreparedFrame;easing:string;fromAnchorIndex:number;toAnchorIndex:number};
export type ActionFrameSchedule={fps:number;states:ActionFrameState[];transitions:ActionFrameTransition[]};
export type ActionEventCue={actionId:string;eventKind:string;atMs:number;cycle?:number;name:string};
type Cue={start:number;end:number;frame:number};
type MouthPatch={mouth:[number,number];width:number;opening:number;angle:number;skin:[number,number,number];lip:[number,number,number]};
export type Attachment={parent:string;track?:'face'|'mouth'|'left-hand'|'right-hand';x:number;y:number;scale:number;poses:({x:number;y:number}|null)[]};
export type Layer={id:string;kind:string;subjectId:string;start:number;end:number;speed:number;phase:number;loop:boolean;hold:boolean;frames:PreparedFrame[];z:number;index:number;count:number;zoom:number;scroll:number;travel:number;fit:'cover'|'subject'|'close-up'|'overlay';attach?:Attachment;actionSchedule?:ActionFrameSchedule;mouthCues?:Cue[];autoMouthFrames?:(MouthPatch|null)[];autoMouthExcluded?:[number,number][];autoMouthCues?:Cue[]};
// All image references, including poses visible only inside the action schedule.
export function sequenceLayerFrames(layer:Layer):PreparedFrame[]{
  const schedule=layer.actionSchedule;
  return [...new Set([...layer.frames,...(schedule?.states.map(s=>s.frame)??[]),
    ...(schedule?.transitions.flatMap(t=>[t.from,t.to])??[])])];
}
export function mapSequenceLayerFrames(layer:Layer,map:(frame:PreparedFrame)=>PreparedFrame):Layer{
  const memo=new Map<PreparedFrame,PreparedFrame>();
  const convert=(f:PreparedFrame)=>{const value=memo.get(f)??map(f);memo.set(f,value);return value;};
  return {...layer,frames:layer.frames.map(convert),...(layer.actionSchedule?{actionSchedule:{...layer.actionSchedule,
    states:layer.actionSchedule.states.map(s=>({...s,frame:convert(s.frame)})),
    transitions:layer.actionSchedule.transitions.map(t=>({...t,from:convert(t.from),to:convert(t.to)}))
  }}:{})};
}
export type Effect={motionOptions?:SubjectMotionOptions;renderVersion?:2;id?:string;presetId?:string;maskSrc?:string;maskSourceSrc?:string;maskVideoId?:string;maskFrames?:{src:string;at:number;sourceSrc?:string}[];start:number;end:number;kind:SubjectEffectKind|SubjectMotionKind|'fog'|'smoke'|'rain'|'snow'|'embers'|'wind'|'water'|'water-flow'|'clouds'|'fire'|'shadow'|'light';intensity:number;direction?:number;speed?:number};
export type SequenceShot={id:string;seconds:number;start:number;end:number;fps?:number;sourceOffset?:number;captionLook?:import('./caption-look.ts').CaptionLook;transition?:string;layers:Layer[];camera:{pan:number;tilt:number;zoom:number;shake:number;focus?:number;easing?:'smooth'|'linear'|'ease-in'|'ease-out'|'ease-in-out';start:number;end:number};effects:Effect[];actionEvents?:ActionEventCue[];actionWarnings?:{actionId:string;state:string;fps:number;detail:string}[]};
export type DisplayFrame={frame:PreparedFrame;alpha:number;index:number};
const easing=(name:string,p:number)=>{const x=Math.max(0,Math.min(1,p));if(name==='ease-in')return x*x;if(name==='ease-out')return 1-(1-x)*(1-x);if(name==='ease-in-out')return x<.5?2*x*x:1-((-2*x+2)**2)/2;return x;};
function baseFrameAt(layer:Layer,time:number):PreparedFrame|null{
  if(time<layer.start||time>=layer.end)return null;
  if(layer.mouthCues){const cue=layer.mouthCues.find(c=>time>=c.start&&time<c.end);return layer.frames[cue?.frame??0]??null;}
  let elapsed=(time-layer.start)*layer.speed+layer.phase;
  const total=layer.frames.reduce((t,f)=>t+f.duration,0);
  if(!total)return null;
  if(layer.loop)elapsed=((elapsed%total)+total)%total;
  if(elapsed>=total)return layer.hold?layer.frames.at(-1)!:null;
  for(const f of layer.frames){if(elapsed<f.duration)return f;elapsed-=f.duration;}
  return layer.frames.at(-1)??null;
}
export function sequenceFramesAt(layer:Layer,time:number,fps=layer.actionSchedule?.fps??30):DisplayFrame[]{
  if(!Number.isInteger(fps)||fps<=0)throw new Error('Invalid output frame rate.');
  const frameIndex=Math.floor(time*fps+1e-8),sampleTime=frameIndex/fps,schedule=layer.actionSchedule;
  const state=schedule?.states.filter(x=>frameIndex>=x.startFrame&&frameIndex<x.endFrame).sort((a,b)=>(b.priority??0)-(a.priority??0))[0];
  if(state){
    const transition=schedule?.transitions.find(x=>x.startFrame<=frameIndex&&frameIndex<x.startFrame+x.frames&&x.to.src===state.frame.src);
    if(transition){
      const amount=easing(transition.easing,(frameIndex-transition.startFrame+1)/transition.frames);
      if(amount<1)return [{frame:transition.from,alpha:1-amount,index:transition.fromAnchorIndex},{frame:transition.to,alpha:amount,index:transition.toAnchorIndex}].filter(x=>x.alpha>0);
    }
    return [{frame:state.frame,alpha:1,index:state.anchorIndex}];
  }
  const frame=baseFrameAt(layer,sampleTime);
  return frame?[{frame,alpha:1,index:layer.frames.indexOf(frame)}]:[];
}
export function sequenceFrame(layer:Layer,time:number):PreparedFrame|null{return sequenceFramesAt(layer,time)[0]?.frame??null;}
const limit=(x:number,min:number,max:number)=>Math.min(max,Math.max(min,x));
const wrap=(x:number,w:number)=>((x%w)+w)%w;
/** Rasterize a tracked three-pose mouth patch directly into the shared preview and export canvas. */
function drawMouthPatch(ctx:CanvasRenderingContext2D,patch:MouthPatch,cue:number,x:number,y:number,w:number,h:number){
  const width=w*patch.width;
  if(width<1)return;
  const radius=width*.78;
  const opening=Math.min(width*.75,h*patch.opening);
  const patchHeight=Math.max(width*.38,opening*.88);
  ctx.save();
  ctx.translate(x+w*patch.mouth[0],y+h*patch.mouth[1]);ctx.rotate(patch.angle);
  const rgb=patch.skin.join(','),fill=ctx.createRadialGradient(0,0,.64,0,0,1);
  fill.addColorStop(0,'rgba('+rgb+',1)');fill.addColorStop(1,'rgba('+rgb+',0)');
  ctx.save();ctx.scale(radius,patchHeight);ctx.fillStyle=fill;ctx.fillRect(-1,-1,2,2);ctx.restore();
  const mouthHalf=width*(cue===2?.27:.47),height=width*(cue===0?.046:cue===1?.19:.31);
  ctx.fillStyle='rgb('+patch.lip.map((c,i)=>Math.round(c*.66+(patch.skin[i]??0)*.12)).join(',')+')';
  ctx.beginPath();ctx.ellipse(0,0,mouthHalf,height,0,0,Math.PI*2);ctx.fill();
  if(cue!==0){
    ctx.fillStyle='rgba(37,14,18,.8)';ctx.beginPath();ctx.ellipse(0,height*.09,mouthHalf*.83,height*.71,0,0,Math.PI*2);ctx.fill();
  }
  ctx.restore();
}
function subjectFrameFor(image:CanvasImageSource,src:string,shot:SequenceShot,time:number,images:ReadonlyMap<string,CanvasImageSource>,w:number,h:number){
  const effect=shot.effects.find(e=>isSubjectMotion(e.kind)&&e.maskSourceSrc===src&&e.motionOptions&&e.maskSrc&&time>=e.start&&time<e.end);
  if(!effect||!isSubjectMotion(effect.kind)||!effect.motionOptions||!effect.maskSrc)return null;
  const mask=images.get(effect.maskSrc);if(!mask)return null;
  return subjectMotionFrame(image,mask,effect.kind,effect.motionOptions,time-effect.start,effect.end-effect.start,w,h);
}
export function drawSequence(ctx:CanvasRenderingContext2D,w:number,h:number,shot:SequenceShot,images:ReadonlyMap<string,CanvasImageSource>,time:number){
  // Phase A proof only: a moving circle. Task 4 replaces it with the real stage drawing.
  if((shot as {stage?:unknown}).stage){renderNodes(ctx,w,h,{x:0,y:0,zoom:h/10,background:'#b3c7c8'},[{kind:'oval',x:-5+10*time/shot.seconds,y:0,rx:1.5,ry:1.5,color:'#1a1723',z:0}]);return 0;}
  const localTime=time;
  time+=shot.sourceOffset??0;
  ctx.fillStyle='#101922';ctx.fillRect(0,0,w,h);
  const cam=shot.camera;
  const linear=limit((time-cam.start)/Math.max(.001,cam.end-cam.start),0,1),p=cam.easing&&cam.easing!=='smooth'?easing(cam.easing,linear):linear*linear*(3-2*linear);
  const scale=1+cam.zoom*p, jitter=Math.sin((time+shot.start)*19)*cam.shake*Math.sin(Math.PI*linear);
  const pan=(cam.pan*(p-.5)+jitter)*w, tilt=cam.tilt*(p-.5)*h;
  const maskPlacements=new Map<string,{x:number;y:number;width:number;height:number;crop:Crop}>();
  const placements=new Map<string,{x:number;y:number;width:number;height:number;index:number}>();
  for(const l of shot.layers){
    const displays=sequenceFramesAt(l,time,shot.fps??30);
    for(const display of displays){
    const f=display.frame,original=images.get(f.src);
    const image=original?subjectFrameFor(original,f.src,shot,time,images,f.crop.w,f.crop.h)??original:undefined;
    if(!image)continue;
    const g=f.crop;
    ctx.save();ctx.globalAlpha*=display.alpha;
    if(l.attach){
      const parent=placements.get(l.attach.parent);
      if(!parent){ctx.restore();continue;}
      const tracked=l.attach.poses[parent.index];
      if(l.attach.track&&!tracked){ctx.restore();continue;}
      const anchor=tracked??l.attach;
      const height=parent.height*l.attach.scale,width=height*g.width/g.height;
      ctx.drawImage(image,g.x,g.y,g.width,g.height,parent.x+parent.width*anchor.x-width/2,parent.y+parent.height*anchor.y-height/2,width,height);
    }else if(l.fit==='cover'){
      const size=Math.max(w/g.width,h/g.height)*Math.max(1.02,scale*1.12), iw=g.width*size,ih=g.height*size;
      const dx=limit(pan*(.25+l.z/100),-(iw-w)/2,(iw-w)/2);
      const dy=limit(tilt,-(ih-h)/2,(ih-h)/2);
      const x=(w-iw)/2-dx, y=(h-ih)/2-dy;
      if(!l.scroll)maskPlacements.set(f.src,{x,y,width:iw,height:ih,crop:g});
      if(cam.focus&&l.z<20){ctx.save();ctx.filter='blur('+cam.focus*p*h/720+'px)';}
      if(l.scroll){
        const scroll=(shot.start+time)*l.scroll*w,shift=-wrap(-x+scroll,iw);
        for(let k=shift;k<w;k+=iw)ctx.drawImage(image,g.x,g.y,g.width,g.height,k,y,iw+.5,ih);
      }else ctx.drawImage(image,g.x,g.y,g.width,g.height,x,y,iw,ih);
      if(cam.focus&&l.z<20)ctx.restore();
    }else{
      const length=Math.max(.001,l.end-l.start),progress=limit((time-l.start)/length,0,1);
      const height=Math.min(h*l.zoom*scale,w*.86*g.height/g.width);
      const width=height*g.width/g.height;
      const slot=(l.index+1)/(l.count+1);
      // Anchor the authored contact point in original image coordinates, not the crop center.
      const contactX=f.anchor?.contactX==null?.5:(f.anchor.contactX*g.w-g.x)/g.width;
      const contactY=f.anchor?.contactY==null?1:(f.anchor.contactY*g.h-g.y)/g.height;
      const x=w*(f.anchor?.x??slot)-width*contactX+(f.anchor?0:(progress-.5)*w*l.travel)-limit(pan,-w*.12,w*.12);
      const anchor=f.anchor?h*f.anchor.y-height*contactY:l.fit==='close-up'?h*.07:(l.fit==='overlay'?h*.70:h*.88)-height;
      const y=anchor-limit(tilt,-h*.07,h*.07);
      const index=display.index;
      placements.set(l.id,{x,y,width,height,index});
      maskPlacements.set(f.src,{x,y,width,height,crop:g});
      ctx.drawImage(image,g.x,g.y,g.width,g.height,x,y,width,height);
      const actionFrame=!l.frames.includes(f);
      const patch=actionFrame?null:l.autoMouthFrames?.[index],cue=l.autoMouthCues?.find(c=>c.start<=time&&time<c.end);
      if(patch&&cue&&!l.autoMouthExcluded?.some(([a,b])=>time>=a&&time<b))drawMouthPatch(ctx,patch,cue.frame,x,y,width,height);
    }
    ctx.restore();
    }
  }
  const effectsDrawn=drawVisualEffects(ctx,w,h,shot, time,images,maskPlacements,undefined,true);
  if(shot.transition==='Dip to black'){
    const length=Math.min(.22,shot.seconds/3);
    const mask=Math.max(1-localTime/length,1-(shot.seconds-localTime)/length,0);
    if(mask>0){ctx.fillStyle='rgba(0,0,0,'+mask+')';ctx.fillRect(0,0,w,h);}
  }
  return effectsDrawn;
}

/** Draw overlays on either a native shot or a decoded video frame. */
export function drawVisualEffects(ctx:CanvasRenderingContext2D,w:number,h:number,shot:SequenceShot,time:number,images:ReadonlyMap<string,CanvasImageSource>,placements?:ReadonlyMap<string,{x:number;y:number;width:number;height:number;crop:Crop}>,videoId?:string,layersRendered=false){
  let drawn=0;
  const ordered=layersRendered?shot.effects:[...shot.effects].sort((a,b)=>Number(isSubjectMotion(b.kind))-Number(isSubjectMotion(a.kind)));
  for(const e of ordered){
    if(e.intensity<=0)continue;
    if(videoId&&((e.maskSrc||e.maskFrames?.length)&&e.maskVideoId!==videoId))continue;
    if(placements&&e.maskVideoId)continue;
    if(time<e.start||time>=e.end)continue;
    const tracked=e.maskFrames?.filter(frame=>Number.isFinite(frame.at)).sort((a,b)=>a.at-b.at);
    const trackedFrame=tracked?.length?tracked.reduce((prior,frame)=>frame.at<=time?frame:prior,tracked[0]):undefined;
    const maskSource=trackedFrame?.src??e.maskSrc;
    const mask=maskSource?images.get(maskSource):undefined;
    if(maskSource&&!mask)continue;
    if(isSubjectMotion(e.kind)){
      if(layersRendered||videoId||!mask||!e.motionOptions||!e.maskSourceSrc)continue;
      const placement=placements?.get(e.maskSourceSrc),image=images.get(e.maskSourceSrc);
      if(!placement||!image)continue;
      const g=placement.crop,frame=subjectMotionFrame(image,mask,e.kind,e.motionOptions,time-e.start,e.end-e.start,g.w,g.h);
      ctx.drawImage(frame,g.x,g.y,g.width,g.height,placement.x,placement.y,placement.width,placement.height);
      drawn++;continue;
    }
    if(isSubjectRenderKind(e.kind)){
      // Subject effects never fall back to a full-frame overlay.
      if(!mask)continue;
      const source=trackedFrame?.sourceSrc??e.maskSourceSrc;
      const placement=source?placements?.get(source):undefined;
      if(placements&&source&&!placement)continue;
      drawSubjectEffect(ctx,w,h,e.kind,e.intensity,(shot.start+time)*(e.speed??1),mask,placement);
      drawn++;continue;
    }
    let effectCtx=ctx,maskCanvas:HTMLCanvasElement|null=null;
    if(mask){maskCanvas=document.createElement('canvas');maskCanvas.width=w;maskCanvas.height=h;effectCtx=maskCanvas.getContext('2d')!;}
    const elapsed=(shot.start+time)*(e.speed??1),angle=(e.direction??0)*Math.PI/180;
    const source=trackedFrame?.sourceSrc??e.maskSourceSrc;
    const placement=source?placements?.get(source):undefined;
    if(placements&&source&&!placement&&mask)continue;
    const bounds=mask&&e.renderVersion===2?maskEffectBounds(mask,w,h,placement):undefined;
    if(bounds===null)continue;
    effectCtx.save();
    // Render reusable overlays within the selected subject's bounds before masking.
    if(bounds){effectCtx.translate(bounds.x,bounds.y);effectCtx.scale(bounds.width/w,bounds.height/h);}
    if(e.kind==='smoke'){
      // Three overlapping, rising billows. Soft dark edges and pale centers keep
      // the wisps visible against both light and dark artwork.
      for(let plume=0;plume<3;plume++)for(let i=0;i<8;i++){
        const p=wrap(i/8+elapsed*.065+plume*.19,1);
        const fade=Math.sin(Math.PI*p),r=w*(.045+.115*p);
        const x=w*(.16+plume*.34)+Math.cos(angle)*w*.13*p+Math.sin(p*9+plume*2)*w*.035;
        const y=h*(.96-.82*p)+Math.sin(angle)*h*.12*p;
        effectCtx.save();effectCtx.translate(x,y);effectCtx.scale(1,.48);
        const edge=effectCtx.createRadialGradient(0,0,0,0,0,r);
        edge.addColorStop(0,'rgba(72,80,91,'+(.48*e.intensity*fade)+')');
        edge.addColorStop(1,'rgba(72,80,91,0)');
        effectCtx.fillStyle=edge;effectCtx.fillRect(-r,-r,2*r,2*r);
        const core=effectCtx.createRadialGradient(-r*.12,-r*.12,0,0,0,r*.78);
        core.addColorStop(0,'rgba(206,214,220,'+(.68*e.intensity*fade)+')');
        core.addColorStop(1,'rgba(206,214,220,0)');
        effectCtx.fillStyle=core;effectCtx.fillRect(-r,-r,2*r,2*r);effectCtx.restore();
      }
    }else if(e.kind==='fog'){
      for(let i=0;i<8;i++){
        const x=wrap(i*w*.33+elapsed*w*.025,w*1.8)-w*.4,y=h*(.51+i%4*.095),r=w*.24;
        effectCtx.save();effectCtx.translate(x,y);effectCtx.scale(1,.16);
        const g=effectCtx.createRadialGradient(0,0,1,0,0,r);
        g.addColorStop(0,'rgba(153,183,197,'+((e.renderVersion===2?.34:.18)*e.intensity)+')');g.addColorStop(1,'rgba(153,183,197,0)');
        effectCtx.fillStyle=g;effectCtx.fillRect(-r,-r,r*2,r*2);effectCtx.restore();
      }
    }else if(e.kind==='water-flow'){
      effectCtx.strokeStyle='#a4c9d1';effectCtx.lineWidth=Math.max(1,w*(e.renderVersion===2?.0035:.002));effectCtx.globalAlpha=Math.min(e.renderVersion===2?.65:.32,e.intensity*(e.renderVersion===2?.50:.24));
      effectCtx.translate(w*.5,h*.74);effectCtx.rotate(angle);
      for(let i=0;i<24;i++){
        const x=wrap(i*w*.17-elapsed*w*.045,w)-w*.5,y=(i%7-3)*h*.055;
        const length=w*(.035+(i%4)*.012);
        effectCtx.beginPath();effectCtx.moveTo(x,y);effectCtx.lineTo(x+length,y);effectCtx.stroke();
      }
    }else if(e.kind==='water'){
      effectCtx.strokeStyle='#a4c9d1';effectCtx.lineWidth=Math.max(1,w*(e.renderVersion===2?.003:.0018));effectCtx.globalAlpha=Math.min(e.renderVersion===2?.65:.30,e.intensity*(e.renderVersion===2?.48:.20));
      for(let i=0;i<12;i++){
        const x=wrap(i*w*.283+elapsed*w*.013,w),y=h*(.69+i%6*.043),r=w*(.024+.014*Math.sin(i+elapsed*2));
        effectCtx.beginPath();effectCtx.ellipse(x,y,r,r*.09,0,Math.PI,Math.PI*2);effectCtx.stroke();
      }
    }else if(['fire','shadow','light'].includes(e.kind)){
      const dark=e.kind==='shadow',warm=e.kind==='fire',v2=e.renderVersion===2;
      const x=w*(v2?.5+.24*Math.sin(elapsed*.7):warm?.60:.50),y=h*(v2?.46+.12*Math.cos(elapsed*.7):warm?.73:.44),r=w*(warm?(v2?.38:.22):.51);
      const pulse=(warm?.21+.06*Math.sin(elapsed*16)+.026*Math.sin(elapsed*9):.14+.04*Math.sin(elapsed*3))*(v2?1.9:1);
      const g=effectCtx.createRadialGradient(x,y,0,x,y,r),tint=dark?'0,0,0':warm?'253,139,56':'214,231,240';
      g.addColorStop(0,'rgba('+tint+','+Math.min(.6,pulse*e.intensity)+')');g.addColorStop(1,'rgba('+tint+',0)');
      effectCtx.globalCompositeOperation=dark?'source-over':'screen';effectCtx.fillStyle=g;effectCtx.fillRect(0,0,w,h);
    }else if(e.kind==='clouds'){
      effectCtx.globalAlpha=Math.min(e.renderVersion===2?.65:.34,e.intensity*(e.renderVersion===2?.52:.23));
      for(let i=0;i<7;i++){
        const x=wrap(i*w*.39+Math.cos(angle)*elapsed*w*.018,w*1.6)-w*.3,y=wrap(h*(.12+(i%3)*.12)+Math.sin(angle)*elapsed*w*.018,h),r=w*(.19+(i%2)*.07);
        const g=effectCtx.createRadialGradient(x,y,1,x,y,r);
        g.addColorStop(0,'rgba(218,226,235,.58)');g.addColorStop(1,'rgba(218,226,235,0)');
        effectCtx.fillStyle=g;effectCtx.fillRect(x-r,y-r*.34,r*2,r*.68);
      }
    }else{
      const rain=e.kind==='rain',wind=e.kind==='wind',ember=e.kind==='embers';
      if(wind){effectCtx.translate(w*.5,h*.5);effectCtx.rotate(angle);effectCtx.translate(-w*.5,-h*.5);}
      effectCtx.strokeStyle=rain?'#b1c7d7':'#d6e6ed';effectCtx.fillStyle=ember?'#ff9b43':'#e9effb';effectCtx.globalAlpha=(e.renderVersion===2?.8:.43)*e.intensity;
      if(rain&&e.renderVersion===2)effectCtx.lineWidth=Math.max(1,w*.0025);
      const quantity=rain?160:wind?40:65;
      for(let i=0;i<quantity;i++){
        const x=wrap(i*163.287+elapsed*(wind?w*.17:-w*.021)+Math.sin(i+elapsed*1.4)*w*.015,w);
        const y=wrap(i*137.315+elapsed*(rain?h*.84:ember?-h*.12:wind?h*.01:h*.07),h);
        if(rain||wind){effectCtx.beginPath();effectCtx.moveTo(x,y);effectCtx.lineTo(x+(wind?w*.025:-w*.008),y+(rain?h*.029:h*.006));effectCtx.stroke();}
        else{effectCtx.beginPath();effectCtx.arc(x,y,Math.max(1,w*(.0008+(i%5)*.00024)),0,Math.PI*2);effectCtx.fill();}
      }
    }
    effectCtx.restore();
    if(mask&&maskCanvas){
      effectCtx.globalCompositeOperation='destination-in';
      if(placement){const g=placement.crop;effectCtx.drawImage(mask,g.x,g.y,g.width,g.height,placement.x,placement.y,placement.width,placement.height);}
      else effectCtx.drawImage(mask,0,0,w,h);
      ctx.drawImage(maskCanvas,0,0);
    }
    drawn++;
  }
  return drawn;
}

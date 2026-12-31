import {drawSequence} from '../../shared/sequence-frame.ts';
import {buildStage,isPainted} from '../../shared/stick/build.mjs';
import {paintNodes} from '../../shared/stick/paint.mjs';
import {phase} from '../../shared/stick/inserts.mjs';
import {worldOf} from '../../shared/stick3d/looks.mjs';
import type {StickData} from '../../shared/stick/draw.ts';
import {faceBox,facesOnScreen} from '../../shared/stick/faces.mjs';
import {framedView} from '../../shared/stick/view.mjs';
import {cutOff,frameOf,viewOf} from '../../shared/stick/views.mjs';
import {sayProblems} from '../../shared/stick/seating.mjs';
import {HIDDEN,blockersOf,coveredBodies,mattersOf,withoutGlow} from '../../shared/stick/compose.mjs';
import {captionLookAt,drawCaptionAt,resolveCaptionLook} from '../../shared/caption-look.ts';
import {quickPart,type TimedCue} from '../../shared/caption-words.ts';
import type {Finding} from '../../shared/shot-check.ts';
import type {VideoFinding} from '../../shared/video-check.ts';
import type {Preview} from './production-types.ts';

export type DrawnShot=Preview['shots'][number]&{sceneId?:string;stick?:StickData};
type Stage={actors?:{id:string;view?:string}[];actions?:{subject?:string;with?:string;kind:string;start?:number;duration?:number}[];objects?:unknown[];props?:{motion?:string}[];inserts?:{start:number;duration:number}[];effect?:string;focus?:string;crowd?:{count:number}|null};

/** Moments looked at in each shot: after its opening transition, and spread over the rest. */
export const moments=(seconds:number)=>[.2,.45,.7,.92].map(p=>Math.max(Math.min(.7,seconds*.45),seconds*p));
const surface=(w:number,h:number)=>{const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;return canvas.getContext('2d',{willReadFrequently:true})!;};
const clamp=(n:number,hi:number)=>Math.max(0,Math.min(hi,Math.round(n)));

/** Average brightness and how much it varies, from 0 to 255. */
export function brightness(ctx:CanvasRenderingContext2D,w:number,h:number){
  const {data}=ctx.getImageData(0,0,w,h);let sum=0,square=0,n=0;
  for(let i=0;i<data.length;i+=16){const v=.2126*data[i]!+.7152*data[i+1]!+.0722*data[i+2]!;sum+=v;square+=v*v;n++;}
  const mean=sum/n;return {mean,spread:Math.sqrt(Math.max(0,square/n-mean*mean))};
}
/** Two people drawn in the same spot for most of a shot. Whoever touches, rides or lies down is close on purpose. */
export function inEachOther(shot:DrawnShot,nameOf:(id:string)=>string):string|null{
  const stick=shot.stick,stage=stick?.stage as Stage|undefined;if(!stick||(stage?.actors?.length??0)<2)return null;
  // Matched to a reference, people stand on places of that picture, not where the flat stage puts them.
  if(viewOf(stick.stage,stick.designs)){
    const apart=moments(shot.seconds).filter(t=>{const all=facesOnScreen(stick,shot.seconds,t,900,1600);return !all.some((a,i)=>all.slice(i+1).some(b=>Math.abs(a.cx-b.cx)<Math.min(a.rx,b.rx)&&Math.abs(a.cy-b.cy)<Math.min(a.ry,b.ry)*.6));}).length;
    return apart?null:'Two people stand in the same spot of the reference view.';
  }
  const times=moments(shot.seconds),close=new Map<string,number>();
  const touching=(id:string,t:number)=>(stage!.actions??[]).some(a=>['hug','holdhands','give','push'].includes(a.kind)&&[a.subject,a.with].includes(id)&&t>=(a.start??0)-1&&t<=(a.start??0)+(a.duration??0)+1);
  for(const t of times){
    const people=buildStage(stick.stage,stick.designs,stick.style,t,shot.seconds,stick.speech,16,9,true).figures.filter(f=>!f.wide&&!f.actor.riding&&!f.actor.head&&!touching(f.id,t));
    people.forEach((a,i)=>people.slice(i+1).forEach(b=>{
      const size=(Number(a.actor.scale??1)+Number(b.actor.scale??1))/2;
      if(Math.abs(a.x-b.x)<size&&Math.abs(Number(a.actor.y??0)-Number(b.actor.y??0))<1)close.set(a.id+'|'+b.id,(close.get(a.id+'|'+b.id)??0)+1);
    }));
  }
  const worst=[...close].find(([,n])=>n>=times.length-1);if(!worst)return null;
  const [a,b]=worst[0].split('|');return `${nameOf(a!)} and ${nameOf(b!)} are drawn inside each other.`;
}
/** What of one shot can be seen: too dark or blank, the main face out of the picture, faces covered. Reads the same drawing the preview and the export use. */
export function pictureFindings(shot:DrawnShot,format:string,nameOf:(id:string)=>string):{findings:Omit<Finding,'sceneId'>[];facts:object[];faces:boolean;main?:string;/** How much of the time the main face is fully in the picture, from 0 to 1. */seen:number;/** The largest part of a face that something hides. */hidden:number}{
  const [w,h]=format==='9:16'?[270,480]:format==='1:1'?[360,360]:[480,270],out:Omit<Finding,'sceneId'>[]=[],facts:object[]=[];
  const add=(line:Finding['line'],text:string,tab:Finding['tab']='Motion & Animation',minor=false)=>out.push({line,text,tab,shotId:shot.id,...(minor?{minor}:{})});
  const full=surface(w,h),stick=shot.stick,stage=stick?.stage as Stage|undefined,flat=!!stick&&(!stick.town&&!!viewOf(stick.stage,stick.designs)||!worldOf(stick.world3d));
  const speakers=(stick?.speech??[]) as {speakerId?:string}[];
  const actors=stage?.actors??[],main=actors.find(a=>a.id===stage?.focus)??actors.find(a=>speakers.some(s=>s.speakerId===a.id))??actors[0];
  let dark=0,blank=0,looked=0,seen=0,most=0;const hidden=new Map<string,number>(),words=new Map<string,number>(),visible=new Map<string,number>();
  // The opening, the middle and the end, and while each line is spoken.
  const said=(stick?.speech??[]) as {speakerId?:string;start:number;duration:number}[],talking=(id:string,t:number)=>said.some(s=>s.speakerId===id&&t>=s.start&&t<=s.start+s.duration),talks=new Map<string,[number,number]>(),blocked=new Map<string,string>(),goods=new Map<string,number>(),bodies=new Map<string,number[]>(),standing=new Map<string,string>();
  const times=[...new Set([Math.min(.7,shot.seconds*.45),...moments(shot.seconds),...said.filter(s=>actors.some(a=>a.id===s.speakerId)).slice(0,4).map(s=>Math.min(shot.seconds-.05,s.start+s.duration/2))])].sort((a,b)=>a-b);
  for(const t of times){
    drawSequence(full,w,h,shot as never,new Map(),t);
    const {mean,spread}=brightness(full,w,h);facts.push({t,mean,spread});
    if(spread<5)blank++;else if(mean<26)dark++;
    // A card laid over the picture hides the people on purpose.
    if(!flat||!main||(stage?.inserts??[]).some(o=>phase(o as never,t)>0))continue;
    looked++;
    const built=buildStage(stick!.stage,stick!.designs,stick!.style,t,shot.seconds,stick!.speech,w,h,false,true),/* A shot in its reference view is checked in the framing it shows, not in the whole place. */view=framedView(built.things?buildStage(stick!.stage,stick!.designs,stick!.style,t,shot.seconds,stick!.speech,w,h,false,'faces').view:built.view,shot.camera,t,w,h),rich=isPainted(stick!.style);
    const by=built.things?blockersOf(built):null;let all:CanvasRenderingContext2D|null=null,captions:CanvasRenderingContext2D|null=null;
    let shown=false;
    for(const face of built.faces){
      const {cx,cy,rx,ry}=faceBox(face,view,w,h);
      const inside=cx-rx>=-2&&cx+rx<=w+2&&cy-ry>=-2&&cy+ry<=h+2;
      /* A close shot in its reference view cuts to whoever speaks, so their face is what it is about just then. */if(inside&&!shown&&(face.id===main.id||built.things&&talking(face.id,t))){shown=true;seen++;}
      if(!inside||face.back||actors.find(a=>a.id===face.id)?.view==='back')continue;
      visible.set(face.id,(visible.get(face.id)??0)+1);
      const x=clamp(cx-rx,w-1),y=clamp(cy-ry,h-1),bw=Math.max(1,clamp(cx+rx,w)-x),bh=Math.max(1,clamp(cy+ry,h)-y);
      if(!all){all=surface(w,h);paintNodes(all,w,h,{...view,background:undefined},withoutGlow(built.nodes),rich);}
      const alone=surface(w,h);paintNodes(alone,w,h,{...view,background:undefined},face.nodes(),rich);
      const a=all.getImageData(x,y,bw,bh).data,b=alone.getImageData(x,y,bw,bh).data;let own=0,changed=0;
      for(let i=0;i<b.length;i+=4){if(b[i+3]!<220)continue;
        // In the corners around a face are long hair, and the shoulders of somebody in bed; those may be covered.
        if(((x+i/4%bw-cx)/rx)**2+((y+Math.floor(i/4/bw)-cy)/ry)**2>.8)continue;own++;if(Math.abs(a[i]!-b[i]!)+Math.abs(a[i+1]!-b[i+1]!)+Math.abs(a[i+2]!-b[i+2]!)>60)changed++;}
      const share=own?changed/own:0;most=Math.max(most,share);if(share>HIDDEN.face){hidden.set(face.id,(hidden.get(face.id)??0)+1);if(by?.has(face.id))blocked.set(face.id,by.get(face.id)!);}
      if(talking(face.id,t)){const [n,all]=talks.get(face.id)??[0,0];talks.set(face.id,[n+(share>HIDDEN.face?1:0),all+1]);}
      if(!captions){captions=surface(w,h);drawCaptionAt(captions,w,h,shot.cues as TimedCue[],t,captionLookAt(shot.captionLook??resolveCaptionLook([]),shot as never,t));}
      const c=captions.getImageData(x,y,bw,bh).data;let ink=0;for(let i=3;i<c.length;i+=4)if(c[i]!>60)ink++;
      const text=ink/(c.length/4);if(text>.15)words.set(face.id,(words.get(face.id)??0)+1);
      facts.push({t,face:nameOf(face.id),share:+share.toFixed(2),text:+text.toFixed(2)});
    }
    for(const {id,share,by} of built.things?coveredBodies(built,stage as never,{x:view.x,y:view.y,w:w/view.zoom,h:h/view.zoom}):[]){facts.push({t,body:nameOf(id),share:+share.toFixed(2)});bodies.set(id,[...(bodies.get(id)??[]),share]);if(share>HIDDEN.body)standing.set(id,by?.name??(by?nameOf(by.id):'Something'));}
    // The food they share and the things they use have to be seen as well.
    for(const thing of built.things?mattersOf(built,stage as never):[]){
      const [x1,y1,x2,y2]=thing.box,at=(u:number,v:number)=>[w/2+(u-view.x)*view.zoom,h/2-(v-view.y)*view.zoom],[a,b]=at(x1!,y2!),[c,d]=at(x2!,y1!),x=clamp(a!,w-1),y=clamp(b!,h-1),bw=Math.max(1,clamp(c!,w)-x),bh=Math.max(1,clamp(d!,h)-y);
      if(!all){all=surface(w,h);paintNodes(all,w,h,{...view,background:undefined},withoutGlow(built.nodes),rich);}
      const alone=surface(w,h);paintNodes(alone,w,h,{...view,background:undefined},thing.nodes(),rich);
      const p=all.getImageData(x,y,bw,bh).data,q=alone.getImageData(x,y,bw,bh).data;let own=0,changed=0;
      for(let i=0;i<q.length;i+=4){if(q[i+3]!<220)continue;own++;if(Math.abs(p[i]!-q[i]!)+Math.abs(p[i+1]!-q[i+1]!)+Math.abs(p[i+2]!-q[i+2]!)>60)changed++;}
      const share=own?changed/own:0;facts.push({t,thing:thing.name,share:+share.toFixed(2)});
      if(share>HIDDEN.meal){goods.set(thing.name,(goods.get(thing.name)??0)+1);if(by?.has(thing.id))blocked.set(thing.name,by.get(thing.id)!);}
    }
  }
  if(blank>=times.length/2)add('visible','The picture is blank for much of the shot.');else if(dark>=times.length/2)add('visible','The picture is too dark to see.');
  if(looked&&!seen)add('framed',`${nameOf(main!.id)}’s face is never fully in the picture.`);
  // Passing in front of someone for a moment is fine; staying there is not.
  for(const [id,n] of hidden){
    const [bad,spoken]=talks.get(id)??[0,0],speaks=bad>0&&bad>=spoken/2;
    if(speaks||n>=2&&n>=visible.get(id)!/2)add('covered',blocked.has(id)?`${nameOf(blocked.get(id)!)} hides ${nameOf(id)}’s face${speaks?' while they speak':''}.`:`${nameOf(id)}’s face is behind something${speaks?' while they speak':''}.`,undefined,!speaks&&id!==main?.id);
  }
  for(const [id,shares] of bodies)if(!out.some(f=>f.line==='covered'&&f.text.includes(nameOf(id)))&&shares.filter(s=>s>HIDDEN.body).length>=Math.max(2,shares.length/2))add('covered',`“${standing.get(id)}” stands in front of ${nameOf(id)}.`,undefined,id!==main?.id&&!said.some(s=>s.speakerId===id));
  for(const [name,n] of goods)if(n>=2&&n>=looked/2)add('covered',`${blocked.has(name)?nameOf(blocked.get(name)!)+' hides':'Something hides'} “${name}”.`);
  for(const [id,n] of words)if(n>=2&&n>=visible.get(id)!/2)add('covered',`Captions cover ${nameOf(id)}’s face.`,'Captions',id!==main?.id&&!said.some(s=>s.speakerId===id));
  return {findings:out,facts,faces:flat,main:main?.id,seen:looked?seen/looked:0,hidden:most};
}
/** Who speaks without being in the picture, and people too small to follow. A scene may open on a wide view. */
export function framingFindings(shot:DrawnShot,format:string,nameOf:(id:string)=>string,opens:boolean):VideoFinding[]{
  const stick=shot.stick,stage=stick?.stage as Stage|undefined,out:VideoFinding[]=[];if(!stick||!stage)return out;
  const view=viewOf(stick.stage,stick.designs),matched=!!view,shape=format==='9:16'?9/16:format==='1:1'?1:16/9;
  if(view){const lost=cutOff(view,frameOf(view,shape,stick.stage.matchView as object));if(lost.length)out.push({line:'place',shotId:shot.id,text:`The framing leaves out part of the reference: ${lost.join(', ')}.`,minor:true});
    // Who hides whom is measured in the drawn picture instead.
    for(const text of sayProblems(buildStage(stick.stage,stick.designs,stick.style,shot.seconds/2,shot.seconds,stick.speech,900,1600,false,'problems').filter(q=>q.kind!=='hides'),nameOf))out.push({line:'action',shotId:shot.id,text});}
  if(!stage.actors?.length)return out;
  const [w,h]=format==='9:16'?[270,480]:format==='1:1'?[360,360]:[480,270],faces=(t:number)=>facesOnScreen(stick,shot.seconds,t,w,h,shot.camera),card=(t:number)=>(stage.inserts??[]).some(o=>phase(o as never,t)>0);
  const heard=new Map<string,[number,number]>();
  for(const line of (stick.speech??[]) as {speakerId?:string;start:number;duration:number}[]){
    if(line.duration<.8||!stage.actors.some(a=>a.id===line.speakerId))continue;
    for(const p of [.2,.5,.8]){
      const t=line.start+line.duration*p;if(card(t))continue;
      const face=faces(t).find(f=>f.id===line.speakerId),count=heard.get(line.speakerId!)??[0,0];count[1]++;
      if(face&&face.cx>=0&&face.cx<=w&&face.cy>=0&&face.cy<=h)count[0]++;heard.set(line.speakerId!,count);
    }
  }
  for(const [id,[seen,looked]] of heard)if(seen<looked/2)out.push({line:'people',shotId:shot.id,text:`${nameOf(id)} speaks, but is not in view.`,...(matched?{}:{fix:{do:'frame' as const,focus:id}})});
  const times=moments(shot.seconds).filter(t=>!card(t)),main=stage.focus&&stage.actors.some(a=>a.id===stage.focus)?stage.focus:[...heard.keys()][0]??stage.actors[0]!.id;
  if(!opens&&!matched&&!out.length&&times.length&&times.every(t=>Math.max(...faces(t).map(f=>f.ry*2/h))<.055))out.push({line:'size',shotId:shot.id,text:'The people look very small.',fix:{do:'frame',focus:main}});
  return out;
}
/** True when nobody and nothing does anything: only the camera drifts. */
export function nothingHappens(shot:DrawnShot,talks=false){
  const stage=shot.stick?.stage as Stage|undefined;if(!stage||talks)return false;
  const on=new Set((stage.actors??[]).map(a=>a.id)),speech=(shot.stick!.speech??[]) as {speakerId?:string}[];
  return !(stage.actions??[]).length&&!(stage.objects??[]).length&&!(stage.inserts??[]).length&&!(stage.props??[]).some(p=>p.motion&&p.motion!=='none')
    &&!speech.some(s=>on.has(s.speakerId??''))&&!(stage.crowd&&stage.crowd.count>0)&&['none',undefined,''].includes(stage.effect);
}
/** Captions people cannot keep up with: more than 25 letters a second, or a group of words gone in a blink. */
export function hurriedCaption(shot:DrawnShot):string|null{
  const look=shot.captionLook??resolveCaptionLook([]);if(look.enabled===false)return null;
  for(const cue of shot.cues as TimedCue[]){
    const quick=quickPart(cue,look.mode);
    if(quick)return `“${quick.text.slice(0,40)}” shows for only ${Math.max(0,quick.end-quick.start).toFixed(1)} s.`;
  }
  return null;
}
/** How loud a recording is while someone speaks, and how much of it is cut off at full volume. */
export function voiceLevel(channel:Float32Array,rate:number){
  const size=Math.round(rate*.05),loud:number[]=[];let peak=0,flat=0,run=0;
  for(let i=0;i<channel.length;i+=size){
    let sum=0;const end=Math.min(channel.length,i+size);
    for(let k=i;k<end;k++){const v=Math.abs(channel[k]!);sum+=v*v;if(v>peak)peak=v;if(v>=.999)run++;else{if(run>=4)flat+=run;run=0;}}
    loud.push(Math.sqrt(sum/(end-i)));
  }
  // The louder half is the speech; the rest is breath and silence.
  loud.sort((a,b)=>b-a);const speech=loud.slice(0,Math.max(1,Math.ceil(loud.length/2))),rms=Math.sqrt(speech.reduce((n,v)=>n+v*v,0)/speech.length);
  return {db:20*Math.log10(Math.max(1e-6,rms)),peak,clipped:flat/Math.max(1,channel.length)};
}

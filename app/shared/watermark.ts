/** A faint word drawn into the video at a different place in each scene, away from the edges, faces, captions and papers. The preview and the export both use this file. */
import {facesOnScreen} from './stick/faces.mjs';
import {resolveInserts} from './stick/props.mjs';
import {placement,type Insert} from './stick/inserts.mjs';
import {captionFont,resolveCaptionLook,type CaptionLook} from './caption-look.ts';
import type {StickData} from './stick/draw.ts';
import type {SequenceShot} from './sequence-frame.ts';

export type Watermark={on:boolean;text:string;/** Changes when the places are shuffled. */shuffle:number};
/** What an export carries; without it there is no watermark. */
export type ExportMark={text:string;shuffle:number};
/** Parts of the picture's width and height; x and y are the middle of the word. */
export type Place={x:number;y:number;width:number;size:number};
export type MarkShot={title:string;sceneId?:string;teaser?:boolean;/** The part of the shot that plays. */from:number;to:number;seconds:number;stick?:StickData|null;cues:{text:string}[];captionLook?:CaptionLook;camera?:SequenceShot['camera']};

export const WATERMARK_MAX=24;
export const defaultWatermark:Watermark={on:true,text:'WANDER',shuffle:0};
export const exportMark=(mark:Watermark):ExportMark|undefined=>mark.on&&mark.text.trim()?{text:mark.text.trim(),shuffle:mark.shuffle}:undefined;
/** Why a text cannot be used, or nothing when it can. */
export function watermarkProblem(text:string):string|null{
  if([...text].length>WATERMARK_MAX)return `Use up to ${WATERMARK_MAX} characters for the watermark.`;
  return /[\p{Cc}\p{Cf}\p{Co}\p{Cs}\p{Zl}\p{Zp}\p{Regional_Indicator}]|(?![©®™])\p{Extended_Pictographic}/u.test(text)?'Use letters, numbers and simple signs for the watermark, without emoji or line breaks.':null;
}

const frames:Record<string,[number,number]>={'16:9':[1920,1080],'9:16':[1080,1920],'1:1':[1080,1080]};
const MARGIN=.12,GRID=9,APART=.3,STEP=.2,FAMILY='Arial, "Helvetica Neue", "Segoe UI", sans-serif';
type Rect={l:number;t:number;r:number;b:number};
// There is no canvas on the server, so the width is a generous estimate; drawing never goes past it.
const widthOf=(text:string)=>[...text].reduce((n,c)=>n+(/[MWmw@%]/.test(c)?.98:/[\p{Lu}\p{N}&]/u.test(c)?.78:/[\s.,:;'!|ilj]/.test(c)?.36:.64),0);
function random(seed:string){
  let n=2166136261;for(const c of seed)n=Math.imul(n^c.codePointAt(0)!,16777619);
  return()=>{n=n+0x6D2B79F5|0;let v=Math.imul(n^n>>>15,1|n);v=v+Math.imul(v^v>>>7,61|v)^v;return((v^v>>>14)>>>0)/4294967296;};
}

/** Everything in one shot that the word must stay off. */
function* blocked(shot:MarkShot,w:number,h:number):Generator<Rect>{
  const {stick,seconds}=shot,inserts=stick?.stage.inserts as Insert[]|undefined;if(!stick)return;
  const look=shot.captionLook??resolveCaptionLook([]);
  if(shot.cues.some(c=>c.text.trim())&&look.enabled!==false)for(const l of inserts?.length?[look,{...look,position:'bottom' as const}]:[look]){
    const {font,y,maxWidth}=captionFont(l,w,h);yield {l:(w-maxWidth)/2,r:(w+maxWidth)/2,t:y-font,b:y+font};
  }
  for(const o of inserts?.length?resolveInserts(inserts,stick.designs.models) as Insert[]:[]){
    if(o.start>=shot.to||o.start+o.duration<=shot.from)continue;
    const {x,y,s,cw,ch}=placement(o,w,h);yield {l:x,t:y,r:x+cw*s,b:y+ch*s};
  }
  const faces=function*(data:StickData,length:number,t:number,camera?:SequenceShot['camera']){
    // Hair, hats and small movements between two looks fit in the space around the face.
    for(const f of facesOnScreen(data,length,t,w,h,camera))yield {l:f.cx-f.rx*1.8,r:f.cx+f.rx*1.8,t:f.cy-f.ry*2,b:f.cy+f.ry*1.6};
  };
  // While a transition runs, the end of the shot before is still partly visible.
  if(stick.stage.transition&&stick.stage.transition!=='Cut'&&stick.previous&&shot.from===0)yield* faces(stick.previous,stick.previous.seconds,Math.max(0,stick.previous.seconds-1/30));
  for(let t=shot.from;t<shot.to;t+=STEP)yield* faces(stick,seconds,t,shot.camera);
  yield* faces(stick,seconds,Math.max(shot.from,shot.to-1/60),shot.camera);
}

/**
 * One place per scene, held through its shots, picked at random but always the same for the same seed. When a scene has no
 * place that is clear all the way, each shot gets its own; a shot with none gets null.
 */
export async function watermarkPlaces(shots:MarkShot[],mark:ExportMark,format:string,seed:string,pause:()=>Promise<unknown>=()=>new Promise(done=>setTimeout(done))):Promise<(Place|null)[]>{
  const [w,h]=frames[format]??frames['16:9']!,wide=widthOf(mark.text),font=Math.min(Math.min(w,h)*.048,w*(1-2*MARGIN)/wide),bw=wide*font,bh=font*1.1;
  const out:(Place|null)[]=[],placeOf=(at:[number,number]|null):Place|null=>at&&{x:at[0]/w,y:at[1]/h,width:bw/w,size:font/h};
  const far=(a:[number,number],b:[number,number]|null)=>b?Math.hypot((a[0]-b[0])/w,(a[1]-b[1])/h):1;
  let before:[number,number]|null=null,worked=Date.now();
  for(let i=0;i<shots.length;){
    const first=shots[i]!;let end=i+1;while(end<shots.length&&shots[end]!.sceneId===first.sceneId&&!!shots[end]!.teaser===!!first.teaser)end++;
    const next=random([seed,first.teaser?'teaser':first.sceneId??i,mark.shuffle].join('|'));
    const spots:[number,number][]=Array.from({length:GRID*GRID},(_,n)=>[w*MARGIN+bw/2+(w*(1-2*MARGIN)-bw)*(n%GRID)/(GRID-1),h*MARGIN+bh/2+(h*(1-2*MARGIN)-bh)*Math.floor(n/GRID)/(GRID-1)]);
    for(let n=spots.length-1;n>0;n--){const k=Math.floor(next()*(n+1));[spots[n],spots[k]]=[spots[k]!,spots[n]!];}
    const clear:Set<number>[]=[];
    for(const shot of shots.slice(i,end)){
      const left=new Set(shot.stick?spots.keys():[]);
      for(const r of blocked(shot,w,h)){
        for(const n of left){const [x,y]=spots[n]!;if(x-bw/2<r.r&&x+bw/2>r.l&&y-bh/2<r.b&&y+bh/2>r.t)left.delete(n);}
        if(!left.size)break;
        if(Date.now()-worked>25){await pause();worked=Date.now();}
      }
      clear.push(left);
    }
    const pick=(open:number[],from:[number,number]|null)=>{const list=open.map(n=>spots[n]!);return list.find(p=>far(p,from)>=APART)??list.sort((a,b)=>far(b,from)-far(a,from))[0]??null;};
    const drawn=clear.filter((_,n)=>shots[i+n]!.stick),shared=[...spots.keys()].filter(n=>drawn.length&&drawn.every(c=>c.has(n)));
    if(shared.length){before=pick(shared,before);for(let n=i;n<end;n++)out.push(shots[n]!.stick?placeOf(before):null);}
    else{
      let held:number|null=null;
      for(const left of clear){
        // Stay where the last shot had it if that place is still clear.
        if(held===null||!left.has(held)){const at=pick([...left],before);held=at?spots.indexOf(at):null;}
        if(held!==null)before=spots[held]!;
        out.push(placeOf(held===null?null:spots[held]!));
      }
    }
    i=end;
  }
  return out;
}

/** The word itself: soft white with an even fainter dark edge. It comes in with the shot's opening transition. */
export function drawWatermark(ctx:CanvasRenderingContext2D,w:number,h:number,text:string,place:Place|null|undefined,transition:unknown,t:number){
  if(!place)return;
  const size=place.size*h,x=place.x*w,y=place.y*h,most=place.width*w;
  ctx.save();ctx.globalAlpha=transition&&transition!=='Cut'?Math.min(1,Math.max(0,t/.6)):1;
  ctx.font='700 '+size+'px '+FAMILY;ctx.textAlign='center';ctx.textBaseline='middle';ctx.lineJoin='round';
  ctx.lineWidth=size*.07;ctx.strokeStyle='rgba(0,0,0,.12)';ctx.strokeText(text,x,y,most);
  ctx.fillStyle='rgba(255,255,255,.22)';ctx.fillText(text,x,y,most);
  ctx.restore();
}

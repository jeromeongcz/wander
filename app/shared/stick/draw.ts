/** One frame of a stage-drawn shot on the 2D canvas preview and export share: scene, weather, paper and shade. */
import {buildStage,isPainted,modelView} from './build.mjs';
import {renderNodes,type View} from './render.ts';
import {paintNodes} from './paint.mjs';
import {storyLight} from './art/story-room.mjs';
import {outsideOnly,softened} from './art/cinematic-places.mjs';
import {resolveInserts} from './props.mjs';
import {placeKind} from './dressing.mjs';
import {readyPlaceOf,withReadyPlace} from './ready-places.mjs';
import {drawTransition} from './transitions.mjs';
import {effectFor,effectNodes} from './effects.mjs';
import type {SequenceShot} from '../sequence-frame.ts';
import {framedView} from './view.mjs';
import {viewOf} from './views.mjs';
import {drawWorld} from '../stick3d/draw3d.mjs';
import {worldOf} from '../stick3d/looks.mjs';
import {drawInserts,type Insert} from './inserts.mjs';

export type Designs={characters:{id:string}[];models:{id:string}[];movements:object[];effects:object[];approved?:Record<string,string>;looks?:Record<string,number>;heads?:Record<string,string>;requests?:Record<string,string[]>;table?:{kind:string;n:number};cast?:(string|undefined)[]};
export type StickData={stage:{effect?:string;transition?:string;environment?:string;time?:string;[key:string]:unknown};designs:Designs;style:string;speech?:object[];world3d?:string|null;previous?:Omit<StickData,'previous'>&{seconds:number}};
const TRANSITION_SECONDS=.6;

let grain:HTMLCanvasElement|null=null,dots:HTMLCanvasElement|null=null;
// Comic halftone, heavier toward the lower edge.
function halftone(ctx:CanvasRenderingContext2D,w:number,h:number){
  if(!dots){
    dots=document.createElement('canvas');dots.width=dots.height=8;
    const tile=dots.getContext('2d')!;tile.fillStyle='rgba(8,12,30,.55)';tile.beginPath();tile.arc(4,4,1.5,0,Math.PI*2);tile.fill();
  }
  ctx.save();ctx.fillStyle=ctx.createPattern(dots,'repeat')!;
  for(const {top,alpha} of [{top:0,alpha:.18},{top:.55,alpha:.25},{top:.8,alpha:.4}]){ctx.globalAlpha=alpha;ctx.fillRect(0,h*top,w,h*(1-top));}
  ctx.restore();
}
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

function scene(ctx:CanvasRenderingContext2D,w:number,h:number,stick:StickData,seconds:number,time:number,camera?:SequenceShot['camera']){
  // A 3D world draws the whole picture itself; with the world Off (absent, null or unknown) the 2D path below runs exactly as before.
  // A shot that matches its reference view is one drawing in both, since only that keeps the reference's lines.
  const matched=!!viewOf(stick.stage,stick.designs);
  if(!matched&&worldOf(stick.world3d)){drawWorld(ctx,w,h,stick,seconds,time,camera);return;}
  const ready=readyPlaceOf(stick.stage.place as string|undefined,stick.designs,stick.stage.homeView as string|undefined)!==undefined;
  stick={...stick,stage:withReadyPlace(stick.stage,stick.designs)};
  const {view,nodes}=buildStage(stick.stage,stick.designs,stick.style,time,seconds,stick.speech,w,h);
  const framed=framedView(view,camera,time,w,h);
  const effect=effectFor(stick.stage.effect,stick.designs),mono=stick.style==='Monochrome Stickman';
  const front=effect?effectNodes(mono?{...effect,color:'#e2e2e2',plain:true}:effect,time,{...(ready||stick.style==='Cinematic Cartoon'?{sky:-1.9535}:{}),x:framed.x,y:framed.y,width:w/framed.zoom,height:h/framed.zoom}):[],over=matched&&front.length?[{kind:'group' as const,x:0,y:0,z:95,rot:0,scale:1,children:front}]:front;
  const kind=placeKind(stick.stage,stick.designs.models),inside=['room','school'].includes(stick.stage.environment??'')||!!kind;
  if(isPainted(stick.style)){
    const fine=stick.style==='Cinematic Cartoon',air=!fine&&!ready?over:inside&&effect&&outsideOnly.includes(effect.kind)||effect?.kind==='clouds'&&(stick.stage.environment!=='stage'||!!stick.stage.place)?[]:softened(over);
    paintNodes(ctx,w,h,framed,[...nodes,...air]);
    // A candle or a failing lamp: the room breathes between light and dark.
    if(fine&&stick.stage.effect==='flicker'){ctx.save();ctx.globalAlpha=.2+.05*Math.sin(time*7)+.04*Math.sin(time*17);ctx.fillStyle='#140a22';ctx.fillRect(0,0,w,h);ctx.restore();}
    storyLight(ctx,w,h,{inside,time:kind==='lit'?'day':stick.stage.time,t:stick.stage.life==='still'?0:time});return;}
  // Weather stays outside a home the app draws; the flat renderer does not know its drawings.
  if(ready)paintNodes(ctx,w,h,framed,[...nodes,...(inside&&effect&&outsideOnly.includes(effect.kind)?[]:over)],false);
  else renderNodes(ctx,w,h,framed,[...nodes,...over]);
  if(stick.stage.effect==='flicker'){ctx.save();ctx.globalAlpha=.04+.025*Math.sin(time*7);ctx.fillStyle='#dca360';ctx.fillRect(0,0,w,h);ctx.restore();}
  if(stick.style==='Hand-Drawn Stickman')paper(ctx,w,h);
  if(stick.style==='Graphic Novel Stickman')halftone(ctx,w,h);
  // Warm lamp light indoors and darkened corners, so the frame has depth. The two plainest styles stay flat.
  if(!mono&&stick.style!=='Minimal Line Stickman'){
    const light=ctx.createRadialGradient(w/2,h*.36,0,w/2,h*.5,Math.hypot(w,h)*.55);
    light.addColorStop(0,inside?'rgba(255,184,84,.16)':'rgba(255,214,150,.05)');light.addColorStop(.55,'rgba(255,184,84,0)');
    light.addColorStop(1,inside?'rgba(52,26,8,.38)':'rgba(10,20,34,.26)');
    ctx.fillStyle=light;ctx.fillRect(0,0,w,h);
  }
  const shade=ctx.createLinearGradient(0,0,0,h);
  shade.addColorStop(0,mono?'rgba(25,25,25,.10)':'rgba(32,51,59,.08)');shade.addColorStop(.25,'rgba(0,0,0,0)');
  shade.addColorStop(.68,'rgba(0,0,0,0)');shade.addColorStop(1,mono?'rgba(15,15,15,.24)':'rgba(20,37,44,.20)');
  ctx.fillStyle=shade;ctx.fillRect(0,0,w,h);
}

// A designed model shown inside an insert card, drawn small on its own canvas so the card can place it.
function modelPicture(stick:StickData){
  return (id:string,w:number,h:number,bg:string)=>{
    const model=stick.designs.models.find(m=>m.id===id);if(!model)return null;
    const c=document.createElement('canvas');c.width=Math.round(w*8);c.height=Math.round(h*8);
    const {view,nodes}=modelView(model,c.width,c.height);
    (isPainted(stick.style)?paintNodes:renderNodes)(c.getContext('2d')!,c.width,c.height,{...view,background:bg},nodes as never);return c;
  };
}

// Inserts (a paper, phone or sign) are drawn after the whole picture, so they look the same in every artwork style and 3D world.
function picture(ctx:CanvasRenderingContext2D,w:number,h:number,stick:StickData,seconds:number,time:number,camera?:SequenceShot['camera']){
  scene(ctx,w,h,stick,seconds,time,camera);
  const inserts=stick.stage.inserts as Insert[]|undefined;
  if(inserts?.length)drawInserts(ctx,w,h,resolveInserts(inserts,stick.designs.models),time,modelPicture(stick));
}

/** The first moment a shot is seen by itself: 0, or when its transition has ended. */
export const clearFrom=(shot:{seconds:number;stick?:{stage:{transition?:string}}})=>(shot.stick?.stage.transition??'Cut')==='Cut'?0:Math.min(TRANSITION_SECONDS,shot.seconds/3);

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

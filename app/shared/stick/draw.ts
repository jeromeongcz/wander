/** One frame of a stage-drawn shot on the 2D canvas preview and export share: scene, weather, paper and shade. */
import {buildStage,isPainted,modelView} from './build.mjs';
import {isBook,isFine} from './treatment.mjs';
import {cinema3d,cinemaLight,distance} from './cinema-look.mjs';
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
import {adjusted,framedView} from './view.mjs';
import {viewOf} from './views.mjs';
import {drawWorld} from '../stick3d/draw3d.mjs';
import {worldOf} from '../stick3d/looks.mjs';
import {drawInserts,type Insert} from './inserts.mjs';

export type Designs={characters:{id:string}[];models:{id:string}[];movements:object[];effects:object[];approved?:Record<string,string>;looks?:Record<string,number>;heads?:Record<string,string>;hairs?:Record<string,number>;requests?:Record<string,string[]>;picks?:Record<string,import('./picks.mjs').Pick>;table?:{kind:string;n:number};cast?:(string|undefined)[]};
export type StickData={stage:{effect?:string;transition?:string;environment?:string;time?:string;[key:string]:unknown};designs:Designs;style:string;speech?:object[];world3d?:string|null;town?:{id:string;at:{key:string;x:number;y:number;z:number;front?:number;half?:number};world?:unknown;revision?:string;designs?:Record<string,unknown>};previous?:Omit<StickData,'previous'>&{seconds:number}};
const TRANSITION_SECONDS=.6;

function scene(ctx:CanvasRenderingContext2D,w:number,h:number,stick:StickData,seconds:number,time:number,camera?:SequenceShot['camera'],kept?:object){
  camera=adjusted(stick,camera);
  // A 3D world draws the whole picture itself; with the world Off (absent, null or unknown) the 2D path below runs exactly as before.
  // A shot that matches its reference view is one drawing in both, since only that keeps the reference's lines.
  const matched=viewOf(stick.stage,stick.designs);
  if((stick.town||!matched)&&worldOf(stick.world3d)){drawWorld(ctx,w,h,stick,seconds,time,camera);return;}
  const ready=readyPlaceOf(stick.stage.place as string|undefined,stick.designs,stick.stage.homeView as string|undefined)!==undefined;
  stick={...stick,stage:withReadyPlace(stick.stage,stick.designs)};
  const {view,nodes,steam}=buildStage(stick.stage,stick.designs,stick.style,time,seconds,stick.speech,w,h);
  const framed:View=framedView(view,camera,time,w,h),still=framed.steady;
  // The camera adjustment of the shot can look past what is painted for the whole move.
  if(still&&(Math.abs(framed.x-still.x)>w/2*(1/still.zoom-1/framed.zoom)+1e-6||Math.abs(framed.y-still.y)>h/2*(1/still.zoom-1/framed.zoom)+1e-6))delete framed.steady;
  const effect=effectFor(stick.stage.effect,stick.designs);
  const air=(at:number,change={})=>effect?effectNodes({...effect,...change},at,{...(ready||isFine(stick.style)?{sky:-1.9535}:{}),x:framed.x,y:framed.y,width:w/framed.zoom,height:h/framed.zoom,from:steam}):[],
    // In front of a home smoke and fog are thicker and lighter, and come twice, two seconds apart, so there is always some on its way.
    thick=matched&&({smoke:{opacity:.6,color:'#cfd4d8'},fog:{opacity:.32,color:'#f2f5f4'}} as Record<string,object>)[effect?.kind??''],
    front=thick?[...air(time,thick),...air(time+2,thick)]:air(time),
    // What is in the sky of a matched picture it draws itself, behind its hills and houses.
    falling=matched?front.filter(n=>n.z>2):front,over=matched&&falling.length?[{kind:'group' as const,x:0,y:0,z:95,rot:0,scale:1,children:isPainted(stick.style)?softened(falling):falling}]:falling;
  const kind=placeKind(stick.stage,stick.designs.models),inside=matched?matched.walls.length>0:['room','school'].includes(stick.stage.environment??'')||!!kind;
  if(isPainted(stick.style)){
    const fine=isFine(stick.style),weather=!fine&&!ready&&!matched?over:inside&&effect&&outsideOnly.includes(effect.kind)||effect?.kind==='clouds'&&(stick.stage.environment!=='stage'||!!stick.stage.place)?[]:softened(over);
    const cinema=stick.style===cinema3d,beams=inside&&effect?.kind==='sunrays',night=stick.stage.time==='night'&&kind!=='lit';
    paintNodes(ctx,w,h,framed,[...nodes,...weather],true,kept,cinema?{light:c=>distance(c,w,h,{night,beams,apart:!!matched}),apart:!!matched,key:[night,beams,!!matched].join()}:undefined);
    // A candle or a failing lamp: the room breathes between light and dark.
    if(fine&&stick.stage.effect==='flicker'){ctx.save();ctx.globalAlpha=.2+.05*Math.sin(time*7)+.04*Math.sin(time*17);ctx.fillStyle='#140a22';ctx.fillRect(0,0,w,h);ctx.restore();}
    if(cinema){cinemaLight(ctx,w,h,{time:night?'night':kind==='lit'?'day':stick.stage.time,grey:!!matched&&['rain','storm','snow','fog'].includes(effect?.kind??'')});return;}
    storyLight(ctx,w,h,{inside,beam:beams||!isBook(stick.style),time:kind==='lit'?'day':stick.stage.time,t:stick.stage.life==='still'?0:time,grey:!!matched&&['rain','storm','snow','fog'].includes(effect?.kind??'')});return;}
  // Weather stays outside a home the app draws; the flat renderer does not know its drawings.
  if(ready)paintNodes(ctx,w,h,framed,[...nodes,...(inside&&effect&&outsideOnly.includes(effect.kind)?[]:over)],false);
  else renderNodes(ctx,w,h,framed,[...nodes,...over]);
  if(stick.stage.effect==='flicker'){ctx.save();ctx.globalAlpha=.04+.025*Math.sin(time*7);ctx.fillStyle='#dca360';ctx.fillRect(0,0,w,h);ctx.restore();}
  // Warm lamp light indoors and darkened corners, so the frame has depth.
  {
    const light=ctx.createRadialGradient(w/2,h*.36,0,w/2,h*.5,Math.hypot(w,h)*.55);
    light.addColorStop(0,inside?'rgba(255,184,84,.16)':'rgba(255,214,150,.05)');light.addColorStop(.55,'rgba(255,184,84,0)');
    light.addColorStop(1,inside?'rgba(52,26,8,.38)':'rgba(10,20,34,.26)');
    ctx.fillStyle=light;ctx.fillRect(0,0,w,h);
  }
  const shade=ctx.createLinearGradient(0,0,0,h);
  shade.addColorStop(0,'rgba(32,51,59,.08)');shade.addColorStop(.25,'rgba(0,0,0,0)');
  shade.addColorStop(.68,'rgba(0,0,0,0)');shade.addColorStop(1,'rgba(20,37,44,.20)');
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

// Inserts (a paper, phone or sign) are drawn after the whole picture, so they look the same in both artwork styles and every 3D world.
function picture(ctx:CanvasRenderingContext2D,w:number,h:number,stick:StickData,seconds:number,time:number,camera?:SequenceShot['camera'],kept?:object){
  scene(ctx,w,h,stick,seconds,time,camera,kept);
  // A restrained, consistent treatment distinguishes a remembered scene.
  // It is applied to the actual scene in both preview and native export.
  if(stick.stage.memory){
    ctx.save();ctx.globalAlpha=.10;ctx.fillStyle='#d7b58d';ctx.fillRect(0,0,w,h);ctx.restore();
  }
  const inserts=stick.stage.inserts as Insert[]|undefined;
  if(inserts?.length)drawInserts(ctx,w,h,resolveInserts(inserts,stick.designs.models,stick.stage.props as object[]|undefined),time,modelPicture(stick));
}

/** The first moment a shot is seen by itself: 0, or when its transition has ended. */
const transitionOf=(stick:StickData)=>stick.previous&&(stick.stage.memory??'')!==(stick.previous.stage.memory??'')&&(stick.stage.transition??'Cut')==='Cut'?'Fade':stick.stage.transition??'Cut';
export const clearFrom=(shot:{seconds:number;stick?:StickData})=>(shot.stick?transitionOf(shot.stick):'Cut')==='Cut'?0:Math.min(TRANSITION_SECONDS,shot.seconds/3);

let before:HTMLCanvasElement|null=null;
/** `kept` is one object for all frames of a picture that plays on its own, so that what stands still is painted once. */
export function drawStage(ctx:CanvasRenderingContext2D,w:number,h:number,shot:SequenceShot&{stick:StickData},time:number,kept?:object){
  const {stick,seconds}=shot,kind=transitionOf(stick),progress=time/Math.min(TRANSITION_SECONDS,seconds/3);
  picture(ctx,w,h,stick,seconds,time,shot.camera,kept);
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

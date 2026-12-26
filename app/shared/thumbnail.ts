/** Which moment a thumbnail shows and how it is framed. Everything is worked out from the drawn shots, without AI; drawing is in client/thumbnail-draw.ts. */
import {facesOnScreen,type FaceBox} from './stick/faces.mjs';
import type {StickData} from './stick/draw.ts';
import type {SequenceShot} from './sequence-frame.ts';

export const thumbLayouts={poster:'Story poster',face:'Big face',faceoff:'Face-off',mystery:'Mystery',title:'Scene title'} as const;
export const thumbFeelings={'':'As in the shot',surprised:'Surprised',fear:'Scared',angry:'Angry',sad:'Sad',worried:'Worried',smile:'Happy'} as const;
export const thumbColors={'#fdf0cf':'Cream','#ffffff':'White','#ffd24a':'Gold','#ff7a66':'Red'} as const;
export type ThumbLayout=keyof typeof thumbLayouts;
export type ThumbChoice={shotId:string;at:number;layout:ThumbLayout;focus:string;text:string;/** The story's title in small letters; empty for none. */subtitle:string;/** Position of the highlighted word, or -1. */highlight:number;color:keyof typeof thumbColors;
  /** The words come first (left or top) or last (right or bottom). */place:'start'|'end';feeling:keyof typeof thumbFeelings;pop:boolean;zoom:number;x:number;y:number};
/** The saved thumbnail: the choice, and which choice and drawing the saved picture shows. */
export type SavedThumb={choice:ThumbChoice;drawn:string|null;stamp:number};
export type ThumbShot=SequenceShot&{title?:string;sceneId?:string;stick:StickData;/** What is said, as captions. */cues?:{text:string}[]};
export const THUMB_TEXT=60;
export const thumbSize=(format:string):[number,number]=>format==='9:16'?[1080,1920]:format==='1:1'?[1080,1080]:[1920,1080];

/** Reads a saved choice; anything out of range is refused with the reason. */
export function thumbChoice(raw:unknown):ThumbChoice{
  const c=raw as ThumbChoice,num=(v:unknown,lo:number,hi:number)=>typeof v==='number'&&Number.isFinite(v)&&v>=lo&&v<=hi,word=(v:unknown,max:number)=>typeof v==='string'&&v.length<=max&&!/[\u0000-\u0008\u000b-\u001f]/.test(v);
  if(!c||typeof c!=='object'||!word(c.shotId,80)||!c.shotId||!word(c.focus,80)||!word(c.text,THUMB_TEXT)||!word(c.subtitle,THUMB_TEXT)||!num(c.at,0,600)||!Object.hasOwn(thumbLayouts,c.layout)||!Object.hasOwn(thumbFeelings,c.feeling)||!Object.hasOwn(thumbColors,c.color)
    ||!['start','end'].includes(c.place)||typeof c.pop!=='boolean'||!Number.isInteger(c.highlight)||!num(c.highlight,-1,40)||!num(c.zoom,.5,2)||!num(c.x,-.5,.5)||!num(c.y,-.5,.5))throw new Error('The thumbnail choices could not be read.');
  return {shotId:c.shotId,at:c.at,layout:c.layout,focus:c.focus,text:c.text,subtitle:c.subtitle,highlight:c.highlight,color:c.color,place:c.place,feeling:c.feeling,pop:c.pop,zoom:c.zoom,x:c.x,y:c.y};
}
/** A short mark of what a picture was drawn from, to see later whether the shot or a choice changed. */
export function thumbMark(shot:ThumbShot,choice:ThumbChoice){
  const {previous:_p,...stick}=shot.stick;let a=2166136261,b=5381;
  for(const c of JSON.stringify([stick,shot.seconds,thumbChoice(choice)])){const n=c.charCodeAt(0);a=Math.imul(a^n,16777619);b=Math.imul(b,33)^n;}
  return (a>>>0).toString(36)+(b>>>0).toString(36);
}

type Action={subject?:string;with?:string;kind:string;start:number;duration:number};
type Stage={shot?:string;focus?:string;transition?:string;actors?:{id:string;view?:string}[];actions?:Action[];inserts?:{start:number;duration:number}[]};
const strong:Record<string,number>={surprised:6,fear:6,angry:6,cry:5,sad:4,laugh:4,worried:3,confused:3,smile:2,think:2,hug:4,push:5,fly:4,jump:4,run:3,give:2,open:3,point:2,custom:3,holdhands:3};
export type Moment={shotId:string;at:number;focus:string;people:number;score:number};

/** The most telling moment of each shot, best first. The last scene is left out, so the ending is not given away. */
export function thumbMoments(shots:ThumbShot[],format:string,teaserId?:string|null):Moment[]{
  const [w,h]=thumbSize(format),last=shots.at(-1)?.sceneId,several=new Set(shots.map(q=>q.sceneId)).size>1;
  return shots.filter(q=>!several||q.sceneId!==last).flatMap(shot=>{
    const stage=shot.stick.stage as Stage,actors=stage.actors??[],speech=(shot.stick.speech??[]) as {speakerId?:string;start:number;duration:number}[];
    const from=stage.transition&&stage.transition!=='Cut'?Math.min(.7,shot.seconds*.4):0,on=(id?:string)=>actors.some(a=>a.id===id&&a.view!=='back');
    const looks=[...(stage.actions??[]).filter(a=>on(a.subject)).map(a=>({at:a.start+Math.min(a.duration/2,1.5),focus:a.subject!,score:strong[a.kind]??1,until:a.start+a.duration})),
      ...speech.filter(l=>on(l.speakerId)).map(l=>({at:l.start+l.duration/2,focus:l.speakerId!,score:2.5,until:l.start+l.duration})),
      ...(actors[0]?[{at:shot.seconds/2,focus:on(stage.focus)?stage.focus!:actors[0].id,score:.5,until:shot.seconds}]:[])];
    const best=looks.flatMap(look=>{
      const at=Math.round(Math.min(shot.seconds-.05,Math.max(from,look.at))*10)/10;
      // The shot fades in for longer than this lasts.
      if(at>look.until)return [];
      if((stage.inserts??[]).some(o=>at>=o.start-.1&&at<=o.start+o.duration+.1))return [];
      const seen=facesOnScreen(shot.stick,shot.seconds,at,w,h,shot.camera).filter(f=>f.cx>0&&f.cx<w&&f.cy>0&&f.cy<h);
      return seen.some(f=>f.id===look.focus)?[{shotId:shot.id,at,focus:look.focus,people:seen.length,score:look.score+(seen.length>1?.5:0)+(shot.id===teaserId?3:0)}]:[];
    }).sort((a,b)=>b.score-a.score)[0];
    return best?[best]:[];
  }).sort((a,b)=>b.score-a.score);
}

/** Six different starting points: other moments, layouts and texts. */
export function suggestThumbs(moments:Moment[],texts:string[],storyTitle:string):ThumbChoice[]{
  if(!moments.length)return [];
  const order:ThumbLayout[]=['poster','face','faceoff','poster','mystery','title'],words=texts.filter(Boolean).map(t=>t.slice(0,THUMB_TEXT)),used=new Map<string,number>();
  return order.map((wish,i)=>{
    // Prefer a moment not shown yet; two people are needed for a face-off.
    const pool=wish==='faceoff'&&moments.some(m=>m.people>1)?moments.filter(m=>m.people>1):moments;
    const m=[...pool].sort((a,b)=>(used.get(a.shotId)??0)-(used.get(b.shotId)??0)||b.score-a.score)[0]!;used.set(m.shotId,(used.get(m.shotId)??0)+1);
    const text=words.length?words[i%words.length]!:'',subtitle=storyTitle.slice(0,THUMB_TEXT);
    return {shotId:m.shotId,at:m.at,layout:wish==='faceoff'&&m.people<2?'title':wish,focus:m.focus,text,subtitle:text===subtitle||wish==='title'?'':subtitle,highlight:-1,color:'#fdf0cf',place:wish==='title'?'end':'start',feeling:'',pop:true,zoom:1,x:0,y:0};
  });
}

/** The shot as the thumbnail draws it: the same people and place, framed for the layout. The video itself is not touched. */
export function thumbStage(shot:ThumbShot,c:ThumbChoice):ThumbShot{
  const stage=shot.stick.stage as Stage&Record<string,unknown>,at=Math.min(c.at,shot.seconds);
  const feelings=['smile','sad','fear','angry','surprised','cry','laugh','think','confused','tired','worried','proud'];
  const actions=(stage.actions??[]).map(a=>{const {shot:_s,camera:_c,...rest}=a as Action&{shot?:string;camera?:string};return rest;})
    .filter(a=>!c.feeling||a.subject!==c.focus||!feelings.includes(a.kind));
  if(c.feeling)actions.push({subject:c.focus,kind:c.feeling,start:at-1,duration:2});
  const {previous:_p,...stick}=shot.stick;
  return {...shot,camera:{...shot.camera,pan:0,tilt:0,zoom:0,shake:0,focus:0,start:0,end:.001},stick:{...stick,stage:{...stage,actions,inserts:[],transition:'Cut',over:undefined,camera:'static',
    focus:c.focus,shot:c.layout==='face'?'close':c.layout==='mystery'||c.layout==='poster'?'medium':'wide'}}};
}

/** Where the words go, as parts of the picture. */
export function textArea(c:Pick<ThumbChoice,'layout'|'place'>,format:string){
  const wide=format==='16:9';
  if((c.layout==='face'||c.layout==='poster')&&wide)return {x:c.place==='start'?.045:.485,y:.1,w:.47,h:.7,lines:3};
  const h=c.layout==='title'?.26:wide?.3:.22;
  return {x:.07,y:c.place==='start'?(wide?.05:.09):.93-h,w:.86,h,lines:c.layout==='title'?2:3};
}
/** Where the face, or the middle of two faces, should be, and how large. */
function aim(c:ThumbChoice,format:string){
  const wide=format==='16:9',words=c.text.trim()?c.place:null,side=words==='start'?1:words==='end'?-1:0;
  if(c.layout==='poster')return wide?{x:.5+.22*side,y:.42,ry:.13}:{x:.52,y:.5+.05*side,ry:format==='1:1'?.11:.075};
  if(c.layout==='face')return wide?{x:.5+.24*side,y:.54,ry:.2}:{x:.5,y:.52+.11*side,ry:format==='1:1'?.15:.1};
  if(c.layout==='faceoff')return {x:.5,y:.5+.12*side,ry:wide?.15:.09,span:.6};
  return {x:.5,y:.46+.1*side,ry:wide?.12:.08};
}
const facesOf=(shot:ThumbShot,c:ThumbChoice,w:number,h:number)=>facesOnScreen(shot.stick,shot.seconds,Math.max(.01,Math.min(c.at,shot.seconds-.01)),w,h,shot.camera);
/** The people the layout is about: one, or two for a face-off. */
export function mainFaces(faces:FaceBox[],c:ThumbChoice){
  const first=faces.find(f=>f.id===c.focus)??faces[0];if(!first)return [];
  const other=c.layout==='faceoff'&&faces.filter(f=>f!==first).sort((a,b)=>Math.abs(a.cx-first.cx)-Math.abs(b.cx-first.cx))[0];
  return other?[first,other]:[first];
}
/** Moves and zooms the camera until the face is where the layout wants it. The same steps work for flat pictures and 3D worlds. */
export function frameThumb(source:ThumbShot,c:ThumbChoice,format:string):{shot:ThumbShot;faces:FaceBox[]}{
  const [w,h]=thumbSize(format);let shot=thumbStage(source,c);
  if(c.layout==='title'&&c.zoom===1&&!c.x&&!c.y)return {shot,faces:facesOf(shot,c,w,h)};
  const goal:{x:number;y:number;ry:number;span?:number}=c.layout==='title'?{x:.5,y:.5,ry:0}:aim(c,format),base=c.layout==='title'?mainFaces(facesOf(shot,c,w,h),c):null;
  const look=(camera:{zoom:number;pan:number;tilt:number})=>{
    const main=mainFaces(facesOf({...shot,camera:{...shot.camera,...camera}},c,w,h),c);if(!main.length)return null;
    const lo=Math.min(...main.map(f=>f.cx)),hi=Math.max(...main.map(f=>f.cx));
    return {x:(lo+hi)/2/w,y:main.reduce((n,f)=>n+f.cy,0)/main.length/h,ry:Math.max(...main.map(f=>f.ry))/h,span:(hi-lo)/w};
  };
  const to=base?.length?{x:base[0]!.cx/w,y:base[0]!.cy/h,ry:base[0]!.ry/h}:goal,cam={zoom:0,pan:0,tilt:0};
  const clamp=(v:number,m:number)=>Math.max(-m,Math.min(m,v));
  for(let n=0;n<4;n++){
    const now=look(cam);if(!now)break;
    let grow=to.ry*c.zoom/now.ry;if('span' in goal&&goal.span&&now.span)grow=Math.min(grow,goal.span*c.zoom/now.span);
    cam.zoom=Math.max(-.35,Math.min(5,(1+cam.zoom)*grow-1));
    const here=look(cam),right=look({...cam,pan:cam.pan+.1}),up=look({...cam,tilt:cam.tilt+.1});if(!here||!right||!up)break;
    const dx=(right.x-here.x)*10,dy=(up.y-here.y)*10;
    if(Math.abs(dx)>.01)cam.pan=clamp(cam.pan+(to.x+c.x-here.x)/dx,4);
    if(Math.abs(dy)>.01)cam.tilt=clamp(cam.tilt+(to.y+c.y-here.y)/dy,4);
  }
  shot={...shot,camera:{...shot.camera,...cam}};
  return {shot,faces:facesOf(shot,c,w,h)};
}

/** Short questions and exclamations people say in the story, for the words of a thumbnail without AI. The last scene stays a secret. */
export function spokenHooks(shots:ThumbShot[]){
  const last=shots.at(-1)?.sceneId,several=new Set(shots.map(q=>q.sceneId)).size>1,found:string[]=[];
  for(const q of shots)if(!several||q.sceneId!==last)for(const said of (q.cues??[]).map(c=>c.text).join(' ').match(/[^.!?…]+[.!?…]+/g)??[]){
    const text=said.trim().replace(/^["“”'‘’\-–—\s]+/,''),count=text.split(/\s+/).length;
    if(/[?!]$/.test(text)&&count>1&&count<7&&text.length<=36)found.push(text);
  }
  return [...new Set(found)].sort((a,b)=>Number(b.endsWith('?'))-Number(a.endsWith('?'))).slice(0,4);
}

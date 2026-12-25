// How embedded captions look. The browser preview and the native export both draw with this file, so they cannot differ.
import {captionLayout,type CaptionPosition,type CaptionSize} from './export-look.ts';
import {phase} from './stick/inserts.mjs';
import {paintedStyles} from './stick/treatment.mjs';
import {cueWords,phrases,wordAt,type CaptionMode,type TimedCue} from './caption-words.ts';

export type CaptionPresetId='classic'|'cinematic'|'boldSocial'|'minimal'|'boxed'|'outline'|'storytime';
export type CaptionLook={enabled:boolean;preset:CaptionPresetId;size:CaptionSize;position:CaptionPosition;
  /** Missing means the whole sentence. */mode?:CaptionMode;/** Karaoke highlight; missing means the default gold. */highlight?:string|null;
  /** Null or missing means the preset's own value. */color?:string|null;background?:number|null;outline?:boolean|null;shadow?:boolean|null};
export type CaptionCue={start:number;end:number;text:string};

type Preset={id:CaptionPresetId;label:string;weight:number;family:string;color:string;box:string;background:number;outline:boolean;shadow:boolean;caps?:boolean};
export const captionPresets:Preset[]=[
  {id:'classic',label:'Classic',weight:600,family:'sans-serif',color:'#f8f8f5',box:'0,0,0',background:.72,outline:false,shadow:false},
  {id:'cinematic',label:'Cinematic',weight:400,family:'serif',color:'#f5efe0',box:'0,0,0',background:0,outline:false,shadow:true},
  {id:'boldSocial',label:'Bold Social',weight:800,family:'sans-serif',color:'#ffe14d',box:'0,0,0',background:0,outline:true,shadow:false},
  {id:'minimal',label:'Minimal',weight:500,family:'sans-serif',color:'#ffffff',box:'0,0,0',background:0,outline:false,shadow:true},
  {id:'boxed',label:'Boxed',weight:600,family:'sans-serif',color:'#111111',box:'255,255,255',background:.92,outline:false,shadow:false},
  {id:'outline',label:'Outline',weight:700,family:'sans-serif',color:'#ffffff',box:'0,0,0',background:0,outline:true,shadow:false},
  {id:'storytime',label:'Storytime',weight:400,family:'Impact, "Arial Narrow", "Roboto Condensed", sans-serif',color:'#ffffff',box:'0,0,0',background:0,outline:true,shadow:false,caps:true},
];
/** What choosing Storytime also sets: a few words at a time, just below the middle of the picture. */
export const storytimeCaptions:Partial<CaptionLook>={preset:'storytime',mode:'phrase',position:.39};
/** A style may bring its own captions; anything a person saves wins over them. */
export const captionsOfStyle=(style?:string):Partial<CaptionLook>[]=>style&&paintedStyles.includes(style)?[storytimeCaptions]:[];
export const defaultCaptionLook:CaptionLook={enabled:true,preset:'classic',size:'medium',position:'bottom'};

/** The look in use from project, scene and shot settings, in that order; a later level wins field by field. */
export function resolveCaptionLook(levels:(Partial<CaptionLook>|null|undefined)[]):CaptionLook{
  return Object.assign({...defaultCaptionLook},...levels.map(level=>level??{}));
}

export const captionPreset=(id:CaptionPresetId)=>captionPresets.find(item=>item.id===id)??captionPresets[0]!;

export const captionLayoutOf=(look:CaptionLook,w:number,h:number)=>captionLayout(look,w,h);
/** While an insert card is up, captions sit at the bottom, in the space every card leaves free. */
export function captionLookAt(look:CaptionLook,shot:{stick?:{stage?:unknown}},t:number):CaptionLook{
  const inserts=(shot.stick?.stage as {inserts?:{start:number;duration:number}[]}|undefined)?.inserts;
  return inserts?.some(o=>phase(o,t)>0)?{...look,position:'bottom'}:look;
}
export function captionFont(look:CaptionLook,w:number,h:number){
  const preset=captionPreset(look.preset),layout=captionLayout(look,w,h);
  return {...layout,css:preset.weight+' '+layout.font+'px '+preset.family};
}

/** One caption line, inside the safe area. A line too long for the width is squeezed, never cut. */
export function drawCaption(ctx:CanvasRenderingContext2D,w:number,h:number,text:string,look:CaptionLook){
  const preset=captionPreset(look.preset),{font,y,maxWidth,css}=captionFont(look,w,h);
  if(preset.caps)text=text.toUpperCase();
  ctx.save();
  ctx.font=css;ctx.textAlign='center';ctx.textBaseline='middle';
  const box=look.background??preset.background,unedged=look.outline===false;
  if(box>0){
    const width=Math.min(maxWidth,ctx.measureText(text).width+font*1.2);
    ctx.fillStyle='rgba('+preset.box+','+String(box).replace(/^0/,'')+')';ctx.fillRect((w-width)/2,y-font*.8,width,font*1.6);
  }
  if(look.shadow??preset.shadow){ctx.shadowColor='rgba(0,0,0,.85)';ctx.shadowBlur=font*.18;ctx.shadowOffsetY=font*.06;}
  if(look.outline??preset.outline){ctx.lineJoin='round';ctx.lineWidth=font*.16;ctx.strokeStyle='#000000';ctx.strokeText(text,w/2,y,maxWidth-font);}
  // White letters vanish over a pale face, so text with nothing behind it gets a thin dark edge.
  else if(!box&&!unedged){ctx.lineJoin='round';ctx.lineWidth=font*.13;ctx.strokeStyle='rgba(0,0,0,.78)';ctx.strokeText(text,w/2,y,maxWidth-font);}
  ctx.shadowColor='transparent';
  ctx.fillStyle=look.color??preset.color;ctx.fillText(text,w/2,y,maxWidth-font);
  ctx.restore();
}

export const defaultHighlight='#ffd54a';

/** The captions showing at time t, drawn in the look's mode. Preview and export both call this. */
export function drawCaptionAt(ctx:CanvasRenderingContext2D,w:number,h:number,cues:TimedCue[],t:number,look:CaptionLook){
  const showing=cues.filter(c=>t>=c.start&&t<c.end);
  if(!showing.length)return;
  const mode=look.mode??'sentence';
  if(mode==='sentence'){drawCaption(ctx,w,h,showing.map(c=>c.text).join(' · '),look);return;}
  // Word modes follow the cue being spoken; overlapping cues use the one that started last.
  const cue=showing[showing.length-1]!,{words}=cueWords(cue),index=wordAt(words,t);
  if(mode==='phrase'){const groups=phrases(words);drawCaption(ctx,w,h,groups[wordAt(groups,t)]!.text,look);return;}
  if(mode==='word'){drawCaption(ctx,w,h,words[index]!.text,look);return;}
  drawCaption(ctx,w,h,cue.text,look);
  const preset=captionPreset(look.preset),shown=(s:string)=>preset.caps?s.toUpperCase():s,{font,y,maxWidth,css}=captionFont(look,w,h);
  ctx.save();ctx.font=css;ctx.textAlign='left';ctx.textBaseline='middle';
  const full=ctx.measureText(shown(cue.text)).width,squeeze=Math.min(1,(maxWidth-font)/(full||1));
  const word=shown(words[index]!.text),before=shown(words.slice(0,index).map(x=>x.text).join(' ')),lead=index?ctx.measureText(before+' ').width:0,wordWidth=ctx.measureText(word).width;
  const x=w/2-full*squeeze/2+lead*squeeze;
  if(look.shadow??preset.shadow){ctx.shadowColor='rgba(0,0,0,.85)';ctx.shadowBlur=font*.18;ctx.shadowOffsetY=font*.06;}
  if(look.outline??preset.outline){ctx.lineJoin='round';ctx.lineWidth=font*.16;ctx.strokeStyle='#000000';ctx.strokeText(word,x,y,wordWidth*squeeze);}
  ctx.fillStyle=look.highlight??defaultHighlight;ctx.fillText(word,x,y,wordWidth*squeeze);
  ctx.restore();
}

/** Errors stop a save; warnings are shown beside the rows. */
export function cueProblems(cues:CaptionCue[],seconds:number){
  const errors:string[]=[],warnings:string[]=[];
  cues.forEach((cue,i)=>{
    const name='Caption '+(i+1);
    if(!cue.text.trim())errors.push(name+' needs text.');
    else if(cue.text.length>200)errors.push(name+' is over 200 characters.');
    if(!(cue.start>=0&&cue.end>cue.start))errors.push(name+' must end after it starts.');
    else if(cue.end>seconds+1e-6)errors.push(name+' must end within the recording ('+seconds.toFixed(2)+'s).');
    if(i&&cue.start<cues[i-1]!.end-1e-6)warnings.push(name+' overlaps the one before; both show together.');
  });
  return {errors,warnings};
}

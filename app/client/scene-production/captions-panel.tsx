import {Layers,Palette,Play,Type,X} from 'lucide-react';
import {useEffect,useRef,useState} from 'react';
import type {CaptionDraft,Production} from './use-production.ts';
import {captionModes} from '../../shared/caption-words.ts';
import {captionFont,captionPreset,captionPresets,captionsOfStyle,storytimeCaptions,cueProblems,defaultHighlight,drawCaption,resolveCaptionLook,type CaptionCue,type CaptionLook} from '../../shared/caption-look.ts';
import type {Preview,Sheet,Shot} from './production-types.ts';

type Level='shot'|'scene'|'project';
const levelNames:Record<Level,string>={shot:'This shot',scene:'This scene',project:'Project default'};

/** A small picture of a preset, drawn by the same code as the video. */
function Thumbnail({look}:{look:CaptionLook}){
  const canvas=useRef<HTMLCanvasElement>(null);
  useEffect(()=>{const ctx=canvas.current?.getContext('2d');if(!ctx)return;
    const gradient=ctx.createLinearGradient(0,0,240,100);gradient.addColorStop(0,'#3d5a80');gradient.addColorStop(1,'#8d6a9f');
    ctx.fillStyle=gradient;ctx.fillRect(0,0,240,100);
    // Drawn on a tall virtual frame, so the text is large enough to judge; only the caption's own band is shown.
    ctx.save();ctx.translate(0,50-captionFont(look,240,620).y);drawCaption(ctx,240,620,'Sample text',{...look,size:'large'});ctx.restore();
  },[look]);
  return <canvas ref={canvas} width={240} height={100} aria-hidden="true"/>;
}

const targetOf=(level:Level,shot:Shot)=>level==='shot'?shot.id:level==='scene'?shot.sceneId:'';
const styleAt=(sheet:Sheet,level:Level,shot:Shot)=>sheet.captions.styles.find(x=>x.scope===level&&x.targetId===targetOf(level,shot));
/** What a level shows before editing: its own settings over what it inherits. */
function lookAt(sheet:Sheet,level:Level,shot:Shot){
  const order:Level[]=['project','scene','shot'];
  return resolveCaptionLook([...captionsOfStyle(sheet.renderingStyle),...order.slice(0,order.indexOf(level)+1).map(item=>styleAt(sheet,item,shot)?.style)]);
}

const cuesOf=(sheet:Sheet,shotId:string)=>sheet.captions.cues.filter(row=>row.shotId===shotId).flatMap(row=>row.cues.map(c=>({start:row.offset+c.start,end:row.offset+c.end,text:c.text})));

/** The finished video with a style that is not saved yet. Its captions already follow the cuts, so only their look changes. */
export function withDraft(data:Preview,sheet:Sheet,draft:CaptionDraft):Preview{
  return {...data,shots:data.shots.map(q=>draft.covers.includes(q.id)?{...q,captionLook:draft.look,cues:!draft.look.enabled||!sheet.captions.enabled?[]:q.cues.length?q.cues:cuesOf(sheet,q.id)} as typeof q:q)};
}

/** The preview with this sheet's captions drawn on it, in the style being edited, so the picture shows the words as they will look. */
export function withCaptions(data:Preview,sheet:Sheet,draft:CaptionDraft|null):Preview{
  if(!sheet.captions.enabled)return data;
  return {...data,shots:data.shots.map(q=>{
    const shot=sheet.shots.find(item=>item.id===q.id);if(!shot)return q;
    const look=draft?.covers.includes(q.id)?draft.look:lookAt(sheet,'shot',shot);
    const cues=look.enabled?cuesOf(sheet,q.id):[];
    return {...q,cues,captionLook:look} as typeof q;
  })};
}

/** Where a caption sits as a slider value: 0 at the bottom of the picture, 1 at the top. */
const lift=(position:CaptionLook['position'])=>position==='top'?1:typeof position==='number'?position:0;

function CaptionStylePanel({production,shot,initial='shot'}:{production:Production;shot:Shot;initial?:Level}){
  const {sheet,busy,act,setPreview,captionDraft,setCaptionDraft,project}=production;
  const [level,setLevel]=useState<Level>(initial);
  const draft=captionDraft?.shotId===shot.id?captionDraft:undefined;
  const look=draft?.look??lookAt(sheet!,level,shot),preset=captionPreset(look.preset),saved=styleAt(sheet!,level,shot);
  // A closer level that has its own style keeps it.
  const covered=(q:Shot)=>level==='shot'?q.id===shot.id:level==='scene'?q.sceneId===shot.sceneId&&!styleAt(sheet!,'shot',q):!styleAt(sheet!,'shot',q)&&!styleAt(sheet!,'scene',q);
  const affected=sheet!.shots.filter(covered);
  const change=(part:Partial<CaptionLook>)=>setCaptionDraft({shotId:shot.id,look:{...look,...part},covers:affected.map(q=>q.id)});
  const save=(style:CaptionLook|null)=>void act('Saving caption style','/caption-style',{scope:level,targetId:targetOf(level,shot),revision:saved?.revision??0,style}).then(ok=>{if(ok){setCaptionDraft(null);setPreview(null);}});
  const w=project.format==='16:9'?1920:1080,h=project.format==='16:9'?1080:1920;
  const sizes:[CaptionLook['size'],string][]=[['small','S'],['medium','M'],['large','L']];
  return <>
    <section className="cap-section" aria-label="Where">
      <h5><Layers size={14} aria-hidden="true"/> Where</h5>
      <div className="caption-controls">
        <label>Apply to<select aria-label="Apply to" value={level} disabled={busy} onChange={event=>{setCaptionDraft(null);setLevel(event.target.value as Level);}}>
          {(Object.keys(levelNames) as Level[]).map(item=><option key={item} value={item}>{levelNames[item]}</option>)}</select></label>
        <label className="cap-switch"><input type="checkbox" checked={look.enabled} disabled={busy} onChange={event=>change({enabled:event.target.checked})}/><span aria-hidden="true"/> Show captions</label>
      </div>
    </section>
    <section className="cap-section" aria-label="Look">
      <h5><Palette size={14} aria-hidden="true"/> Look</h5>
      <div className="caption-presets" role="group" aria-label="Caption style">{captionPresets.map(item=><button type="button" key={item.id} disabled={busy} aria-pressed={look.preset===item.id}
        onClick={()=>change({color:null,background:null,outline:null,shadow:null,...(item.id==='storytime'?storytimeCaptions:{}),preset:item.id})}>
        <Thumbnail look={resolveCaptionLook([{preset:item.id,position:'bottom'}])}/><span>{item.label}</span></button>)}</div>
      <div className="cap-row">
        <div className="cap-field"><span>Size</span><div className="cap-segment" role="group" aria-label="Size">{sizes.map(([value,label])=><button type="button" key={value} disabled={busy} aria-pressed={look.size===value} onClick={()=>change({size:value})}>{label}</button>)}</div></div>
        <label className="caption-lift cap-field">Position<span><small>Bottom</small><input type="range" aria-label="Position" min={0} max={1} step={.01} value={lift(look.position)} disabled={busy} onChange={event=>change({position:Number(event.target.value)})}/><small>Top</small></span></label>
      </div>
      <details><summary>Advanced styling</summary>
        <div className="form">
          <label>Text colour<input type="color" value={look.color??preset.color} disabled={busy} onChange={event=>change({color:event.target.value})}/></label>
          <label>Background strength<input type="range" min={0} max={1} step={.02} value={look.background??preset.background} disabled={busy} onChange={event=>change({background:Number(event.target.value)})}/></label>
          <label className="audio-enabled"><input type="checkbox" checked={look.outline??preset.outline} disabled={busy} onChange={event=>change({outline:event.target.checked})}/> Outline</label>
          <label className="audio-enabled"><input type="checkbox" checked={look.shadow??preset.shadow} disabled={busy} onChange={event=>change({shadow:event.target.checked})}/> Shadow</label>
          <small className="muted">Text is drawn at {captionFont(look,w,h).font}px on a {w}×{h} video.</small>
        </div>
      </details>
    </section>
    <section className="cap-section" aria-label="Words">
      <h5><Type size={14} aria-hidden="true"/> Words</h5>
      <fieldset className="caption-modes"><legend className="visually-hidden">Show words</legend>
      {captionModes.map(item=><label key={item.id} className="audio-enabled" title={item.note}><input type="radio" name={'caption-mode-'+shot.id} checked={(look.mode??'sentence')===item.id} disabled={busy} onChange={()=>change({mode:item.id})}/> {item.label}<small className="muted"> {item.note}</small></label>)}
      {look.mode==='karaoke'&&<label>Highlight colour<input type="color" value={look.highlight??defaultHighlight} disabled={busy} onChange={event=>change({highlight:event.target.value})}/></label>}
      {look.mode&&look.mode!=='sentence'&&<small className="muted">Each word shows when the voice speaks it. Windows system voices give real word timing; other recordings use an estimate from word length, so a word can be a little early or late.</small>}
      </fieldset>
    </section>
    <div className="cap-footer">
    <small className="muted caption-affects">{level==='shot'?'Affects this shot':`Affects ${affected.length} ${affected.length===1?'shot':'shots'}`}. Your approvals are kept.{draft&&<strong role="status"> Previewing an unsaved style.</strong>}</small>
      <div className="motion-actions">
        <button type="button" className="primary" disabled={busy||!draft} onClick={()=>save(look)}>Save style</button>
        <button type="button" disabled={busy||!draft} onClick={()=>setCaptionDraft(null)}>Discard</button>
        <button type="button" disabled={busy||!saved} onClick={()=>save(null)}>Reset to inherited</button>
      </div>
    </div>
  </>;
}

/** The words and timing of one recording's captions. Times are shown on the shot's clock. */
function CueRows({production,shot,row}:{production:Production;shot:Shot;row:Sheet['captions']['cues'][number]}){
  const {sheet,busy,act,setPreview,seekPreview,project,captionDraft}=production;
  const name=shot.sequences.find(item=>item.id===row.sequenceId)?.name??row.sequenceId;
  const [draft,setDraft]=useState<CaptionCue[]|null>(null);
  const round=(value:number)=>Math.round(value*100)/100;
  const cues=draft??row.cues;
  const {errors,warnings}=cueProblems(cues,row.seconds);
  const look=captionDraft?.shotId===shot.id?captionDraft.look:lookAt(sheet!,'shot',shot);
  const w=project.format==='16:9'?1920:1080,h=project.format==='16:9'?1080:1920;
  const ctx=document.createElement('canvas').getContext('2d')!,{css,font,maxWidth}=captionFont(look,w,h);ctx.font=css;
  const long=cues.flatMap((cue,i)=>ctx.measureText(cue.text).width>maxWidth-font?['Caption '+(i+1)+' is too long for one line and will be squeezed.']:[]);
  const change=(i:number,part:Partial<CaptionCue>)=>setDraft(cues.map((cue,at)=>at===i?{...cue,...part}:cue));
  const save=(next:CaptionCue[]|null)=>void act('Saving captions','/caption-cues',{sequenceId:row.sequenceId,assetId:row.assetId,revision:row.revision,cues:next}).then(ok=>{if(ok){setDraft(null);setPreview(null);}});
  return <section className="caption-cues" aria-label={'Captions for '+name}>
    <div className="audio-cue-head"><strong>{name}</strong><span className="vi-pill locked">{row.estimated?'Estimated':row.edited?'Corrected':'From recording'}</span></div>
    {row.estimated?<><p className="muted">Estimated timing from the script. Add a recording in Audio &amp; Effects to correct it.</p>
      {row.cues.map((cue,i)=><p className="caption-row" key={i}><small>{round(row.offset+cue.start)}–{round(row.offset+cue.end)}s</small> {cue.text}</p>)}</>
    :<>
      <div className="caption-columns" aria-hidden="true"><span>Start</span><span>End</span><span>Text</span><span/></div>
      {cues.map((cue,i)=><div className="caption-row" key={i}>
        <input aria-label="Start (s)" type="number" step={.05} value={round(row.offset+cue.start)} disabled={busy} onChange={event=>change(i,{start:Number(event.target.value)-row.offset})}/>
        <input aria-label="End (s)" type="number" step={.05} value={round(row.offset+cue.end)} disabled={busy} onChange={event=>change(i,{end:Number(event.target.value)-row.offset})}/>
        <input className="caption-text" aria-label="Text" type="text" maxLength={200} value={cue.text} title={cue.text} disabled={busy} onChange={event=>change(i,{text:event.target.value})}/>
        <div className="caption-row-actions"><button type="button" aria-label="Go to" title="Go to this caption in the preview" onClick={()=>seekPreview(row.offset+cue.start+.01,shot.id)}><Play size={14} aria-hidden="true"/></button>
          <button type="button" aria-label="Remove" title="Remove this caption" disabled={busy||cues.length<2} onClick={()=>setDraft(cues.filter((_,at)=>at!==i))}><X size={14} aria-hidden="true"/></button></div>
      </div>)}
      {errors.map(text=><p key={text} className="warn-text" role="alert">{text}</p>)}
      {[...warnings,...long].map(text=><p key={text} className="warn-text">{text}</p>)}
      <div className="motion-actions">
        <button type="button" disabled={busy||cues.length>=40} onClick={()=>{const last=cues.at(-1),start=Math.min(last?.end??0,Math.max(0,row.seconds-.5));setDraft([...cues,{start,end:row.seconds,text:''}]);}}>Add caption</button>
        <button type="button" className="primary" disabled={busy||!draft||!!errors.length} onClick={()=>save(cues)}>Save captions</button>
        <button type="button" disabled={busy||!draft} onClick={()=>setDraft(null)}>Discard</button>
        <button type="button" disabled={busy||!row.edited} onClick={()=>save(null)}>Reset to recording</button>
      </div>
    </>}
  </section>;
}

/** Scene Editor's Captions tab: the style, inherited from project to scene to shot, and the words and timing. */
export function CaptionsPanel({production}:{production:Production}){
  const {sheet,motionTarget:shot,scene,setCaptionDraft}=production;
  useEffect(()=>()=>setCaptionDraft(null),[setCaptionDraft]);
  if(!sheet)return null;
  // The list follows the scene and shot chosen above: one shot, one scene, or every scene.
  const sceneId=shot?.sceneId??scene;
  const sceneShot=sheet.shots.find(item=>item.sceneId===sceneId);
  const view=shot?'shot':sceneShot?'scene':'all';
  const shown=sheet.shots.filter(item=>view==='shot'?item.id===shot?.id:view==='scene'?item.sceneId===sceneId:true);
  // With a scene chosen and no shot, the style is edited at scene level through the scene's first shot; with every scene, as the project default.
  const styleShot=shot??sceneShot??sheet.shots[0];
  const where=shot?'shot':sceneShot?'scene':'project';
  const rowsOf=(item:Shot)=>sheet.captions.cues.filter(row=>row.shotId===item.id);
  const withRows=shown.filter(item=>rowsOf(item).length);
  return <>
    {!sheet.captions.enabled&&<p role="status" className="warn-text">Captions are switched off for this project in Creative Studio.</p>}
    {styleShot?<details className="caption-style" open><summary><strong>Caption style</strong><span>{levelNames[where]}</span></summary>
      <CaptionStylePanel key={shot?shot.id:where+':'+sceneId} production={production} shot={styleShot} initial={where}/></details>
      :<p className="muted">This project has no shots yet.</p>}
    <h4 className="caption-heading">Caption text and timing</h4>
    <small className="muted">Corrections change the captions only; the approved script stays as it is.</small>
    {!withRows.length?<p className="muted">{view==='shot'?'This shot has':view==='scene'?'This scene has':'No scene has'} no narration or dialogue.</p>
      :withRows.map(item=><details key={item.id} className="caption-shot-group" open={view!=='all'}>
        <summary><span>{view==='all'?item.sceneTitle+' · ':''}{item.title}</span><small>{rowsOf(item).reduce((n,row)=>n+row.cues.length,0)} captions</small></summary>
        {rowsOf(item).map(row=><CueRows key={row.sequenceId+':'+row.assetId+':'+row.revision} production={production} shot={item} row={row}/>)}</details>)}
    <small className="muted">Captions are drawn in the picture. A subtitle file comes with every exported video too.</small>
  </>;
}

import { useEffect,useState } from 'react';
import { Download,Shuffle } from 'lucide-react';
import { request } from './api.ts';
import { Progress,type Work } from './progress.tsx';
import { defaultExport,exportSizes,isTestSize } from '../shared/export.ts';
import { WATERMARK_MAX,exportMark,watermarkProblem } from '../shared/watermark.ts';
import type { Watermark } from '../shared/watermark.ts';
import type { ExportOptions,ExportRecord } from '../shared/export.ts';
import type { Project, Scene } from '../shared/model.ts';
import { oneOf,useRemembered } from './remember.ts';
import { readTitles, writeTitles } from './title-settings.ts';
import type { Titles } from './title-settings.ts';

/** A render that no longer matches the project: its shots, or the order they play in, changed since. */
export const isHistorical=(e:ExportRecord,timelineVersion:number)=>!!e.sequenceStale||(e.result?.timelineVersion??0)!==timelineVersion;
export const fileSize=(bytes:number)=>bytes>=1048576?(bytes/1048576).toFixed(1)+' MB':Math.ceil(bytes/1024)+' KB';
export const specLine=(e:ExportRecord)=>e.result?`${e.result.width}×${e.result.height} · ${e.options.fps} fps · ${e.result.seconds.toFixed(2)}s · ${e.result.audio?'Audio':'Silent'} · ${fileSize(e.result.bytes)}`:'';

export function ExportVideo({item}:{item:ExportRecord}){
  const [state,setState]=useState('loading');
  return <>
    <video key={item.id} className="export-preview" src={'/api/exports/'+item.id+'/mp4'} preload="metadata" controls playsInline
      onLoadedMetadata={()=>setState('ready')} onError={()=>setState('error')}/>
    {state==='loading'&&<Progress label="Loading rendered video"/>}
    {state==='error'&&<p className="error" role="alert">This browser could not play the rendered video.</p>}
  </>;
}
export function OutputChecks({item}:{item:ExportRecord}){
  const quality=item.result?.quality;
  if(!quality)return null;
  return <details><summary>Output checks and render metrics</summary>
    <ul className="art-links"><li>{quality.frameSamples} sampled frames · {quality.nearBlackSamples} nearly black</li>
      <li>{quality.peakDb===null?'Audio peak not measured':quality.peakDb+' dBFS audio peak'} · {quality.captionCount} caption cues</li>
      <li>{quality.stagedDistinct} unique assets staged for {quality.assetReferences} references · {quality.wallSeconds}s to render and verify</li>
      {quality.concerns.map(item=><li key={item}>{item}</li>)}</ul>
    <small>These are local technical checks, not a rating of motion, story or visual quality.</small>
  </details>;
}

/** Everything about rendering one project: its saved renders, the settings of the next one, and starting or cancelling it. */
export function useRender({project,exports,refresh,timelineVersion=0,onWorkChange}:{project:Project;exports:ExportRecord[];refresh:()=>void;timelineVersion?:number;onWorkChange?:(work:Work)=>void}){
  const [size,setSize]=useRemembered<ExportOptions['resolution']>(project.id+'.exportSize',defaultExport.resolution,oneOf(...exportSizes));
  const [options,setOptions]=useState<ExportOptions>({...defaultExport,resolution:size});
  useEffect(()=>setSize(options.resolution),[options.resolution]);
  const [titles,setTitles]=useState<Titles>(()=>readTitles(project.id));
  const patchTitle=(which:keyof Titles,value:Titles[keyof Titles])=>{const next={...titles,[which]:value};setTitles(next);writeTitles(project.id,next);};
  const [busy,setBusy]=useState(''),[status,setStatus]=useState(''),[error,setError]=useState('');
  const history=exports.filter(e=>e.project_id===project.id);
  const active=history.find(e=>e.state==='running'),wait=history.filter(e=>e.state==='queued'||e.state==='paused');
  const done=history.filter(e=>e.state==='completed'&&e.result);
  const patch=<K extends keyof ExportOptions>(key:K,value:ExportOptions[K])=>setOptions(old=>({...old,[key]:value}));
  useEffect(()=>{let live=true;request<{selectedFps?:24|30}>('/projects/'+project.id+'/sequences').then(x=>{if(live&&x.selectedFps)setOptions(old=>({...old,fps:x.selectedFps!}));}).catch(()=>{});return()=>{live=false;};},[project.id]);
  async function changeFps(value:24|30){
    const previous=options.fps;patch('fps',value);
    setError('');setStatus('');setBusy('Revalidating action visibility');onWorkChange?.({label:'Revalidating action visibility'});
    try{await request('/projects/'+project.id+'/sequences/output-rate',{fps:value});window.dispatchEvent(new Event('wanderer-output-rate-change'));setStatus('Action timing and shot readiness revalidated at '+value+' fps.');}
    catch(e){patch('fps',previous);setError(e instanceof Error?e.message:'Could not update the output frame rate.');}
    finally{setBusy('');onWorkChange?.(null);refresh();}
  }
  /** Starts a render and gives its id, or nothing when it could not start. */
  async function start(extra:Partial<ExportOptions>={}){
    setBusy('Preparing the render');setStatus('');setError('');
    try{
      const r=await request<{id:string;reused:boolean}>('/projects/'+project.id+'/export',{...options,intro:titles.intro,outro:titles.outro,...extra});
      setStatus(r.reused?'This exact video was already rendered, so it is used again.':'');return r.id;
    }catch(e){setError(e instanceof Error?e.message:'Could not start the render.');return undefined;}
    finally{setBusy('');refresh();}
  }
  async function cancel(id:string){
    setBusy('Cancelling the render');setError('');
    try{await request('/jobs/'+id+'/cancel',{});}
    catch(e){setError(e instanceof Error?e.message:'Could not cancel the render.');}
    finally{setBusy('');refresh();}
  }
  return {project,options,patch,titles,patchTitle,busy,status,error,history,active,wait,done,changeFps,start,cancel,timelineVersion};
}
export type Render=ReturnType<typeof useRender>;

const qualities:Record<ExportOptions['quality'],string>={draft:'Draft',looks:'Cinematic',delivery:'High quality'};
/** The settings of the next render in one line. */
export function settingsLine({options,titles}:Render,scenes:Scene[],mark:Watermark){
  const cards=[titles.intro.text.trim()&&'intro',titles.outro.text.trim()&&'outro'].filter(Boolean).join(' and ');
  return [options.sceneId?'Only '+(scenes.find(s=>s.id===options.sceneId)?.title??'one scene'):'Whole video',options.resolution+(isTestSize(options)?' test':''),options.fps+' fps',qualities[options.quality]+(options.quality==='delivery'?'':' quality'),exportMark(mark)?'watermark '+mark.text.trim():'no watermark',cards?'with '+cards:'no intro or outro'].join(', ');
}
export function RenderSettings({render,scenes,disabled,watermark,onWatermark,picks}:{render:Render;scenes:Scene[];disabled:boolean;watermark:Watermark;onWatermark:(next:Watermark)=>void;/** Texts offered with one click. */picks:string[]}){
  const {options,patch,titles,patchTitle,changeFps}=render,problem=watermarkProblem(watermark.text);
  const seconds=(which:keyof Titles,label:string)=><label>{label} seconds<input type="number" aria-label={label+' seconds'} min={1} max={6} step={0.5} value={titles[which].seconds} onChange={e=>patchTitle(which,{...titles[which],seconds:Math.min(6,Math.max(1,Number(e.target.value)||1))})}/></label>;
  return <>
    <fieldset className="creative-fields" disabled={disabled}><legend>Quality</legend>
      <label>Resolution<select aria-label="Export resolution" value={options.resolution} onChange={e=>patch('resolution',e.target.value as ExportOptions['resolution'])}>
        {exportSizes.map(size=><option key={size} value={size}>{size}{isTestSize({resolution:size})?' (test)':''}</option>)}</select></label>
      <label>Quality<select value={options.quality} onChange={e=>patch('quality',e.target.value as ExportOptions['quality'])}>
        <option value="draft">Draft</option><option value="looks">Cinematic</option><option value="delivery">High quality</option></select></label>
      {isTestSize(options)&&<small className="muted">A small video for testing. It cannot be posted. For the fastest test, also choose Draft, and one scene under Advanced.</small>}
    </fieldset>
    <fieldset className="creative-fields" disabled={disabled}><legend>Titles</legend>
      <label>Intro title<input aria-label="Intro title" maxLength={120} placeholder="No intro" value={titles.intro.text} onChange={e=>patchTitle('intro',{...titles.intro,text:e.target.value})}/></label>
      {seconds('intro','Intro')}
      <label>Outro title<input aria-label="Outro title" maxLength={120} placeholder="No outro" value={titles.outro.text} onChange={e=>patchTitle('outro',{...titles.outro,text:e.target.value})}/></label>
      {seconds('outro','Outro')}
    </fieldset>
    <fieldset className="creative-fields" disabled={disabled}><legend>Watermark</legend>
      <label className="checkline"><input type="checkbox" checked={watermark.on} onChange={e=>onWatermark({...watermark,on:e.target.checked})}/> Show a faint watermark</label>
      <label>Watermark text<input aria-label="Watermark text" value={watermark.text} disabled={!watermark.on} aria-invalid={!!problem||undefined} onChange={e=>onWatermark({...watermark,text:e.target.value})}/></label>
      {watermark.on&&<div className="inline">{[...new Set(picks.map(pick=>[...pick.trim()].slice(0,WATERMARK_MAX).join('').trim()))].filter(pick=>pick&&pick!==watermark.text&&!watermarkProblem(pick)).map(pick=><button key={pick} type="button" className="subtle" onClick={()=>onWatermark({...watermark,text:pick})}>Use “{pick}”</button>)}
        <button type="button" className="subtle" onClick={()=>onWatermark({...watermark,shuffle:watermark.shuffle+1})}><Shuffle size={14}/> Shuffle places</button></div>}
      {problem?<p role="alert" className="error">{problem}</p>:<small className="muted">It sits in a different place in each scene, away from faces. Render again to see a change in the video.</small>}
    </fieldset>
    <fieldset className="creative-fields" disabled={disabled}><legend>Advanced</legend>
      <label>What to render<select aria-label="Export scope" value={options.sceneId??''} onChange={e=>patch('sceneId',e.target.value||null)}>
        <option value="">Whole video</option>{scenes.map(s=><option key={s.id} value={s.id}>{s.title}</option>)}</select></label>
      <label>Frame rate<select aria-label="Export frame rate" value={options.fps} onChange={e=>void changeFps(Number(e.target.value) as 24|30)}>
        <option value={24}>24 fps</option><option value={30}>30 fps</option></select></label>
      <label>Scene cuts<select value={options.transition} onChange={e=>patch('transition',e.target.value as ExportOptions['transition'])}>
        <option>Cut</option><option>Dip to black</option></select></label>
    </fieldset>
  </>;
}

/** Video Production: the last saved render of the whole project, when there is one. */
export function RenderedPreview({project,exports,refresh,timelineVersion=0}:{project:Project;exports:ExportRecord[];refresh:()=>void;timelineVersion?:number}){
  const {active,wait,done,busy,error,cancel}=useRender({project,exports,refresh,timelineVersion});
  const eligible=done.filter(e=>!e.options.sceneId),selected=eligible.find(e=>!isHistorical(e,timelineVersion))??eligible[0];
  // Before the first export there is nothing to show beside the video itself.
  if(!selected&&!active&&!wait.length)return null;
  return <section className="panel artwork-panel export-panel" aria-label="Rendered project preview">
    <div className="line"><h2>Rendered project preview</h2><span className="tag">Native HyperFrames · Local</span></div>
    <p className="muted">The last saved export is shown below. Re-export if you’ve made edits since it was rendered.</p>
    {active&&<div className="provider-card"><Progress label={active.stage} done={active.done} total={active.total}/>
      <button className="subtle" disabled={!!busy} onClick={()=>void cancel(active.id)}>Cancel native export</button></div>}
    {!!wait.length&&<p className="muted">{wait.length} project export(s) queued or paused. Open Jobs to prioritize, pause, resume or cancel.</p>}
    {busy&&<Progress label={busy}/>}
    {error&&<p role="alert" className="error">{error}</p>}
    {selected?.result?<section className="form">
      <h3>Rendered project</h3>
      {selected.sequenceStale&&<p className="message">Historical render. Sequence approvals or inputs changed; render again for the current production.</p>}
      {(selected.result.timelineVersion??0)!==timelineVersion&&<p className="message">Timeline changed since this render. It is still playable, but export again for the current timeline.</p>}
      <ExportVideo key={selected.id} item={selected}/>
      <small>{specLine(selected)}</small>
      <OutputChecks item={selected}/>
      <div className="inline"><a href={'/api/exports/'+selected.id+'/mp4'} download="WanderHub-export.mp4"><Download size={15}/> Download MP4</a>
      {selected.result.srt&&<a href={'/api/exports/'+selected.id+'/srt'} download="WanderHub-captions.srt">Download SRT</a>}</div>
    </section>:<p className="muted">No verified project render yet.</p>}
  </section>;
}

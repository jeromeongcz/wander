import {useEffect,useState} from 'react';
import {CircleAlert,CircleCheck,CircleDashed,Download,Film,LoaderCircle,RefreshCw,Send,SlidersHorizontal} from 'lucide-react';
import {Progress,type Work} from './progress.tsx';
import {StepBar} from './step-bar.tsx';
import {DrawnCover} from './drawn-cover.tsx';
import {ExportVideo,OutputChecks,RenderSettings,isHistorical,settingsLine,specLine,useRender} from './export.tsx';
import {PostText,type PostFacts} from './publish.tsx';
import {ThumbnailMaker,type ThumbState} from './thumbnail-maker.tsx';
import {usePostWords} from './post-words.tsx';
import {FacebookCard,PostDialog,type FacebookState} from './facebook.tsx';
import {usePublishKit} from './publish-kit.ts';
import {request} from './api.ts';
import {exportMark,watermarkProblem,type Watermark} from '../shared/watermark.ts';
import type {PublishKit} from '../shared/publish.ts';
import type {Asset,Job,Project,Scene} from '../shared/model.ts';
import type {Creative} from '../shared/creative.ts';
import {isTestSize,type ExportRecord} from '../shared/export.ts';
import './publish-step.css';

type Step={id:string;state:'done'|'todo'|'working'|'none';text:string};
const icons={done:CircleCheck,todo:CircleAlert,working:LoaderCircle,none:CircleDashed};
const show=(id:string)=>{const card=document.getElementById(id);card?.scrollIntoView({block:'start',behavior:document.documentElement.dataset.motion==='reduced'||matchMedia('(prefers-reduced-motion:reduce)').matches?'auto':'smooth'});card?.focus({preventScroll:true});};

/** Step 4: the finished video, and everything that goes out with it. */
export function PublishStep({facebook,jobs,watermark,project,scenes,assets,exports,saved,plan,online,refresh,timelineVersion=0,work,onWorkChange,back}:{facebook?:FacebookState;jobs:Job[];watermark:Watermark;project:Project;scenes:Scene[];assets:Asset[];exports:ExportRecord[];saved?:PublishKit;plan?:Creative;
  online:boolean;refresh:()=>void;timelineVersion?:number;work?:Work;onWorkChange:(work:Work)=>void;back:()=>void}){
  const render=useRender({project,exports,refresh,timelineVersion,onWorkChange}),editor=usePublishKit({project,saved,plan,watermark,refresh}),{kit}=editor,mark=kit.watermark??watermark;
  const [view,setView]=useState(''),[firstShot,setFirstShot]=useState(''),[thumb,setThumb]=useState<ThumbState|null>(null),[facts,setFacts]=useState<PostFacts|null>(null),words=usePostWords(project.id),[posting,setPosting]=useState(false);
  useEffect(()=>{let live=true;void request<PostFacts>('/projects/'+project.id+'/publish/facts').then(x=>{if(live)setFacts(x);}).catch(()=>{});return()=>{live=false;};},[project.id]);
  const {active,wait,done,busy}=render,old=(e:ExportRecord)=>isHistorical(e,timelineVersion);
  const whole=done.filter(e=>!e.options.sceneId),fresh=whole.filter(e=>!old(e)),current=fresh.find(e=>!isTestSize(e.options)),test=current?undefined:fresh[0],shown=done.find(e=>e.id===view)??current??test??whole[0]??done[0];
  useEffect(()=>{let live=true;if(!shown)void request<{shots:{id:string}[]}>('/projects/'+project.id+'/sequences').then(x=>{if(live)setFirstShot(x.shots[0]?.id??'');}).catch(()=>{});return()=>{live=false;};},[project.id,!shown]);
  const start=async()=>{const id=await render.start({watermark:exportMark(mark)});if(id)setView(id);};
  const off=!scenes.length||!online||!!busy||!!watermarkProblem(mark.text);
  const images=assets.filter(a=>a.mime.startsWith('image/')&&scenes.some(s=>s.id===a.scene_id));
  const video:Step={id:'publish-video',...(active?{state:'working',text:'Rendering'}:wait.length?{state:'working',text:'Waiting to render'}:current?{state:'done',text:'Video ready'}:test?{state:'todo',text:'Only a test video'}:whole.length?{state:'todo',text:'Video out of date'}:{state:'todo',text:'No video yet'})};
  const text:Step={id:'publish-text',...(kit.title.trim()&&kit.description.trim()?{state:'done',text:'Post text ready'}:{state:'todo',text:kit.title.trim()?'Description needed':'Title needed'})};
  const picture:Step={id:'publish-thumb',...(thumb==='ready'?{state:'done',text:'Thumbnail chosen'}:thumb==='old'?{state:'todo',text:'Thumbnail out of date'}:{state:'none',text:'No thumbnail yet'})};
  const sending=facebook?.posts.find(p=>p.projectId===project.id&&['uploading','sending'].includes(p.state)),sent=facebook?.posts.some(p=>p.projectId===project.id&&p.exportId===current?.id&&['posted','draft','processing'].includes(p.state)),linked=!!facebook?.page&&!facebook.expired;
  const page:Step={id:'publish-facebook',...(sending?{state:'working',text:'Sending to Facebook'}:sent?{state:'done',text:'Sent to Facebook'}:linked?{state:'done',text:'Page connected'}:{state:facebook?.expired?'todo':'none',text:facebook?.expired?'Sign in to Facebook again':'Facebook not connected'})};
  const steps=[video,...(thumb?[picture]:[]),text,...(facebook?[page]:[])],missing=!current?(test?'For the final video, choose 720p or 1080p in Video settings':whole.length?'You made changes after the last render':'Render the video to finish'):text.state==='todo'?text.text:'Ready to download and post';
  const save=(id:string)=>{const link=document.createElement('a');link.href='/api/exports/'+id+'/mp4';link.download='WanderHub-export.mp4';link.click();};
  return <>
    <div className="publish-step">
      <ul className="publish-progress" aria-label="What is ready">{steps.map(s=>{const Icon=icons[s.state];return <li key={s.id}><button type="button" data-state={s.state} onClick={()=>show(s.id)}><Icon size={17} aria-hidden="true"/>{s.text}</button></li>;})}</ul>
      <div className="publish-grid">
        <div className="publish-column">
          <section className="panel form publish-card publish-video" id="publish-video" tabIndex={-1} aria-label="Finished video" data-tall={project.format==='9:16'||undefined}>
            {shown?.result?<>
              {!old(shown)&&isTestSize(shown.options)&&<p className="message">This is a small test video ({shown.options.resolution}). To post it, choose 720p or 1080p in Video settings and render again.</p>}
              {old(shown)&&<div className="message publish-stale"><span>{shown===whole[0]||!current&&!test?'You made changes after this render.':'This is an older render.'}</span><button type="button" disabled={off||!!active} onClick={()=>void start()}><RefreshCw size={15}/> Render again</button></div>}
              <ExportVideo key={shown.id} item={shown}/>
              <div className="publish-video-meta"><small>{shown.options.sceneId?'One scene · ':''}{specLine(shown)}</small>
                {shown.result.srt&&<a href={'/api/exports/'+shown.id+'/srt'} download="WanderHub-captions.srt">Subtitles</a>}
                <a href={'/api/exports/'+shown.id+'/mp4'} download="WanderHub-export.mp4"><Download size={15}/> Download</a>
                {!old(shown)&&<button type="button" disabled={off||!!active} onClick={()=>void start()}><RefreshCw size={15}/> Render again</button>}</div>
              {!!shown.result.quality?.unmarked?.length&&<p className="muted">No watermark on {shown.result.quality.unmarked.join(', ')}: no place there was clear of faces and text.</p>}
              {done.length>1&&<label>Versions<select aria-label="Saved export" value={shown.id} onChange={e=>setView(e.target.value)}>
                {done.map(e=><option key={e.id} value={e.id}>{new Date(e.updated).toLocaleString()} · {e.options.sceneId?'One scene':'Whole video'} · {e.options.resolution}{old(e)?' · Older':''}</option>)}</select></label>}
            </>:!active&&<DrawnCover projectId={project.id} format={project.format} fps={render.options.fps} shotId={firstShot} label="Render video" note="Made on this computer, no AI" icon={<Film size={30} style={{fill:"none"}}/>} work={busy} disabled={off||!!wait.length} onClick={()=>void start()}/>}
            {active&&<div className="provider-card"><Progress label={active.stage} done={active.done} total={active.total}/>
              <button type="button" className="subtle" disabled={!!busy} onClick={()=>void render.cancel(active.id)}>Cancel render</button></div>}
            {!!wait.length&&<p className="muted">{wait.length} render(s) waiting or paused. Open Jobs to resume, reorder or cancel.</p>}
            {busy&&shown&&<Progress label={busy}/>}
            {render.status&&<p role="status">{render.status}</p>}
            {render.error&&<p role="alert" className="error">{render.error}</p>}
          </section>
          <details className="panel publish-settings"><summary><SlidersHorizontal size={18} aria-hidden="true"/><span><strong>Video settings</strong><small>{settingsLine(render,scenes,mark)}</small></span><em>Change</em></summary>
            <RenderSettings render={render} scenes={scenes} disabled={!!busy||!online} watermark={mark} onWatermark={watermark=>editor.patch({watermark})} picks={[project.title,...(facebook?.page?[facebook.page.name]:[])]}/></details>
          {!!render.history.length&&<details className="panel publish-settings publish-details"><summary><span><strong>Details</strong><small>Technical checks and render history</small></span><em>Open</em></summary>
            <p className="muted">Rendered on this computer with native HyperFrames, one video at a time. No AI provider is called.</p>
            {shown&&<OutputChecks item={shown}/>}
            <ul className="art-links">{render.history.slice(0,12).map(e=><li key={e.id}><strong>{e.stage}</strong> · {e.options.resolution} · {new Date(e.created).toLocaleString()}
              {e.detail&&<p className="muted">{e.detail}</p>}</li>)}</ul></details>}
        </div>
        <div className="publish-column">
          <div className="publish-thumb"><ThumbnailMaker projectId={project.id} format={project.format} title={project.title} names={Object.fromEntries((plan?.draft?.characters??[]).flatMap(c=>c.identity?.id?[[c.identity.id,c.name]]:[]))} editor={editor} words={words} disabled={!online} onState={setThumb}/>
            {/* Pictures of older projects; drawn projects use the Thumbnail maker. */}
            {(images.length>0||kit.thumbnailAssetId)&&<section className="panel form" aria-label="Saved thumbnail"><label>Thumbnail<select value={kit.thumbnailAssetId??''} onChange={e=>editor.patch({thumbnailAssetId:e.target.value||null})}>
              <option value="">None selected</option>{images.map(a=><option key={a.id} value={a.id}>{scenes.find(s=>s.id===a.scene_id)?.title??'Scene'} · {a.name}</option>)}</select></label>
              {kit.thumbnailAssetId&&<div className="inline"><img className="kit-thumb" src={'/api/assets/'+kit.thumbnailAssetId} alt="Selected thumbnail"/>
                <a href={'/api/assets/'+kit.thumbnailAssetId} download="WanderHub-thumbnail"><Download size={15}/> Download thumbnail</a></div>}</section>}</div>
          <PostText editor={editor} words={words} facts={facts} language={plan?.config.language??'English'} pageTone={facebook?.defaults?.tone} disabled={!online}/>
          {facebook&&<FacebookCard credits={facts?.credits} fb={facebook} projectId={project.id} kit={kit} jobs={jobs} disabled={!online} thumbnail={!!kit.thumbnail?.drawn} tall={project.format==='9:16'} canPost={!!current} onPost={()=>setPosting(true)}/>}
        </div>
      </div>
    </div>
    {words.dialog}
    {posting&&<PostDialog projectId={project.id} editor={editor} tall={project.format==='9:16'} onClose={()=>setPosting(false)}/>}
    <StepBar icon={Send} step={4} title="Publish & Export" work={active?{label:active.stage,value:active.total?Math.round((active.done??0)/active.total*100):undefined}:busy?{label:busy}:work} status={missing} back={{label:'Video Production',onClick:back}}>
      {current&&linked&&<button type="button" className="primary plan-bar-approve" disabled={!online||!!sending} onClick={()=>setPosting(true)}><Send size={16}/> Post to Facebook</button>}
      {current?<button type="button" className={(linked?'':'primary ')+'plan-bar-approve'} onClick={()=>save(current.id)}><Download size={16}/> Download video</button>
        :<button type="button" className="primary plan-bar-approve" disabled={off||!!active||!!wait.length} onClick={()=>void start()}><Film size={16}/> Render video</button>}
    </StepBar>
  </>;
}

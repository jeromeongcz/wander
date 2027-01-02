import {wantsSequences} from '../shared/sequences.ts';
import {copyText} from './copy-text.ts';
import { AiConfirmDialog, AiMark } from './ai-confirm.tsx';
import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { ListChecks, ArrowLeft, ArrowRight, Bell, Check, ChevronRight, CircleAlert, Clapperboard, Film, Folder, House,
  Compass, Cpu, Globe, Image, Languages, Layers, Menu, Palette, Plus, Settings as Gear, Sparkles, Upload, X, Trash2, MessagesSquare } from 'lucide-react';
import { request } from './api.ts';
import { planStash } from './plan-stash.ts';
import { sceneKey } from '../shared/scene-selection.ts';
import { Elapsed, JobProgress, Progress, workOf, type Work } from './progress.tsx';
import { RenderedPreview } from './export.tsx';
import { ArtworkLibrary } from './artwork.tsx';
import { MotionEffectLibrary } from './motion-effect-library.tsx';
import { Dialog } from './dialog.tsx';
import { routeFor, type CardText } from '../shared/discovery.ts';
import { projectFromStory } from '../shared/discovery-project.ts';
import { AiSettings } from './ai-settings.tsx';
import { ProjectEditForm, ProjectMenu } from './project-menu.tsx';
import { ProjectFilters } from './project-filters.tsx';
import {filterProjects, isExported, noFilter, projectTabs, type ProjectTab,synopsisOf} from './project-filter.ts';
import { oneOf, useRemembered } from './remember.ts';
import { StepBar } from './step-bar.tsx';
import { CreateWithAi } from './create-with-ai.tsx';
import { Storyboard } from './storyboard.tsx';
import {studioRoute,newVideoId} from '../shared/studio-navigation.ts';
import { JobToasts } from './job-toast.tsx';
import { PublishStep } from './publish-step.tsx';
import { watermarkOf } from '../shared/publish.ts';
import { configDefault, languages } from '../shared/creative.ts';
import { currentWorld, defaultWorld } from '../shared/stick3d/looks.mjs';
import { generationDefaults, migrateVisualConfig, renderingStyles } from '../shared/image-generation-v2.ts';
import { characterStyles, renderingStyleByName } from '../shared/rendering-styles.ts';
import { styleThumbnail } from './style-thumbnail.ts';
import { SampleGrid } from './concept-samples.tsx';
import type { CreativeConfig } from '../shared/creative.ts';
import { Settings, useSettings } from './settings.tsx';
import { AudioAssets } from './audio-assets.tsx';
import { MediaLibrary } from './stick-library.tsx';
import { ProductionSettings, type ProductionSettingTab } from './production-settings.tsx';
import { gateMessages, kinds, steps } from '../shared/model.ts';
import type { Job, Project, Scene, State } from '../shared/model.ts';
import {coalesce} from '../shared/coalesce.ts';
import {NextTime} from './facebook.tsx';
import {getPreviewBuildInfo,isPreview,resetPreviewData} from './preview/demo-api.ts';

const CreativePlanner=lazy(()=>import('./creative.tsx').then(module=>({default:module.CreativePlanner})));
const ImportExport=lazy(()=>import('./import-export.tsx').then(module=>({default:module.ImportExport})));
const SequenceProduction=lazy(()=>import('./sequence-production.tsx').then(module=>({default:module.SequenceProduction})));
const ProjectCover=lazy(()=>import('./project-cover.tsx'));
const SeriesStudio=lazy(()=>import('./series.tsx').then(module=>({default:module.SeriesStudio})));
const Socials=lazy(()=>import('./socials.tsx').then(module=>({default:module.Socials})));
const StoryDiscovery=lazy(()=>import('./discovery.tsx').then(module=>({default:module.StoryDiscovery})));
const Worlds = lazy(()=>import('./worlds.tsx').then(m=>({default:m.Worlds})));
const WorldPicker = lazy(()=>import('./worlds.tsx').then(m=>({default:m.WorldPicker})));
const panelLoading=<p role="status" className="muted">Loading workspace section…</p>;

const initial:State={projects:[],scenes:[],assets:[],jobs:[],notices:[],unread:0,aiRoutes:{default:null,overrides:{}},aiLimits:[],creative:{},library:[],artLayers:[],motion:{},sound:{},exports:[],timelines:{},publish:{},gates:{},imagegen:{results:[],requirements:[]},series:[]};
const nav=[['Home',House],['Create',Sparkles],['Create Video',Film],['Projects',Folder],['Story Discovery',Compass],['Assets',Image],['Socials',MessagesSquare],['Settings',Gear]] as const;
const navShort:Record<string,string>={'Story Discovery':'Discover'};
// Series is out of the navigation for now; its page is kept.
type Page=typeof nav[number][0]|'Workspace'|'Series';
type DialogType='jobs'|'notices'|'rename'|null;
const unsavedId=newVideoId;
const newVideo:Project={id:unsavedId,title:'',title_custom:0,kind:kinds[0],format:'9:16',premise:'',step:0,updated:0};
const date=(ms:number)=>new Date(ms).toLocaleString([], {dateStyle:'medium',timeStyle:'short'});
const pageNames:readonly string[]=nav.map(n=>n[0]);
const savedView=():{page?:string;setting?:string}=>{
  try{const v=JSON.parse(localStorage.getItem('wanderer.view')||'null');return v&&typeof v==='object'?v:{};}catch{return {};}
};
// Opening the page saves the form, also when nothing was filled in. An empty form from before 9:16 was the default takes the new one.
const loadNewVideo=():Project=>{try{const saved=JSON.parse(localStorage.getItem('wanderer.newVideo')||'null');if(!saved||typeof saved!=='object')return newVideo;return {...newVideo,...saved,...(saved.portrait||saved.title||saved.premise?{}:{format:newVideo.format})};}catch{return newVideo;}};
const newVideoConfigDefault:CreativeConfig={...configDefault,autoLength:true,renderingStyle:characterStyles.at(-1)!,world3d:defaultWorld,town:'built-in-isidro',storyPlan:true,generation:{...generationDefaults,productionMode:'guided'},details:{research:'automatic',fields:{'Production plan format':'Sequences','Preferred asset reuse level':'Reuse compatible approved artwork first'}}};
// The same for the artwork style: an empty form from before Cinematic Cartoon was the default takes it, and a removed style is replaced.
const loadNewVideoConfig=():CreativeConfig=>{try{const saved=JSON.parse(localStorage.getItem('wanderer.newVideo.config')||'null'),form=JSON.parse(localStorage.getItem('wanderer.newVideo')||'null');const config=saved&&typeof saved==='object'?{...newVideoConfigDefault,...saved}:newVideoConfigDefault;return {...config,renderingStyle:form?.styled||form?.title||form?.premise?characterStyles.find(name=>name===migrateVisualConfig(config).renderingStyle)??newVideoConfigDefault.renderingStyle:newVideoConfigDefault.renderingStyle,world3d:currentWorld(config.world3d)||defaultWorld,details:{...config.details,fields:{...config.details?.fields,'Production plan format':'Sequences'}}};}catch{return newVideoConfigDefault;}}
const errorMessage=(e:unknown)=>e instanceof Error?e.message:'Something went wrong.';

function Dropdown({title,close,children,kind}:{title:string;close:()=>void;children:ReactNode;kind?:'jobs'|'notices'}) {
  const ref=useRef<HTMLDivElement>(null);
  useEffect(()=>{
    const away=(e:MouseEvent)=>{const el=e.target as Element|null;if(!ref.current?.contains(el)&&!el?.closest('[data-drop-trigger]'))close();};
    const key=(e:KeyboardEvent)=>{if(e.key==='Escape')close();};
    document.addEventListener('mousedown',away);document.addEventListener('keydown',key);
    return()=>{document.removeEventListener('mousedown',away);document.removeEventListener('keydown',key);};
  },[close]);
  return <div ref={ref} className={'dropdown'+(kind?' compact-activity-drop drop-'+kind:'')} role="dialog" aria-label={title}>
    <div className="dialog-title"><h2>{title}</h2><button className="icon" aria-label="Close" onClick={close}><X/></button></div>
    {children}
  </div>;
}

type RecoveryPreview={narrativeRecovery?:{token:string;scenes:number;duration:number;missingSeconds:number};candidate?:unknown;proposedCandidate?:unknown;proposalCorrections?:string[];token?:string;corrections:string[];issues:string[];scenes?:number;shots?:number};
function CreativeRecovery({job,close,done}:{job:Job;close:()=>void;done:()=>void}){
  const [raw,setRaw]=useState(''),[preview,setPreview]=useState<RecoveryPreview|null>(null);
  const [busy,setBusy]=useState(false),[problem,setProblem]=useState('');
  const run=async(mode:'load'|'check'|'apply'|'narrative',candidate?:unknown)=>{
    setBusy(true);setProblem('');
    try{
      if(mode==='apply'||mode==='narrative'){
        const token=mode==='narrative'?preview?.narrativeRecovery?.token:preview?.token;
        if(!token)return;
        await request('/jobs/'+job.id+'/creative-recover',{token,...(mode==='narrative'?{mode:'narrative',confirm:true}:{}),...(preview?.candidate===undefined?{candidate:raw}:{})});
        done();
      }else{
        const result=await request<RecoveryPreview>('/jobs/'+job.id+'/creative-recover-preview',mode==='load'?{}:{candidate:candidate??raw});
        if(result.candidate!==undefined)setRaw(JSON.stringify(result.candidate,null,2));
        setPreview(result);
      }
    }catch(e){setProblem(e instanceof Error?e.message:'Could not check this result.');}
    finally{setBusy(false);}
  };
  useEffect(()=>{void run('load');},[job.id]);
  return <Dialog title="Review saved AI result" close={close}>
    <div className="form dialog-form">
      <p>No AI request. Your current draft stays unchanged until you choose Use saved result.</p>
      {busy&&<progress aria-label="Checking saved response"/>}
      {problem&&<p className="error" role="alert">{problem}</p>}
      {preview?.token&&<p>{preview.scenes} scenes · {preview.shots} shots. Ready to import as a draft, not approve.</p>}
      {!!preview?.corrections.length&&<div><strong>Local corrections</strong><ul>{preview.corrections.map((s,i)=><li key={i}>{s}</li>)}</ul></div>}
      {!!preview?.issues.length&&<div role="alert"><strong>Fix before using this result</strong><ul>{preview.issues.map((s,i)=><li key={i}>{s}</li>)}</ul></div>}
      {preview?.proposedCandidate!==undefined&&<div className="form message"><strong>Local recovery proposal — review required</strong><p>Review the proposed changes before using this result.</p><ul>{preview.proposalCorrections?.map((line,i)=><li key={i}>{line}</li>)}</ul><button type="button" disabled={busy} onClick={()=>{const candidate=preview.proposedCandidate;setRaw(JSON.stringify(candidate,null,2));void run('check',candidate);}}>Load proposed corrections &amp; validate</button></div>}
      {preview?.narrativeRecovery&&<div className="form message"><strong>Recover narrative outline only</strong><p>{preview.narrativeRecovery.scenes} scenes · {preview.narrativeRecovery.duration}s of narrative can be recovered. {preview.narrativeRecovery.missingSeconds>0?preview.narrativeRecovery.missingSeconds+'s still need script scenes.':'Review and approve the recovered script.'} This creates a staged script draft without importing malformed technical production details. Earlier saved versions remain available.</p><button type="button" disabled={busy} onClick={()=>void run('narrative')}>Recover narrative outline</button></div>}
      {raw&&<details><summary>Edit saved response (advanced)</summary>
        <label>Plan JSON<textarea value={raw} rows={9} disabled={busy} onChange={e=>{setRaw(e.target.value);setPreview(null);}}/></label>
        <button type="button" disabled={busy} onClick={()=>void run('check')}>Validate edits locally</button>
      </details>}
      <div className="inline"><button type="button" onClick={close} disabled={busy}>Close</button>
        <button type="button" className="primary" disabled={busy||!preview?.token} onClick={()=>void run('apply')}>Use saved result</button></div>
    </div>
  </Dialog>;
}
type ResponseHistoryPage={items:{id:string;job_id:string;ordinal:number;created:number;bytes:number;process:string;state:string;rejected:boolean;spec?:{stage?:string;sceneId?:string;version?:number};route?:{provider:string;model:string;reasoning:string};result_meta?:{usage?:{input?:number;output?:number;reasoning?:number}}}[];nextOffset:number|null;total:number};
type RetentionPreview={token:string;count:number;bytes:number};
function OriginalResponse({raw}:{raw:string}){
  const [feedback,setFeedback]=useState('');
  async function copy(){
    try{await copyText(raw);setFeedback('Copied to clipboard.');}
    catch{setFeedback('Could not copy. Select and copy the response below.');}
  }
  return <>
    <div className="inline"><button type="button" onClick={()=>void copy()}>Copy JSON</button>{feedback&&<small role="status">{feedback}</small>}</div>
    <label>Original response<textarea readOnly value={raw} rows={10} style={{width:'100%',fontFamily:'monospace'}}/></label>
  </>;
}
function ResponseHistory({project,close}:{project:Project;close:()=>void}){
  const [page,setPage]=useState<ResponseHistoryPage|null>(null),[offset,setOffset]=useState(0);
  const [raw,setRaw]=useState<string|null>(null),[selected,setSelected]=useState(''),[problem,setProblem]=useState(''),[busy,setBusy]=useState(false);
  const [keep,setKeep]=useState('50'),[preview,setPreview]=useState<RetentionPreview|null>(null);
  const base='/projects/'+project.id+'/creative/';
  async function load(next:number){
    setBusy(true);setProblem('');setRaw(null);setSelected('');setPreview(null);
    try{setPage(await request<ResponseHistoryPage>(base+'response-history?offset='+next));setOffset(next);}
    catch(e){setProblem(errorMessage(e));}finally{setBusy(false);}
  }
  useEffect(()=>{void load(0);},[project.id]);
  async function view(id:string){
    setBusy(true);setProblem('');setRaw(null);setSelected(id);
    try{const data=await request<{result:string}>(base+'response-detail',{receipt:id});setRaw(data.result);}
    catch(e){setProblem(errorMessage(e));}finally{setBusy(false);}
  }
  async function cleanup(apply:boolean){
    setBusy(true);setProblem('');
    try{const data=await request<RetentionPreview>(base+'response-retention',{keep:Number(keep),...(apply&&preview?{token:preview.token,confirm:true}:{})});if(apply){await load(0);}else setPreview(data);}
    catch(e){setProblem(errorMessage(e));setPreview(null);}finally{setBusy(false);}
  }
  return <Dialog title="AI response history" close={close}><div className="form dialog-form">
    <strong>{project.title}</strong><p className="muted">Original provider responses, saved locally. Viewing them does not use AI or change the draft.</p>
    {busy&&<progress aria-label="Loading response history"/>}{problem&&<p role="alert" className="error">{problem}</p>}
    {page&&<><small>{page.total} saved responses · {page.items.length?offset+1:0}–{offset+page.items.length}</small>
      {page.items.map(item=><div key={item.id} className="panel form"><strong>{item.spec?.stage??item.process} · response {item.ordinal}</strong><small>{date(item.created)} · {item.state} · {Math.ceil(item.bytes/1024)} KB</small><small>{item.route?.provider} · {item.route?.model}{item.rejected?' · recovery candidate retained':''}</small>{item.result_meta?.usage&&<small>Tokens: {item.result_meta.usage.input??'unknown'} input · {item.result_meta.usage.output??'unknown'} output</small>}<button disabled={busy} type="button" onClick={()=>void view(item.id)}>View original response</button>{selected===item.id&&raw!==null&&<OriginalResponse raw={raw}/>}</div>)}
      <div className="inline"><button type="button" disabled={busy||offset===0} onClick={()=>void load(Math.max(0,offset-25))}>Previous</button><button type="button" disabled={busy||page.nextOffset===null} onClick={()=>{if(page.nextOffset!==null)void load(page.nextOffset);}}>Next</button></div></>}
    <details><summary>Manage completed response retention</summary><p>Optional cleanup of older completed raw responses only. Failed, interrupted, cancelled and recovery candidates are protected. Drafts, artwork and reusable response cache are not deleted.</p>
      <label>Keep newest completed responses<input type="number" min={0} max={100000} step={1} value={keep} onChange={e=>{setKeep(e.target.value);setPreview(null);}}/></label>
      <button type="button" disabled={busy||keep===''||!Number.isSafeInteger(Number(keep))||Number(keep)<0||Number(keep)>100000} onClick={()=>void cleanup(false)}>Preview cleanup</button>
      {preview&&<div className="form"><p>{preview.count} responses · {Math.ceil(preview.bytes/1024)} KB eligible for deletion.</p><button type="button" className="danger" disabled={busy||preview.count===0} onClick={()=>void cleanup(true)}>Confirm deleting {preview.count} completed responses</button></div>}
    </details><button type="button" onClick={close}>Close</button>
  </div></Dialog>;
}
function ProjectTitle({project,busy,save,followPlan}:{project:Project;busy:boolean;save:(title:string)=>void;followPlan:()=>void}) {
  const following=project.title_custom===0;
  const [title,setTitle]=useState(following?'':project.title);
  const changed=title.trim()!==(following?'':project.title);
  const saveTitle=()=>{
    if(busy||!changed)return;
    if(title.trim())save(title.trim());
    else followPlan();
  };
  return <div className="project-title-field">
    <label><span>Project title <small>(optional)</small></span>
      <input maxLength={100} value={title} placeholder={following&&project.title!=='Untitled video'?project.title:'Named from your creative plan'}
        onChange={e=>setTitle(e.target.value)} onKeyDown={e=>{if(e.key==='Enter'&&!e.nativeEvent.isComposing){e.preventDefault();saveTitle();}}}/>
    </label>
    <div className="inline">
      <button type="button" disabled={busy||!changed} onClick={saveTitle}>Save title</button>
      {!following&&<button type="button" className="text-button" disabled={busy} onClick={followPlan}>Use plan title</button>}
    </div>
  </div>;
}

// What the provider itself said ran. It arrives only with a successful result, and some providers never report the reasoning level.
function reportedModel(job:Job){
  const model=job.resultMeta?.actualModel,reasoning=job.resultMeta?.actualReasoning,provider=job.route?.provider??'The provider';
  if(job.state==='running')return 'Model used: reported when the run finishes.';
  if(!model)return job.resultMeta||job.state==='completed'?`Model used: ${provider} did not report it.`:'Model used: unavailable; the provider did not return a completed result.';
  return `Model used: ${model} · reasoning level: ${reasoning??`not reported by ${provider}`}.`;
}
function JobRow({job,scene,project,open,full,cancel,manage}:{job:Job;scene:Scene|undefined;project:Project|undefined;open?:()=>void;full?:boolean;cancel:()=>void;manage:(action:string)=>void}) {
  const proposalReady=job.state==='completed'&&['Repair proposal ready','Repair results saved','No repair suggested'].includes(job.stage);
  const jobTitle=proposalReady?'AI motion repair':job.name;
  return <li className="job-row">
    <div className="job-icon">{job.route?<Sparkles size={16}/>:<Upload size={16}/>}</div>
    <div className="job-content">
      <strong className="truncate" title={jobTitle}>{jobTitle}</strong>
      <small className="job-meta">{project?.title??scene?.title??(job.process==='discovery'?'Ideas':job.process==='story-dna'?'Story Discovery':'Scene')} · {job.route?.provider??'Local'} · <Elapsed job={job}/></small>
      {!full&&job.route&&<small>Requested: {job.route.model} · {job.route.reasoning}</small>}
      {job.state==='running'?<JobProgress job={job}/>:<span className={'tag '+job.state}>{job.stage}</span>}
      {full&&<div className="job-extra">
        <details><summary>Details</summary>
          {job.route&&<small>Requested: {job.route.model} · {job.route.reasoning}</small>}
          <p>{proposalReady?(job.detail??'This job saved a proposal, not a draft change. Review it in Creative Studio before applying.'):job.detail??(job.state==='completed'?(job.route?'The creative draft was saved.':job.name.startsWith('Native')?'The verified MP4 was saved.':'The local asset was saved.'):'No additional diagnostics.')}</p>{job.route&&<p>{reportedModel(job)}</p>}
          {job.resultMeta?.usage&&<p>Tokens: input {job.resultMeta.usage.input??'unknown'} · output {job.resultMeta.usage.output??'unknown'} · reasoning {job.resultMeta.usage.reasoning??'unknown'}</p>}
          <small>{date(job.updated)}</small>
        </details>
        {open&&<button className="text-button" onClick={open}>{job.route?'Open project':'Open scene'} <ChevronRight size={14}/></button>}
      </div>}
      {full&&job.nativeExport&&['queued','paused'].includes(job.state)&&<div className="inline">
        <button className="subtle" onClick={()=>manage(job.state==='queued'?'pause':'resume')}>{job.state==='queued'?'Pause before render':'Resume export'}</button>
        <button className="subtle" onClick={()=>manage('priority')}>Cycle priority ({job.priority??0})</button></div>}
      {full&&job.sequenceRetry&&(['failed','interrupted','cancelled'].includes(job.state)||job.state==='completed'&&!!job.detail)&&<button className="subtle" onClick={()=>manage('sequence-retry')}>Retry saved sequence operation</button>}
      {full&&job.creativeRetry&&<button className="subtle" onClick={()=>manage('creative-retry')}><AiMark/>Retry creative request</button>}
      {full&&(job.creativeRecoveryReview||job.creativeRecover)&&<button className="subtle" onClick={()=>manage('creative-recover')}>Review saved AI result · no new request</button>}
      {full&&job.creativeRecoveryIssue&&<details><summary>Saved result needs further repair</summary><p style={{whiteSpace:'pre-line',overflowWrap:'anywhere'}}>{job.creativeRecoveryIssue}</p></details>}
      {full&&job.nativeExport&&!!job.saved_plan&&['failed','interrupted','cancelled'].includes(job.state)&&
        <button className="subtle" onClick={()=>manage('retry')}>Retry saved export</button>}
    </div>
    {(['queued','paused','running'].includes(job.state))&&<button className="subtle" onClick={cancel}>Cancel</button>}
  </li>;
}

export function Studio() {
  const [state,setState]=useState(initial);
  const [newProject,setNewProject]=useState(loadNewVideo);
  const draftConfig=useState(loadNewVideoConfig);
  const [connected,setConnected]=useState(false);
  const [fetching,setFetching]=useState(true);
  const [page,setPage]=useState<Page>(()=>{const route=studioRoute(location.hash),v=savedView().page;
    return route?.page??(v==='Create'?'Create':v==='Create Video'?'Workspace':v&&pageNames.includes(v)?v as Page:'Home');});
  const [selected,setSelected]=useState(()=>studioRoute(location.hash)?.selected??unsavedId);
  const [notes,setNotes]=useState<{project:string;value:string}|null>(null);
  const [creativeRetry,setCreativeRetry]=useState<Job|null>(null);
  const [creativeRecovery,setCreativeRecovery]=useState<Job|null>(null);
  const [responseHistory,setResponseHistory]=useState<Project|null>(null);
  const [dialog,setDialog]=useState<DialogType>(null);
  const [deleteTarget,setDeleteTarget]=useState<{type:'project'|'asset';id:string;name:string}|null>(null);
  const [editTarget,setEditTarget]=useState<Project|null>(null);
  const [storyTarget,setStoryTarget]=useState<CardText|null>(null);
  const [focusedJob,setFocusedJob]=useState('');
  const [jobFilter,setJobFilter]=useState('all');
  const [setting,setSetting]=useState<'appearance'|'ai'|'transfer'|'production'>(()=>savedView().setting==='production'?'production':savedView().setting==='transfer'?'transfer':savedView().setting==='ai'?'ai':'appearance');
  const [productionSettingTab,setProductionSettingTab]=useState<ProductionSettingTab>('overview');
  const [assetTab,setAssetTab]=useState<'artwork'|'motion-effects'|'audio'|'worlds'>('artwork');
  const [sequenceWork,setSequenceWork]=useState<Work>(null),[videoCheck,setVideoCheck]=useState<{id:string;open:'check'|'continue'}|null>(null),[checkOpen,setCheckOpen]=useState<''|'check'|'continue'>('');
  const [pending,setPending]=useState('');
  const [error,setError]=useState('');
  const [feedback,setFeedback]=useState('');
  const pendingRef=useRef(false);
  const refresh=useRef<()=>void|Promise<boolean>>(()=>{});
  // Counted up by a project tile's Refresh button, which also draws its cover again.
  const [projectTab,setProjectTab]=useRemembered<ProjectTab>('projects.tab','all',oneOf(...projectTabs.map(([id])=>id))),[projectFilter,setProjectFilter]=useState(noFilter);
  const [coverTurn,setCoverTurn]=useState<Record<string,number>>({});
  const [autopilotPromptId,setAutopilotPromptId]=useState('');
  // State carries the full creative plan of the open project only.
  const openId=useRef('');openId.current=selected===unsavedId?'':selected;
  const {look,setLook}=useSettings();
  const ai=state.aiRoutes.default;

  useEffect(()=>{
    let alive=true, working:Promise<boolean>|null=null, again=false, reload=0, reopen=0;
    // Says whether the newest data arrived. A call during a load waits for one more round.
    const load=()=>{if(working){again=true;return working;}return working=read();};
    const read=async()=>{
      let ok=false;window.clearTimeout(reload);
      do{
        again=false;try{
          const wanted=openId.current;
          // A phone that switches network can leave a request hanging for good, which would stop every later reload; give up on it and try again.
          const data=await Promise.race([request<State>('/state?project='+encodeURIComponent(wanted)),new Promise<never>((_,reject)=>window.setTimeout(()=>reject(new Error('The workspace did not answer.')),20000))]);
          if(wanted!==openId.current){again=true;continue;}
          ok=true;if(alive){setState(data);setConnected(true);}
        }catch{ok=false;if(alive){setConnected(false);reload=window.setTimeout(()=>void load(),3000);}}
        finally{if(alive)setFetching(false);}
      }while(alive&&again);
      working=null;return ok;
    };
    refresh.current=()=>load();
    // Server progress events arrive in bursts; one state reload per quiet moment is enough.
    const burst=coalesce(()=>void load(),250);
    let events:EventSource;
    // A browser retries a dropped stream by itself, but gives up for good when a retry is answered with an error. So a closed one is replaced.
    const listen=()=>{
      window.clearTimeout(reopen);events?.close();
      events=new EventSource('/api/events');
      events.addEventListener('change',()=>burst.call());
      events.onerror=()=>{if(!alive)return;setConnected(false);
        if(events.readyState===EventSource.CLOSED){window.clearTimeout(reopen);reopen=window.setTimeout(listen,3000);}};
    };
    listen();
    // A phone freezes the page in the background and its connection may be dead on return.
    const wake=()=>{if(document.visibilityState!=='visible')return;listen();void load();};
    document.addEventListener('visibilitychange',wake);window.addEventListener('online',wake);
    void load();
    return()=>{alive=false;burst.cancel();window.clearTimeout(reload);window.clearTimeout(reopen);events.close();
      document.removeEventListener('visibilitychange',wake);window.removeEventListener('online',wake);refresh.current=()=>{};};
  },[]);
  useEffect(()=>{refresh.current();},[selected]);
  useEffect(()=>{
    const changed=()=>{const route=studioRoute(location.hash);setSelected(route?.selected??unsavedId);setPage(route?.page??'Home');};
    addEventListener('hashchange',changed);
    return()=>removeEventListener('hashchange',changed);
  },[]);

  useEffect(()=>{
    try{if(selected===unsavedId){localStorage.setItem('wanderer.newVideo',JSON.stringify({...newProject,portrait:true,styled:true}));localStorage.setItem('wanderer.newVideo.config',JSON.stringify(draftConfig[0]));}}catch{ /* storage unavailable */ }
  },[selected,newProject,draftConfig[0]]);

  useEffect(()=>{
    try{localStorage.setItem('wanderer.view',JSON.stringify({page:page==='Workspace'?(selected===unsavedId?'Create Video':savedView().page):page,setting}));}catch{ /* storage unavailable */ }
  },[page,setting,selected]);

  const isNew=selected===unsavedId;
  const savedProject=isNew?newProject:state.projects.find(p=>p.id===selected);
  const gate=(savedProject&&state.gates[savedProject.id])||{plan:false,visuals:false,compose:false,max:0};
  const stageOutdated=!!savedProject&&savedProject.step>gate.max;
  // A shot changed in Check video waits for approval there, so that popup keeps its page until it is closed.
  const project=stageOutdated&&savedProject&&!(videoCheck?.id===savedProject.id&&savedProject.step===2&&gate.plan)?{...savedProject,step:gate.max}:savedProject;
  const draft=isNew?newProject.premise:notes?.project===project?.id?notes?.value??'':project?.premise??'';
  const dirty=!!project&&!isNew&&draft!==project.premise;
  const scenes=state.scenes.filter(s=>s.project_id===project?.id);
  // Cards outside the tab or filters are hidden, not removed, so their covers are not drawn again.
  const inTab=(tab:ProjectTab)=>filterProjects(state.projects,tab,projectFilter,state),shownProjects=new Set(inTab(projectTab));
  const running=state.jobs.filter(j=>j.state==='running');
  // Jobs waiting for their turn count in the header too, so one running and one waiting shows 2.
  const waiting=state.jobs.filter(j=>j.state==='queued');
  const work=workOf(pending,running);
  const projectJobs=state.jobs.filter(j=>j.project_id===project?.id||scenes.some(s=>s.id===j.scene_id));
  // Two videos can ask the AI at the same time; the one on screen comes first.
  const aiJobs=running.filter(j=>j.route).sort((a,b)=>Number(b.project_id===project?.id)-Number(a.project_id===project?.id)),activeAI=aiJobs[0];
  const activeRoute=activeAI?.route;
  // With no AI request running, the chip describes the local work instead of the saved AI model, which isn't being used.
  const localJob=activeRoute?undefined:running[0];
  const localDetail=localJob?.name.startsWith('Native')?'Video export':localJob?.name??'';
  const activeLabel=localJob?`Local · ${localDetail} · ${running.length} active`:activeRoute&&activeAI?
    aiJobs.map(j=>`${j.route!.model} · ${j.route!.reasoning} · ${j.name} · ${j.stage}`).join(' + '):
    `Idle · ${ai?.model??'Model not set'} · ${ai?.reasoning??'Reasoning not set'}`;
  const currentJobs=jobFilter==='all'?state.jobs:state.jobs.filter(j=>j.state===jobFilter);
  const pendingNative=state.exports.filter(e=>e.state==='queued'||e.state==='paused').length;
  const shownJobs=focusedJob?[...currentJobs].sort((a,b)=>Number(b.id===focusedJob)-Number(a.id===focusedJob)):currentJobs;
  // Actual completion comes from the server's gate rules: approved plan; every scene has media and approved motion; approved composition; a finished full render.
  const stepDone=project?[gate.plan,gate.visuals,gate.compose,
    isExported(project.id,state.exports)]:[false,false,false,false];
  // A step opens only when every earlier step is approved; going back is always allowed.
  const canOpen=(i:number)=>!!project&&i<=gate.max;
  // Scene shot planning for Scene Production (CR-004). Editing happens in Creative Studio, with its scene selection set first.
  const creativeDoc=state.creative[project?.id??''];
  // Changes when the creative plan is saved or approved, so the production sheet reloads (CR-SP-004).
  const planVersion=creativeDoc?`${creativeDoc.version}:${creativeDoc.approved?'approved':'draft'}`:'none';
  const openCreativeScene=(index?:number)=>{if(project){try{const target=typeof index==='number'?creativeDoc?.draft?.scenes[index]:undefined;if(target)localStorage.setItem('wanderer.view.'+project.id+'.planSceneKey',JSON.stringify(sceneKey(target)));localStorage.setItem('wanderer.view.'+project.id+'.planTab',JSON.stringify('scenes'));}catch{/* storage unavailable: the planner opens on its default scene */}}jump(0);};
  const sequenceWorkspace=wantsSequences(state.creative[project?.id??'']?.config.details?.fields);
  const planUnreadable=!!creativeDoc?.unreadable, planLoading=!!creativeDoc?.summary;
  const legacyArchived=!!project&&!isNew&&!sequenceWorkspace&&!planUnreadable&&!planLoading;
  const workspaceReady=!legacyArchived&&!planUnreadable&&!planLoading;
  const composeApprove=(on:boolean)=>{if(project)void action(on?'Approving composition':'Withdrawing approval',()=>request('/projects/'+project.id+'/compose/'+(on?'approve':'revoke'),{version:state.timelines[project.id]?.version??0}));};
  const online=connected&&!fetching;
  const closeDrop=useCallback(()=>setDialog(d=>d==='jobs'||d==='notices'?null:d),[]);
  const goto=(p:Page)=>{
    history.replaceState(null,'',location.pathname+location.search);
    setPage(p);setDialog(null);setError('');setFeedback('');
  };
  function open(p:Project) {
    history.replaceState(null,'','#project='+p.id);
    setSelected(p.id);setPage('Workspace');setDialog(null);setError('');setFeedback('');
  }
  function openAutopilot(p:Project){history.replaceState(null,'','#autopilot='+p.id);setSelected(p.id);setPage('Create');setDialog(null);setError('');setFeedback('');}
  function createSimple(){if(pendingRef.current)return;history.replaceState(null,'',location.pathname+location.search+'#create');setSelected(unsavedId);setPage('Create');setDialog(null);setError('');setFeedback('');}
  async function action<T>(label:string,fn:()=>Promise<T>,after?:(value:T)=>void,success?:string) {
    if(pendingRef.current)return;
    pendingRef.current=true;setPending(label);setError('');setFeedback('');
    try {const result=await fn();after?.(result);if(success)setFeedback(success);}
    catch(e){setError(errorMessage(e));}
    finally{pendingRef.current=false;setPending('');refresh.current();}
  }
  const create=(kind?:Project['kind'])=>{
    if(pendingRef.current)return;
    if(kind)setNewProject(p=>({...p,kind}));
    history.replaceState(null,'',location.pathname+location.search+'#create-video');setPage('Workspace');setSelected(unsavedId);setDialog(null);setError('');setFeedback('');
  };
  /** A story only fills the new-video screen. Creating, generating and approving stay the user's own steps. */
  const fillFromStory=(card:CardText)=>{
    const {title,kind,premise,tooLong,config,skippedSources}=projectFromStory(card);
    if(tooLong){window.alert(`“${card.title}” is too long to hand over in one piece (${premise.length.toLocaleString('en-US')} characters). Nothing was cut. Refine it with Simplify, then try again.`);return;}
    setNewProject(p=>({...newVideo,format:p.format,title,kind,premise}));
    draftConfig[1]({...newVideoConfigDefault,...config});
    setStoryTarget(null);create();
    setFeedback(['Filled in from your story. Nothing is created until you choose to.',
      config.sources.length?'Sources are unchecked until you check them.':'',
      skippedSources?`${skippedSources} link${skippedSources===1?' was':'s were'} left out: only HTTPS links are accepted, up to 8.`:''].filter(Boolean).join(' '));
  };
  const createFromStory=(card:CardText)=>{
    if(pendingRef.current)return;
    if(newProject.title.trim()||newProject.premise.trim()||draftConfig[0].sources.length)setStoryTarget(card);
    else fillFromStory(card);
  };
  const saveNewPlan=()=>{
    if(!online||pendingRef.current)return;
    void action('Saving project',async()=>{
      const {id}=await request<{id:string}>('/projects',{
        title:newProject.title,format:newProject.format,kind:newProject.kind,premise:draft,config:draftConfig[0]
      });
      history.replaceState(null,'',page==='Create'?'#autopilot='+id:'#project='+id);
      setSelected(id);setPage(page==='Create'?'Create':'Workspace');setDialog(null);
      setNewProject(newVideo);draftConfig[1](newVideoConfigDefault);
      localStorage.removeItem('wanderer.newVideo');localStorage.removeItem('wanderer.newVideo.config');
    },undefined,'Project saved.');
  };
  const startAutopilot=()=>{
    if(!online||pendingRef.current||!draft.trim()||!ai)return;
    void action('Saving story for Autopilot',async()=>{
      const chosen=draftConfig[0];
      const config:CreativeConfig={...chosen,...(page==='Create'?{autoLength:true,sceneCount:0,shotsPerScene:0}:{}),
        quality:'Cinematic',mode:'Guided',details:{...chosen.details,fields:chosen.details?.fields??{},research:'automatic'},
        generation:{...migrateVisualConfig(chosen).generation,productionMode:'guided'}};
      const {id}=await request<{id:string}>('/projects',{
        title:newProject.title,format:newProject.format,kind:newProject.kind,premise:draft,config
      });
      history.replaceState(null,'','#autopilot='+id);
      setSelected(id);setPage('Create');
      setNewProject(newVideo);draftConfig[1](newVideoConfigDefault);
      localStorage.removeItem('wanderer.newVideo');localStorage.removeItem('wanderer.newVideo.config');
      setAutopilotPromptId(id);
    });
  };
  const generateNewProject=(config:CreativeConfig)=>{
    if(!online||pendingRef.current)return;
    void action('Starting creative job',async()=>{
      const {id,version}=await request<{id:string;version:number}>('/projects',{
        title:newProject.title,format:newProject.format,kind:newProject.kind,premise:draft,config
      });
      try {
        await request('/projects/'+id+'/creative/generate',{version,stage:'script'});
      } finally {
        history.replaceState(null,'','#project='+id);
        setSelected(id);setPage('Workspace');setDialog(null);
        setNewProject(newVideo);draftConfig[1](newVideoConfigDefault);localStorage.removeItem('wanderer.newVideo');localStorage.removeItem('wanderer.newVideo.config');
      }
    },undefined,'Creative job started. See progress and Jobs.');
  };
  const update=(data:unknown,label='Saving project',onSaved?:()=>void)=> {
    if(project&&!isNew)void action(label,()=>request('/projects/'+project.id,data),()=>onSaved?.(),label==='Saving project'?'Project saved.':undefined);
  };
  const jump=(n:number)=>{if(project&&!canOpen(n)){setError(gateMessages[Math.min(n,3)-1]??'');return;}if(savedProject?.step!==n)update({step:n,...(dirty?{premise:draft}:{})},'Opening '+steps[n]);};
  // Publish & Export opens from here only through Check video, which has to pass first.
  const openPublish=()=>{if(!project||!canOpen(3))return jump(3);setVideoCheck({id:project.id,open:'continue'});if(savedProject?.step!==2)jump(2);};
  const publishChecked=()=>{if(project)void action('Opening '+steps[3],async()=>{if(!gate.compose)await request('/projects/'+project.id+'/compose/approve',{version:state.timelines[project.id]?.version??0});await request('/projects/'+project.id,{step:3});},()=>setVideoCheck(null));};
  function jobRows(jobs:Job[], full=false) {
    return <ul className="jobs">{jobs.map(j=>{
      const s=state.scenes.find(s=>s.id===j.scene_id), p=state.projects.find(p=>p.id===j.project_id);
      return <JobRow key={j.id} job={j} scene={s} project={p} full={full} open={p?()=>open(p):undefined}
        cancel={()=>void action('Cancelling job',()=>request('/jobs/'+j.id+'/cancel',{}))}
        manage={op=>{if(op==='creative-retry'){setDialog(null);setCreativeRetry(j);}else if(op==='creative-recover'){setDialog(null);setCreativeRecovery(j);}else if(op==='sequence-retry'){void action('Retrying saved sequence operation',()=>request('/jobs/'+j.id+'/sequence-retry',{}));}else void action('Updating export queue',()=>request('/jobs/'+j.id+'/native',{action:op}));}}/>;
    })}</ul>;
  }

  const queuePanel=project?<>
              <section className="panel queue">
                <div className="line"><h2>Job Queue <small>({projectJobs.filter(j=>j.state==='running').length} active{projectJobs.some(j=>j.state==='queued')?` · ${projectJobs.filter(j=>j.state==='queued').length} waiting`:''})</small></h2><button className="text-button" onClick={()=>{setFocusedJob('');setDialog('jobs');}}>View all <ChevronRight size={15}/></button></div>
                <button type="button" className="text-button" onClick={()=>setResponseHistory(project)}>AI response history</button>
                {projectJobs.length?jobRows(projectJobs.slice(0,3)):<p className="muted">No jobs yet. Imported previews will appear here.</p>}
              </section>
  </>:null;
  // Creative Studio is the sole editable creative planning workspace.
  const renderAutopilotStart=()=>(
    <section className="panel form autopilot-start" aria-label="Create with Autopilot">
      <div className="section-head"><span className="section-icon"><Sparkles size={18}/></span><div><h2>Tell Wander your story</h2><p>AI writes the screenplay, plans scenes and shots, directs the characters, prepares audio, and checks its work.</p></div></div>
      <label><span>Title <small>(optional)</small></span><input maxLength={100} value={newProject.title} disabled={!!pending} onChange={e=>setNewProject(p=>({...p,title:e.target.value}))} placeholder="AI can name it from your story"/></label>
      <label>Story idea<textarea aria-label="Story idea" name="premise" maxLength={40000} rows={8} value={draft} disabled={!!pending} onChange={e=>setNewProject(p=>({...p,premise:e.target.value}))} placeholder="Tell us the story, the characters, the problem and the twist. A few sentences are enough."/></label>
      <div className="autopilot-setup" aria-label="Video setup">
        <label className="autopilot-option"><span className="autopilot-option-heading"><Languages size={17} aria-hidden="true"/> Language</span><select value={draftConfig[0].language} disabled={!!pending} onChange={e=>draftConfig[1](p=>({...p,language:e.target.value}))}>{languages.map(x=><option key={x}>{x}</option>)}</select><small>Voice, narration and dialogue</small></label>
        <label className="autopilot-option"><span className="autopilot-option-heading"><Film size={17} aria-hidden="true"/> Video format</span><select value={newProject.format} disabled={!!pending} onChange={e=>setNewProject(p=>({...p,format:e.target.value as Project['format']}))}><option value="9:16">9:16 portrait</option><option value="16:9">16:9 landscape</option></select><small>Choose portrait or landscape</small></label>
      </div>
      <div className="autopilot-visuals">
        <section className="autopilot-choice" aria-label="Character art style">
          <header><Palette size={17} aria-hidden="true"/><div><strong>Character art style</strong><small>How your people are drawn</small></div></header>
          <SampleGrid label="Character art style" items={characterStyles} art={styleThumbnail}
            selected={[draftConfig[0].renderingStyle??characterStyles[0]!]}
            onPick={name=>draftConfig[1](p=>({...p,renderingStyle:name as CreativeConfig['renderingStyle']}))}/>
          <small className="autopilot-choice-note">{renderingStyleByName(draftConfig[0].renderingStyle??'')?.description}</small>
        </section>
        <section className="autopilot-choice" aria-label="3D Worlds">
          <header><Globe size={17} aria-hidden="true"/><div><strong>3D Worlds</strong><small>Reusable places for your story</small></div></header>
          <Suspense fallback={<p role="status" className="muted">Loading worlds…</p>}>
            <WorldPicker chosen={draftConfig[0].town}
              onPick={id=>draftConfig[1](p=>({...p,town:id,townSpots:undefined,world3d:id?(p.world3d??defaultWorld):p.world3d}))}/>
          </Suspense>
        </section>
      </div>
      <Storyboard draft={null}/>
      <p className="muted">AI decides the length, number of scenes, shots, timing, cameras and reusable 3D settings. It stops before video rendering; you start the render when your laptop is ready.</p>
      <div className="inline"><button type="button" className="primary" disabled={!online||!!pending||!draft.trim()||!ai} onClick={startAutopilot}><Sparkles size={16}/> Create with Autopilot</button>
      <button type="button" disabled={!online||!!pending||!draft.trim()} onClick={saveNewPlan}>Save as draft</button>
      <button type="button" onClick={()=>create()}>Open Create Video</button></div>
      {!ai&&<p role="status">Choose an AI provider in <button type="button" className="text-button" onClick={()=>{goto('Settings');setSetting('ai');}}>Settings</button> to start Autopilot. You can save the story as a draft now.</p>}
      {pending&&<Progress label={pending}/>}
    </section>
  );
  const renderPlanner=()=>project?(
            <CreativePlanner key={project.id} project={project} document={state.creative[project.id]} routes={state.aiRoutes}
              limits={state.aiLimits} active={activeAI?.project_id===project.id?activeAI:undefined} jobs={state.jobs}
              newVideo={isNew?{config:draftConfig,generate:generateNewProject,save:saveNewPlan,autopilot:startAutopilot}:undefined}
              onAutopilot={!isNew?()=>{openAutopilot(project);setAutopilotPromptId(project.id);}:undefined}
              online={online&&(!isNew||!pending)} dirtyNotes={dirty} refresh={()=>refresh.current()} openAI={()=>{goto('Settings');setSetting('ai');}}
              work={work} library={state.library} requirements={state.imagegen.requirements.filter(x=>x.project_id===project.id)} images={state.imagegen.results} onApproved={()=>{refresh.current();}} setFormat={format=>isNew?setNewProject(p=>({...p,format})):update({format},'Saving aspect ratio')} onContinue={()=>{if(!pending)jump(1);}}
              titleField={isNew?<div className="project-title-field"><label><span>Project title <small>(optional)</small></span>
                <input maxLength={100} value={project.title} placeholder="Named from your creative plan" disabled={!!pending}
                  onChange={e=>setNewProject(p=>({...p,title:e.target.value}))}/></label></div>:<ProjectTitle key={JSON.stringify([project.title,project.title_custom])} project={project} busy={!online||!!pending}
                save={title=>update({title},'Saving title')} followPlan={()=>update({followPlan:true},'Saving title')}/>}
              notes={<div className="project-title-field story-notes">
                {state.series.some(s=>s.episodes.some(e=>e.project_id===project.id))&&<small>Series-linked: an explicit AI draft request includes selected Bible details and approved earlier episodes, never media files.</small>}
                <label>Describe the idea. Your notes feed the plan.<textarea aria-label="Story idea" name="premise" maxLength={40000} rows={5} value={draft} disabled={isNew&&!!pending} onChange={e=>{const value=e.target.value;if(isNew)setNewProject(p=>({...p,premise:value}));else setNotes({project:project.id,value});}} placeholder="A young witch hears her name whispered by an ancient tree…"/></label>
                {isNew&&<NextTime notes={state.facebook?.notes??[]} used={draft} onUse={text=>setNewProject(p=>({...p,premise:(p.premise.trim()+'\n\n'+text).trim()}))}/>}
                {!isNew&&<div className="inline"><button type="button" className="primary" disabled={!online||!!pending||!dirty} onClick={()=>update({premise:draft})}>Save notes</button>{!dirty&&!!project.premise&&<small>Saved</small>}</div>}
                {pending==='Saving project'&&<Progress label={pending}/>}
              </div>}/>
  ):null;

  return <div className={'shell'+(look.sidebar?' narrow':'')}>
    {isPreview()&&<div className="preview-banner" role="status"><div><strong>Interactive preview</strong><span>Demo data only · external operations unavailable</span><small>{[getPreviewBuildInfo().branch,getPreviewBuildInfo().commit&&getPreviewBuildInfo().commit.slice(0,8),getPreviewBuildInfo().pullRequest&&`PR #${getPreviewBuildInfo().pullRequest}`].filter(Boolean).join(' · ')||'Preview build'}</small></div><button type="button" onClick={resetPreviewData}>Reset Demo Data</button></div>}
    <JobToasts jobs={state.jobs} projects={state.projects} automatic={state.autopilot?.filter(r=>r.state==='running').map(r=>r.projectId)} onDiscovery={page==='Story Discovery'?undefined:()=>goto('Story Discovery')} onOpen={p=>{open(p);void action('Opening plan',()=>request('/projects/'+p.id,{step:0}));}}/>
    {creativeRetry?.route&&<AiConfirmDialog ask={{title:'Retry this creative request?',route:[creativeRetry.route.provider,creativeRetry.route.model,creativeRetry.route.reasoning].join(' · '),provider:creativeRetry.route.provider,
      lines:['Retries only the saved operation. If the plan or route changed, nothing is sent.','The previous attempt may have used tokens. Check provider usage before retrying.'],confirm:'Retry saved request'}}
      onCancel={()=>setCreativeRetry(null)} onConfirm={()=>{const id=creativeRetry.id;setCreativeRetry(null);void action('Retrying creative request',()=>request('/jobs/'+id+'/creative-retry',{confirm:true}));}}/>}

    {responseHistory&&<ResponseHistory key={responseHistory.id} project={responseHistory} close={()=>setResponseHistory(null)}/>}
    {creativeRecovery&&<CreativeRecovery key={creativeRecovery.id} job={creativeRecovery} close={()=>setCreativeRecovery(null)} done={()=>{setCreativeRecovery(null);setFeedback('Saved result imported. Review the draft before approval.');}}/>}
    <header className="header">
      <button className="icon menu" onClick={()=>setLook({...look,sidebar:!look.sidebar})} aria-label="Toggle sidebar"><Menu size={18}/></button>
      <button className="brand" onClick={()=>goto('Home')}><Sparkles className="star" size={28}/><span><b>WanderHub</b><small>AI Cinematic Studio</small></span></button>
      <div className="header-actions">
        <div className="header-local-jobs">
          <span className={'local-pill local'+(online?'':' off')} title={online?'Local workspace connected':'Local workspace disconnected'}>
            <i className="status-dot active" aria-hidden="true"/> {online?'Local':'Offline'}
            <span className="visually-hidden"> workspace {online?'connected':'disconnected'}</span>
          </span>
          <button className="header-jobs" data-drop-trigger aria-expanded={dialog==='jobs'} aria-label={`Jobs (${running.length} active${waiting.length?`, ${waiting.length} waiting`:''})`} onClick={()=>{setFocusedJob('');setDialog(dialog==='jobs'?null:'jobs');}}><Layers size={17}/> <span>Jobs</span> <b>{running.length+waiting.length}</b></button>
        </div>
        <button className={'ai-chip'+(running.length?' busy':'')} data-drop-trigger onClick={()=>{if(running.length){setFocusedJob('');setDialog(dialog==='jobs'?null:'jobs');}else{goto('Settings');setSetting('ai');}}}
          title={activeLabel} aria-label={`AI provider: ${activeLabel}`}>
          <span className="ai-mark" aria-hidden="true"><Cpu size={18}/><i className={'ai-pulse'+(running.length?' on':ai?' ready':'')}/></span>
          <span className="ai-content">
            <span className="ai-top"><strong>{activeRoute?.provider??(localJob?'Local':ai?.provider??'Not configured')}{running.length>1?` · ${running.length} jobs`:''}</strong>
              <em className={'ai-state'+(running.length?' on':'')}>{running.length?(activeAI?<>Running · <Elapsed job={activeAI}/></>:'Working'):ai?'Idle':'Not set'}</em></span>
            <span className="ai-meta">{localJob?<span title="Local task">{localDetail}</span>:activeRoute||ai?<>
              <span title="Model">{(activeRoute??ai)?.model}</span><span title="Reasoning">{(activeRoute??ai)?.reasoning==='default'?'default reasoning':(activeRoute??ai)?.reasoning}</span></>
              :<span>{running.length?activeLabel:'Choose a provider in Settings'}</span>}</span>
          </span>
        </button>
        <button className="icon" aria-label="Appearance" title="Appearance" onClick={()=>{goto('Settings');setSetting('appearance');}}><Palette size={18}/></button>
        <button className="icon notification" data-drop-trigger aria-expanded={dialog==='notices'} aria-label={`Notifications (${state.unread} unread)`} onClick={()=>setDialog(dialog==='notices'?null:'notices')}><Bell size={18}/>{state.unread>0&&<span>{Math.min(state.unread,99)}</span>}</button>
      </div>
    </header>
    <aside className="sidebar" aria-label="Main navigation">
      <nav aria-label="Main navigation">{nav.map(([label,Icon])=><button key={label} aria-label={label} title={label} aria-current={page===label||(label==='Create Video'&&page==='Workspace')?'page':undefined}
        className={page===label||(label==='Create Video'&&page==='Workspace')?'selected':''}
        disabled={(label==='Create Video'||label==='Create')&&!!pending}
        onClick={()=>{if(label==='Create'){if(page!=='Create')createSimple();}else if(label==='Create Video')create();else{goto(label);if(label==='Settings')setSetting('appearance');}}}><Icon size={19}/><span>{navShort[label]?<><i className="nav-long">{label}</i><i className="nav-short">{navShort[label]}</i></>:label}</span></button>)}</nav>
      <div className="sidebar-art" aria-hidden="true"><div/><div/><div/></div>
    </aside>
    <main>
      {state?.recoveryRequired&&<div className="message" role="alert"><p><strong>Your workspace is locked.</strong> An import failed and WanderHub could not finish putting your original files back. Nothing can be opened or changed until it does. Free up some disk space on the computer running WanderHub, then restart WanderHub.</p></div>}
      {state?.needsRestart&&<div className="message" role="alert"><p><strong>Restart WanderHub to finish the restore.</strong> Your backup is in place. Quit and reopen WanderHub on the computer running it. Nothing can be changed until then.</p></div>}
      {!online&&<div className="message" role="status"><Progress label={fetching?'Connecting to local workspace…':'Local server unavailable. Reconnecting…'}/></div>}
      {error&&<div className="message error" role="alert"><CircleAlert size={18}/>{error}<button className="icon" aria-label="Dismiss error" onClick={()=>setError('')}><X size={16}/></button></div>}
      {pending==='Starting creative job'&&<Progress label={pending}/>}
      {feedback&&<p className="status-message" role="status"><Check size={15}/>{feedback}</p>}
      {page==='Home'&&<section>
        <div className="hero"><div className="eyebrow"><Sparkles size={16}/> YOUR LOCAL VIDEO STUDIO</div>
          <h1>From first idea<br/> to final frame.</h1><p>Plan your story, create complete cinematic artwork, and bring each shot to life in one workspace.</p>
          <div className="inline"><button className="primary" disabled={!!pending} onClick={()=>create()}><Plus size={19}/> Create Video</button>
          {state.projects[0]&&<button onClick={()=>open(state.projects[0]!)}>Continue latest project <ArrowRight size={17}/></button>}</div></div>
        <h2 className="section-title">Recent projects</h2>
        {state.projects.length? <div className="cards">{state.projects.slice(0,6).map(p=><button className="panel project-card" key={p.id} onClick={()=>open(p)}><Clapperboard size={21}/><strong>{p.title}</strong><small>{p.format}</small></button>)}</div>:<p className="muted">No projects yet. Start with a story or bring your own video.</p>}
      </section>}
      {page==='Projects'&&<section className="projects-page"><div className="line"><div><span className="eyebrow">YOUR LIBRARY</span><h1>Projects</h1></div><button className="primary" disabled={!!pending} onClick={()=>create()}><Plus size={17}/> Create Video</button></div>
        {state.projects.length?<ProjectFilters tab={projectTab} setTab={setProjectTab} filter={projectFilter} setFilter={setProjectFilter} counts={Object.fromEntries(projectTabs.map(([id])=>[id,inTab(id).length])) as Record<ProjectTab,number>}><div className="project-gallery">{state.projects.map(p=>{
          const projectScenes=state.scenes.filter(scene=>scene.project_id===p.id);
          const completed=projectScenes.filter(scene=>!!scene.asset_id).length;
          const current=p.step<=0?'Creative Studio':p.step===1?'Scene Production':p.step===2?'Video Production':'Publish & Export';
          const thumbnail=state.publish[p.id]?.thumbnail;
          const plan=state.creative[p.id],synopsis=synopsisOf(p.premise,plan?.draft??plan?.synopsis);
          return <article className="project-tile" key={p.id} hidden={!shownProjects.has(p)}>
            <span className="project-tile-art"><Suspense fallback={null}><ProjectCover key={coverTurn[p.id]} projectId={p.id} format={p.format} thumbnail={thumbnail?.drawn?thumbnail.stamp:null} version={state.creative[p.id]?.version}/></Suspense><Clapperboard size={25}/></span>
            <span className="project-tile-body"><span className="project-tile-status">{current}</span><strong>{p.title}</strong><span className="project-tile-meta">{p.format}</span>
              <span className="project-tile-footer"><small>{projectScenes.length?`${completed} of ${projectScenes.length} scenes with visuals`:'No scenes yet'}</small><small>Updated {date(p.updated)}</small></span>
            </span><button className="project-tile-open" aria-label={'Open '+p.title} onClick={()=>open(p)}><ArrowRight size={18}/></button>
            {!!synopsis.length&&<details className="project-tile-synopsis"><summary aria-label={'Synopsis of '+p.title}>Synopsis</summary>{synopsis.map(text=><p key={text}>{text}</p>)}</details>}
            <CreateWithAi projectId={p.id} title={p.title} autoPrompt={autopilotPromptId===p.id} onAutoPromptDone={()=>setAutopilotPromptId('')} planVersion={state.creative[p.id]?.version} exportStale={!!state.exports.find(e=>e.id===state.autopilot?.find(r=>r.projectId===p.id)?.exportId)?.sequenceStale} exportReport={state.exports.find(e=>e.id===state.autopilot?.find(r=>r.projectId===p.id)?.exportId)?.result} run={state.autopilot?.find(r=>r.projectId===p.id)} jobs={state.jobs.filter(j=>j.project_id===p.id||projectScenes.some(s=>s.id===j.scene_id))} made={projectScenes.length>0} busy={(state.autopilot??[]).filter(r=>r.state==='running'&&r.projectId!==p.id).length>1} online={online} refresh={()=>refresh.current()} redraw={()=>setCoverTurn(turns=>({...turns,[p.id]:(turns[p.id]??0)+1}))} onReview={()=>{open(p);void action('Opening plan',()=>request('/projects/'+p.id,{step:0}));}} onReviewScene={(sceneId,change)=>{try{if(change.trim())localStorage.setItem('wanderer.autopilot.feedback.'+p.id,JSON.stringify({sceneId,change:change.trim()}));localStorage.setItem('wanderer.view.'+p.id+'.planSceneKey',JSON.stringify('plan:'+sceneId));localStorage.setItem('wanderer.view.'+p.id+'.planTab',JSON.stringify('scenes'));}catch{/* The planner opens with its default scene. */}open(p);void action('Opening scene plan',()=>request('/projects/'+p.id,{step:0}));}} onReviewShot={(sceneId,shotId,change)=>{try{localStorage.setItem('wanderer.autopilot.feedback.'+p.id,JSON.stringify({sceneId,shotId,change:change.trim()||'Improve the acting, camera and continuity in this shot while preserving approved speech.'}));localStorage.setItem('wanderer.view.'+p.id+'.planSceneKey',JSON.stringify('plan:'+sceneId));localStorage.setItem('wanderer.view.'+p.id+'.planTab',JSON.stringify('scenes'));}catch{/* The planner opens with its default scene. */}open(p);void action('Opening shot plan',()=>request('/projects/'+p.id,{step:0}));}} onReviewNarration={(sceneId,change)=>{try{localStorage.setItem('wanderer.autopilot.feedback.'+p.id,JSON.stringify({sceneId,narration:true,change:change.trim()||'Improve the narration in this scene while preserving its facts, clues and reveal.'}));localStorage.setItem('wanderer.view.'+p.id+'.planSceneKey',JSON.stringify('plan:'+sceneId));localStorage.setItem('wanderer.view.'+p.id+'.planTab',JSON.stringify('script'));}catch{/* The planner opens on its saved section. */}open(p);void action('Opening narration',()=>request('/projects/'+p.id,{step:0}));}}/>
            <ProjectMenu title={p.title} onEdit={()=>{setError('');setEditTarget(p);}} onDelete={()=>{setError('');setDeleteTarget({type:'project',id:p.id,name:p.title});}}/>
          </article>;
        })}</div></ProjectFilters>:<div className="projects-empty"><span><Clapperboard size={24}/></span><h2>No projects yet</h2><p>Create a video project to start planning your story.</p><button className="primary" disabled={!!pending} onClick={()=>create()}><Plus size={17}/> Create Video</button></div>}</section>}
      {page==='Story Discovery'&&<Suspense fallback={panelLoading}><StoryDiscovery online={online} route={routeFor(state.aiRoutes,'discovery')} limits={state.aiLimits} jobs={state.jobs.filter(j=>j.process==='discovery')} dnaJobs={state.jobs.filter(j=>j.process==='story-dna'||j.name==='Transcribing reference'||j.name==='Receiving reference')}
        openSettings={()=>{goto('Settings');setSetting('ai');}} createProject={createFromStory}/></Suspense>}
      {page==='Assets'&&<section><h1>Assets</h1><div className="segments settings-tabs" role="tablist" aria-label="Asset categories">
        <button type="button" role="tab" aria-selected={assetTab==='artwork'} onClick={()=>setAssetTab('artwork')}>Artwork &amp; Media</button>
        <button type="button" role="tab" aria-selected={assetTab==='motion-effects'} onClick={()=>setAssetTab('motion-effects')}>Motion &amp; Effects</button>
        <button type="button" role="tab" aria-selected={assetTab==='audio'} onClick={()=>setAssetTab('audio')}>Audio</button>
        <button type="button" role="tab" aria-selected={assetTab==='worlds'} onClick={()=>setAssetTab('worlds')}>Worlds</button>
      </div>{assetTab==='worlds'?<Suspense fallback={panelLoading}><Worlds/></Suspense>:assetTab==='audio'?<AudioAssets jobs={state.jobs} onChange={()=>refresh.current()} onSetup={()=>{goto('Settings');setSetting('production');setProductionSettingTab('voice');}}/>:assetTab==='artwork'?<MediaLibrary projects={state.projects} artwork={<ArtworkLibrary entries={state.library} refresh={()=>refresh.current()} onDelete={entry=>setDeleteTarget({type:'asset',id:entry.asset_id,name:entry.title})}/>}/>:<MotionEffectLibrary/>}</section>}
      {page==='Socials'&&<Suspense fallback={panelLoading}><Socials fb={state.facebook} limits={state.aiLimits} online={online}/></Suspense>}
      {page==='Series'&&<Suspense fallback={panelLoading}><SeriesStudio shows={state.series} projects={state.projects} library={state.library}
        refresh={()=>refresh.current()} openProject={open} createProject={()=>create('Original series')} canCreateProject={!pending}/></Suspense>}
      {page==='Settings'&&<section className="settings-page"><header className="settings-heading"><span className="eyebrow">PREFERENCES AND WORKSPACE</span><h1>Settings</h1><p className="muted">Shape your WanderHub workspace and manage how local production tools use this computer.</p></header>
        <div className="segments settings-tabs" role="group" aria-label="Settings sections"><button aria-pressed={setting==='appearance'} onClick={()=>setSetting('appearance')}>Appearance</button><button aria-pressed={setting==='ai'} onClick={()=>setSetting('ai')}>AI providers</button><button aria-pressed={setting==='production'} onClick={()=>setSetting('production')}>Production</button><button aria-pressed={setting==='transfer'} onClick={()=>setSetting('transfer')}>Import &amp; Export</button></div>
        {setting==='transfer'?<Suspense fallback={panelLoading}><ImportExport online={online}/></Suspense>:setting==='appearance'?<Settings look={look} change={setLook}/>:setting==='production'?<ProductionSettings jobs={state.jobs} tab={productionSettingTab} setTab={setProductionSettingTab} onChange={()=>refresh.current()}/>:<AiSettings routes={state.aiRoutes} limited={state.aiLimits} refresh={()=>refresh.current()}/>}</section>}

      {page==='Workspace'&&!project&&online&&!pending&&<section className="panel form"><h1>Opening project</h1><p>If this project was not saved on this device, choose another one from Projects.</p><button onClick={()=>goto('Projects')}>All projects</button></section>}
      {page==='Create'&&isNew&&<section className="work creative-studio autopilot-layout">
        <div className="studio-col"><h1>Create</h1>{renderAutopilotStart()}</div>
      </section>}
      {page==='Create'&&!isNew&&!project&&online&&!pending&&<section className="panel form"><h1>Opening Autopilot</h1><button onClick={()=>goto('Projects')}>All projects</button></section>}
      {page==='Create'&&project&&!isNew&&(legacyArchived||planUnreadable)&&<section className="panel form">
        <h2>Project needs attention</h2><p>Open this project in Create Video to review its saved workspace status.</p>
        <button type="button" onClick={()=>open(project)}>Open in Create Video</button>
      </section>}
      {page==='Create'&&project&&!isNew&&!legacyArchived&&!planUnreadable?<section className="work">
        <div className="project-title"><button type="button" className="icon" aria-label="All projects" onClick={()=>goto('Projects')}><ArrowLeft size={18}/></button>
          <div className="project-info"><h1>{project.title}</h1><small>Autopilot · {project.format}</small></div>
          <button type="button" onClick={()=>{open(project);void action('Opening Creative Studio',()=>request('/projects/'+project.id,{step:0}));}}>Open in Create Video</button></div>
        <Storyboard draft={creativeDoc?.draft} onEdit={sceneId=>{
          try{localStorage.setItem('wanderer.view.'+project.id+'.planSceneKey',JSON.stringify('plan:'+sceneId));
            localStorage.setItem('wanderer.view.'+project.id+'.planTab',JSON.stringify('scenes'));}catch{}
          open(project);void action('Opening scene plan',()=>request('/projects/'+project.id,{step:0}));
        }}/>
        <CreateWithAi projectId={project.id} title={project.title} hideStoryboard
          autoPrompt={autopilotPromptId===project.id} onAutoPromptDone={()=>setAutopilotPromptId('')}
          planVersion={creativeDoc?.version} run={state.autopilot?.find(r=>r.projectId===project.id)}
          jobs={state.jobs.filter(j=>j.project_id===project.id||scenes.some(s=>s.id===j.scene_id))}
          made={scenes.length>0} busy={(state.autopilot??[]).filter(r=>r.state==='running'&&r.projectId!==project.id).length>1}
          online={online} refresh={()=>refresh.current()} redraw={()=>setCoverTurn(turns=>({...turns,[project.id]:(turns[project.id]??0)+1}))}
          exportStale={!!state.exports.find(e=>e.id===state.autopilot?.find(r=>r.projectId===project.id)?.exportId)?.sequenceStale}
          exportReport={state.exports.find(e=>e.id===state.autopilot?.find(r=>r.projectId===project.id)?.exportId)?.result}
          onReview={()=>{open(project);void action('Opening plan',()=>request('/projects/'+project.id,{step:0}));}}
          onReviewScene={(sceneId,change)=>{
            try{if(change.trim())localStorage.setItem('wanderer.autopilot.feedback.'+project.id,JSON.stringify({sceneId,change:change.trim()}));
              localStorage.setItem('wanderer.view.'+project.id+'.planSceneKey',JSON.stringify('plan:'+sceneId));
              localStorage.setItem('wanderer.view.'+project.id+'.planTab',JSON.stringify('scenes'));}catch{}
            open(project);void action('Opening scene plan',()=>request('/projects/'+project.id,{step:0}));
          }}
          onReviewShot={(sceneId,shotId,change)=>{
            try{localStorage.setItem('wanderer.autopilot.feedback.'+project.id,JSON.stringify({sceneId,shotId,change:change.trim()||'Improve acting, camera and continuity.'}));
              localStorage.setItem('wanderer.view.'+project.id+'.planSceneKey',JSON.stringify('plan:'+sceneId));
              localStorage.setItem('wanderer.view.'+project.id+'.planTab',JSON.stringify('scenes'));}catch{}
            open(project);void action('Opening shot plan',()=>request('/projects/'+project.id,{step:0}));
          }}
          onReviewNarration={(sceneId,change)=>{
            try{localStorage.setItem('wanderer.autopilot.feedback.'+project.id,JSON.stringify({sceneId,narration:true,change:change.trim()||'Improve the narration while preserving the story.'}));
              localStorage.setItem('wanderer.view.'+project.id+'.planSceneKey',JSON.stringify('plan:'+sceneId));
              localStorage.setItem('wanderer.view.'+project.id+'.planTab',JSON.stringify('script'));}catch{}
            open(project);void action('Opening narration',()=>request('/projects/'+project.id,{step:0}));
          }}/>
        <button type="button" onClick={()=>goto('Projects')}>Go to Projects</button>
      </section>:null}
      {page==='Workspace'&&project&&<section className="work">
        <div className="project-title">
          <button className="icon" title="All projects" aria-label="All projects" onClick={()=>goto('Projects')}><ArrowLeft size={18}/></button>
          <div className="project-info">{isNew?<h1>New video</h1>:<button className="title-button" title="Rename project" onClick={()=>setDialog('rename')}><h1>{project.title}</h1></button>}<small>{project.format}</small></div>
          {!isNew&&!legacyArchived&&<button type="button" onClick={()=>openAutopilot(project)}>Autopilot view</button>}
          <span className={'saved'+(dirty?' unsaved':'')}>{!dirty&&!isNew&&<Check size={14}/>} {pending?'Saving…':isNew?'Unsaved video':dirty?'Unsaved notes':'Saved locally'}</span>
        </div>
        <nav className="stepper" aria-label="Production steps">{steps.map((name,i)=><button key={name} aria-current={i===project.step?'step':undefined} data-done={stepDone[i]||undefined}
          disabled={!!pending||!online||!canOpen(i)} title={canOpen(i)?undefined:gateMessages[i-1]} onClick={()=>i===3&&project.step!==3?openPublish():jump(i)}><b>{stepDone[i]?<Check size={14}/>:i+1}</b><span>{name}</span>{stepDone[i]&&<span className="visually-hidden"> completed</span>}</button>)}</nav>
        {legacyArchived&&<section className="panel form" role="status" aria-label="Archived legacy project">
          <h2>Archived production format</h2>
          <p>This project uses WanderHub’s retired scene and layer workflow. It is not editable in the full-frame studio.</p>
          <p>The source application is preserved on the <code>backup/legacy-production</code> branch. Existing exported videos remain available from Projects.</p>
          <button type="button" onClick={()=>goto('Projects')}>Back to Projects</button>
        </section>}
        {planLoading&&<p role="status" className="muted">Loading this project…</p>}
        {planUnreadable&&<section className="panel form" role="alert">
          <h2>This project’s creative plan could not be read</h2>
          <p>Its saved data is damaged, so WanderHub is not opening it for editing. Nothing has been changed or deleted, and your other projects are unaffected.</p>
          <p>If you have a backup, restore it from Settings. Otherwise keep a copy of the workspace folder before you try to repair it.</p>
          <button type="button" onClick={()=>goto('Projects')}>Back to Projects</button>
        </section>}
        {(gate.issue||stageOutdated)&&<p role="status" className="muted">{gate.issue??gateMessages[gate.max]} Saved assets and earlier renders are kept.</p>}
        {project.step===0&&workspaceReady&&<div className="creative-studio">
          <div className="studio-col">
          {!isNew&&creativeDoc?.draft&&<Storyboard draft={creativeDoc.draft}/>}
          <Suspense fallback={panelLoading}>{renderPlanner()}</Suspense>
          </div>
        </div>}
        {project.step>=1&&workspaceReady&&<>
          {project.step===1&&<div className="production seq-layout production-v2-layout">
            <Suspense fallback={panelLoading}><SequenceProduction key={project.id} references={creativeDoc?{document:creativeDoc,routes:state.aiRoutes,limits:state.aiLimits,jobs:state.jobs,refresh:()=>refresh.current()}:undefined} project={project} scenes={scenes} assets={state.assets} jobs={state.jobs} planVersion={planVersion} refresh={()=>refresh.current()} online={online} onWorkChange={setSequenceWork} onPlanShots={openCreativeScene} check={{open:checkOpen,allowed:canOpen(2)&&!pending&&online,close:()=>setCheckOpen(''),proceed:()=>jump(2)}} planning={creativeDoc?(creativeDoc.staging?{approvable:true,scenes:creativeDoc.staging.scenes.map(s=>{const d=creativeDoc.draft?.scenes.find(d=>d.production?.id===s.id);return {...s,...(creativeDoc.approved&&d?.production?.shots?.length?{planned:true,approved:true}:{}),seconds:d?.seconds};})}:creativeDoc.draft?{approvable:false,scenes:creativeDoc.draft.scenes.map(s=>({id:s.production?.id??'',title:s.title,planned:!!s.production?.shots?.length,approved:!!creativeDoc.approved}))}:undefined):undefined}/></Suspense>
            <div className="production-side"><details className="production-jobs" open={projectJobs.some(j=>j.state==='running'||j.state==='queued')||undefined}><summary>Jobs and progress</summary>{queuePanel}</details></div>
          </div>}
          {project.step===2&&<Suspense fallback={panelLoading}><SequenceProduction key={project.id+':compose'} references={creativeDoc?{document:creativeDoc,routes:state.aiRoutes,limits:state.aiLimits,jobs:state.jobs,refresh:()=>refresh.current()}:undefined} reviewOnly watermark={watermarkOf(state.publish,project.id)} onWorkChange={setSequenceWork} project={project} scenes={scenes} assets={state.assets} jobs={state.jobs} planVersion={planVersion} refresh={()=>refresh.current()} online={online} check={{open:videoCheck?.id===project.id?videoCheck.open:'',allowed:gate.visuals&&!pending&&online,close:()=>setVideoCheck(null),proceed:publishChecked,show:()=>setVideoCheck({id:project.id,open:'check'})}}/></Suspense>}
          {project.step===2&&<RenderedPreview key={project.id} project={project} exports={state.exports} refresh={()=>refresh.current()} timelineVersion={state.timelines[project.id]?.version}/>}
          {project.step===3&&<PublishStep key={project.id} facebook={state.facebook} jobs={state.jobs} watermark={watermarkOf(state.publish,project.id)} project={project} scenes={scenes} assets={state.assets} exports={state.exports} saved={state.publish[project.id]} plan={state.creative[project.id]}
            online={online} refresh={()=>refresh.current()} timelineVersion={state.timelines[project.id]?.version} work={sequenceWork??work} onWorkChange={setSequenceWork} back={()=>jump(2)}/>}
          {project.step===1&&<StepBar icon={Film} step={2} title="Scene Production" work={sequenceWork??work}
            status={gate.visuals?'Sequence shots approved':'Review sequence artwork and shots'}
            back={{label:'Creative Studio',onClick:()=>jump(0)}}
            actions={<button type="button" className="check-shots-button" disabled={!online} onClick={()=>setCheckOpen('check')}><ListChecks size={16}/> Check shots</button>}
            next={{label:'Continue to Video Production',onClick:()=>setCheckOpen('continue'),disabled:!!pending||!online||!canOpen(2),title:canOpen(2)?undefined:gateMessages[1]}}/>}
          {project.step===2&&<StepBar icon={Layers} step={3} title="Video Production" work={sequenceWork??work}
            status={gate.compose?'Composition approved':`${scenes.length} scene${scenes.length===1?'':'s'} · not approved yet`}
            back={{label:'Scene Production',onClick:()=>jump(1)}}
            next={{label:'Continue to Publish & Export',onClick:openPublish,disabled:!!pending||!online||!canOpen(3),title:canOpen(3)?undefined:gateMessages[2]}}>
            {gate.compose
              ?<button type="button" className="plan-bar-save" disabled={!!pending||!online} onClick={()=>composeApprove(false)}>Withdraw approval</button>
              :<button type="button" className="primary plan-bar-approve" disabled={!!pending||!online||!gate.visuals} title={gate.visuals?undefined:gateMessages[1]} onClick={()=>composeApprove(true)}><Check size={16}/> Approve composition</button>}
          </StepBar>}
        </>}
      </section>}

      {dialog==='jobs'&&<Dropdown title="Job Queue" close={closeDrop} kind="jobs">
        <div className="activity-drop-toolbar">
          <small>{running.length} active{pendingNative?' · '+pendingNative+' queued or paused':''}</small>
          <label>Filter <select aria-label="Filter job state" value={jobFilter} onChange={e=>setJobFilter(e.target.value)}>
            {['all','running','queued','paused','completed','failed','interrupted','cancelled','limit'].map(s=><option key={s} value={s}>{s.charAt(0).toUpperCase()+s.slice(1)}</option>)}
          </select></label>
        </div>
        {pending&&<Progress label={pending}/>}
        {project&&<button type="button" className="subtle" onClick={()=>{setDialog(null);setResponseHistory(project);}}>AI response history · {project.title}</button>}
        {shownJobs.length?jobRows(shownJobs,true):<p className="activity-drop-empty">{jobFilter==='all'?'No jobs yet.':'No jobs match this filter.'}</p>}
        {error&&<p className="error" role="alert">{error}</p>}
      </Dropdown>}
      {dialog==='notices'&&<Dropdown title="Notifications" close={closeDrop} kind="notices">
        <div className="activity-drop-toolbar">
          <small>{state.unread} unread</small>
          <button className="text-button" disabled={!state.unread||!!pending} onClick={()=>void action('Marking notifications read',()=>request('/notices/read',{}))}>Mark all read</button>
        </div>
        {pending&&<Progress label={pending}/>}
        {!state.notices.length&&<p className="activity-drop-empty">You’re all caught up.</p>}
        <ul className="notices">{state.notices.map(n=><li key={n.id} className={n.seen?'':'unread'}>
          <details><summary><strong>{n.title}</strong><small>{date(n.created)}</small></summary><p>{n.detail}</p></details>
          {n.job_id?<button className="text-button" onClick={()=>void action('Opening notification',()=>request('/notices/read',{id:n.id}),()=>{setFocusedJob(n.job_id);setJobFilter('all');setDialog('jobs');})}>View job <ChevronRight size={14}/></button>
            :!n.seen&&<button className="text-button" onClick={()=>void action('Marking notification read',()=>request('/notices/read',{id:n.id}))}>Mark read</button>}
        </li>)}</ul>
      </Dropdown>}
      {storyTarget&&<Dialog title="Replace your unfinished video?" close={()=>setStoryTarget(null)}>
        <div className="form dialog-form"><p>Create Video already holds details you have not saved. Filling it from <strong>{storyTarget.title}</strong> replaces them.</p>
          <div className="inline"><button type="button" onClick={()=>setStoryTarget(null)}>Keep my draft</button>
            <button type="button" className="danger" onClick={()=>fillFromStory(storyTarget)}>Replace it</button></div>
        </div>
      </Dialog>}
      {editTarget&&<Dialog title="Edit project" close={()=>setEditTarget(null)}>
        <ProjectEditForm project={editTarget} locked={!!state.creative[editTarget.id]?.approved} busy={!!pending} onCancel={()=>setEditTarget(null)}
          onSave={changes=>void action('Saving project',()=>request('/projects/'+editTarget.id,changes),()=>setEditTarget(null),'Project saved.')}/>
        {pending&&<Progress label={pending}/>}
        {error&&<p className="error" role="alert">{error}</p>}
      </Dialog>}
      {deleteTarget&&<Dialog title={deleteTarget.type==='project'?'Delete project?':'Delete asset?'} close={()=>setDeleteTarget(null)}>
        <div className="form dialog-form"><p>{deleteTarget.type==='project'?<>Delete <strong>{deleteTarget.name}</strong> and its project data? Its assets will remain in the Assets library. Projects linked to a Series or with active jobs cannot be deleted.</>:<>Delete <strong>{deleteTarget.name}</strong> and its stored file? Scene references to this asset will be cleared.{state.library.some(e=>e.asset_id===deleteTarget.id)&&' This also removes '+state.library.filter(e=>e.asset_id===deleteTarget.id).map(e=>'“'+e.title+'”').join(', ')+' from the Asset Library.'}</>}</p>
          <div className="inline"><button type="button" onClick={()=>setDeleteTarget(null)}>Cancel</button><button type="button" className="danger" disabled={!!pending} onClick={()=>void action(deleteTarget.type==='project'?'Deleting project':'Deleting asset',()=>request('/'+(deleteTarget.type==='project'?'projects/':'assets/')+deleteTarget.id,undefined,'DELETE'),()=>{if(deleteTarget.type==='project'){planStash.drop(deleteTarget.id);if(selected===deleteTarget.id)goto('Projects');}setDeleteTarget(null);},deleteTarget.type==='project'?'Project deleted.':'Asset deleted.')}> <Trash2 size={16}/> Delete</button></div>
          {error&&<p className="error" role="alert">{error}</p>}
        </div>
      </Dialog>}
      {dialog==='rename'&&project&&<Dialog title="Rename project" close={()=>setDialog(null)}>
        <form className="form dialog-form" onSubmit={e=>{
          e.preventDefault();const title=new FormData(e.currentTarget).get('title');
          update({title},'Saving project',()=>setDialog(null));
        }}><label>Project title<input name="title" maxLength={100} required autoFocus defaultValue={project.title}/></label>
        <button className="primary" disabled={!!pending} type="submit">Save</button>{pending&&<Progress label={pending}/>}
        {error&&<p className="error" role="alert">{error}</p>}</form>
      </Dialog>}
    </main>
  </div>;
}

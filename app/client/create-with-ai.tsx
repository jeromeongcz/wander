import {lazy,Suspense,useEffect,useState} from 'react';
import {Check,Film,Info,Package,Pause,Play,RefreshCw,Sparkles,X} from 'lucide-react';
import {request} from './api.ts';
import {Progress} from './progress.tsx';
import {AiConfirmDialog} from './ai-confirm.tsx';
import {RunInfo} from './run-info.tsx';
import {ExportReview} from './export-review.tsx';
import type {Job} from '../shared/model.ts';

const ChooseReferences=lazy(()=>import('./choose-references.tsx'));
export type AutoRun={/** It stopped so the person can choose the references. */choosing?:boolean;projectId:string;state:'running'|'completed'|'stopped'|'cancelled'|'paused';/** It stops as soon as what it is doing now is saved. */pausing?:boolean;step:string;detail:string;requests:number;budget:number;/** What it is doing now, while it runs. */doing?:string;since?:number|null;log:{step:string;text:string;at?:number}[];exportId:string|null;/** It only exported the finished video. */exportOnly?:boolean;updated:number};
type Plan={/** There are references left to choose. */references:boolean;problem:string;route:{provider:string;model:string}|null;scenes:number;/** null: the story sets it. */seconds:number|null;language:string;looks:boolean;likely:number;budget:number;songs:number};
export const steps:[string,string][]=[['script','Story and script'],['characters','Characters'],['shots','Shots'],['references','References'],['voices','Voices'],['trim','Trim silence'],['music','Music'],['captions','Captions'],['check','Check shots'],['look','AI look and fixes'],['teaser','Teaser'],['video','Check video'],['video-fix','Video Fix'],['approve','Approve'],['export','Export']];

/** The last choices for where to stop are remembered on this computer. */
type Choice='stopAtReferences';
const lastChoice=(key:Choice)=>{try{return localStorage.getItem('wanderer.autopilot.'+key)==='yes';}catch{return false;}};
const keepChoice=(key:Choice,on:boolean)=>{try{localStorage.setItem('wanderer.autopilot.'+key,on?'yes':'no');}catch{/* only a convenience */}};

/** Makes the whole video from the idea already in the project, and shows how far it is. */
export function CreateWithAi({projectId,title,run,jobs,made,busy,online,refresh,redraw,onReview,onReviewScene,onReviewShot,onReviewNarration,planVersion,exportStale=false}:{projectId:string;title:string;run?:AutoRun;/** This project's work, newest first. */jobs:Job[];/** There is a story, so there is something to make again. */made:boolean;/** Two other videos are being made. */busy:boolean;online:boolean;refresh:()=>void|Promise<boolean>;/** Draws the project's cover again. */redraw:()=>void;onReview:()=>void;onReviewScene:(sceneId:string,change:string)=>void;onReviewShot:(sceneId:string,shotId:string,change:string)=>void;onReviewNarration:(sceneId:string,change:string)=>void;planVersion?:number;exportStale?:boolean}){
  const [sceneFeedback,setSceneFeedback]=useState<Record<string,string>>({});
  const [shotFeedback,setShotFeedback]=useState<Record<string,string>>({});
  const [plan,setPlan]=useState<Plan&{again:boolean}|null>(null),[error,setError]=useState(''),[work,setWork]=useState(false),[choose,setChoose]=useState(false),[choosing,setChoosing]=useState(false),[fresh,setFresh]=useState(''),[info,setInfo]=useState(false);
  // Once the video is finished only the export is left: it changes nothing and asks no AI. An export that stopped is tried again the same way.
  const ready=!!run&&(run.state==='completed'||!!run.exportOnly);
  const [prepared,setPrepared]=useState<{scenes:number;shots:number;seconds:number;planned:number;continuityNotes:number;continuityBlockers:number;approved:boolean;staleScenes:number;output:{resolution:string;fps:number;captions:string};audioCheck:{blockers:number;notes:number;findings:string[]}|null;renderHistory:{seconds:number;videoSeconds:number;resolution:string}|null;disk:{availableGiB:number}|null;preflight:{blockers:number;findings:string[]}|null;storyboard:{id:string;title:string;seconds:number;narration:string;shots:{id:string;title:string;seconds:number;purpose:string;camera:string;actions:string[];speech:number}[]}[]}|null>(null);
  const [summaryRetry,setSummaryRetry]=useState(0),[summaryError,setSummaryError]=useState(false);
  useEffect(()=>{if(!ready){setPrepared(null);setSummaryError(false);return;}let live=true;setPrepared(null);setSummaryError(false);
    request<NonNullable<typeof prepared>>('/projects/'+projectId+'/autopilot/made').then(result=>{if(live)setPrepared(result);},()=>{if(live){setPrepared(null);setSummaryError(true);}});
    return()=>{live=false;};
  },[projectId,ready,run?.updated,planVersion,summaryRetry]);
  const needsPreparation=!!prepared&&(!prepared.approved||prepared.staleScenes>0||!!prepared.preflight?.blockers||prepared.continuityBlockers>0);
  const running=run?.state==='running',at=steps.findIndex(([id])=>id===run?.step);
  // A browser reports a lost connection as a TypeError. The press may have arrived all the same: once the card shows something else than when it was pressed, it did.
  const now=`${run?.state} ${!!run?.pausing}`,[lostAt,setLostAt]=useState('');
  useEffect(()=>{if(lostAt&&lostAt!==now){setLostAt('');setError('');}},[lostAt,now]);
  const attempt=async(job:()=>Promise<unknown>)=>{setWork(true);setError('');setLostAt('');try{await job();}catch(e){if(e instanceof TypeError){setLostAt(now);setError('The connection to WanderHub was lost for a moment. Look here and in your projects whether it went through before you press again.');}else setError(e instanceof Error?e.message:'That did not work.');}finally{setWork(false);refresh();}};
  const update=async()=>{setFresh('Refreshing…');setError('');const ok=await refresh();if(ok){redraw();setFresh('Up to date');window.setTimeout(()=>setFresh(''),4000);}else{setFresh('');setError('The newest data could not be loaded. Try again in a moment.');}};
  const ask=(again=false)=>attempt(async()=>{const next=await request<Plan>('/projects/'+projectId+'/autopilot'+(again?'/recreate':''));if(next.problem)setError(next.problem);else{setChoose(lastChoice('stopAtReferences'));setPlan({...next,again});}});
  // A run that stopped goes straight on: it was agreed to when it began, and every step skips what is already made.
  const goOn=()=>attempt(async()=>{const next=await request<Plan>('/projects/'+projectId+'/autopilot');if(next.problem)setError(next.problem);else await request('/projects/'+projectId+'/autopilot',{confirm:true,budget:next.budget,stopBeforeExport:true,stopAtReferences:next.references&&lastChoice('stopAtReferences')});});
  const exportNow=()=>attempt(()=>request('/projects/'+projectId+'/autopilot',{confirm:true,exportOnly:true}));
  const infoButton=<button type="button" aria-label={'Info about '+title} title="What is going on and what is done" onClick={()=>setInfo(true)}><Info size={14} aria-hidden="true"/> Info</button>;
  return <div className="auto-run" data-state={run?.state??'new'}>
    {running?<><Progress label={`${steps[at]?.[1]??'Working'}${run.pausing?' · Pausing, this part is finished first':run.detail?' · '+run.detail:''}`} done={Math.max(0,at)} total={steps.length}/>
        <div className="auto-run-line"><small className="muted">Step {at+1} of {steps.length}{run.exportOnly?' · no AI requests':` · ${run.requests} of ${run.budget} AI requests`}</small><span className="auto-run-buttons"><button type="button" disabled={work||run.pausing} title="The part the AI is working on is finished and saved first. Continue goes on from there." onClick={()=>void attempt(()=>request('/projects/'+projectId+'/autopilot/pause',{}))}><Pause size={14} aria-hidden="true"/> {run.pausing?'Pausing…':'Pause'}</button>
          <button type="button" disabled={work} title="Stops at once. The answer the AI is working on is lost." onClick={()=>void attempt(()=>request('/projects/'+projectId+'/autopilot/cancel',{}))}><X size={14}/> Cancel</button>
          {infoButton}</span></div></>
      :<>{run?.state==='completed'&&prepared&&<section className="form message" aria-label="Ready to render">
        <strong>{needsPreparation?'Plan needs review':run.exportId&&exportStale?'Video needs a new render':run.exportId?'Video review':'Ready to render'}</strong>
        <p>{prepared.scenes} scenes, {prepared.shots} shots, {Math.floor(prepared.seconds/60)}:{String(prepared.seconds%60).padStart(2,'0')} planned video. Export: {prepared.output.resolution} at {prepared.output.fps} fps with {prepared.output.captions} captions.</p>
        {prepared.disk&&<p>Free space on the export drive: {prepared.disk.availableGiB} GiB measured now.</p>}
        {prepared.renderHistory&&<p>Previous measured native render for this project: {Math.ceil(prepared.renderHistory.seconds/60)} minutes for {Math.ceil(prepared.renderHistory.videoSeconds/60)} minutes of video at {prepared.renderHistory.resolution}. Your next render may take a different amount of time.</p>}
        <p>{prepared.continuityBlockers?`${prepared.continuityBlockers} object continuity conflicts need correction before export.`:prepared.continuityNotes?`${prepared.continuityNotes} object handoffs are noted for your review.`:'Object continuity has no flagged conflicts.'} The app checks the saved plan again when you start rendering.</p>
        {prepared.preflight?.blockers?<p role="alert">{prepared.preflight.blockers} preparation blockers: {prepared.preflight.findings.join(' ')}</p>:null}
        <p>{prepared.audioCheck?`Audio plan: ${prepared.audioCheck.blockers} blocking issues, ${prepared.audioCheck.notes} review notes.`:'Audio plan check is unavailable for this draft.'} Listen to a short rendered scene to judge pronunciation, acting, and balance.</p>
        {!!prepared.audioCheck?.findings.length&&<ul>{prepared.audioCheck.findings.map((finding,i)=><li key={i}>{finding}</li>)}</ul>}
        <details className="story-card"><summary><strong>Storyboard</strong> <small>Review the AI's scene and shot directions</small></summary>
          <ol>{prepared.storyboard.map(scene=><li key={scene.id}><strong>{scene.title}</strong> ({scene.seconds}s) <button type="button" disabled={work||!online} onClick={()=>onReviewScene(scene.id,sceneFeedback[scene.id]??'')}>Review or improve</button><label>What should the AI change? <textarea rows={2} maxLength={500} value={sceneFeedback[scene.id]??''} onChange={e=>setSceneFeedback(current=>({...current,[scene.id]:e.target.value}))} placeholder="Optional: improve the acting, narration, camera or continuity in this scene"/></label>
            <p>{scene.narration&&<>Narration: {scene.narration.slice(0,220)}{scene.narration.length>220?'...':''} <button type="button" disabled={work||!online} onClick={()=>onReviewNarration(scene.id,sceneFeedback[scene.id]??'')}>Fix narration with AI</button></>}</p>
            <ul>{scene.shots.map(shot=><li key={shot.id}>{shot.title} ({shot.seconds}s) - {shot.purpose||'story beat'}; camera: {shot.camera||'static'}; {shot.actions.length?`actions: ${shot.actions.join(', ')}`:'no physical action'}; {shot.speech} speech cues <button type="button" disabled={work||!online} onClick={()=>onReviewShot(scene.id,shot.id,shotFeedback[shot.id]??'')}>Fix this shot with AI</button><label>Shot change <textarea rows={2} maxLength={500} value={shotFeedback[shot.id]??''} onChange={e=>setShotFeedback(current=>({...current,[shot.id]:e.target.value}))} placeholder="Optional: what is wrong in this shot?"/></label></li>)}</ul>
          </li>)}</ol>
        </details>
        {run.exportId&&<ExportReview exportId={run.exportId} storyboard={prepared.storyboard} online={online} onReviewShot={onReviewShot} onReview={onReview}/>}
        <button type="button" disabled={work||!online} onClick={onReview}>Review or improve scenes in Creative Studio</button>
        <small>{run.exportId?'Use Watch the video below. A changed scene or shot needs a new user-started render after its checks pass.':'Your laptop has not rendered this run. You can close Wander and press Render the video later.'}</small>
      </section>}{ready&&!prepared&&<p role={summaryError?'alert':'status'}>{summaryError?'Could not check render readiness. Press Refresh to try again.':'Checking render readiness...'}</p>}{run&&<p role="status" className={run.state==='stopped'?'warn-text':'muted'}>{run.state==='completed'&&<Check size={14} aria-hidden="true"/>} {run.state==='stopped'&&at>=0?steps[at]![1]+': ':''}{run.state==='completed'&&exportStale?'The saved video uses an older production version. Review the changes, then start a new render when ready.':run.detail}</p>}
        <div className="auto-run-line">{run?.state==='completed'&&run.exportId&&<a className="button primary" href={'/api/exports/'+run.exportId+'/mp4'} target="_blank" rel="noreferrer"><Play size={14}/> {needsPreparation||exportStale?'Watch earlier video':'Watch the video'}</a>}
          <span className="auto-run-buttons">{run?.choosing&&<button type="button" className="primary" disabled={!online} aria-label={'Choose references for '+title} onClick={()=>setChoosing(true)}><Package size={15} aria-hidden="true"/> Choose references</button>}
            <button type="button" className={run?.choosing||run?.state==='completed'&&run.exportId?'':'primary'} disabled={work||busy||!online||ready&&!prepared} title={busy?'Two videos are already being made.':run&&!ready?'Goes on from where it stopped. It may use AI requests.':undefined} onClick={()=>void (ready&&!needsPreparation?exportNow():run?goOn():ask())}>{!run?<><Sparkles size={15} aria-hidden="true"/> Create with AI</>:ready&&!prepared?<>Checking readiness</>:needsPreparation?<><Sparkles size={15} aria-hidden="true"/> Continue preparation</>:ready?run.exportId?<><Film size={14} aria-hidden="true"/> {exportStale?'Render updated video':'Export again'}</>:<><Film size={15} aria-hidden="true"/> Render the video</>:<><Sparkles size={15} aria-hidden="true"/> Continue</>}</button>
          {ready&&!needsPreparation&&<button type="button" disabled={work||busy||!online} title="The AI goes through every step again and may change shots." onClick={()=>void ask()}><Sparkles size={14} aria-hidden="true"/> Let the AI fix it</button>}
          <button type="button" disabled={!online||fresh==='Refreshing…'} aria-label={'Refresh '+title} title="Get the newest data of this project and draw its cover again" onClick={()=>{setSummaryRetry(x=>x+1);void update();}}><RefreshCw size={14} aria-hidden="true"/> Refresh</button>
          {run&&infoButton}
          {made&&<button type="button" disabled={work||busy||!online} aria-label={'Recreate '+title+' with AI'} title={busy?'Two videos are already being made.':'Make a new version from the same brief. This one is kept.'} onClick={()=>void ask(true)}><Sparkles size={14} aria-hidden="true"/> Recreate with AI</button>}</span><small className="muted" role="status">{fresh}</small></div></>}
    {error&&<p role="alert" className="error">{error}</p>}
    {info&&run&&<RunInfo title={title} run={run} projectId={projectId} jobs={jobs} onClose={()=>setInfo(false)}/>}
    {choosing&&<Suspense fallback={null}><ChooseReferences projectId={projectId} title={title} online={online} turn={jobs.map(j=>j.id+j.state).join()} refresh={()=>void refresh()} onClose={()=>setChoosing(false)}/></Suspense>}
    {plan?.route&&<AiConfirmDialog confirmLabel="Yes, make it" ask={{title:plan.again?'Make a new version of this video?':'Let the AI make this video?',route:plan.route.provider+' · '+plan.route.model,provider:plan.route.provider,confirm:'Yes, make it',
      lines:[...(plan.again?['It becomes a new project from the same brief, with a new story, new drawings and new voice recordings. The AI gives it its own name.',`“${title}” stays exactly as it is.`]:[]),`${plan.again?'About':`“${title}” · about`} ${plan.scenes} scenes · ${plan.seconds===null?'as long as the story needs':plan.seconds+' seconds'} · ${plan.language}`,`Up to ${plan.budget} AI requests, usually about ${plan.likely}. It stops before going over.`,`It writes, draws, records, adds music, checks the video and uses Video Fix for problems it can repair. It approves the prepared shots, then stops at Ready to Render. You start the export when your laptop is ready.`,
        plan.songs?`Music: one of your ${plan.songs} marked songs, or a beat the app makes.`:'Music: a beat the app makes. To use your own songs, mark their mood in Assets, Audio.',...(plan.looks?[]:['The chosen AI cannot see pictures, so AI look is skipped.'])]}}
      onCancel={()=>setPlan(null)} onConfirm={()=>{const {budget,again,references}=plan;if(references)keepChoice('stopAtReferences',choose);setPlan(null);void attempt(()=>request('/projects/'+projectId+'/autopilot'+(again?'/recreate':''),{confirm:true,budget,stopBeforeExport:true,stopAtReferences:references&&choose}));}}>
      {plan.references&&<label className="checkline"><input type="checkbox" checked={choose} onChange={e=>setChoose(e.target.checked)}/> <span>Stop at References so I can choose them<small className="muted">The AI draws every one you leave empty.</small></span></label>}
</AiConfirmDialog>}
  </div>;
}

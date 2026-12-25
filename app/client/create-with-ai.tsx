import {useState} from 'react';
import {Check,Film,Play,RotateCcw,Sparkles,X} from 'lucide-react';
import {request} from './api.ts';
import {Progress} from './progress.tsx';
import {AiConfirmDialog} from './ai-confirm.tsx';

export type AutoRun={projectId:string;state:'running'|'completed'|'stopped'|'cancelled';step:string;detail:string;requests:number;budget:number;log:{step:string;text:string}[];exportId:string|null;updated:number};
type Plan={problem:string;route:{provider:string;model:string}|null;scenes:number;seconds:number;language:string;looks:boolean;likely:number;budget:number;songs:number};
const steps:[string,string][]=[['script','Story and script'],['characters','Characters'],['shots','Shots'],['references','References'],['voices','Voices'],['trim','Trim silence'],['music','Music'],['captions','Captions'],['check','Check shots'],['look','AI look and fixes'],['teaser','Teaser'],['approve','Approve'],['export','Export']];

/** The last choice for "stop before the export" is remembered on this computer. */
const choiceKey='wanderer.autopilot.stopBeforeExport';
const lastChoice=()=>{try{return localStorage.getItem(choiceKey)==='yes';}catch{return false;}};
const keepChoice=(on:boolean)=>{try{localStorage.setItem(choiceKey,on?'yes':'no');}catch{/* only a convenience */}};

/** Makes the whole video from the idea already in the project, and shows how far it is. */
export function CreateWithAi({projectId,title,run,busy,online,refresh}:{projectId:string;title:string;run?:AutoRun;/** Two other videos are being made. */busy:boolean;online:boolean;refresh:()=>void}){
  const [plan,setPlan]=useState<Plan|null>(null),[error,setError]=useState(''),[work,setWork]=useState(false),[hold,setHold]=useState(false);
  // Finished without a video: the run stopped before the export, so the only thing left is to export.
  const ready=run?.state==='completed'&&!run.exportId;
  const running=run?.state==='running',at=steps.findIndex(([id])=>id===run?.step);
  const attempt=async(job:()=>Promise<unknown>)=>{setWork(true);setError('');try{await job();}catch(e){setError(e instanceof Error?e.message:'That did not work.');}finally{setWork(false);refresh();}};
  const ask=()=>attempt(async()=>{const next=await request<Plan>('/projects/'+projectId+'/autopilot');if(next.problem)setError(next.problem);else{setHold(!ready&&lastChoice());setPlan(next);}});
  return <div className="auto-run" data-state={run?.state??'new'}>
    {running?<><Progress label={`${steps[at]?.[1]??'Working'}${run.detail?' · '+run.detail:''}`} done={Math.max(0,at)} total={steps.length}/>
        <div className="auto-run-line"><small className="muted">Step {at+1} of {steps.length} · {run.requests} of {run.budget} AI requests</small><button type="button" disabled={work} onClick={()=>void attempt(()=>request('/projects/'+projectId+'/autopilot/cancel',{}))}><X size={14}/> Cancel</button></div></>
      :<>{run&&<p role="status" className={run.state==='stopped'?'warn-text':'muted'}>{run.state==='completed'&&<Check size={14} aria-hidden="true"/>} {run.state==='stopped'&&at>=0?steps[at]![1]+': ':''}{run.detail}</p>}
        <div className="auto-run-line">{run?.state==='completed'&&run.exportId&&<a className="button primary" href={'/api/exports/'+run.exportId+'/mp4'} target="_blank" rel="noreferrer"><Play size={14}/> Watch the video</a>}
          <button type="button" className={run?.state==='completed'&&!ready?'':'primary'} disabled={work||busy||!online} title={busy?'Two videos are already being made.':undefined} onClick={()=>void ask()}>{!run?<><Sparkles size={15} aria-hidden="true"/> Create with AI</>:ready?<><Film size={15} aria-hidden="true"/> Export the video</>:run.state==='completed'?<><RotateCcw size={14} aria-hidden="true"/> Make again</>:<><Sparkles size={15} aria-hidden="true"/> Continue</>}</button></div></>}
    {error&&<p role="alert" className="error">{error}</p>}
    {!!run?.log.length&&<details><summary>What it did</summary><ul>{run.log.map((l,i)=><li key={i}><strong>{steps.find(([id])=>id===l.step)?.[1]??l.step}:</strong> {l.text}</li>)}</ul></details>}
    {plan?.route&&<AiConfirmDialog confirmLabel="Yes, make it" ask={{title:'Let the AI make this video?',route:plan.route.provider+' · '+plan.route.model,provider:plan.route.provider,confirm:'Yes, make it',
      lines:[`“${title}” · about ${plan.scenes} scenes · ${plan.seconds} seconds · ${plan.language}`,`Up to ${plan.budget} AI requests, usually about ${plan.likely}. It stops before going over.`,`It writes, draws, records, adds music${hold?' and checks':', checks and exports'}, and approves every step for you. ${hold?'Then it stops, so you can look at the video before it is exported.':'Watch the video before you post it.'}`,
        plan.songs?`Music: one of your ${plan.songs} marked songs, or a beat the app makes.`:'Music: a beat the app makes. To use your own songs, mark their mood in Assets, Audio.',...(plan.looks?[]:['The chosen AI cannot see pictures, so AI look is skipped.'])]}}
      onCancel={()=>setPlan(null)} onConfirm={()=>{const budget=plan.budget;if(!ready)keepChoice(hold);setPlan(null);void attempt(()=>request('/projects/'+projectId+'/autopilot',{confirm:true,budget,stopBeforeExport:hold}));}}>
      <label className="checkline"><input type="checkbox" checked={hold} onChange={e=>setHold(e.target.checked)}/> Stop before the video export</label></AiConfirmDialog>}
  </div>;
}

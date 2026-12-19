import { useEffect, useMemo, useState } from 'react';
import { Download, Trash2, Check } from 'lucide-react';
import { request } from './api.ts';
import { Progress } from './progress.tsx';
import type { Job } from '../shared/model.ts';

type Model={id:string;name:string;description:string;bytes:number;installed:boolean;managed:boolean;external:boolean;installedBytes:number|null;integrity:string;state:string;active:boolean;source:string;revision:string;license:string;commercialEligibility:string;compatibility:{label:string;reason:string;hostCompatible:boolean};runtime:string;acceleration:string};
type Status={engine:{found:boolean;hint:string|null};activeModelId:string|null;models?:Model[];download:{state:string;done:number;total:number;detail:string|null;modelId?:string;jobId?:string}};
type Plan={planId:string;modelId:string;name:string;action:'install'|'remove';version:string;source:string;filename:string;downloadBytes:number;installedBytes:number|null;sha256:string;license:string;commercialEligibility:string;minimumRamBytes:number|null;temporaryBytes:number;requiredFreeBytes:number;installLocation:string;compatibility:{label:string;reason:string;hostCompatible:boolean};active:boolean;activeJob:boolean;recordedTranscripts:number;consequence:string};
const size=(bytes:number|null)=>bytes==null?'Unknown':bytes>=1024**3?`${(bytes/1024**3).toFixed(2)} GB`:`${Math.round(bytes/1024**2)} MB`;
const errorText=(error:unknown)=>error instanceof Error?error.message:'The recognition model action failed.';

/** Shared exact-plan confirmation for model-install entry points outside the catalog list. */
export function InstallRecognitionModel({modelId='whisper-small',buttonLabel='Review and download model',disabled=false,onComplete=()=>{}}:{modelId?:string;buttonLabel?:string;disabled?:boolean;onComplete?:()=>void}){
  const [plan,setPlan]=useState<Plan|null>(null),[ack,setAck]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState('');
  async function review(){setBusy(true);setError('');try{const result=await request<Plan>('/speech-recognition/models/plan',{modelId,action:'install'});setPlan({...result,action:'install'});setAck(false);}catch(e){setError(errorText(e));}finally{setBusy(false);}}
  async function install(){if(!plan)return;setBusy(true);setError('');try{await request('/speech-recognition/models/install',{modelId:plan.modelId,planId:plan.planId,confirm:true,licenseAcknowledged:ack});setPlan(null);onComplete();}catch(e){setError(errorText(e));}finally{setBusy(false);}}
  return <>{error&&<p className="audio-error" role="alert">{error}</p>}<button type="button" className="primary" disabled={disabled||busy} onClick={()=>void review()}>{buttonLabel}</button>{plan&&<div className="audio-model-backdrop"><div className="audio-model-confirm" role="dialog" aria-modal="true" aria-labelledby="recognition-shared-plan-title">
    <h3 id="recognition-shared-plan-title">Install {plan.name}</h3><dl><dt>Exact file</dt><dd>{plan.filename}</dd><dt>Version</dt><dd>{plan.version}</dd><dt>Source</dt><dd>{plan.source}</dd><dt>Download</dt><dd>{size(plan.downloadBytes)}</dd><dt>Temporary space</dt><dd>{size(plan.temporaryBytes)}</dd><dt>SHA-256</dt><dd className="recognition-digest">{plan.sha256}</dd><dt>License</dt><dd>{plan.license}; commercial eligibility requires separate review.</dd><dt>Compatibility</dt><dd>{plan.compatibility.label}: {plan.compatibility.reason}</dd><dt>Memory</dt><dd>Unknown; no host benchmark is available.</dd></dl>
    <p>{plan.consequence}</p><label className="clone-consent"><input type="checkbox" checked={ack} onChange={e=>setAck(e.target.checked)}/><span>I reviewed the model license disclosure and understand it does not grant commercial rights.</span></label>{error&&<p role="alert" className="audio-error">{error}</p>}<div className="inline"><button type="button" className="primary" disabled={busy||!ack} onClick={()=>void install()}>{busy?'Working…':'Download and install'}</button><button type="button" disabled={busy} onClick={()=>setPlan(null)}>Cancel</button></div>
  </div></div>}</>;
}

/** Permanent, searchable Whisper model catalog and managed lifecycle controls. */
export function RecognitionModels({jobs,onChange}:{jobs:Job[];onChange:()=>void}){
  const [status,setStatus]=useState<Status|null>(null),[plan,setPlan]=useState<Plan|null>(null),[ack,setAck]=useState(false),[filter,setFilter]=useState<'All'|'Installed'|'Available'|'Compatible'|'Incompatible'|'Benchmark required'>('All'),[query,setQuery]=useState(''),[error,setError]=useState(''),[busy,setBusy]=useState(false);
  const load=async()=>{try{setStatus(await request<Status>('/speech-recognition'));setError('');}catch(e){setError(errorText(e));}};
  useEffect(()=>{void load();},[]);
  const running=status?.download.state==='downloading';
  useEffect(()=>{if(!running)return;const timer=setInterval(()=>void load(),1200);return()=>clearInterval(timer);},[running]);
  useEffect(()=>{if(!status?.download.jobId)return;const row=jobs.find(j=>j.id===status.download.jobId);if(row&&row.state!=='running')void load();},[jobs,status?.download.jobId]);
  const models=useMemo(()=>(status?.models??[]).filter(m=>{
    const label=m.compatibility.label.toLowerCase();
    const matches=filter==='All'||(filter==='Installed'?m.installed:filter==='Available'?!m.installed:filter==='Incompatible'?label==='incompatible':filter==='Compatible'?['compatible','recommended','likely compatible'].includes(label):label.includes('benchmark'));
    return matches&&(m.name+' '+m.description+' '+m.id).toLowerCase().includes(query.toLowerCase());
  })??[],[status,filter,query]);
  const planAction=async(model:Model,action:'install'|'remove')=>{setBusy(true);setError('');try{const result=await request<Plan>('/speech-recognition/models/plan',{modelId:model.id,action});setPlan({...result,action});setAck(false);}catch(e){setError(errorText(e));}finally{setBusy(false);}};
  const runPlan=async()=>{if(!plan)return;setBusy(true);setError('');try{if(plan.action==='install')await request('/speech-recognition/models/install',{modelId:plan.modelId,planId:plan.planId,confirm:true,licenseAcknowledged:ack});else await request('/speech-recognition/models/remove',{modelId:plan.modelId,planId:plan.planId,confirm:true});setPlan(null);await load();onChange();}catch(e){setError(errorText(e));}finally{setBusy(false);}};
  const activate=async(modelId:string|null)=>{setBusy(true);setError('');try{await request('/speech-recognition/models/activate',{modelId});await load();onChange();}catch(e){setError(errorText(e));}finally{setBusy(false);}};
  const job=status?.download.jobId?jobs.find(j=>j.id===status.download.jobId):undefined;
  return <section className="panel recognition-models" aria-labelledby="recognition-models-title">
    <h2 id="recognition-models-title">Speech Recognition Models</h2>
    <p className="muted">Pinned multilingual whisper.cpp models. Installing never selects a model automatically. Hardware suitability and recognition quality remain unvalidated until measured on this host.</p>
    {status&&<p className="recognition-runtime"><span className="pill" data-state={status.engine.found?'ready':'none'}>{status.engine.found?'whisper.cpp found':'CLI not found'}</span> {status.engine.found?'Existing command-line recognition is available.':status.engine.hint}</p>}
    <button type="button" disabled={busy} onClick={async()=>{setBusy(true);setError('');try{setStatus(await request<Status>('/speech-recognition/runtime-check',{}));}catch(e){setError(errorText(e));}finally{setBusy(false);}}}>Recheck whisper.cpp runtime</button>
    <p className="muted">Runtime and model installation are separate. After downloading a model, choose Use model to activate it. Recognition currently runs on CPU.</p>
    <div className="recognition-filters" role="group" aria-label="Speech model filter">{(['All','Installed','Available','Compatible','Incompatible','Benchmark required'] as const).map(value=><button type="button" key={value} aria-pressed={filter===value} onClick={()=>setFilter(value)}>{value}</button>)}</div>
    <label className="recognition-search">Search models<input type="search" value={query} onChange={e=>setQuery(e.target.value)} placeholder="Tiny, Turbo, Large V3…"/></label>
    <div className="recognition-active"><span>Active model</span><strong>{status?.models?.find(m=>m.id===status.activeModelId)?.name??'None selected'}</strong></div>
    {status?.activeModelId&& !status.models?.find(m=>m.id===status.activeModelId)?.installed&&<p className="muted" role="status">The selected model is unavailable on this computer. Install that exact model or choose another installed model; WanderHub will not switch it automatically.</p>}
    {running&&<div className="recognition-progress" role="status"><Progress label={job?.stage??`Downloading ${status?.models?.find(m=>m.id===status.download.modelId)?.name??'model'}`} done={job?.done??status?.download.done} total={(job?.total??status?.download.total)||undefined}/>
      <button type="button" onClick={()=>void request('/speech-recognition/models/cancel',{modelId:status?.download.modelId})}>Cancel download</button></div>}
    {status?.download.state==='failed'&&status.download.detail&&<p className="audio-error" role="alert">{status.download.detail}</p>}
    <ul className="recognition-model-list">{models.map(model=><li key={model.id}>
      <div className="recognition-model-copy"><strong>{model.name}</strong><small>{model.description} · {size(model.bytes)} download</small>
        <small>{model.installed?`${model.managed?'Installed':'External file'} · ${model.integrity}`:'Available'} · {model.compatibility.label}</small>
        <small>License: {model.license}; commercial eligibility: review required.</small></div>
      <div className="recognition-model-actions">{model.active?<span className="pill" data-state="ready">Active</span>:model.installed?<button type="button" disabled={busy||running} onClick={()=>void activate(model.id)}><Check size={15}/> Use model</button>:null}
        {model.installed&&model.managed&&<button type="button" disabled={busy||running} onClick={()=>void planAction(model,'remove')}><Trash2 size={15}/> Uninstall</button>}
        {!model.installed&&<button type="button" disabled={busy||running||!model.compatibility.hostCompatible} onClick={()=>void planAction(model,'install')}><Download size={15}/> {model.state==='repair-required'||model.state==='missing-files'?'Reinstall':'Download'}</button>}
      </div>
    </li>)}</ul>
    {status?.activeModelId&&<button type="button" className="text-button" disabled={busy||running} onClick={()=>void activate(null)}>Deactivate recognition model</button>}
    {status?.models?.length===0&&<p className="muted">No verified models are available in the catalog.</p>}
    {error&&<p role="alert" className="audio-error">{error}</p>}
    {plan&&<div className="audio-model-backdrop"><div className="audio-model-confirm" role="dialog" aria-modal="true" aria-labelledby="recognition-plan-title">
      <h3 id="recognition-plan-title">{plan.action==='install'?'Install':'Uninstall'} {plan.name}?</h3>
      <dl><dt>Exact file</dt><dd>{plan.filename}</dd><dt>Revision</dt><dd>{plan.version}</dd><dt>Source</dt><dd>{plan.source}</dd><dt>Download</dt><dd>{size(plan.downloadBytes)}</dd><dt>Temporary storage</dt><dd>{size(plan.temporaryBytes)}</dd><dt>SHA-256</dt><dd className="recognition-digest">{plan.sha256}</dd><dt>License</dt><dd>{plan.license} · commercial use requires separate review.</dd><dt>Compatibility</dt><dd>{plan.compatibility.label}: {plan.compatibility.reason}</dd><dt>Memory requirement</dt><dd>{plan.minimumRamBytes==null?'Unknown; no machine inference benchmark is available.':size(plan.minimumRamBytes)}</dd>{plan.action==='remove'&&<><dt>Recoverable storage</dt><dd>{size(plan.installedBytes)}</dd><dt>Saved transcript references</dt><dd>{plan.recordedTranscripts}</dd></>}</dl>
      <p>{plan.consequence}</p>
      {plan.action==='install'&&<label className="clone-consent"><input type="checkbox" checked={ack} onChange={e=>setAck(e.target.checked)}/><span>I reviewed the model license disclosure and understand it does not grant commercial rights.</span></label>}
      {plan.action==='remove'&&plan.active&&<p role="alert">Deactivate or switch the model before uninstalling.</p>}
      {error&&<p role="alert" className="audio-error">{error}</p>}
      <div className="inline"><button type="button" className="primary" disabled={busy||plan.action==='install'&&!ack||plan.action==='remove'&&plan.active} onClick={()=>void runPlan()}>{busy?'Working…':plan.action==='install'?'Download and install':'Uninstall'}</button><button type="button" disabled={busy} onClick={()=>setPlan(null)}>Cancel</button></div>
    </div></div>}
  </section>;
}

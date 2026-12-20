import {SubjectMotionControls} from './subject-motion-controls.tsx';
import type {SubjectMotionOptions} from '../../shared/subject-motion.ts';
import './sam2-settings.css';
import {Sam2MaskPreview} from './sam2-mask-preview.tsx';
import {useCallback,useEffect,useRef,useState} from 'react';
import {isPreview} from '../preview/demo-api.ts';
import {request} from '../api.ts';
import {motionEffectCatalog,isSubjectEffect,isSubjectMotionPreset,type MotionEffectPreset} from '../../shared/motion-effects.ts';
import type {Frame} from './production-types.ts';

type Entry={id:string;name:string;description:string;version:string;source:string;downloadBytes:number;installedBytes:number;
  sha256:string;license:string;compatibility:{label:string;explanation:string};installation:null|{id:string;version:string;state:string;integrityStatus:string;installedBytes:number|null;runtimeStatus:string;lastError:string|null}};
type Operation={id:string;catalog_id:string;state:string;stage:string;done:number|null;total:number|null;detail:string|null};
type Catalog={runtime:{state:string;validated:boolean;detail:string;python?:string;torch?:string;torchvision?:string;acceleration?:{mps?:boolean;cuda?:boolean}};runtimeInstall?:{available:boolean;installed:boolean;windows?:boolean;backend?:string;native?:{device:'cpu'|'cuda'}|null;wsl?:{distro:string}|null;job:null|{id:string;state:string;stage:string;done:number;total:number;detail:string|null}};entries:Entry[];operations:Operation[];upstream:{revision:string;windows:string;install:string}};
type RuntimePlan={planId:string;available:boolean;root:string;python:string;packages:string;sources:string[];requiredFreeBytes:number;consequence:string;revision:string;distro?:string|null;backend?:string;device?:'cpu'|'cuda'};
type WindowsCheck={ready:boolean;python:string|null;git:boolean;gpu:string|null;detail:string};
type WslCheck={available:boolean;detail:string;distros:{name:string;ready:boolean;detail:string}[]};
type Plan={planId:string;catalogId:string;name:string;version:string;action:string;source?:string;downloadBytes?:number;installedBytes?:number;temporaryBytes?:number;
  recoverableBytes?:number;license?:string;commercialEligibility?:string;installRoot?:string;dependencies?:string[];remove?:string[];preserve?:string[];consequence:string;
  requirements?:{python:string;torch:string;torchvision:string;runtime:string;windows:string;acceleration:string}};
const size=(bytes:number|null|undefined)=>bytes==null?'Unknown':bytes>=1024**3?(bytes/1024**3).toFixed(2)+' GB':Math.round(bytes/1024**2)+' MB';
const hasCheckpoint=(entry:Entry)=>!!entry.installation&&['installed-unvalidated','ready','running','stopped','update-available'].includes(entry.installation.state);

/** Explicit, local-confirmation workflow for pinned SAM2.1 checkpoint files. */
export function Sam2ModelsPanel(){
  const [catalog,setCatalog]=useState<Catalog|null>(null),[plan,setPlan]=useState<Plan|null>(null),[ack,setAck]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState('');
  const [runtimePlan,setRuntimePlan]=useState<RuntimePlan|null>(null);
  const [wsl,setWsl]=useState<WslCheck|null>(null),[distro,setDistro]=useState('');
  const [windows,setWindows]=useState<WindowsCheck|null>(null),[choice,setChoice]=useState<'native'|'wsl'|null>(null),[device,setDevice]=useState<'cpu'|'cuda'>('cpu');
  const backend=choice??(catalog?.runtimeInstall?.installed&&catalog.runtimeInstall.backend==='wsl'?'wsl':'native');
  const refresh=useCallback(()=>request<Catalog>('/motion-effects/sam2').then(setCatalog).catch(e=>setError(e instanceof Error?e.message:'Could not read the SAM 2 catalog.')) ,[]);
  useEffect(()=>{void refresh();},[refresh]);
  useEffect(()=>{if(!catalog?.operations.some(row=>row.state==='running'||row.state==='queued')&&catalog?.runtimeInstall?.job?.state!=='running')return;const timer=window.setInterval(()=>void refresh(),1400);return()=>window.clearInterval(timer);},[catalog,refresh]);
  const checkWsl=async()=>{setBusy(true);setError('');try{setWsl(await request<WslCheck>('/motion-effects/sam2/wsl-check',{}));setDistro('');}catch(e){setError(e instanceof Error?e.message:'Could not check WSL.');}finally{setBusy(false);}};
  const checkWindows=async()=>{setBusy(true);setError('');try{setWindows(await request<WindowsCheck>('/motion-effects/sam2/windows-check',{}));}catch(e){setError(e instanceof Error?e.message:'Could not check Windows prerequisites.');}finally{setBusy(false);}};
  const reviewRuntime=async()=>{setBusy(true);setError('');try{setRuntimePlan(await request<RuntimePlan>('/motion-effects/sam2/runtime-plan',{distro,backend,device}));setAck(false);}catch(e){setError(e instanceof Error?e.message:'Could not review runtime installation.');}finally{setBusy(false);}};
  const installRuntime=async()=>{if(!runtimePlan)return;setBusy(true);setError('');try{await request('/motion-effects/sam2/runtime-install',{planId:runtimePlan.planId,distro:runtimePlan.distro,backend:runtimePlan.backend??'wsl',device:runtimePlan.device??'cpu',confirm:true,licenseAcknowledged:ack});setRuntimePlan(null);await refresh();}catch(e){setError(e instanceof Error?e.message:'Runtime installation failed.');}finally{setBusy(false);}};
  const review=async(entry:Entry,action:'install'|'remove')=>{setError('');setBusy(true);try{setPlan(await request<Plan>('/motion-effects/sam2/plan',{catalogId:entry.id,action}));setAck(false);}catch(e){setError(e instanceof Error?e.message:'Could not prepare the SAM 2 operation.');}finally{setBusy(false);}};
  const confirm=async()=>{if(!plan)return;setBusy(true);setError('');try{if(plan.action==='install')await request('/motion-effects/sam2/install',{catalogId:plan.catalogId,planId:plan.planId,confirm:true,licenseAcknowledged:ack});else await request('/motion-effects/sam2/remove',{catalogId:plan.catalogId,planId:plan.planId,confirm:true});setPlan(null);await refresh();}catch(e){setError(e instanceof Error?e.message:'SAM 2 operation failed.');}finally{setBusy(false);}};
  const cancel=async(entry:Entry)=>{setBusy(true);try{await request('/motion-effects/sam2/cancel',{catalogId:entry.id});await refresh();}catch(e){setError(e instanceof Error?e.message:'Could not cancel the download.');}finally{setBusy(false);}};
  const checkRuntime=async()=>{setBusy(true);setError('');try{await request('/motion-effects/sam2/runtime-check',{});await refresh();}catch(e){setError(e instanceof Error?e.message:'Could not check the local runtime.');}finally{setBusy(false);}};
  const runtimeJob=catalog?.runtimeInstall?.job;
  const installing=runtimeJob?.state==='running'||runtimeJob?.state==='queued';
  const runtimeInstalled=!!catalog?.runtimeInstall?.installed;
  const runtimeChecked=catalog?.runtime.state==='installed-unvalidated';
  const canSetup=!!catalog?.runtimeInstall?.available&&!installing&&!busy&&!isPreview()&&
    (!catalog.runtimeInstall.windows||(backend==='wsl'?!!wsl?.distros.some(d=>d.name===distro&&d.ready):!!windows?.ready&&(device!=='cuda'||!!windows.gpu)));
  const percent=runtimeJob?.total?Math.min(100,Math.max(0,Math.round(runtimeJob.done/runtimeJob.total*100))):null;
  return <section className="panel sam2-manager sam2-settings" aria-label="SAM 2 subject tools">
    <header className="sam2-heading">
      <div><span className="sam2-eyebrow">Subject segmentation & tracking</span><h3>SAM 2 subject tools</h3>
        <p className="muted">Set up the local runtime, then install a model for use in Scene Editor.</p></div>
      <button type="button" onClick={()=>void refresh()} disabled={busy}>Refresh</button>
    </header>
    {isPreview()&&<p className="sam2-notice">Web preview only. Runtime setup and model downloads require local WanderHub.</p>}
    <section className="sam2-setup-card" aria-label="Runtime setup">
      <div className="sam2-section-heading"><div><span className="sam2-eyebrow">Step 1</span><h4>Local runtime</h4></div>
        <span className="sam2-status">{installing?'Installing':runtimeChecked?'Imports verified':runtimeInstalled?'Needs verification':'Setup required'}</span></div>
      {catalog?.runtimeInstall?.windows&&!runtimeInstalled&&<div className="sam2-setup-fields">
        <label>Windows runtime<select value={backend} onChange={e=>{setChoice(e.target.value as 'native'|'wsl');setError('');}} disabled={busy||installing}>
          <option value="native">Native Windows Python · Experimental</option><option value="wsl">Ubuntu WSL · CPU</option>
        </select></label>
        {backend==='native'?<>
          <p className="muted">Requires Python 3.11 with the py launcher and Git. CUDA requires a compatible NVIDIA driver.</p>
          <div className="sam2-actions"><button type="button" disabled={busy||installing||isPreview()} onClick={()=>void checkWindows()}>Check prerequisites</button>
          {windows&&<span role="status" className="sam2-check-result">{windows.ready?'Python and Git ready':'Prerequisites missing'}{windows.gpu?' · '+windows.gpu:''}</span>}</div>
          {windows&&!windows.ready&&<p className="sam2-notice">{!windows.python?'Python 3.11 with the py launcher is missing. ':''}{!windows.git?'Git is missing. ':''}Install the missing prerequisites, then check again.</p>}
          <label>PyTorch device<select value={device} onChange={e=>setDevice(e.target.value as 'cpu'|'cuda')} disabled={busy||installing}>
            <option value="cpu">CPU</option><option value="cuda" disabled={!windows?.gpu}>NVIDIA CUDA 12.1</option></select></label>
        </>:<>
          <p className="muted">Run SAM 2 in Ubuntu WSL while keeping WanderHub and projects on Windows.</p>
          <button type="button" disabled={busy||installing||isPreview()} onClick={()=>void checkWsl()}>Check WSL and Ubuntu</button>
          {wsl&&<><p role="status">{wsl.detail}</p>
            {!!wsl.distros.length&&<label>Ubuntu distribution<select value={distro} onChange={e=>setDistro(e.target.value)}><option value="">Select a ready distribution</option>{wsl.distros.map(d=><option key={d.name} value={d.name} disabled={!d.ready}>{d.name} · {d.detail}</option>)}</select></label>}
            {wsl.distros.some(d=>!d.ready)&&<p className="muted">In Ubuntu run <code>sudo apt-get update &amp;&amp; sudo apt-get install python3 python3-venv git</code>.</p>}
            {!wsl.distros.length&&<p className="muted">In administrator PowerShell run <code>wsl --install -d Ubuntu-24.04</code>, then open Ubuntu once.</p>}</>}
        </>}
      </div>}
      <div className="sam2-actions">
        {!installing&&!runtimeInstalled&&<button type="button" className="primary" disabled={!canSetup} onClick={()=>void reviewRuntime()}>Review runtime setup</button>}
        {installing&&<button type="button" disabled={busy} onClick={async()=>{try{await request('/motion-effects/sam2/runtime-cancel',{});await refresh();}catch(e){setError(String(e));}}}>Cancel setup</button>}
        <button type="button" disabled={busy||installing||isPreview()} onClick={()=>void checkRuntime()}>Verify SAM 2 Runtime</button>
      </div>
      {runtimeJob&&(installing||runtimeJob.state==='failed')&&<div className="sam2-progress" role="status"><strong>{runtimeJob.stage} · {runtimeJob.state}</strong>
        {installing&&<progress max={100} value={percent??undefined} aria-label="Runtime installation progress"/>}
        {runtimeJob.detail&&<small>{runtimeJob.detail}</small>}</div>}
      {runtimeChecked&&<p className="muted">Runtime imports succeeded. Inference still needs validation.</p>}
      {!catalog?.runtimeInstall?.windows&&<p className="muted">{catalog?.runtime.detail??'Checking runtime…'}</p>}
      {catalog?.runtimeInstall&&!catalog.runtimeInstall.available&&<p className="sam2-notice">Runtime setup requires Apple Silicon macOS, Linux x64 or Windows x64.</p>}
      <details className="sam2-help"><summary>Requirements and installation help</summary>
        <p>The runtime runs the model. Checkpoints contain its learned weights.</p><p>{catalog?.upstream.install}</p><p>{catalog?.upstream.windows}</p>
        <a href="https://github.com/facebookresearch/sam2/tree/2b90b9f5ceec907a1c18123530e92e794ad901a4#installation" target="_blank" rel="noreferrer">Open pinned installation instructions ↗</a></details>
    </section>
    <section className="sam2-catalog" aria-label="Model checkpoints">
      <div className="sam2-section-heading"><div><span className="sam2-eyebrow">Step 2</span><h4>Model checkpoints</h4></div></div>
      <p className="muted">Choose a model size. Installed files can be removed and downloaded again. Saved masks and projects stay intact.</p>
      {!runtimeInstalled&&<p className="sam2-notice">Set up the runtime before installing a checkpoint.</p>}
    </section>
    {runtimePlan&&<div className="audio-model-backdrop"><div className="audio-model-confirm" role="dialog" aria-modal="true" aria-labelledby="sam-runtime-title">
      <h3 id="sam-runtime-title">Install SAM 2 runtime?</h3><p>{runtimePlan.consequence}</p><dl><dt>Requirements</dt><dd>{runtimePlan.python}</dd><dt>Packages</dt><dd>{runtimePlan.packages}</dd><dt>Free space required</dt><dd>{size(runtimePlan.requiredFreeBytes)}</dd><dt>Location</dt><dd>{runtimePlan.root}</dd><dt>Source revision</dt><dd>{runtimePlan.revision}</dd><dt>Sources</dt><dd>{runtimePlan.sources.join(' · ')}</dd></dl>
      <label className="sam2-license-ack"><input type="checkbox" checked={ack} onChange={e=>setAck(e.target.checked)}/> I approve downloading and installing these runtime dependencies.</label>
      <div className="inline"><button type="button" className="primary" disabled={busy||!ack||!runtimePlan.available} onClick={()=>void installRuntime()}>Confirm runtime install</button><button type="button" disabled={busy} onClick={()=>setRuntimePlan(null)}>Cancel</button></div>
      {error&&<p role="alert">{error}</p>}
    </div></div>}
    <div className="sam2-cards">
    {catalog?.entries.map(entry=>{const installed=hasCheckpoint(entry);const op=catalog.operations.find(row=>row.catalog_id===entry.id&&(row.state==='running'||row.state==='queued'));
      return <article className="sam2-checkpoint-card" key={entry.id}>
        <div className="sam2-section-heading"><strong>{entry.name}</strong><span className="sam2-status">{op?'Working':installed?'Installed':runtimeInstalled?'Available':'Setup required'}</span></div>
        <p className="muted">{size(entry.downloadBytes)} download · {entry.license}</p>
        <small className="muted">Version {entry.version.slice(0,12)}</small>
        {installed&&<small>Checkpoint {entry.installation?.integrityStatus} · {entry.installation?.state}</small>}
        {!installed&&entry.installation?.state==='missing-files'&&<small>Files missing. Download again to restore.</small>}
        {op&&<small role="status">{op.stage}{typeof op.done==='number'&&typeof op.total==='number'&&op.total?` · ${Math.round(op.done/op.total*100)}%`:''}{op.detail?' · '+op.detail:''}</small>}
        <div className="sam2-actions">
          {!installed&&!op&&<button type="button" className="primary" disabled={busy||isPreview()||entry.compatibility.label==='Incompatible'} title={entry.compatibility.explanation} onClick={()=>void review(entry,'install')}>{entry.installation?'Reinstall checkpoint':'Install checkpoint'}</button>}
          {installed&&!op&&<button type="button" disabled={busy} onClick={()=>void review(entry,'remove')}>Delete files</button>}
          {op&&<button type="button" disabled={busy} onClick={()=>void cancel(entry)}>Cancel download</button>}
        </div>
        {entry.compatibility.label==='Incompatible'&&<small className="muted">{entry.compatibility.explanation}</small>}
      </article>;
    })}</div>
    {error&&<p role="alert" className="error">{error}</p>}
    {plan&&<div className="audio-model-backdrop"><div className="audio-model-confirm" role="dialog" aria-modal="true" aria-labelledby="sam2-operation-title">
      <h3 id="sam2-operation-title">{plan.action==='install'?'Install SAM 2.1 checkpoint?':'Delete installed SAM 2.1 files?'}</h3><p><strong>{plan.name}</strong> · {plan.version}</p>
      {plan.action==='install'?<dl><dt>Verified source</dt><dd><a href={plan.source} target="_blank" rel="noreferrer">Pinned Hugging Face artifact</a></dd><dt>Download</dt><dd>{size(plan.downloadBytes)}</dd><dt>Temporary storage</dt><dd>{size(plan.temporaryBytes)}</dd><dt>Managed location</dt><dd>{plan.installRoot}</dd><dt>License</dt><dd>{plan.license} · {plan.commercialEligibility}</dd><dt>Requirements</dt><dd>{plan.requirements?.python}; PyTorch {plan.requirements?.torch}; TorchVision {plan.requirements?.torchvision}</dd><dt>Acceleration</dt><dd>{plan.requirements?.acceleration}</dd></dl>:<><p>Recoverable storage: {size(plan.recoverableBytes)}</p><p>Deletes only this managed checkpoint file. The catalog entry stays available for reinstallation. Preserved: {plan.preserve?.join(', ')}.</p></>}
      <p>{plan.consequence}</p>
      {plan.action==='install'&&<label className="sam2-license-ack"><input type="checkbox" checked={ack} onChange={event=>setAck(event.target.checked)}/> I have reviewed the Apache-2.0 license and model source.</label>}
      {error&&<p role="alert" className="error">{error}</p>}
      <div className="inline"><button type="button" className="primary" disabled={busy||(plan.action==='install'&&!ack)} onClick={()=>void confirm()}>{busy?'Working…':plan.action==='install'?'Download & install':'Delete installed files'}</button><button type="button" disabled={busy} onClick={()=>setPlan(null)}>Cancel</button></div>
    </div></div>}
  </section>;
}

type Mask={id:string;shotId:string;sourceAssetId:string;maskAssetId:string;modelId:string;modelVersion:string;device:string;score:number;status:'pending'|'approved'|'rejected';review:string;maskName:string;trackingId?:string|null;trackTime?:number|null;sourceVideoId?:string|null};
type ShotVideo={shotId:string;active:boolean;candidateId?:string;mime?:string;trimStartSeconds?:number};
/** Point-prompt segmentation creates a new mask asset; every result remains pending until reviewed. */
export function Sam2SubjectMaskPanel({projectId,shotId,shotSeconds,frames,onApply,onChanged}:{projectId:string;shotId?:string;shotSeconds?:number;frames:Frame[];onApply:(maskId:string,presetId:MotionEffectPreset['id'],options?:SubjectMotionOptions)=>void;onChanged:()=>Promise<void>}){
  const [catalog,setCatalog]=useState<Catalog|null>(null),[masks,setMasks]=useState<Mask[]>([]),[source,setSource]=useState(''),[model,setModel]=useState(''),[device,setDevice]=useState<'cpu'|'mps'|'cuda'>('cpu');
  const [points,setPoints]=useState<{x:number;y:number;label:'include'|'exclude'}[]>([]),[videoPoints,setVideoPoints]=useState<{x:number;y:number;label:'include'|'exclude'}[]>([]),[label,setLabel]=useState<'include'|'exclude'>('include'),[preset,setPreset]=useState<MotionEffectPreset['id']>('subject.glow'),[error,setError]=useState(''),[busy,setBusy]=useState(false),[trackAssets,setTrackAssets]=useState<string[]>([]),[anchor,setAnchor]=useState(0),[shotVideo,setShotVideo]=useState<ShotVideo|null>(null),[videoAnchor,setVideoAnchor]=useState(0);
  const videoRef=useRef<HTMLVideoElement>(null),videoCanvas=useRef<HTMLCanvasElement>(null);
  const choices=frames.filter(frame=>frame.binding?.asset_id&&frame.uses.some(use=>use.shotId===shotId));
  const installed=catalog?.entries.filter(hasCheckpoint)??[];
  const [mode,setMode]=useState<'image'|'states'|'video'>('image');
  const [jobStage,setJobStage]=useState('');
  const runEpoch=useRef(0);
  const [deleteMask,setDeleteMask]=useState<string|null>(null),[deleteError,setDeleteError]=useState('');
  const [unapproveMask,setUnapproveMask]=useState<string|null>(null),[reviewError,setReviewError]=useState<{id:string;message:string}|null>(null);
  const refresh=useCallback(async()=>{try{
    const [info,review,video]=await Promise.all([request<Catalog>('/motion-effects/sam2'),shotId?request<Mask[]>(`/projects/${projectId}/sequences/sam2/masks?shotId=${encodeURIComponent(shotId)}`):Promise.resolve([]),shotId?request<ShotVideo>(`/projects/${projectId}/shots/${encodeURIComponent(shotId)}/source-video`):Promise.resolve(null)]);
    setCatalog(info);setMasks(review);setShotVideo(video);setModel(current=>info.entries.some(entry=>entry.id===current&&hasCheckpoint(entry))?current:info.entries.find(hasCheckpoint)?.id??'');
  }catch(e){setError(e instanceof Error?e.message:'Could not load subject masks.');}},[projectId,shotId]);
  useEffect(()=>{runEpoch.current++;setJobStage('');setBusy(false);return()=>{runEpoch.current++;};},[projectId,shotId]);
  useEffect(()=>{setDeleteMask(null);setDeleteError('');setUnapproveMask(null);setReviewError(null);setMode('image');setPoints([]);setVideoPoints([]);setSource('');setTrackAssets([]);setAnchor(0);setVideoAnchor(0);void refresh();},[refresh]);
  useEffect(()=>{if(!choices.length&&shotVideo?.active&&shotVideo.candidateId)setMode('video');},[choices.length,shotVideo?.active,shotVideo?.candidateId]);
  const selected=choices.find(frame=>frame.binding?.asset_id===source)??choices[0];
  const promptFrame=mode==='states'&&trackAssets.length?choices.find(frame=>frame.binding?.asset_id===trackAssets[anchor]):selected;
  const addPoint=(event:React.MouseEvent<HTMLImageElement>)=>{
    const image=event.currentTarget,rect=image.getBoundingClientRect(),scale=Math.min(rect.width/image.naturalWidth,rect.height/image.naturalHeight),width=image.naturalWidth*scale,height=image.naturalHeight*scale;
    const x=(event.clientX-rect.left-(rect.width-width)/2)/width,y=(event.clientY-rect.top-(rect.height-height)/2)/height;
    if(x>=0&&x<=1&&y>=0&&y<=1)setPoints(old=>[...old,{x,y,label}].slice(-24));
  };
  const drawVideoFrame=()=>{const video=videoRef.current,canvas=videoCanvas.current;if(!video||!canvas||!video.videoWidth||!video.videoHeight)return;
    const scale=Math.min(1,1024/video.videoWidth);canvas.width=Math.round(video.videoWidth*scale);canvas.height=Math.round(video.videoHeight*scale);
    const context=canvas.getContext('2d');if(context)context.drawImage(video,0,0,canvas.width,canvas.height);
  };
  const addVideoPoint=(event:React.MouseEvent<HTMLCanvasElement>)=>{const canvas=event.currentTarget,rect=canvas.getBoundingClientRect(),scale=Math.min(rect.width/canvas.width,rect.height/canvas.height),width=canvas.width*scale,height=canvas.height*scale;
    const x=(event.clientX-rect.left-(rect.width-width)/2)/width,y=(event.clientY-rect.top-(rect.height-height)/2)/height;
    if(x>=0&&x<=1&&y>=0&&y<=1)setVideoPoints(old=>[...old,{x,y,label}].slice(-24));
  };
  type SamJob={id:string;state:string;stage:string;detail:string|null;done:number|null;total:number|null};
  const runInference=async(action:'segment'|'track'|'track-video',payload:Record<string,unknown>)=>{
    const epoch=++runEpoch.current;
    setBusy(true);setError('');setJobStage('Starting SAM 2 job…');
    try{
      const {jobId}=await request<{jobId:string}>(`/projects/${projectId}/sequences/sam2/start`,{action,payload});
      let reconnects=0;
      while(epoch===runEpoch.current){
        let job:SamJob;
        try{
          job=await request<SamJob>(`/projects/${projectId}/sequences/sam2/jobs/${jobId}`);
          reconnects=0;
        }catch(e){
          if(e instanceof TypeError&&++reconnects<=4){setJobStage('Reconnecting to SAM 2 job…');await new Promise(r=>setTimeout(r,2000));continue;}
          throw e;
        }
        if(epoch!==runEpoch.current)return;
        if(job.state==='completed'){
          if(action==='track-video')setVideoPoints([]);else setPoints([]);
          await refresh();setJobStage('Masks are ready for review.');return;
        }
        if(!['running','queued'].includes(job.state))throw new Error(job.detail??job.stage??'SAM 2 job did not complete.');
        setJobStage(job.stage+(job.total&&job.done!=null?` · ${Math.round(job.done/job.total*100)}%`:''));
        await new Promise(r=>setTimeout(r,1500));
      }
    }catch(e){
      if(epoch===runEpoch.current){setError(e instanceof TypeError?'Connection lost. Check Jobs before retrying; the SAM 2 job may still be running.':e instanceof Error?e.message:'SAM 2 could not complete.');setJobStage('');}
    }finally{if(epoch===runEpoch.current)setBusy(false);}
  };
  const trackVideo=async()=>{if(!shotId||!shotVideo?.active||!model||!videoPoints.length)return;
    await runInference('track-video',{shotId,anchorTime:videoAnchor,modelId:model,device,points:videoPoints});};
  const videoOffset=shotVideo?.trimStartSeconds??0,videoAnchorLimit=Math.max(0,(shotSeconds??Number.MAX_SAFE_INTEGER)-0.001);
  const updateVideoAnchor=(time:number)=>setVideoAnchor(Math.max(0,Math.min(videoAnchorLimit,time-videoOffset)));
  const segment=async()=>{if(!shotId||!selected?.binding||!model||!points.length)return;
    await runInference('segment',{shotId,sourceAssetId:selected.binding.asset_id,modelId:model,device,points});};
  const track=async()=>{if(!shotId||trackAssets.length<2||!model||!points.length)return;
    await runInference('track',{shotId,sourceAssetIds:trackAssets,anchorIndex:anchor,modelId:model,device,points});};
  const decide=async(mask:Mask,action:'approve'|'reject'|'unapprove')=>{setBusy(true);setReviewError(null);try{
    await request(`/projects/${projectId}/sequences/sam2/masks/${mask.id}/${action}`,{confirm:true,removeEffects:action==='unapprove',note:action==='approve'?'Reviewed in Motion & Animation':''});
    setUnapproveMask(null);await Promise.all([refresh(),onChanged()]);
  }catch(e){setReviewError({id:mask.id,message:e instanceof Error?e.message:'Could not save the mask review.'});}finally{setBusy(false);}};
  const removeRejected=async(maskId:string)=>{setBusy(true);setDeleteError('');try{
    const result=await request<{removed:number;cleanupPending:boolean}>(`/projects/${projectId}/sequences/sam2/masks/${maskId}/delete`,{confirm:true});
    setDeleteMask(null);await Promise.all([refresh(),onChanged()]);
    if(result.cleanupPending)setDeleteError('Mask records were removed, but a file could not be cleaned up.');
  }catch(e){setDeleteError(e instanceof Error?e.message:'Could not delete the rejected mask.');}finally{setBusy(false);}};
  return <section className="sam2-subject-panel" aria-label="Subject segmentation and mask review">
    <h4>Target a subject · SAM 2</h4>
    {!shotId?<p className="muted">Select a specific shot in Scene Editor to mark and track a subject.</p>:!choices.length&&!shotVideo?.active?<p className="muted">This shot has no saved image or approved full-shot video. Save an image or approve an uploaded video first.</p>:<>
      <div className="sam2-guide"><strong>1. Choose a workflow</strong>
        <p className="muted">Use one image for a still subject. Track across keyframes or video when the subject moves. Each result needs your review.</p></div>
      {!installed.length&&<p className="sam2-notice">Install a SAM 2 checkpoint in Settings → Production → Subject tools first.</p>}
      <label>Subject workflow<select value={mode} onChange={event=>{setMode(event.target.value as typeof mode);setPoints([]);setVideoPoints([]);}}>
        <option value="image" disabled={!choices.length}>Create mask from one image</option>
        <option value="states" disabled={choices.length<2}>Track across saved keyframes</option>
        <option value="video" disabled={!shotVideo?.active||!shotVideo.candidateId}>Track through approved video</option>
      </select></label>
      <div className="inline"><label>Checkpoint<select value={model} onChange={event=>setModel(event.target.value)}><option value="">Choose installed checkpoint</option>{installed.map(entry=><option key={entry.id} value={entry.id}>{entry.name} · {entry.installation?.state}</option>)}</select></label>
        <label>Compute device<select value={device} onChange={event=>setDevice(event.target.value as typeof device)}><option value="cpu">CPU</option>{catalog?.runtime.acceleration?.mps&&<option value="mps">Metal (MPS)</option>}{catalog?.runtime.acceleration?.cuda&&<option value="cuda">CUDA</option>}</select></label></div>
      <div className="sam2-guide"><strong>2. Mark the subject</strong>
      <p className="muted">Choose Include, then click inside the object. Use Exclude on nearby areas you want left out.</p></div>
      <div className="sam2-view-switch"><button type="button" aria-pressed={label==='include'} onClick={()=>setLabel('include')}>Include point</button><button type="button" aria-pressed={label==='exclude'} onClick={()=>setLabel('exclude')}>Exclude point</button></div>
      {mode==='video'&&shotVideo?.active&&shotVideo.candidateId&&<div className="sam2-video-track">
        <h5>Track in approved full-shot video</h5><p className="muted">Choose a frame, add include or exclude points, then track the subject through the shot. Every resulting mask is separate and requires review.</p>
        <video ref={videoRef} controls muted playsInline preload="metadata" src={`/api/projects/${encodeURIComponent(projectId)}/media-candidates/${encodeURIComponent(shotVideo.candidateId)}/file`} onLoadedData={()=>{const v=videoRef.current;if(v){v.currentTime=videoOffset;}drawVideoFrame();}} onSeeked={()=>{drawVideoFrame();const v=videoRef.current;if(v)updateVideoAnchor(v.currentTime);}} onTimeUpdate={()=>{const v=videoRef.current;if(v){const end=videoOffset+(shotSeconds??Number.MAX_SAFE_INTEGER);if(v.currentTime>=end){v.pause();v.currentTime=end;}updateVideoAnchor(v.currentTime);drawVideoFrame();}}} />
        <canvas ref={videoCanvas} aria-label="Video frame prompt surface. Click to add an include or exclude point." onClick={addVideoPoint} onPointerUp={drawVideoFrame}/>
        <small>Anchor at {videoAnchor.toFixed(2)}s of shot · click the frame to add the selected prompt type.</small>
        <small>{videoPoints.length}/24 video prompt points</small>
        <div className="inline"><button type="button" disabled={!videoPoints.length} onClick={()=>setVideoPoints(old=>old.slice(0,-1))}>Undo point</button>
        <button type="button" disabled={!videoPoints.length} onClick={()=>setVideoPoints([])}>Clear points</button></div>
        <button type="button" className="primary" disabled={busy||!installed.length||!model||!videoPoints.some(p=>p.label==='include')} onClick={()=>void trackVideo()}>{busy?'Tracking…':'Track subject through uploaded video'}</button>
      </div>}
      {mode!=='video'&&!!choices.length&&<>
      {mode==='image'&&<label>Source image<select value={source||choices[0]?.binding?.asset_id||''} onChange={event=>{setSource(event.target.value);setPoints([]);}}>{choices.map(frame=><option key={frame.binding!.asset_id} value={frame.binding!.asset_id}>{frame.role} · {frame.uses[0]?.sequenceId??frame.fingerprint.slice(0,8)}</option>)}</select></label>}
      {mode==='states'&&<div className="sam2-track-frames"><strong>1. Select keyframes in timeline order</strong><p className="muted">Select 2–24 saved images from this shot. They are listed in timeline order. Choose the anchor, mark the subject below, then track. Each resulting mask requires review.</p>
        {choices.map((frame,index)=>{const id=frame.binding!.asset_id;return <label key={id}><input type="checkbox" checked={trackAssets.includes(id)} onChange={event=>{const checked=event.target.checked;setTrackAssets(old=>checked?[...choices.filter(x=>old.includes(x.binding!.asset_id)||x.binding!.asset_id===id).map(x=>x.binding!.asset_id)].slice(0,24):old.filter(x=>x!==id));setAnchor(0);setPoints([]);}}/>{index+1}. {frame.role} · Frame {(frame.uses.find(u=>u.shotId===shotId)?.frame??0)+1}</label>;})}
        <label>Anchor keyframe<select value={anchor} disabled={!trackAssets.length} onChange={event=>{setAnchor(Number(event.target.value));setPoints([]);}}>{trackAssets.map((id,index)=><option value={index} key={id}>Selected state {index+1}</option>)}</select></label>
      </div>}
      {promptFrame?.binding&&<div className="sam2-point-image"><strong>{mode==='states'?'Anchor keyframe':'Source image'}</strong>
        <div className="sam2-image-surface"><img src={'/api/assets/'+encodeURIComponent(promptFrame.binding.asset_id)} alt="Click to add subject include or exclude points" onClick={addPoint}/>
          {points.map((point,index)=><span key={index} className={'sam2-point-marker '+point.label} style={{left:point.x*100+'%',top:point.y*100+'%'}} aria-hidden="true">{point.label==='include'?'+':'−'}</span>)}</div>
        <small>Click the subject with Include point. Switch to Exclude point and click unwanted areas.</small></div>}
      <div className="inline"><small>{points.length}/24 image prompt points</small>
        <button type="button" disabled={!points.length} onClick={()=>setPoints(old=>old.slice(0,-1))}>Undo point</button>
        <button type="button" disabled={!points.length} onClick={()=>setPoints([])}>Clear points</button></div>
      <ul className="sam2-points">{points.map((point,index)=><li key={index}>{point.label} · {Math.round(point.x*100)}%, {Math.round(point.y*100)}% <button type="button" onClick={()=>setPoints(old=>old.filter((_,i)=>i!==index))}>Remove</button></li>)}</ul>
      {mode==='states'?<button type="button" className="primary" disabled={busy||trackAssets.length<2||!points.some(p=>p.label==='include')||!model||!installed.length} onClick={()=>void track()}>{busy?'Tracking…':'Track subject across selected keyframes'}</button>
        :<button type="button" className="primary" disabled={busy||!installed.length||!model||!points.some(p=>p.label==='include')} onClick={()=>void segment()}>{busy?'Segmenting…':'Create new mask for review'}</button>}
      <p className="muted">Review and approve the resulting masks below. Use Apply effect to this subject on an approved mask. Source images remain unchanged.</p></>}
      {error&&<p className="error" role="alert">{error}</p>}
      {jobStage&&<p role="status" className="muted">{jobStage}</p>}
      <div className="sam2-guide"><strong>3. Review and apply</strong>
      <p className="muted">Inspect the selection, approve each required mask, then choose an effect. Subject effects highlight the mask or dim its surroundings. Use Move this subject for cutout motion on a still image.</p></div>
      <h4>Mask review</h4>
      {!masks.length&&<p className="muted">No subject masks for this shot yet.</p>}
      {masks.filter(mask=>mask.status!=='rejected').map(mask=><article className="sam2-mask-review" key={mask.id}><img src={'/api/assets/'+encodeURIComponent(mask.maskAssetId)} alt="Generated subject mask"/><div><strong>{mask.status==='pending'?'Pending review':mask.status==='approved'?'Approved mask':'Rejected mask'}{mask.trackingId?` · tracked state at ${mask.trackTime?.toFixed(2)??'unknown'}s`:''}</strong>{mask.sourceVideoId&&<small>Source: approved uploaded video</small>}<small>{mask.modelId} · {mask.device} · model score {Math.round(mask.score*100)}% (review required)</small>{mask.review&&<small>{mask.review}</small>}
        <Sam2MaskPreview mask={mask}/>
        {mask.status==='pending'&&<div className="inline"><button type="button" disabled={busy} onClick={()=>void decide(mask,'approve')}>Approve mask</button><button type="button" disabled={busy} onClick={()=>void decide(mask,'reject')}>Reject mask</button></div>}
        {mask.status==='approved'&&(unapproveMask===mask.id
          ?<div className="sam2-mask-unapprove"><p>Unapprove this mask? Effects using it will be removed from the current shot. Saved production versions and source artwork stay intact. If a saved production version uses the mask, deletion remains protected.</p>
            <div className="inline"><button type="button" className="primary" disabled={busy} onClick={()=>void decide(mask,'unapprove')}>Confirm unapprove</button>
              <button type="button" disabled={busy} onClick={()=>setUnapproveMask(null)}>Cancel</button></div></div>
          :<button type="button" disabled={busy} onClick={()=>{setReviewError(null);setUnapproveMask(mask.id);}}>Unapprove mask</button>)}
        {reviewError?.id===mask.id&&<p className="error" role="alert">{reviewError.message}</p>}
        {mask.status==='approved'&&!mask.trackingId&&!mask.sourceVideoId&&<SubjectMotionControls sourceId={mask.sourceAssetId} maskAssetId={mask.maskAssetId} disabled={busy}
          onApply={(id,options)=>onApply(mask.id,id,options)}/>}
        {mask.status==='approved'&&<div className="inline"><label>Effect<select value={preset} onChange={event=>setPreset(event.target.value as MotionEffectPreset['id'])}>
          <optgroup label="Subject effects">{motionEffectCatalog.filter(item=>isSubjectEffect(item.id)&&!isSubjectMotionPreset(item.id)).map(item=><option value={item.id} key={item.id}>{item.name}</option>)}</optgroup>
          <optgroup label="Environmental effects">{motionEffectCatalog.filter(item=>!isSubjectEffect(item.id)).map(item=><option value={item.id} key={item.id}>{item.name}</option>)}</optgroup>
        </select></label><button type="button" disabled={busy} onClick={()=>onApply(mask.id,preset)}>Apply effect to this subject</button>
          <small className="muted">{motionEffectCatalog.find(item=>item.id===preset)?.description} Use Effect settings to adjust intensity and speed, then Preview Effect.</small>
        </div>}
      </div></article>)}
      {masks.some(mask=>mask.status==='rejected')&&<details className="sam2-rejected">
        <summary>Rejected masks ({masks.filter(mask=>mask.status==='rejected').length})</summary>
        <p className="muted">Rejected masks are excluded from effects. Delete them here to remove their generated files.</p>
        {masks.filter(mask=>mask.status==='rejected').map(mask=><article className="sam2-mask-review" key={mask.id}>
          <img src={'/api/assets/'+encodeURIComponent(mask.maskAssetId)} alt="Rejected subject mask"/>
          <div><strong>Rejected mask</strong><small>{mask.modelId} · {mask.device}</small>
            {deleteMask===mask.id?<><p>Delete this generated mask? For tracked masks, the entire rejected tracking group is removed. Source artwork stays intact.</p>
              <div className="inline"><button type="button" className="primary" disabled={busy} onClick={()=>void removeRejected(mask.id)}>Confirm delete</button>
                <button type="button" disabled={busy} onClick={()=>setDeleteMask(null)}>Cancel</button></div></>
              :<button type="button" disabled={busy} onClick={()=>{setDeleteError('');setDeleteMask(mask.id);}}>Delete rejected mask</button>}
          </div></article>)}
      </details>}
      {deleteError&&<p className="error" role="alert">{deleteError}</p>}
    </>}
    {!shotId&&error&&<p className="error" role="alert">{error}</p>}
  </section>;
}

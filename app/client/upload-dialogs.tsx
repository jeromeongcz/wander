import {mediaTiming} from '../shared/media-validation.ts';
// Phase 6.1/6.2: shared upload dialogs. Drag-and-drop or browse, a preview of the selected media before confirming, clear
// validation errors, upload progress, and cancellation. The video dialog additionally resolves coverage, shows required vs.
// source vs. effective duration, and lets the user trim and retime before the upload is made (so what gets uploaded already
// fits, instead of making a separate "timed copy" afterward).
import {useEffect,useRef,useState} from 'react';
import {createPortal} from 'react-dom';
import {X} from 'lucide-react';
import {videoPrompt,timedCopy,savedVideoCoverage,approveOpeningVideo,type OpeningVideo} from './api.ts';

function sizeText(n:number){return n<1024*1024?(n/1024).toFixed(0)+' KB':(n/(1024*1024)).toFixed(1)+' MB';}

/** Phase 6.1: a shared image upload dialog. `upload` performs the actual request (the caller knows the route and limits);
 * this component only handles the file, the preview, progress and cancellation. */
export function ImageUploadDialog({title,subtitle,accept='image/png,image/jpeg,image/webp',note,upload,approve,close}:{
  title:string;subtitle?:string;accept?:string;note?:string;
  upload:(file:File,onProgress:(done:number,total:number)=>void,onXhr:(xhr:XMLHttpRequest)=>void)=>Promise<unknown>;
  approve?:(candidate:unknown,progress:(label:string)=>void)=>Promise<void>;
  close:(uploaded:boolean,approved?:boolean)=>void;
}){
  const ref=useRef<HTMLDialogElement>(null);
  useEffect(()=>{const el=ref.current;el?.showModal();return()=>el?.close();},[]);
  const [file,setFile]=useState<File|null>(null);
  const [previewUrl,setPreviewUrl]=useState<string|null>(null);
  const [dims,setDims]=useState<{width:number;height:number}|null>(null);
  const imagePick=useRef(0);
  const [dragOver,setDragOver]=useState(false);
  const [uploading,setUploading]=useState(false);
  const [progress,setProgress]=useState<{done:number;total:number}|null>(null);
  const [error,setError]=useState('');
  const [savedCandidate,setSavedCandidate]=useState(false),[approving,setApproving]=useState('');
  // The candidate that was saved, kept so a failed approval can be retried without uploading the picture again.
  const [pendingCandidate,setPendingCandidate]=useState<{value:unknown}|null>(null);
  const xhrRef=useRef<XMLHttpRequest|null>(null);
  useEffect(()=>()=>{if(previewUrl)URL.revokeObjectURL(previewUrl);},[previewUrl]);
  function pick(f:File|undefined){
    if(!f||uploading||savedCandidate)return;
    setError('');setDims(null);setFile(f);
    const url=URL.createObjectURL(f);
    setPreviewUrl(prev=>{if(prev)URL.revokeObjectURL(prev);return url;});
    const pickVersion=++imagePick.current;
    const img=new Image();
    img.onload=()=>{if(pickVersion===imagePick.current)setDims({width:img.naturalWidth,height:img.naturalHeight});};
    img.onerror=()=>{if(pickVersion===imagePick.current)setError('This file is not a readable image.');};
    img.src=url;
  }
  const finish=()=>{if(uploading)return;close(savedCandidate,false);};
  async function submit(andApprove:boolean){
    if(!file||!dims||uploading||savedCandidate)return;
    setUploading(true);setError('');setProgress({done:0,total:file.size});
    let saved=false;
    try{
      const candidate=await upload(file,(done,total)=>setProgress({done,total}),xhr=>{xhrRef.current=xhr;});
      saved=true;setSavedCandidate(true);setPendingCandidate({value:candidate});
      if(andApprove&&approve){setApproving('Approving uploaded artwork…');await approve(candidate,setApproving);}
      close(true,andApprove&&!!approve);
    }catch(e){setError((saved?'Uploaded as a candidate, not approved: ':'')+(e as Error).message);setUploading(false);setApproving('');}
  }
  async function retryApprove(){
    if(!approve||!pendingCandidate||uploading)return;
    setUploading(true);setError('');setApproving('Approving uploaded artwork…');
    try{await approve(pendingCandidate.value,setApproving);close(true,true);}
    catch(e){setError('Uploaded as a candidate, not approved: '+(e as Error).message);setUploading(false);setApproving('');}
  }
  return createPortal(<dialog ref={ref} className="video-upload-dialog unified-upload-dialog" aria-labelledby="image-upload-title" onCancel={e=>{e.preventDefault();finish();}}>
    <div className="dialog-title"><h2 id="image-upload-title">{title}</h2><button className="icon" aria-label="Close" disabled={uploading} onClick={finish}><X/></button></div>
    <div className="form dialog-form upload-dialog">
      {subtitle&&<small>{subtitle}</small>}
      <div className={'upload-dropzone'+(dragOver?' is-drag':'')}
        onDragOver={e=>{e.preventDefault();setDragOver(true);}} onDragLeave={()=>setDragOver(false)}
        onDrop={e=>{e.preventDefault();setDragOver(false);pick(e.dataTransfer.files?.[0]);}}>
        {previewUrl?<img className="upload-preview" alt="Selected image" src={previewUrl}/>:<p>Drag and drop an image here</p>}
        <label className="upload-browse"><input type="file" aria-label="Browse Files" accept={accept} disabled={uploading||savedCandidate} onChange={e=>{pick(e.target.files?.[0]);e.target.value='';}}/>Browse Files</label>
      </div>
      {file&&<small>{dims?`${dims.width}×${dims.height} · `:''}{file.type.replace('image/','').toUpperCase()} · {sizeText(file.size)}</small>}
      {error&&<p role="status" className="warn-text">{error}</p>}
      {uploading&&progress&&progress.total>0&&<progress value={progress.done} max={progress.total}/>}
      <details className="soft-details"><summary>Optional source information</summary>
        <small>{note??'No additional information is recorded for this upload.'}</small>
      </details>
      <small>A new candidate will be created. Existing approved artwork will be preserved.</small>
      <div className="dialog-actions">
        {approving&&<p role="status">{approving}</p>}
        <button type="button" disabled={uploading} onClick={finish}>{savedCandidate?'Done':'Cancel'}</button>
        <button type="button" className={approve?undefined:'primary'} disabled={!file||!dims||uploading||savedCandidate} onClick={()=>void submit(false)}>Upload</button>
        {approve&&<button type="button" className="primary" disabled={!file||!dims||uploading||savedCandidate} onClick={()=>void submit(true)}>Upload &amp; Approve</button>}
        {approve&&pendingCandidate&&!uploading&&<button type="button" className="primary" onClick={()=>void retryApprove()}>Approve Saved Candidate</button>}
      </div>
    </div>
  </dialog>,document.body);
}

type VideoTarget={project:string;fingerprint:string;kind:'opening'|'keyframe';coverageChoice?:boolean;hasDialogue?:boolean;
  upload:(file:File,coverage:'shot'|'opening'|'keyframe',keepAudio:boolean,onProgress:(done:number,total:number)=>void,onXhr:(xhr:XMLHttpRequest)=>void)=>Promise<OpeningVideo>;
};

/** Phase 6.2: a shared video upload dialog. Shows the required, source and effective duration, lets the user trim and set a
 * playback speed before confirming, and mutes source audio by default. If the trim/speed are not the identity (the whole clip
 * at 1x), the upload is made and then retimed in one step, so the candidate that lands already fits when the source allows it. */
export function VideoUploadDialog({target,close,saved}:{target:VideoTarget;close:(uploaded:boolean,approved?:boolean)=>void;saved?:{video:OpeningVideo;save:(timing:{sourceId:string;mode:'frame'|'shot';startSeconds:number;endSeconds:number;speed:number;keepAudio:boolean})=>Promise<void>}}){
  const ref=useRef<HTMLDialogElement>(null);
  useEffect(()=>{const el=ref.current;el?.showModal();return()=>el?.close();},[]);
  const videoRef=useRef<HTMLVideoElement>(null),customSpeedRef=useRef<HTMLInputElement>(null);
  const [coverage,setCoverage]=useState<'shot'|'opening'|'keyframe'>(saved?(saved.video.coverage?.coverage==='shot'?(target.kind==='keyframe'?'keyframe':'opening'):'shot'):(target.kind==='keyframe'?'keyframe':'shot'));
  const [savedSources,setSavedSources]=useState<OpeningVideo[]>(saved?[saved.video]:[]);
  const [sourceId,setSourceId]=useState(saved?.video.id??'');
  const [required,setRequired]=useState<number|null>(null);
  const [requiredError,setRequiredError]=useState('');
  const [file,setFile]=useState<File|null>(null);
  const [previewUrl,setPreviewUrl]=useState<string|null>(saved?'/api/projects/'+target.project+'/media-candidates/'+saved.video.id+'/file':null);
  const [sourceSeconds,setSourceSeconds]=useState<number|null>(saved?.video.duration??null);
  const [start,setStart]=useState(0);
  const [end,setEnd]=useState(saved?.video.duration??0);
  const [speed,setSpeed]=useState(1);
  const [mute,setMute]=useState(saved?saved.video.coverage?.audio!=='kept':true);
  const [dragOver,setDragOver]=useState(false);
  const [uploading,setUploading]=useState(false);
  const [progress,setProgress]=useState<{done:number;total:number}|null>(null);
  const [error,setError]=useState('');
  const [savedCandidate,setSavedCandidate]=useState(false),[approving,setApproving]=useState(false);
  const xhrRef=useRef<XMLHttpRequest|null>(null);
  useEffect(()=>{
    let live=true;setRequired(null);setRequiredError('');
    void (saved?savedVideoCoverage(target.project,saved.video.id).then(options=>{if(live)setSavedSources(options.sources);return coverage==='shot'?options.shot:options.frame;}):videoPrompt(target.project,target.fingerprint,coverage)).then(p=>{if(live)setRequired(p.requiredSeconds);}).catch(e=>{if(live){setRequired(null);setRequiredError((e as Error).message);}});
    return()=>{live=false;};
  },[target.project,target.fingerprint,coverage,saved?.video.id]);
  useEffect(()=>()=>{if(previewUrl?.startsWith('blob:'))URL.revokeObjectURL(previewUrl);},[previewUrl]);
  function pick(f:File|undefined){
    if(!f||uploading||savedCandidate)return;
    setError('');setFile(f);setSourceSeconds(null);setStart(0);setEnd(0);setSpeed(1);
    const url=URL.createObjectURL(f);
    setPreviewUrl(prev=>{if(prev)URL.revokeObjectURL(prev);return url;});
  }
  const speedSupported=Number.isFinite(speed)&&speed>=mediaTiming.minSpeed&&speed<=mediaTiming.maxSpeed;
  const validRange=sourceSeconds!==null&&Number.isFinite(start)&&Number.isFinite(end)&&start>=0&&end>start&&end<=sourceSeconds;
  const effective=validRange&&speedSupported?(end-start)/speed:null;
  const diff=effective!==null&&required!==null?effective-required:null;
  // The export keeps whole frames at 24 fps, and the server checks the exported frame count, so compare frames.
  const fitStatus=diff===null||effective===null||required===null?null:Math.round(effective*24)===Math.round(required*24)?'fits':diff<0?'short':'long';
  function autoFit(){
    if(!validRange||required===null||required<=0)return;
    const fitted=(end-start)/required;
    if(fitted<mediaTiming.minSpeed||fitted>mediaTiming.maxSpeed){setError('Auto Fit needs '+fitted+'× speed. Choose a different trim range; supported speed is 0.5× to 2×.');return;}
    setError('');setSpeed(fitted);
  }
  function trimToFit(side:'beginning'|'ending'){
    if(required===null||sourceSeconds===null||!speedSupported)return;
    const span=required*speed;
    if(side==='beginning'&&end-span>=0&&end<=sourceSeconds){setStart(end-span);setError('');}
    else if(side==='ending'&&start+span<=sourceSeconds){setEnd(start+span);setError('');}
    else setError('Not enough source video for this trim at the selected speed. Use Auto Fit or adjust the range.');
  }
  // Native preview plays the selected range at the selected rate; it never loops into unselected footage.
  useEffect(()=>{
    const video=videoRef.current;if(!video||!validRange||!speedSupported)return;
    video.pause();video.playbackRate=speed;video.currentTime=start;
    let frame=0;
    const clamp=()=>{if(video.currentTime<start)video.currentTime=start;if(video.currentTime>=end){video.pause();if(video.currentTime>end)video.currentTime=end;}};
    const tick=()=>{clamp();if(!video.paused)frame=requestAnimationFrame(tick);};
    const play=()=>{if(video.currentTime>=end||video.currentTime<start)video.currentTime=start;cancelAnimationFrame(frame);frame=requestAnimationFrame(tick);};
    video.addEventListener('play',play);video.addEventListener('seeking',clamp);video.addEventListener('timeupdate',clamp);
    return()=>{cancelAnimationFrame(frame);video.pause();video.removeEventListener('play',play);video.removeEventListener('seeking',clamp);video.removeEventListener('timeupdate',clamp);};
  },[previewUrl,start,end,speed,validRange,speedSupported]);
  const trimmed=!(start<=1e-6&&sourceSeconds!==null&&Math.abs(end-sourceSeconds)<1e-6&&speed===1);
  const finish=()=>{if(uploading)return;close(savedCandidate,false);};
  const canSubmit=!!(file||saved)&&!uploading&&!savedCandidate&&validRange&&speedSupported&&required!==null&&fitStatus==='fits';
  async function submit(andApprove:boolean){
    if(!canSubmit||sourceSeconds===null)return;
    setUploading(true);setError('');setProgress({done:0,total:file?.size??0});
    let candidateSaved=false;
    try{
      if(saved){await saved.save({sourceId,mode:coverage==='shot'?'shot':'frame',startSeconds:start,endSeconds:Math.min(end,sourceSeconds),speed,keepAudio:!mute});close(true);return;}
      const uploaded=await target.upload(file!,coverage,!trimmed&&!mute,(done,total)=>setProgress({done,total}),xhr=>{xhrRef.current=xhr;});
      candidateSaved=true;setSavedCandidate(true);
      const candidate=trimmed?await timedCopy(target.project,uploaded.id,{startSeconds:start,endSeconds:Math.min(end,sourceSeconds),speed,keepAudio:!mute}):uploaded;
      if(andApprove){setApproving(true);const approved=await approveOpeningVideo(target.project,candidate.id);if(!approved.approved)throw new Error('Video still requires review.');}
      close(true,andApprove);
    }catch(e){setError((candidateSaved?'Video saved; review or approve the candidate before use. ':'')+(e as Error).message);setUploading(false);setApproving(false);}
  }
  return createPortal(<dialog ref={ref} className="video-upload-dialog unified-upload-dialog" aria-labelledby="video-upload-title" onCancel={e=>{e.preventDefault();finish();}}>
    <div className="dialog-title"><h2 id="video-upload-title">{saved?'Switch Video Coverage':'Upload Video'}</h2><button className="icon" aria-label="Close" disabled={uploading} onClick={finish}><X/></button></div>
    {error&&<p role="alert" className="warn-text dialog-error">{error}</p>}
    <div className="form dialog-form upload-dialog">
      {(target.coverageChoice||saved)&&<label>Coverage<select aria-label="Coverage" value={coverage} onChange={e=>{setRequired(null);setCoverage(e.target.value as 'shot'|'opening'|'keyframe');}} disabled={uploading}>
        <option value="shot">Entire shot</option><option value={saved&&target.kind==='keyframe'?'keyframe':'opening'}>{saved?'This frame only (to next state)':'Opening interval'}</option></select></label>}
      {!target.coverageChoice&&!saved&&<small>{target.kind==='keyframe'?'This keyframe’s own interval.':'The entire shot.'}</small>}
      {saved&&savedSources.length>1&&<label>Source version<select aria-label="Source version" value={sourceId} disabled={uploading} onChange={e=>{
        const source=savedSources.find(item=>item.id===e.target.value);if(!source)return;
        setSourceId(source.id);setSourceSeconds(source.duration??null);setStart(0);setEnd(source.duration??0);setSpeed(1);setMute(source.coverage?.audio!=='kept');
        setPreviewUrl('/api/projects/'+target.project+'/media-candidates/'+source.id+'/file');
      }}>{savedSources.map(source=><option key={source.id} value={source.id}>{source.name} · {source.duration?.toFixed(2)} s</option>)}</select></label>}
      <div className={'upload-dropzone'+(dragOver?' is-drag':'')}
        onDragOver={e=>{e.preventDefault();setDragOver(true);}} onDragLeave={()=>setDragOver(false)}
        onDrop={e=>{e.preventDefault();setDragOver(false);if(!saved)pick(e.dataTransfer.files?.[0]);}}>
        {previewUrl?<video ref={videoRef} className="upload-preview" controls={validRange&&speedSupported} muted={mute} playsInline src={previewUrl} onLoadedMetadata={e=>{const stored=saved?savedSources.find(item=>item.id===sourceId)?.duration:undefined;const d=stored??e.currentTarget.duration;setSourceSeconds(d);setEnd(d);}}/>:<p>Drag and drop a video here</p>}
        {!saved&&<label className="upload-browse"><input type="file" aria-label="Browse Files" accept="video/mp4,video/webm" disabled={uploading||savedCandidate} onChange={e=>{pick(e.target.files?.[0]);e.target.value='';}}/>Browse Files</label>}
      </div>
      <small className="dialog-meta">Required {required!==null?required.toFixed(2)+' s':requiredError||'—'} · Source {sourceSeconds!==null?sourceSeconds.toFixed(2)+' s':'—'}</small>
      {sourceSeconds!==null&&<>
        <div className="trim-pair"><label>Trim start (s)<input type="number" min={0} max={sourceSeconds} step="any" value={start} disabled={uploading} onChange={e=>setStart(Math.max(0,Math.min(sourceSeconds,Number(e.target.value))))}/></label>
        <label>Trim end (s)<input type="number" min={0} max={sourceSeconds} step="any" value={end} disabled={uploading} onChange={e=>setEnd(Math.max(0,Math.min(sourceSeconds,Number(e.target.value))))}/></label></div>
        <div className="trim-pair"><label>Playback speed<select value={[0.5,1,2].includes(speed)?String(speed):'custom'} onChange={e=>{if(e.target.value==='custom')customSpeedRef.current?.focus();else setSpeed(Number(e.target.value));}} disabled={uploading}>
          <option value={0.5}>0.5×</option><option value={1}>1×</option><option value={2}>2×</option><option value="custom">Custom</option></select></label>
        <label>Custom playback speed (×)<input ref={customSpeedRef} type="number" min={mediaTiming.minSpeed} max={mediaTiming.maxSpeed} step="any" value={speed} disabled={uploading} onChange={e=>setSpeed(Number(e.target.value))}/></label></div>
        <div className="upload-fit-actions"><button type="button" disabled={uploading||!validRange||required===null} onClick={autoFit}>Auto Fit Duration</button><button type="button" disabled={uploading||required===null||!speedSupported} onClick={()=>trimToFit('beginning')}>Trim Beginning</button><button type="button" disabled={uploading||required===null||!speedSupported} onClick={()=>trimToFit('ending')}>Trim Ending</button></div>
        <small>Preview range: {start}–{end} s · {speed}× playback speed</small>
        {!speedSupported&&<small role="status" className="warn-text">Choose a playback speed from 0.5× to 2×.</small>}
        {speedSupported&&(speed<0.75||speed>1.5)&&<small className="warn-text">Strong retiming may make movement look unnatural. Review the preview before uploading.</small>}
        <label><input type="checkbox" checked={mute} disabled={uploading} onChange={e=>setMute(e.target.checked)}/> Mute source audio</label>
        {!mute&&target.hasDialogue&&<small className="warn-text">This shot already has dialogue. Keeping the clip’s audio may duplicate or conflict with it; review the mix after upload. Kept audio is included in export; the production shot preview remains muted.</small>}
        {effective!==null&&<small>Effective duration: {effective.toFixed(2)} s{diff!==null?` · ${fitStatus==='fits'?'✓ Clip fits the required duration.':fitStatus==='short'?`Clip is ${Math.abs(diff).toFixed(2)} s short.`:`Clip is ${diff.toFixed(2)} s longer than required.`}`:''}</small>}
      </>}
      {saved&&<small className="dialog-note">Creates and approves a new version. Earlier versions stay in history.</small>}
      {saved&&uploading&&<p role="status">Saving and switching video coverage…</p>}
      {uploading&&progress&&progress.total>0&&<progress value={progress.done} max={progress.total}/>}
      <div className="dialog-actions">
        {approving&&<p role="status">Approving uploaded video…</p>}
        <button type="button" disabled={uploading} onClick={finish}>{savedCandidate?'Done':'Cancel'}</button>
        <button type="button" className={saved?'primary':undefined} disabled={!canSubmit} onClick={()=>void submit(false)}>{saved?'Approve & switch':'Upload'}</button>
        {!saved&&<button type="button" className="primary" disabled={!canSubmit} onClick={()=>void submit(true)}>Upload &amp; Approve</button>}
      </div>
    </div>
  </dialog>,document.body);
}

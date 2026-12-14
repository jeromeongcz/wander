import {VideoThumbnail,videoCoverageLabel} from './video-preview.tsx';
import {StyleLine} from './style-line.tsx';
import {ShotSimilarity,type ShotPreviewState} from './shot-preview.tsx';
import {shotImageBlock} from '../shared/shot-batch-prompt.ts';
import {cueEnvelopeGain,type CueFade} from '../shared/cue-envelope.ts';
import {MotionTimeline,CueMixEditor,CameraControls} from './production-timelines.tsx';
import {SequenceComposition} from './sequence-composition.tsx';
import {MusicPanel} from './music-panel.tsx';
import {SceneNavigator} from './scene-navigator.tsx';
import {RecordedGeneration} from './visual-review.tsx';
import {Popup} from './popup.tsx';
import {BatchImageUploadDialog} from './batch-image-upload.tsx';
import {ShotPromptDialog} from './shot-prompt-dialog.tsx';
import {openingReference,shotReferences,unlistedCast} from '../shared/shot-references.ts';
import {visualReviewCriteria} from '../shared/visual-review.ts';
import {LookReview} from './visual-review.tsx';
import type {VisualReview,VisualReviewChoice} from '../shared/visual-review.ts';
import {candidateApproved,currentCandidate,artworkStatusText} from '../shared/artwork-lifecycle.ts';
import {pictureSource,shotSource} from '../shared/media-source.ts';
import {ImageUploadDialog,VideoUploadDialog} from './upload-dialogs.tsx';
import type {ArtworkLifecycle} from '../shared/artwork-lifecycle.ts';
import {ImagePromptInspector,ReferenceWorkspace} from './imagegen-inspector.tsx';
import {ExternalGenerationPanel,ShotExternalButtons} from './external-generation-panel.tsx';
import {missingApproval,ownReferences,referenceTargets,ReferencePromptDialog,type ReferencePromptScope} from './reference-prompt-dialog.tsx';
import {ArtworkReview,AiAssessment,useSavedReviews} from './artwork-review.tsx';
import {ReferenceInspectDialog} from './reference-inspect.tsx';
import {TextOverlayDialog} from './text-overlay.tsx';
import {requiredText} from '../shared/text-layer.ts';
import type {TextBox,TextLayer} from '../shared/text-layer.ts';
import {createPortal} from 'react-dom';
import {oneOf,useRemembered} from './remember.ts';
import {FrameViewer,ArtworkThumbnail} from './frame-viewer.tsx';
import {ComputeConfirmDialog,localImageEstimate,localImageUsage,localImageWork} from './ai-confirm.tsx';
import {referenceBatch,referenceCounts as batchCounts,referencesOutsideScope} from '../shared/reference-batch.ts';
import type {ReferenceScope,ReferenceBatchMode} from '../shared/reference-batch.ts';
import type {FrameShot} from './frame-viewer.tsx';
import {ChevronDown,CircleCheck,CircleAlert,Clapperboard,Film,Image as ImageIcon,Images,Maximize2,Wand2,RefreshCw,BookOpen,Clock3,Music,Play,Pause,SkipBack,SkipForward,Repeat,Maximize,X} from 'lucide-react';
import {useEffect,useMemo,useRef,useState} from 'react';
import type {ReactNode} from 'react';
import {SceneLibrary} from './scene-library.tsx';
import {request,uploadSound,uploadSequenceFrame,uploadOpeningImage,uploadReference,openingPrompt,videoPrompt,uploadFrameVideo,frameVideos,approveOpeningVideo,shotSourceVideo,useShotSourceVideo,stopShotSourceVideo,shotIntervals,useShotInterval,removeShotInterval,shotContinuity,timedCopy,changeVideoCoverage,replaceVideoCoverage,pictureReferences,type ShotInterval,type ContinuityNotes} from './api.ts';
import type {OpeningVideo} from './api.ts';
import {shotSourceAt} from '../shared/shot-source.ts';
import {sourceAt} from '../shared/source-timeline.ts';
import {Progress,type Work} from './progress.tsx';
import {runLifecycle} from './action-lifecycle.ts';
import {drawSequence,sequenceFramesAt} from '../shared/sequence-frame.ts';
import type {SequenceShot} from '../shared/sequence-frame.ts';
import type {Asset,BatchPlan,Job,Project,Scene,ImageGenRequirement,ImageGenResult,ImageGenStatus} from '../shared/model.ts';
import type {Sequence} from '../shared/sequences.ts';
import {keyframeSeconds} from '../shared/keyframe-time.ts';
import {drawTitleCard,titleAlpha} from '../shared/export-look.ts';
import {readTitles} from './title-settings.ts';
import type {ExternalAssetType} from '../shared/external-prompts/types.ts';
import {ExternalPromptWorkspace} from './external-prompt-workspace.tsx';

type Use={sceneId:string;shotId:string;sequenceId:string;frame:number;actionId?:string;actionFrame?:number;requirementId?:string};
type Candidate={id:string;visualReviewBasis?:string;visualReview?:VisualReview|null;requiredVisualCriteria?:string[];outdated?:boolean;sourceOutdated?:boolean;alpha:boolean;model:string;meta?:ImageGenResult['meta']&{checkpoint?:string;method?:string;cutoutSource?:string;matteMethod?:string;reference?:{asset:string}|null;textLayer?:TextLayer};prepared:{asset_id:string;digest:string;geometry:{w:number;h:number;x:number;y:number;width:number;height:number}}|null};
type Frame={covered?:boolean;fullFrame?:boolean;continuityReview?:boolean;compiler?:{visibleText?:string|null}|null;lifecycle:ArtworkLifecycle;visualContext?:{state:string;previousState:string|null;stateIndex:number;stateCount:number;stateChange:string;preserve:string;framing?:string;focus?:string;identities?:{kind:string;name?:string}[]}|null;fingerprint:string;baseFingerprint:string;referenceOutdated:boolean;role:string;alpha:boolean;prompt:string;negative:string;actionId?:string|null;actionFrame?:number|null;requirementId?:string|null;uses:Use[];candidateCount:number;candidates:Candidate[];binding:{asset_id:string;original_id:string;approved:number|null}|null};
type Shot={id:string;sceneId:string;localSceneId:string|null;sceneTitle:string;title:string;seconds:number;sequences:Sequence[];motionIntents?:import('../shared/motion-intent.ts').MotionIntent[];cast?:{kind:string;name:string}[]};
type Decision={motionBasis?:string|null;motionReviewed?:boolean;id:string;sceneId:string;approved:boolean;ready:boolean;reason?:string;fingerprint?:string;scenePlanApproved:boolean};
type ReferenceNeed={key:string;id:string|null;name:string;kind:string;stage:'review'|'missing'|'outdated'|'failed'|'approved';frames:string[]};
type Sheet={renderingStyle?:string;artisticDirection?:string;preflight?:{policy:'guided'|'fast';capabilities:'unverified';resourceUsage?:{imageSamples:number;imageSeconds:number;acceptedGeneratedStates?:number;candidatesForAccepted?:number;generatedCandidatesPerAcceptedState?:number|null;aiByProcess:Record<string,{jobs:number;input:number;output:number;reasoning:number;inputSamples:number;outputSamples:number;reasoningSamples:number}>};summary?:{planned:number;currentSlots:number;missing:number;readyMissing:number;deferred:number;referenceBlockers:number;budgetRemaining:number|null;measuredSamples:number};findings:{fingerprint:string;severity:'blocking'|'warning';code:string;detail:string}[]};openingFrameApproval?:{enabled:boolean;openings?:{fingerprint:string;approved:boolean}[];waiting:{fingerprint:string;openingFingerprint:string;shotId:string;sequenceId:string}[];readyMissing:number};selectedFps?:24|30;preparationResults?:{jobId:string;items:{fingerprint:string;candidateId:string;state:string;detail:string|null}[]}|null;failedPreparation?:{jobId:string;items:{fingerprint:string;candidateId:string;detail:string|null}[]}|null;sequences:{sequenceId:string;actionRequirements:{actionId:string;method:string;artworks:number;capabilityStatus:string;reason?:string}[]}[];voiceOptions?:{id:string;label:string}[];recoveredShots?:string[];referenceReadiness?:ReferenceNeed[];referenceNeeds?:ReferenceNeed[];missingReferences?:ReferenceNeed[];references:ImageGenRequirement[];referenceCandidates:ImageGenResult[];shots:Shot[];assets:Frame[];summary:{unsupported:number;missing:number;estimatedSeconds:number;estimate:string;measured?:boolean;exceedsBudget:boolean};budget:number|null;
  adjustments:Record<string,{speed:number;intensity:number;start?:number;end?:number;camera?:{pan:number;tilt:number;zoom:number;shake:number;easing:'smooth'|'linear'|'ease-in'|'ease-out'|'ease-in-out'}}>;audio:{id:string;title:string;shotId:string;hasAudio:boolean;kind:string;voice:string;language:string;engine:string|null;assetId:string|null;duration:number|null;mix:{revision:number;gain:number;trimStart:number;trimEnd:number|null;fadeIn:number;fadeOut:number};versions:{id:string|null;assetId:string;duration:number;created:number;compatible:boolean;source:string}[]}[];approvals:{visuals:boolean;compose:boolean;shots:Decision[]};sceneVersions?:{sceneId:string;fingerprint:string|null;approvedAt:number|null;versions:number;current:boolean}[]};
// Master audio timed on the whole-project clock: scene sound (sound effects and beds) and background music (D3, D4).
type MasterCue={src:string;start:number;duration:number;mediaStart:number;volume:number};
type Preview={missingAudio?:{id:string;title:string}[];seconds:number;fps?:24|30;titles?:{intro:{text:string;seconds:number};outro:{text:string;seconds:number};leadSeconds:number;sceneEnd:number};actionWarnings?:{actionId:string;state:string;fps:number;detail:string}[];reviewVersions?:Record<string,string>|null;motionReviewVersions?:Record<string,string>;shots:(SequenceShot&{playStart:number;playEnd:number;title:string;cues:{start:number;end:number;text:string}[];audio:{src:string;start:number;duration:number;offset:number;gain:number;fade?:CueFade}[];sourceVideo?:{candidateId:string;mime:string;src:string}|null;sourceIntervals?:{candidateId:string;startSeconds:number;endSeconds:number;trimStartSeconds:number;mime:string;src:string}[]})[]; master?:{sceneCues:MasterCue[];music:MasterCue[]}};
type Scope={sceneId?:string;shotId?:string;sequenceId?:string;actionId?:string;actionFrame?:number;frame?:number};
const media=(id:string)=>'/api/assets/'+encodeURIComponent(id);
const modelLabel=(id:string)=>id==='sdxl'?'Stable Diffusion XL':id==='animagine'?'Animagine XL':id==='local-import'?'Imported artwork':id;
const frameVersions=(row:Frame,earlier:Candidate[]=[])=>[...new Map([...row.candidates,...earlier].map(c=>[c.id,c])).values()]
  .sort((a,b)=>Number(b.id===row.binding?.original_id)-Number(a.id===row.binding?.original_id));
const isApprovedVersion=(row:Frame,c:Candidate)=>row.lifecycle.approved&&candidateApproved(row.binding,c);
const reviewLabel=(c:Candidate)=>c.visualReview?.status==='accepted'?'Visually accepted':c.visualReview?.status==='needs-correction'?(c.visualReview.override?'Issue acknowledged':'Visual correction needed'):'Visual review pending';
const versionStatus=(row:Frame,c:Candidate)=>c.outdated?'Earlier reference':c.sourceOutdated||row.referenceOutdated?'Outdated':c.visualReview?.status==='needs-correction'?'Needs correction':isApprovedVersion(row,c)?c.visualReviewBasis&&!c.visualReview?'Approved · visual review pending':'Approved':c.prepared?'Ready to review':'Needs preparation';

/** Phase 3B: videos for one opening frame. Uploading never activates a clip; approval records it and changes nothing in production. */
type PromptAttachment={entryId:string;assetId:string;versionId:string;filename:string;label:string;subject:string;role:string;approvalStatus:string;purpose:string;title:string;available:boolean};
type PromptView={contentKey?:string;promptTypes?:{id:string;label:string}[];promptType?:string;onPromptTypeChange?:(type:string)=>void;label:string;kind:'image'|'video';positive:string;negative:string;seconds?:number;loadOnOpen?:boolean;references?:PromptAttachment[];warnings?:{code:string;level:string;message:string;action?:string}[];profile?:string;actualComfyUI?:{settings:{label:string;value:string}[];warnings?:string[];blockingErrors?:string[]};reloadProfile?:(profile:string,appearance:string)=>Promise<{positive:string;negative:string;warnings?:PromptView['warnings'];seconds?:number;attachments?:PromptAttachment[];assetType?:ExternalAssetType;compilerVersion?:string;renderingStyle?:string;aspectRatio?:string|null;note?:string;provenance?:string;actualComfyUI?:PromptView['actualComfyUI']}>};

function FrameCardActions({primary,uploadImage,uploadVideo,copyPrompt}:{primary:ReactNode;uploadImage:ReactNode;uploadVideo:ReactNode;copyPrompt:ReactNode}){
  return <div className="frame-card-actions">
    <div className="frame-actions">{primary}</div>
    <div className="reference-secondary-actions frame-card-secondary-actions">
      {uploadImage}{uploadVideo}{copyPrompt}
    </div>
  </div>;
}

function OpeningVideos({project,fingerprint,kind,shotId,animated,hasDialogue,refreshSignal,busy,onChanged,compact=false,fallback,frameLabel,onPreviewChange,onCoverageWork,pictureApproved=false}:{
  /** The frame has an approved picture, so the card shows it unless a video is in use. */
  pictureApproved?:boolean;onCoverageWork?:(working:boolean)=>void;onPreviewChange?:(video:boolean)=>void;compact?:boolean;fallback?:ReactNode;frameLabel?:string;project:string;fingerprint:string;kind:'opening'|'keyframe';shotId:string;animated:boolean;hasDialogue:boolean;refreshSignal?:number;busy:boolean;onChanged:()=>void}){
  const [versionsOpen,setVersionsOpen]=useState(false),[previewId,setPreviewId]=useState('');
  const [coverageVideo,setCoverageVideo]=useState<OpeningVideo|null>(null);
  const [items,setItems]=useState<OpeningVideo[]|null>(null);
  const [message,setMessage]=useState('');
  const [working,setWorking]=useState(false);
  const [active,setActive]=useState<{active:boolean;candidateId?:string}|null>(null);
  // Phase 6: where a longer clip starts, per candidate. Nothing is chosen for the user.
  const [starts,setStarts]=useState<Record<string,number>>({});
  // Phase 6: the playback speed for a timed copy, per candidate (1× when not chosen).
  const [speeds,setSpeeds]=useState<Record<string,number>>({});
  // Phase 6.4: whether to keep a clip's own audio for each candidate's timed copy. Muted by default. Upload itself now
  // goes through the shared Upload Video dialog (Phase 6.1/6.2), which has its own mute/keep control.
  const [keepCopyAudio,setKeepCopyAudio]=useState<Record<string,boolean>>({});
  // Phase 8 intervals: the clips that own part of this shot now.
  const [intervals,setIntervals]=useState<ShotInterval[]>([]);
  // Phase 8 continuity: where the shot’s media changes, from the plan.
  const [continuity,setContinuity]=useState<ContinuityNotes|null>(null);
  const loadVersion=useRef(0);
  const load=()=>{
    const version=++loadVersion.current;
    const current=(update:()=>void)=>{if(version===loadVersion.current)update();};
    if(!compact&&kind==='opening'&&shotId)void shotContinuity(project,shotId).then(value=>current(()=>setContinuity(value))).catch(()=>current(()=>setContinuity(null)));
    void frameVideos(project,fingerprint,kind).then(value=>current(()=>{setItems(value.filter(item=>!item.kind||item.kind==='video'));setMessage('');})).catch(error=>current(()=>{setItems([]);setMessage((error as Error).message);}));
    if(shotId)void shotSourceVideo(project,shotId).then(value=>current(()=>setActive(value))).catch(()=>current(()=>setActive(null)));
    if(shotId)void shotIntervals(project,shotId).then(value=>current(()=>setIntervals(value.intervals))).catch(()=>current(()=>setIntervals([])));
    return()=>{if(version===loadVersion.current)loadVersion.current++;};
  };
  useEffect(load,[project,fingerprint,kind,shotId,refreshSignal,compact]);
  // Phase 7: the shot's active source and, when an approved entire-shot video is active, what that means for its keyframes.
  const fullShot=kind==='opening'&&!!active?.active;
  const newestId=items?.find(item=>item.state!=='discarded')?.id;
  // A video uploaded while the card is open is shown for review; on opening, the card follows what the shot uses.
  const seen=useRef<Set<string>|null>(null);
  useEffect(()=>{
    if(items===null)return;
    const added=seen.current&&newestId&&!seen.current.has(newestId);
    seen.current=new Set(items.map(item=>item.id));
    if(added)setPreviewId(newestId);
  },[items,newestId]);
  const inUse=items?.find(item=>active?.candidateId===item.id&&!!active.active||intervals.some(interval=>interval.candidateId===item.id));
  const shown=previewId?items?.find(item=>item.id===previewId):inUse??(pictureApproved?undefined:items?.find(item=>item.id===newestId));
  const selected=previewId==='image'?undefined:shown;
  useEffect(()=>onPreviewChange?.(!!selected),[selected?.id,onPreviewChange]);
  const content=<div className="opening-videos" aria-label="Uploaded videos">
    {compact&&!!items?.length&&<strong>Uploaded videos ({items.length})</strong>}
    {items===null&&<small role="status">Loading videos…</small>}
    {!compact&&kind==='keyframe'&&intervals.filter(v=>v.fingerprint===fingerprint).map(v=><div key={'use'+v.candidateId} className="interval-in-use">
      {(()=>{const clip=items?.find(item=>item.id===v.candidateId);return clip?<VideoThumbnail project={project} video={clip} active/>:null;})()}
      <small>Video in use · {v.startSeconds.toFixed(2)}–{v.endSeconds.toFixed(2)} s. Native animation covers the rest of the shot.</small>
    </div>)}
    {!compact&&kind==='opening'&&<div className="source-line" role="status">
      <small>Active production source</small>
      <strong>{shotSource({fullShotVideo:fullShot,videoKeyframes:intervals.length,animated,picture:'Generated Image'})}</strong>
      {fullShot&&<small>Full-Shot Video Active. This approved video covers the entire shot. Existing keyframes are preserved.</small>}
    </div>}
    {!compact&&kind==='opening'&&continuity&&(continuity.boundaries.length>0||continuity.intervals.length>0)&&<div className="continuity-notes" aria-label="Media boundaries">
      <strong>Media boundaries</strong>
      {continuity.movement&&<small>{continuity.movement}</small>}
      {continuity.boundaries.map((b,i)=><div key={'b'+i}><strong>{b.label}</strong><small> at {b.at.toFixed(2)} s. {b.guidance}</small></div>)}
      {continuity.intervals.map(v=>v.changes.length>0&&<small key={'c'+v.candidateId}>Video {v.startSeconds.toFixed(2)}–{v.endSeconds.toFixed(2)} s: {v.changes.join(' ')}</small>)}
      {continuity.intervals.map(v=><div key={'f'+v.candidateId} className="continuity-frames">
        <img alt={`First frame of the video from ${v.startSeconds.toFixed(2)} s`} src={`/api/projects/${encodeURIComponent(project)}/media-candidates/${encodeURIComponent(v.candidateId)}/thumbnail?t=${v.startSeconds}`}/>
        <img alt={`Last frame of the video to ${v.endSeconds.toFixed(2)} s`} src={`/api/projects/${encodeURIComponent(project)}/media-candidates/${encodeURIComponent(v.candidateId)}/thumbnail?t=${Math.max(0,v.endSeconds-1/24)}`}/>
      </div>)}
    </div>}
    {!compact&&kind==='keyframe'&&<small>Covers this keyframe’s own interval, from its time to the next keyframe.</small>}
    {working&&<small role="status">Updating video…</small>}
    {message&&<p role="status">{message}</p>}
    {items?.map(c=><div key={c.id} className="opening-video-row">
      <VideoThumbnail project={project} video={c} active={active?.candidateId===c.id&&!!active.active||intervals.some(interval=>interval.candidateId===c.id)}/>
      {compact&&<button type="button" onClick={()=>{setPreviewId(c.id);setVersionsOpen(false);}}>Show on frame</button>}
      <strong>{c.name}</strong>
      {c.state==='candidate'&&!c.outdated&&<button type="button" disabled={busy||working} onClick={()=>{setVersionsOpen(false);setCoverageVideo(c);}}>Switch coverage</button>}
      {c.coverage&&<small>{videoCoverageLabel(c)} · {c.coverage.clipSeconds.toFixed(2)} s clip, {c.coverage.requiredSeconds.toFixed(2)} s required · {c.coverage.fit==='fits'?'fits':c.coverage.fit==='short'?'too short':'too long: choose where it starts'}</small>}
      {c.outdated&&<small className="warn-text">Outdated: the shot or opening changed. Upload it again.</small>}
      <details className="video-candidate-actions" open={compact?undefined:true}><summary>Video actions</summary>
      {c.approved?<span className="pill good">Approved</span>:(c.coverage?.fit==='fits'&&!c.outdated)&&<button type="button" disabled={busy||working} onClick={async()=>{
        setWorking(true);setMessage('');
        try{await approveOpeningVideo(project,c.id);load();onChanged();}catch(err){setMessage((err as Error).message);}
        finally{setWorking(false);}
      }}>Approve video</button>}
      {!c.approved&&c.coverage&&!c.outdated&&(()=>{
        // A timed copy plays the source range at the chosen speed, so its effective length is the required length. Source audio is muted.
        const speed=speeds[c.id]??1,start=starts[c.id]??0,span=c.coverage.requiredSeconds*speed,end=start+span;
        const fits=end<=c.coverage.clipSeconds+1e-6&&c.coverage.fit!=='fits';
        const keep=keepCopyAudio[c.id]??false;
        return <div className="timed-copy">
          <label>Speed<select value={speed} onChange={e=>setSpeeds({...speeds,[c.id]:Number(e.target.value)})}>
            <option value={0.5}>0.5×</option><option value={1}>1×</option><option value={2}>2×</option></select></label>
          <label><input type="checkbox" checked={keep} disabled={busy||working} onChange={e=>setKeepCopyAudio({...keepCopyAudio,[c.id]:e.target.checked})}/> Keep source audio (muted by default)</label>
          {keep&&hasDialogue&&<small className="warn-text">This shot already has dialogue. Keeping the clip’s audio may duplicate or conflict with it; review the mix after the copy is made. Kept audio plays in export only, not in preview.</small>}
          <small>{fits?`Timed copy: source ${start.toFixed(2)}–${end.toFixed(2)} s at ${speed}×, plays ${c.coverage.requiredSeconds.toFixed(2)} s.${keep?' Source audio is kept, retimed with the picture.':' Source audio is muted.'}`:c.coverage.fit==='fits'?'This clip already fits.':'The clip is too short for this speed and start.'}</small>
          <button type="button" disabled={busy||working||!fits} onClick={async()=>{
            setWorking(true);setMessage('');
            try{await timedCopy(project,c.id,{startSeconds:start,endSeconds:end,speed,keepAudio:keep});load();onChanged();setMessage('Timed copy saved as a candidate. Approve it to record it.');}catch(err){setMessage((err as Error).message);}
            finally{setWorking(false);}
          }}>Make timed copy</button>
        </div>;
      })()}
      {!c.approved&&c.coverage?.fit==='long'&&!c.outdated&&(()=>{
        const spare=Math.max(0,c.coverage.clipSeconds-c.coverage.requiredSeconds),start=starts[c.id]??0;
        return <>
          <label>Start at (s)<input type="number" min={0} max={Number(spare.toFixed(2))} step={0.04} value={start} onChange={e=>setStarts({...starts,[c.id]:Number(e.target.value)})}/></label>
          <small>Uses {c.coverage.requiredSeconds.toFixed(2)} s, from {start.toFixed(2)} s to {(start+c.coverage.requiredSeconds).toFixed(2)} s of the clip.</small>
          <button type="button" disabled={busy||working||!(start>=0&&start<=spare+1/24)} onClick={async()=>{
            setWorking(true);setMessage('');
            try{await approveOpeningVideo(project,c.id,start);load();onChanged();}catch(err){setMessage((err as Error).message);}
            finally{setWorking(false);}
          }}>Approve trimmed video</button>
        </>;
      })()}
      {c.approved&&((c.coverage?.coverage as string)==='keyframe'||c.coverage?.coverage==='opening')&&!c.outdated&&(intervals.some(v=>v.candidateId===c.id)?<>
        <span className="pill good">Used for this interval</span>
        <button type="button" disabled={busy||working} onClick={async()=>{
          setWorking(true);setMessage('');
          try{await removeShotInterval(project,shotId,c.id);load();onChanged();setMessage('The interval shows native animation again.');}catch(err){setMessage((err as Error).message);}
          finally{setWorking(false);}
        }}>Remove from interval</button>
      </>:<button type="button" disabled={busy||working||!!active?.active} onClick={async()=>{
        setWorking(true);setMessage('');
        try{await useShotInterval(project,shotId,c.id);load();onChanged();setMessage('The shot shows this clip for its interval.');}catch(err){setMessage((err as Error).message);}
        finally{setWorking(false);}
      }}>Use for this interval</button>)}
      {kind==='opening'&&c.approved&&c.coverage?.coverage==='shot'&&!c.outdated&&(active?.candidateId===c.id?<>
        <span className="pill good">Used for this shot</span>
        <button type="button" disabled={busy||working} onClick={async()=>{
          setWorking(true);setMessage('');
          try{await stopShotSourceVideo(project,shotId);load();onChanged();setMessage('The shot shows its native picture again.');}catch(err){setMessage((err as Error).message);}
          finally{setWorking(false);}
        }}>Switch production source</button>
      </>:<button type="button" disabled={busy||working||!!active?.active} onClick={async()=>{
        setWorking(true);setMessage('');
        try{await useShotSourceVideo(project,shotId,c.id);load();onChanged();setMessage('The shot now shows this clip in preview and export.');}catch(err){setMessage((err as Error).message);}
        finally{setWorking(false);}
      }}>Use for this shot</button>)}
      </details>
    </div>)}
  </div>;
  const coverageDialog=coverageVideo&&<VideoUploadDialog target={{project,fingerprint,kind,coverageChoice:true,hasDialogue,upload:async()=>{throw new Error('Choose the saved video.');}}} saved={{video:coverageVideo,save:async timing=>{
    setWorking(true);onCoverageWork?.(true);
    try{const copy=await changeVideoCoverage(project,timing.sourceId,timing);await approveOpeningVideo(project,copy.id);await replaceVideoCoverage(project,shotId,copy);setPreviewId('');setMessage('Video coverage switched. Original versions remain in history.');}
    finally{setWorking(false);onCoverageWork?.(false);}
  }}} close={changed=>{setCoverageVideo(null);if(changed){load();onChanged();}}}/>;
  if(!compact)return <>{content}{coverageDialog}</>;

  return <div className="frame-media-preview">
    {coverageDialog}
    {selected?<VideoThumbnail key={selected.id} project={project} video={selected} frameLabel={frameLabel} active={active?.candidateId===selected.id&&!!active.active||intervals.some(interval=>interval.candidateId===selected.id)}/>:fallback}
    {message&&<small role="status">{message}</small>}
    {selected&&!selected.outdated&&<button type="button" disabled={busy||working} onClick={()=>setCoverageVideo(selected)}>Switch coverage</button>}
    {!!items?.length&&<button type="button" aria-haspopup="dialog" onClick={()=>setVersionsOpen(true)}>Video versions ({items.length})</button>}
    {versionsOpen&&<Popup title="Uploaded video versions" onClose={()=>setVersionsOpen(false)} className="video-versions-popup">{fallback&&<button type="button" onClick={()=>{setPreviewId('image');setVersionsOpen(false);}}>Show image preview</button>}{content}</Popup>}
  </div>;
}

function CompareArtworkVersions({row,candidates}:{row:Frame;candidates:Candidate[]}){
  const [left,setLeft]=useState(''),[right,setRight]=useState('');
  const a=candidates.find(c=>c.id===left)??candidates[0];
  const b=candidates.find(c=>c.id===right)??candidates.find(c=>c.id!==a?.id);
  if(!a||!b)return null;
  const values=(c:Candidate)=>({Checkpoint:c.meta?.checkpoint??c.model,Seed:c.meta?.seed,Method:c.meta?.method,Denoise:c.meta?.denoise,Reference:c.meta?.reference?.asset,Source:c.meta?.source?.asset,Steps:c.meta?.steps,CFG:c.meta?.cfg,Sampler:c.meta?.sampler,Scheduler:c.meta?.scheduler,'Positive prompt':c.meta?.positive,'Negative prompt':c.meta?.negative});
  const first=values(a),second=values(b);
  const changed=(Object.keys(first) as (keyof typeof first)[]).filter(k=>first[k]!==second[k]);
  return <details className="soft-details"><summary>Compare saved artwork versions</summary>
    <div className="artwork-compare">{([a,b] as const).map((c,i)=><div key={i} className="form"><label>{i===0?'First version':'Second version'}<select value={c.id} onChange={e=>(i===0?setLeft:setRight)(e.target.value)}>{candidates.map((v,j)=><option key={v.id} value={v.id}>Version {j+1} · {versionStatus(row,v)}</option>)}</select></label><ArtworkThumbnail frame={{key:c.id,src:media(c.prepared?.asset_id??c.id),title:'Comparison version '+(i+1),note:reviewLabel(c),alpha:row.alpha}}/></div>)}</div>
    {a.id===b.id?<p>Select different versions to compare.</p>:!a.meta||!b.meta?<p>Complete recorded recipe metadata is unavailable for one or both versions.</p>:changed.length?<div className="form">{changed.map(key=><details key={key}><summary>{key} changed</summary><p className="muted">First: {String(first[key]??'Not recorded')}</p><p>Second: {String(second[key]??'Not recorded')}</p></details>)}</div>:<p>No differences in these recorded settings. Visual results still require review.</p>}
  </details>;
}

function SequencePlayer({data,format,seek,onPosition,states}:{data:Preview;format:string;seek?:{at:number;serial:number};onPosition?:(at:number)=>void;states?:ShotPreviewState[]}){
  const region=useRef<HTMLElement>(null);
  const settings=useRef({speed:1,loop:false});
  const [mode,setMode]=useState<'Playback'|'Compare'|'Difference overlay'>('Playback');
  const [fullscreenError,setFullscreenError]=useState('');
  const isDraft=!!states&&!data.shots.length;
  const pause=()=>{playing.current=false;setPlaying(false);};
  const go=(position:number)=>{time.current=position;setAt(position);};
  const step=(direction:number)=>{
    const points=[...new Set(states?.map(state=>state.seek)??[])];
    const point=direction<0?[...points].reverse().find(point=>point<time.current-.001):points.find(point=>point>time.current+.001);
    if(point!==undefined){pause();go(point);}
  };
  const canvas=useRef<HTMLCanvasElement>(null);
  const time=useRef(0), playing=useRef(false);
  const audio=useRef(new Map<string,HTMLAudioElement>());
  const [isPlaying,setPlaying]=useState(false),[buffering,setBuffering]=useState(true),[failure,setFailure]=useState('');
  const [at,setAt]=useState(0),[caption,setCaption]=useState(''),[retry,setRetry]=useState(0);

  useEffect(()=>{onPosition?.(at);},[at,onPosition]);
  const [w,h]=format==='9:16'?[360,640]:format==='1:1'?[540,540]:[768,432];
  useEffect(()=>{
    time.current=0;playing.current=false;setAt(0);setPlaying(false);setCaption('');
  },[data]);
  useEffect(()=>{if(seek){pause();go(Math.max(0,Math.min(data.seconds,seek.at)));}},[seek,data]);
  useEffect(()=>{
    const ctx=canvas.current?.getContext('2d');if(!ctx)return;
    const pool=new Map<string,HTMLImageElement>(),pending=new Map<string,HTMLImageElement>(),failed=new Set<string>();
    const activeAudio=audio.current,startingAudio=new Set<HTMLAudioElement>();
    let raf=0,last=0,lastText=0,drawn=-1,gone=false,waiting=true;
    setFailure('');setBuffering(true);
    const shotAt=(t:number)=>data.shots.find(q=>t>=q.playStart&&t<q.playEnd)??data.shots[0];
    // Phase 8 intervals: the source of a shot at its own time, from its interval clips (native animation elsewhere).
    const intervalSource=(shot:Preview['shots'][number],local:number)=>sourceAt({seconds:shot.seconds,fps:data.fps??30,
      segments:(shot.sourceIntervals??[]).map(v=>({candidateId:v.candidateId,start:v.startSeconds,end:v.endSeconds,trimStart:v.trimStartSeconds}))},local);
    const framesAt=(t:number)=>{
      const shot=shotAt(t);
      // A shot whose picture is its clip needs no picture frames; neither does a moment inside one of its interval clips.
      if(shot?.sourceVideo)return new Set<string>();
      if(shot?.sourceIntervals?.length&&intervalSource(shot,t-shot.playStart).kind==='clip')return new Set<string>();
      return new Set(shot?.layers.flatMap(l=>sequenceFramesAt(l,t-shot.playStart+(shot.sourceOffset??0),shot.fps??data.fps??30).map(x=>x.frame.src))??[]);
    };
    const load=(id:string)=>{
      if(pool.has(id)||pending.has(id)||failed.has(id)||pending.size>=6)return;
      const image=new Image();pending.set(id,image);image.src=media(id);
      void image.decode().then(()=>{if(!gone)pool.set(id,image);},()=>{if(!gone)failed.add(id);}).finally(()=>pending.delete(id));
    };
    const clips=new Map<string,HTMLVideoElement>();
    const requestedFrames=new WeakMap<HTMLVideoElement,{seconds:number;ready:boolean}>();
    const seekClip=(clip:HTMLVideoElement,seconds:number)=>{
      if(Math.abs(clip.currentTime-seconds)>.04&&!clip.seeking){
        const request={seconds,ready:false};requestedFrames.set(clip,request);
        clip.addEventListener('seeked',()=>{if(requestedFrames.get(clip)===request)request.ready=true;},{once:true});
        clip.currentTime=seconds;
      }
      const request=requestedFrames.get(clip);
      const frameReady=!request||Math.abs(request.seconds-seconds)>.04||request.ready;
      return frameReady&&clip.readyState>=2&&!clip.seeking&&Math.abs(clip.currentTime-seconds)<=.04;
    };
    const pauseAudio=()=>{for(const node of activeAudio.values())node.pause();};
    const stop=(message:string)=>{playing.current=false;setPlaying(false);setFailure(message);pauseAudio();};
    const render=(now:number)=>{
      const advancing=playing.current&&last&&!waiting;
      const elapsed=time.current+(advancing?Math.min(0.1,(now-last)/1000)*settings.current.speed:0);
      const next=playing.current&&settings.current.loop?elapsed%data.seconds:Math.min(data.seconds,elapsed);
      const t=Math.max(0,Math.min(next,data.seconds-1e-6));
      if(!playing.current&&!waiting&&t===drawn){pauseAudio();last=now;raf=requestAnimationFrame(render);return;}
      const required=framesAt(t),lookahead=framesAt(Math.min(t+.18,data.seconds-1e-6));
      const retained=new Set([...required,...lookahead,...framesAt(Math.max(0,t-.10))]);
      for(const id of [...required,...lookahead])load(id);
      // Keep currently visible and nearby frames plus a small LRU of decoded images.
      for(const id of retained){const image=pool.get(id);if(image){pool.delete(id);pool.set(id,image);}}
      for(const id of pool.keys()){if(pool.size<=32)break;if(!retained.has(id))pool.delete(id);}
      const missing=[...required].filter(id=>!pool.has(id));
      if(missing.some(id=>failed.has(id))){
        stop('A saved preview frame could not load. Retry preview or replace the missing artwork.');
        setBuffering(false);return;
      }
      if(waiting!==!!missing.length){waiting=!!missing.length;setBuffering(waiting);}
      if(waiting){pauseAudio();last=now;
        // Retain the exact next playback position while buffering instead of skipping it.
        time.current=next;raf=requestAnimationFrame(render);return;
      }
      last=now;time.current=next;
      const shot=shotAt(t);
      const tl=data.titles;
      if(tl&&(t<tl.leadSeconds-1e-7||t>=tl.sceneEnd-1e-7)){
        // Title card: the intro before the scenes, the outro after them. No scene or scene audio plays here.
        const intro=t<tl.leadSeconds;
        pauseAudio();setCaption('');
        drawTitleCard(ctx,w,h,intro?tl.intro.text:tl.outro.text,intro?titleAlpha(tl.intro.seconds,t):titleAlpha(tl.outro.seconds,t-tl.sceneEnd));
        drawn=t;
      }else if(shot){
        const local=t-shot.playStart;
        const interval=shot.sourceIntervals?.length?intervalSource(shot,local):null;
        if(interval?.kind==='clip'&&!shot.sourceVideo){
          // An interval clip is the picture for its interval, at the clip time export uses.
          const v=shot.sourceIntervals!.find(x=>x.candidateId===interval.candidateId)!;
          let clip=clips.get(v.candidateId);
          if(!clip){clip=document.createElement('video');clip.muted=true;clip.playsInline=true;clip.preload='auto';clip.src=v.src;clips.set(v.candidateId,clip);}
          if(!seekClip(clip,interval.sourceSeconds)){pauseAudio();last=now;time.current=next;raf=requestAnimationFrame(render);return;}
          ctx.clearRect(0,0,w,h);ctx.drawImage(clip,0,0,w,h);drawn=t;
        }else if(shot.sourceVideo){
          // The clip is the picture: the same clip time export uses. Seek when the element is out of step.
          const source=shotSourceAt(shot,local);
          let clip=clips.get(shot.id);
          if(!clip){clip=document.createElement('video');clip.muted=true;clip.playsInline=true;clip.preload='auto';clip.src=shot.sourceVideo.src;clips.set(shot.id,clip);}
          if(source.kind==='clip'){
            if(!seekClip(clip,source.sourceSeconds)){pauseAudio();last=now;time.current=next;raf=requestAnimationFrame(render);return;}
            ctx.clearRect(0,0,w,h);ctx.drawImage(clip,0,0,w,h);
          }
          drawn=t;
        }else{drawSequence(ctx,w,h,shot,pool,local);drawn=t;}
        const used=new Set<string>();
        for(const [i,track] of shot.audio.entries()){
          if(next>=data.seconds||local<track.start||local>=track.start+track.duration)continue;
          const key=shot.id+':'+i;used.add(key);
          let node=activeAudio.get(key);
          if(!node){node=new Audio(media(track.src));activeAudio.set(key,node);}
          const offset=track.offset+local-track.start;node.volume=track.gain*cueEnvelopeGain(track.fade,offset);
          if(Math.abs(node.currentTime-offset)>.18&&node.readyState>=1)node.currentTime=offset;
          if(!playing.current){node.pause();continue;}
          node.playbackRate=settings.current.speed;
          if(node.paused&&!startingAudio.has(node)){
            const target=node;startingAudio.add(target);
            void target.play().catch(e=>{
              if(!gone&&playing.current&&e?.name!=='AbortError')stop('Preview audio could not play. Check browser audio permissions or retry playback.');
            }).finally(()=>startingAudio.delete(target));
          }
        }
        for(const [kind,items] of [['scene',data.master?.sceneCues??[]],['music',data.master?.music??[]]] as const){
          for(const [i,track] of items.entries()){
            if(next>=data.seconds||t<track.start||t>=track.start+track.duration)continue;
            const key='master:'+kind+':'+i;used.add(key);
            let node=activeAudio.get(key);
            if(!node){node=new Audio(track.src);activeAudio.set(key,node);}
            node.volume=Math.min(1,Math.max(0,track.volume));const offset=track.mediaStart+t-track.start;
            if(Math.abs(node.currentTime-offset)>.18&&node.readyState>=1)node.currentTime=offset;
            if(!playing.current){node.pause();continue;}
            node.playbackRate=settings.current.speed;
          if(node.paused&&!startingAudio.has(node)){
              const target=node;startingAudio.add(target);
              void target.play().catch(e=>{
                if(!gone&&playing.current&&e?.name!=='AbortError')stop('Preview audio could not play. Check browser audio permissions or retry playback.');
              }).finally(()=>startingAudio.delete(target));
            }
          }
        }
        for(const [key,node] of activeAudio)if(!used.has(key)){node.pause();activeAudio.delete(key);node.removeAttribute('src');node.load();}
        if(!lastText||now-lastText>70||next>=data.seconds){
          setAt(next);setCaption(shot.cues.filter(c=>local>=c.start&&local<c.end).map(c=>c.text).join(' · '));lastText=now;
        }
      }
      if(isDraft){drawn=t;setAt(next);}
      if(playing.current&&next>=data.seconds){playing.current=false;setPlaying(false);}
      raf=requestAnimationFrame(render);
    };
    raf=requestAnimationFrame(render);
    return ()=>{gone=true;cancelAnimationFrame(raf);pauseAudio();activeAudio.clear();for(const image of pending.values())image.removeAttribute('src');for(const clip of clips.values()){clip.pause();clip.removeAttribute('src');clip.load();}};
  },[data,h,w,retry,isDraft]);
  const activeState=states?.reduce((index,state,i)=>state.seek<=at+1e-7?i:index,-1)??-1;
  const current=states?.[activeState];
  const pairStart=Math.min(Math.max(activeState,0),Math.max((states?.length??0)-2,0));
  const pair=states?.slice(pairStart,pairStart+2)??[];
  const picture=(state:ShotPreviewState|undefined)=>state?.src?<img src={state.src} alt={state.title}/>:<span>{state?.title??'State'} · Artwork missing</span>;
  return <section ref={region} className={states?'form shot-player':'form'} aria-label={states?'Shot preview':'Sequence preview'}>
    {states&&<h4>Shot Preview</h4>}
    <div className="shot-viewer">
      <canvas ref={canvas} width={w} height={h} hidden={isDraft||mode!=='Playback'} className="sequence-preview" aria-label="Animated sequence"/>
      {isDraft&&mode==='Playback'&&<div className="shot-preview-picture" style={{aspectRatio:w/h}}>{picture(current)}</div>}
      {mode==='Compare'&&<div className="shot-preview-compare">{pair.map(state=><figure key={state.key}>{picture(state)}<figcaption>{state.title} · {state.at}s · {state.status}</figcaption></figure>)}</div>}
      {mode==='Difference overlay'&&<div className="shot-preview-picture shot-preview-difference" style={{aspectRatio:w/h}}>{pair.every(state=>state.src)?pair.map(state=><img key={state.key} src={state.src} alt={state.title}/>):<span>Both states need artwork for a difference overlay.</span>}</div>}
      {buffering&&!isDraft&&<Progress label="Buffering preview frames"/>}
      {failure&&<div className="inline"><p role="alert" className="error">{failure}</p><button type="button" onClick={()=>setRetry(x=>x+1)}>Retry</button></div>}
      <div className="shot-viewer-controls">
        {states&&<div className="shot-mode-switch" role="group" aria-label="Preview mode">{(['Playback','Compare','Difference overlay'] as const).map((option,index)=><button key={option} type="button" disabled={option!=='Playback'&&states.length<2} aria-pressed={mode===option} aria-label={option} title={option} onClick={()=>{pause();setMode(option);}}>{['Play','Compare','Difference'][index]}</button>)}</div>}
        {states?<div className="shot-timeline">
          <div className="shot-timeline-markers" role="group" aria-label="Keyframe positions">{states.map((state,index)=><button key={state.key} type="button" style={{left:`${100*Math.max(0,Math.min(1,state.seek/data.seconds))}%`}} title={state.title+' · '+state.at+' s'} aria-label={state.title+' at '+state.at+' seconds'} aria-current={index===activeState?'step':undefined} onClick={()=>{pause();go(state.seek);}}><span aria-hidden="true"/></button>)}</div>
          <input type="range" aria-label="Preview timeline" min={0} max={data.seconds} step={.01} value={at} onChange={e=>go(+e.target.value)}/>
          <div className="shot-timeline-scale" aria-hidden="true"><span>0 s</span><span>{data.seconds} s</span></div>
        </div>:<label className="sequence-preview-seek">Position<input type="range" aria-label="Preview position" min={0} max={data.seconds} step={.01} value={at} onChange={e=>go(+e.target.value)}/></label>}
        <div className="shot-player-buttons">
          {states&&<button type="button" aria-label="Previous keyframe" title="Previous keyframe" onClick={()=>step(-1)}><SkipBack size={16}/></button>}
          <button type="button" aria-label={isPlaying?'Pause':'Play'} title={isPlaying?'Pause':'Play'} disabled={mode!=='Playback'||!!failure||buffering&&!isPlaying} onClick={()=>{if(!playing.current&&time.current>=data.seconds)go(0);playing.current=!playing.current;setPlaying(playing.current);}}>{isPlaying?<Pause size={16}/>:<Play size={16}/>}</button>
          {states&&<button type="button" aria-label="Next keyframe" title="Next keyframe" onClick={()=>step(1)}><SkipForward size={16}/></button>}
          {states&&<button type="button" aria-label="Loop" title="Loop" aria-pressed={settings.current.loop} onClick={event=>{settings.current.loop=!settings.current.loop;event.currentTarget.setAttribute('aria-pressed',String(settings.current.loop));}}><Repeat size={16}/></button>}
          {states&&<select aria-label="Playback speed" title="Playback speed" defaultValue={1} onChange={e=>{settings.current.speed=+e.target.value;}}>{[.5,.75,1,1.25,1.5,2].map(speed=><option key={speed} value={speed}>{speed}×</option>)}</select>}
          {states&&<button type="button" aria-label="Fullscreen" title="Fullscreen" onClick={()=>{const change=document.fullscreenElement?document.exitFullscreen():region.current?.requestFullscreen?.();if(!change)setFullscreenError('Fullscreen is unavailable.');else void change.then(()=>setFullscreenError(''),()=>setFullscreenError('Fullscreen is unavailable.'));}}><Maximize size={16}/></button>}
          <small className="shot-playback-time" aria-label="Playback time">{at.toFixed(2)} / {data.seconds.toFixed(2)}s</small>
        </div>
      </div>
    </div>
    {fullscreenError&&<small role="status">{fullscreenError}</small>}
    {caption&&<p className="muted sequence-caption">{caption}</p>}
  </section>;
}

export function SequenceProduction({project,scenes,assets,jobs,savedImagesKey,planVersion,refresh,online,openImageSettings,reviewOnly=false,statsSlot,actionSlot,onWorkChange,onPlanShots,planning}:{project:Project;scenes:Scene[];assets:Asset[];jobs:Job[];savedImagesKey:string;planVersion?:string;refresh:()=>void;online:boolean;openImageSettings?:()=>void;reviewOnly?:boolean;statsSlot?:HTMLElement|null;actionSlot?:HTMLElement|null;onWorkChange?:(work:Work)=>void;onPlanShots?:(index?:number)=>void;planning?:{approvable:boolean;scenes:{id:string;title:string;planned:boolean;approved?:boolean;seconds?:number}[]}}){
  const base='/projects/'+project.id+'/sequences';
  const [shotSeek,setShotSeek]=useState<{shotId:string;at:number;serial:number}>();
  const [motionConfirmation,setMotionConfirmation]=useState('');
  const [keyframePicker,setKeyframePicker]=useState<{shotId:string;targets:string[];suggestions:string[];custom:string}>();
  const [timelineDirty,setTimelineDirty]=useState(false);
  const operation=useRef(false);
  const [referenceFocus,setReferenceFocus]=useState<string[]>([]);
  const [showAllReferences,setShowAllReferences]=useState(false);
  const [frameErrors,setFrameErrors]=useState<Record<string,string>>({});
  const [sheet,setSheet]=useState<Sheet|null>(null),[error,setError]=useState(''),[status,setStatus]=useState(''),[work,setWork]=useState('');
  const viewKey=project.id+(reviewOnly?'.composition':'.production');
  const [savedView,setView]=useRemembered<string>(viewKey+'.view','Visuals',oneOf('Visuals','Animation')),[savedTab,setTab]=useRemembered<string>(viewKey+'.tab','Scene Assets',oneOf('References','Scene Assets','Generate Motion','Review & Approval','Scene Preview'));
  const [localCheck,setLocalCheck]=useState<{loading:boolean;status?:ImageGenStatus&{localProduction?:{label:string;state:string;reason:string}[]};error?:string}>({loading:false});
  const checkLocal=async()=>{setLocalCheck({loading:true});try{setLocalCheck({loading:false,status:await request<ImageGenStatus&{localProduction?:{label:string;state:string;reason:string}[]}>('/imagegen/status')});}catch(e){setLocalCheck({loading:false,error:e instanceof Error?e.message:'Could not check local generation capabilities.'});}};
  const [assetModel,setAssetModel]=useState('');
  const [assetStatus,setAssetStatus]=useState<'all'|'draft'|'approved'|'prepare'|'review'|'correction'|'outdated'|'redo'>('all');
  const [actionId,setActionId]=useState('');
  const [actionFrame,setActionFrame]=useState<''|number>('');
  const [selectedCandidates,setSelectedCandidates]=useState<Record<string,string>>({});
  const [contactSheet,setContactSheet]=useState(false),[showOriginal,setShowOriginal]=useState(false);
  const [scene,setScene]=useRemembered<string>(project.id+'.productionScene','auto',value=>typeof value==='string'),[shot,setShot]=useRemembered<string>(project.id+'.productionShot','auto',value=>typeof value==='string'),[sequence,setSequence]=useState('');
  // All required identities in the scene must be current and approved, independent of shot/sequence filters.
  // The server's broad readiness list includes references for deferred and already generated frames as well.
  const sceneReferenceFrames=new Set(sheet?.assets.filter(row=>row.uses.some(u=>!scene||scene==='auto'||u.sceneId===scene)).map(row=>row.fingerprint)??[]);
  const sceneReferenceReadiness=(sheet?.referenceReadiness??[]).filter(r=>r.frames.some(key=>sceneReferenceFrames.has(key)));
  const sceneReferenceBlockers=sceneReferenceReadiness.filter(r=>r.stage!=='approved');
  // The whole project's unapproved references, shown beside the scene's own count so the two numbers are never confused.
  const projectReferenceBlockers=(sheet?.referenceReadiness??[]).filter(r=>r.stage!=='approved').length;
  const projectReferenceNote=projectReferenceBlockers>sceneReferenceBlockers.length?` (${projectReferenceBlockers} in the whole project)`:'';
  const referencesReady=!!sheet&&Array.isArray(sheet.referenceReadiness)&&scene!=='auto'&&sceneReferenceBlockers.length===0;
  const referenceGate=!reviewOnly&&!referencesReady;
  const referenceGateReason=!sheet||!Array.isArray(sheet.referenceReadiness)||scene==='auto'?'Checking required reference approvals.':`Approve all ${sceneReferenceBlockers.length} remaining required reference${sceneReferenceBlockers.length===1?'':'s'}${projectReferenceNote} in Reference Artwork before continuing.`;
  // Derive the effective workspace during rendering, so persisted tabs and scene changes cannot briefly reveal blocked artwork.
  const view=referenceGate?'Visuals':savedView,tab=referenceGate?'References':savedTab;
  const isSceneAssets=!reviewOnly&&!referenceGate&&(view==='Visuals'?tab!=='References':tab==='Scene Assets');
  const [history,setHistory]=useState<Record<string,{items:Candidate[];next:number|null}>>({});
  const [viewing,setViewing]=useState('');
  const [reviewOpening,setReviewOpening]=useState('');
  // A saved picture being reviewed criterion by criterion. Nothing is accepted from this form until it is saved.
  const [lookReview,setLookReview]=useState<{fingerprint:string;candidateId:string;basis:string;required:string[];initial?:Record<string,VisualReviewChoice>;shotId:string}|null>(null);
  const [artworkAction,setArtworkAction]=useState(''),[referenceAction,setReferenceAction]=useState('');
  const [preparingJob,setPreparingJob]=useState<{id:string;label:string}|null>(null);
  const [asking,setAsking]=useState<{title:string;lines:string[];confirm:string;run:()=>void}|null>(null);
  const [inspecting,setInspecting]=useState<{requirementIds:string[];params:Record<string,unknown>}|null>(null);
  const [refKind,setRefKind]=useState<ReferenceScope>('required');
  const [refBatch,setRefBatch]=useState<ReturnType<typeof referenceBatch>|null>(null);
  const [referenceInspect,setReferenceInspect]=useState<string[]|null>(null);
  const [lettering,setLettering]=useState<{fingerprint:string;source:string;boxes?:TextBox[];wording:string;title:string}|null>(null);
  // Frames given their own model keep it for single and batch generation.
  const [frameModels,setFrameModels]=useRemembered<Record<string,'sdxl'|'animagine'>>(project.id+'.frameModels',{},
    v=>!!v&&typeof v==='object'&&!Array.isArray(v)&&Object.values(v as object).every(x=>x==='sdxl'||x==='animagine'));
  const setFrameModel=(key:string,value:string)=>setFrameModels(old=>{const next={...old};if(value==='sdxl'||value==='animagine')next[key]=value;else delete next[key];return next;});
  // '' lets each frame use the Settings default for its kind: places and objects one model, characters another.
  const [model,setModel]=useRemembered<''|'sdxl'|'animagine'>('sequenceModel','',oneOf('','sdxl','animagine'));
  // CR-011: the scene and shot selection is remembered per project. 'auto' means "choose the first unfinished scene" until the sheet loads.

  // Audio & Effects presents the existing audio handlers in a focused workspace.
  const [motionEditId,setMotionEditId]=useState('');
  const [audioEditId,setAudioEditId]=useState(''),[waveformWork,setWaveformWork]=useState('');
  const [timelinePosition,setTimelinePosition]=useState(0);
  const [timelineSeek,setTimelineSeek]=useState<{at:number;serial:number}>();
  const seekPreview=(at:number)=>setTimelineSeek(old=>({at,serial:(old?.serial??0)+1}));
  const [savedAudioFocus,setAudioFocus]=useRemembered<boolean>(viewKey+'.audioFocus',false,value=>typeof value==='boolean');
  const audioFocus=!referenceGate&&savedAudioFocus;
  useEffect(()=>{if(!reviewOnly&&sheet&&scene!=='auto'&&referenceGate&&(savedView!=='Visuals'||savedTab!=='References'||savedAudioFocus)){setView('Visuals');setTab('References');setAudioFocus(false);setViewing('');setSelectedCandidates({});setAsking(null);setInspecting(null);setVersions(null);}},[reviewOnly,sheet,scene,referenceGate,savedView,savedTab,savedAudioFocus]);
  // Planning is owned by Creative Studio. Production shows read-only scene plan context and a return link.
  const productionRoot=useRef<HTMLDivElement>(null);
  const savedReviews=useSavedReviews(project.id,jobs,view==='Visuals'&&!reviewOnly);
  // Phase 7: a prompt is shown in a dialog when the clipboard is unavailable, or opened from the Copy menu.
  const [promptDialog,setPromptDialog]=useState<PromptView|null>(null);
  // Phase 9: covered keyframes come from the server (an active full-shot video, or both neighbouring intervals played by clips).
  /** Phase 7: the Copy menu closes itself once an item is chosen. */
  function closeMenu(e:{currentTarget:HTMLElement}){(e.currentTarget.closest('details') as HTMLDetailsElement|null)?.removeAttribute('open');}
  /** Every external prompt route opens the shared workspace first; the workspace owns profile loading and clipboard behavior. */
  async function viewPrompt(name:string,fingerprint:string,kind:'image'|'video'='image',coverage?:'shot'|'opening'|'keyframe',nativeScope?:Record<string,unknown>,nativeModel?:string){
    setError('');
    const profile=kind==='image'?'universal':'universal-video';
    const load=async(selected:string)=>{
      let p:any;
      if(selected==='actual-comfyui'){
        if(kind!=='image'||!nativeScope)throw new Error('Native ComfyUI prompts are available for inspected image states only.');
        const inspected=await request<{items:{recipe?:{dispatched?:{positive?:string;negative?:string}};checkpoint?:string;model?:string;quality?:string;width?:number;height?:number;seed?:number;steps?:number;cfg?:number;sampler?:string;scheduler?:string;method?:string;denoise?:number;routing?:string;renderingStyle?:string;effectiveSettings?:Record<string,unknown>;reference?:{libraryId?:string;asset?:string}|null;source?:{asset?:string}|null;warnings?:string[];conflicts?:string[]}[]}>(base+'/inspect-generation',{...nativeScope,intent:'regenerate',replace:true,...(nativeModel?{models:{[fingerprint]:nativeModel}}:{})});
        if(inspected.items.length!==1)throw new Error('Select exactly one image state to inspect.');
        const item=inspected.items[0];if(!item)throw new Error('The native generation request was not returned.');const dispatched=item.recipe?.dispatched;
        if(!dispatched||typeof dispatched.positive!=='string'||typeof dispatched.negative!=='string')throw new Error('The native generation request did not return its final prompt text.');
        p={positive:dispatched.positive,negative:dispatched.negative,actualComfyUI:{settings:[['Checkpoint',item.checkpoint],['Model',item.model],['Rendering style',item.renderingStyle],['Quality',item.quality],['Size',item.width&&item.height?`${item.width} × ${item.height}`:undefined],['Seed',item.seed],['Steps',item.steps],['CFG',item.cfg],['Sampler',item.sampler],['Scheduler',item.scheduler],['Method',item.method],['Denoise',item.denoise],['Routing',item.routing],['Pose guidance',item.effectiveSettings?.poseGuidance],['Frame continuity',item.effectiveSettings?.frameContinuity===undefined?undefined:String(item.effectiveSettings.frameContinuity)],['Identity consistency',item.effectiveSettings?.identityConsistency===null?'Not applicable':item.effectiveSettings?.identityConsistency===undefined?undefined:String(item.effectiveSettings.identityConsistency)],['Retry limit',item.effectiveSettings?.retries],['Reference',item.reference?.libraryId??item.reference?.asset],['Source image',item.source?.asset]].filter((entry):entry is [string,string|number]=>entry[1]!==undefined).map(([label,value])=>({label,value:String(value)})),warnings:item.warnings??[],blockingErrors:item.conflicts??[]}};
      }else p=kind==='image'?await openingPrompt(project.id,fingerprint,selected):await videoPrompt(project.id,fingerprint,coverage!,selected);
      const refs=kind==='image'?await pictureReferences(project.id,fingerprint).catch(()=>({attachments:[],warnings:[]})):{attachments:(p as Awaited<ReturnType<typeof videoPrompt>>).attachments??[],warnings:[]};
      return {positive:p.positive,negative:p.negative,seconds:kind==='video'?(p as Awaited<ReturnType<typeof videoPrompt>>).requiredSeconds:undefined,
        warnings:[...(selected==='actual-comfyui'?[]:p.warnings??[]),...refs.warnings],attachments:refs.attachments,
        assetType:(kind==='video'?'video':(p as Awaited<ReturnType<typeof openingPrompt>>).assetType) as ExternalAssetType|undefined,
        compilerVersion:(p as Awaited<ReturnType<typeof openingPrompt>>).compilerVersion,
        renderingStyle:(p as Awaited<ReturnType<typeof openingPrompt>>).renderingStyle,aspectRatio:(p as Awaited<ReturnType<typeof openingPrompt>>).aspectRatio,
        provenance:(p as Awaited<ReturnType<typeof openingPrompt>>).provenance,note:p.note,actualComfyUI:(p as {actualComfyUI?:NonNullable<PromptView['actualComfyUI']>}).actualComfyUI};
    };
    const row=sheet?.assets.find(row=>row.fingerprint===fingerprint),use=row?.uses[0];
    const opening=sheet?.openingFrameApproval?.openings?.some(item=>item.fingerprint===fingerprint);
    const scope=nativeScope??(use?{...use,...(model?{model}:{}),...(frameModels[fingerprint]?{models:{[fingerprint]:frameModels[fingerprint]}}:{})}:undefined);
    const promptTypes=[{id:'image',label:'Opening / keyframe image'},...(opening?[{id:'opening',label:'Video — Opening Interval'},{id:'shot',label:'Video — Entire Shot'}]:[{id:'keyframe',label:'Video — Keyframe Interval'}])];
    setPromptDialog({contentKey:fingerprint+':'+kind+':'+(coverage??'image'),promptTypes,promptType:kind==='image'?'image':coverage,onPromptTypeChange:type=>{void viewPrompt(name,fingerprint,type==='image'?'image':'video',type==='image'?undefined:type as 'shot'|'opening'|'keyframe',scope,nativeModel);},label:'External prompt · '+name,kind,profile,positive:'',negative:'',loadOnOpen:true,reloadProfile:async selected=>load(selected)});
  }
  const [shotPlayback,setShotPlayback]=useState<{key:string;loading:boolean;snapshot?:Sheet;data?:Preview;error?:string}>({key:'',loading:false});
  const [shotPlaybackRetry,setShotPlaybackRetry]=useState(0);
  const [preview,setPreview]=useState<Preview|null>(null),[upload,setUpload]=useState<{done:number;total:number}|null>(null);
  // Phase 6.1/6.2: the shared upload dialogs, open for at most one picture's image or video at a time.
  const [imageDialogFor,setImageDialogFor]=useState<string|null>(null);
  const [videoDialogFor,setVideoDialogFor]=useState<string|null>(null);
  const [videoRefresh,setVideoRefresh]=useState<Record<string,number>>({});
  const sceneIds=new Set(scenes.map(s=>s.id));
  // Image jobs and sequence preparation or analysis, by stored kind rather than label.
  const relevant=jobs.filter(j=>(j.project_id===project.id||!!j.scene_id&&sceneIds.has(j.scene_id))&&(j.imagegen||j.sequence_operation==='prepare'||j.sequence_operation==='landmarks'));
  const active=relevant.find(j=>j.state==='running');
  const current=relevant[0];
  const preparing=preparingJob?jobs.find(j=>j.id===preparingJob.id):undefined;
  useEffect(()=>{
    if(preparing&&preparing.state!=='queued'&&preparing.state!=='running')setPreparingJob(null);
  },[preparing]);
  const activePreparation=active?.sequence_operation==='prepare'?active:undefined;
  const activeArtworkJob=preparing?.state==='running'?preparing:activePreparation;
  const waitingForPreparation=!!preparingJob&&(!preparing||preparing.state==='queued');
  const artworkLabel=artworkAction||referenceAction||(activeArtworkJob?'Preparing artwork for approval':waitingForPreparation?preparingJob.label:'');
  const artworkDone=activeArtworkJob?.done,artworkTotal=activeArtworkJob?.total;
  const artworkValue=!artworkAction&&!referenceAction&&typeof artworkDone==='number'&&typeof artworkTotal==='number'&&artworkTotal>1
    ?Math.max(0,Math.min(100,Math.round(artworkDone/artworkTotal*100))):undefined;
  // The global StepBar mirrors every actual local operation, not just artwork preparation.
  const activeValue=active&&typeof active.done==='number'&&typeof active.total==='number'&&active.total>0?Math.min(100,Math.max(0,Math.round(100*active.done/active.total))):undefined;
  const operationLabel=artworkLabel||work||waveformWork||(shotPlayback.loading?'Loading shot preview':'')||(localCheck.loading?'Checking local capabilities':active?.stage??'');
  const operationValue=artworkLabel?artworkValue:work||waveformWork||shotPlayback.loading||localCheck.loading?undefined:activeValue;
  useEffect(()=>{onWorkChange?.(operationLabel?{label:operationLabel,value:operationValue}:null);},[operationLabel,operationValue,onWorkChange]);
  useEffect(()=>()=>onWorkChange?.(null),[onWorkChange]);
  const jobsKey=[...relevant.slice(0,4),...relevant.slice(4).filter(j=>j.state==='running'||j.state==='queued')].map(j=>[j.id,j.state]).join('|');
  // Reload for newly saved drafts and for creative plan changes (planVersion), not on every sampling step of a running job.
  useEffect(()=>{
    let live=true;
    request<Sheet>(base).then(x=>{if(live)setSheet(x);}).catch(e=>{if(live)setError(e.message);});
    return ()=>{live=false;};
  },[base,jobsKey,savedImagesKey,planVersion]);
  const reload=async()=>{setSheet(await request<Sheet>(base));setHistory({});};
  const fps=sheet?.selectedFps??30;
  useEffect(()=>{const changed=()=>{void reload().then(()=>setPreview(null)).catch(e=>setError(e.message));};window.addEventListener('wanderer-output-rate-change',changed);return()=>window.removeEventListener('wanderer-output-rate-change',changed);},[base]);
  // Version history of one frame, shown like a reference's: every saved version with the one in use marked.
  const [versions,setVersions]=useState<{row:Frame;use:Use;title:string;items:Candidate[];next:number|null}|null>(null);
  async function loadOlder(row:Frame,use:Use,title:string,have:Candidate[],before:number|null){
    setError('');
    try{
      const query=new URLSearchParams();
      if(before)query.set('before',String(before));
      // The server accepts at most 12 ids to leave out; anything else it repeats is dropped here.
      for(const candidate of have.slice(0,12))query.append('skip',candidate.id);
      const page=await request<{items:Candidate[];next:number|null}>(base+'/history/'+row.fingerprint+'?'+query);
      const known=new Set(have.map(c=>c.id));
      setVersions(current=>current?.row.fingerprint===row.fingerprint&&current.title===title?{...current,items:[...have,...page.items.filter(c=>!known.has(c.id))],next:page.next}:current);
    }catch(e){setError((e as Error).message);}
  }
  function openVersionHistory(row:Frame,use:Use,name:string){
    const title=name+' · frame '+(use.frame+1)+' · version history',have=frameVersions(row,history[row.fingerprint]?.items);
    setVersions({row,use,title,items:have,next:null});
    void loadOlder(row,use,title,have,null);
  }
  const [pinned,setPinned]=useState<Record<string,{id:string;newest:string}>>({});
  /** Acting on a version shows it on the frame's card, so its next step is there. */
  function keepVersion(row:Frame,c:Candidate){
    setHistory(v=>{const prior=v[row.fingerprint],items=prior?.items??[];
      return items.some(x=>x.id===c.id)||row.candidates.some(x=>x.id===c.id)?v:{...v,[row.fingerprint]:{items:[...items,c],next:prior?.next??0}};});
    setPinned(v=>({...v,[row.fingerprint]:{id:c.id,newest:row.candidates[0]?.id??''}}));
    setVersions(null);
  }
  function useVersion(row:Frame,c:Candidate){
    keepVersion(row,c);
    const run=()=>void act('Approving scene asset','/approve-frames',{fingerprint:row.fingerprint,candidateId:c.id});
    if(row.binding?.original_id===c.id||!row.binding&&row.uses.length===1)run();
    else setAsking({title:'Approve this artwork version?',confirm:'Approve artwork',run,lines:[
      row.binding?'This version replaces the artwork currently in use. The previous version stays saved.':'This version becomes the approved artwork.',
      ...(row.uses.length>1?['This artwork is shared. Approval applies to all linked uses.']:[]),
      'Affected shot approvals and previews may need to be reviewed again.',
    ]});
  }
  const busy=!!work||!!referenceAction||!!active||!online;
  // AI review is its own line: running image jobs do not block it, and reviews do not block images.
  const reviewBusy=!!work||!!referenceAction||!online;
  // Another image request can join the line while images are generating.
  const queueBusy=!!work||!!referenceAction||!online||!!active&&!active.imagegen;
  // A picture already generating or waiting cannot be asked for again until it is done.
  const pendingImages=new Map<string,string>();
  for(const j of relevant)if(j.state==='running'||j.state==='queued')for(const key of j.targets??[])
    if(j.state==='running'||!pendingImages.has(key))pendingImages.set(key,j.state==='running'?'Generating…':'Waiting in queue');
  const scope:Scope={...(scene?{sceneId:scene}:{}),...(shot?{shotId:shot}:{}),...(sequence?{sequenceId:sequence}:{}),...(actionId?{actionId}:{}),...(actionFrame!==''?{actionFrame}:{})};
  const scopedShots=sheet?.shots.filter(s=>(!scene||s.sceneId===scene)&&(!shot||s.id===shot))??[];
  const inScope=(u:Use)=>(!scene||u.sceneId===scene)&&(!shot||u.shotId===shot)&&(!sequence||u.sequenceId===sequence)&&(!actionId||u.actionId===actionId)&&(actionFrame===''||u.actionFrame===actionFrame);
  const rows=sheet?.assets.filter(frame=>frame.uses.some(inScope))??[];
  const stateCount=(frames:Frame[])=>frames.reduce((sum,row)=>sum+row.uses.filter(inScope).length,0);
  const requiredStates=stateCount(rows),approvedStates=stateCount(rows.filter(row=>row.lifecycle.approved&&!row.covered)),coveredStates=stateCount(rows.filter(row=>row.covered));
  const displayAudio=sheet?.audio.filter(a=>scopedShots.some(q=>q.id===a.shotId)&&(!sequence||sequence===a.id))??[];
  const selectedMotion=scopedShots.flatMap(q=>q.sequences).find(s=>s.id===(motionEditId||sequence)&&['frames','procedural'].includes(s.method))??scopedShots.flatMap(q=>q.sequences).find(s=>s.id===sequence&&['frames','procedural'].includes(s.method));
  const motionShot=scopedShots.find(q=>q.sequences.some(s=>s.id===selectedMotion?.id));
  const chosenShot=scopedShots.find(q=>q.sequences.some(s=>s.id===sequence));
  const selectedAction=chosenShot?.sequences.find(s=>s.id===sequence)?.actions?.find(a=>a.id===actionId);
  const selectedActionStatus=sheet?.sequences.find(s=>s.sequenceId===sequence)?.actionRequirements.find(a=>a.actionId===actionId);
  // Phase 9: keyframes of a shot whose approved video is active are covered, so they are neither missing nor generated.
  const openingFingerprints=new Set((sheet?.openingFrameApproval?.openings??[]).map(o=>o.fingerprint));
  const isCovered=(x:Frame)=>x.covered===true;
  const covered=rows.filter(isCovered).length;
  const missing=rows.filter(x=>x.lifecycle.needsGeneration&&!isCovered(x)).length;
  const waitingKeys=new Set((sheet?.openingFrameApproval?.waiting??[]).map(x=>x.fingerprint));
  const frameGenerationLocks=new Map(pendingImages);
  for(const item of sheet?.openingFrameApproval?.waiting??[])if(!frameGenerationLocks.has(item.fingerprint))frameGenerationLocks.set(item.fingerprint,'Approve opening frame first');
  const deferred=rows.filter(x=>x.lifecycle.needsGeneration&&waitingKeys.has(x.fingerprint)).length;
  const isGenerating=(row:Frame)=>row.lifecycle.status==='generating'||pendingImages.has(row.fingerprint);
  const readyMissing=rows.filter(row=>row.lifecycle.needsGeneration&&!waitingKeys.has(row.fingerprint)&&!isGenerating(row)).length;
  const satisfied=new Set(rows.filter(x=>!x.lifecycle.needsGeneration).flatMap(x=>x.uses.filter(inScope).map(use=>[use.sceneId,use.shotId,use.sequenceId,use.actionId??'',use.actionFrame??use.frame].join(':')))).size;
  const reused=new Set(rows.filter(x=>x.lifecycle.approved&&(x.uses.length>1||x.candidates.some(candidate=>candidate.id===x.binding?.original_id&&candidate.model==='local-import'))).map(x=>x.binding!.asset_id)).size;
  const prepared=rows.filter(x=>!x.covered&&x.lifecycle.canApprove).length;
  const unprepared=rows.filter(x=>!x.covered&&x.lifecycle.canPrepare&&!x.lifecycle.canApprove).length;
  const approved=rows.filter(x=>x.lifecycle.approved).length;
  const currentVisuals=rows.filter(row=>!row.covered).flatMap(row=>{const candidate=row.candidates.find(c=>isApprovedVersion(row,c))??row.candidates.find(currentCandidate);return candidate?.visualReviewBasis&&!row.referenceOutdated?[candidate]:[];});
  const acceptedVisuals=currentVisuals.filter(c=>c.visualReview?.status==='accepted').length,correctionVisuals=currentVisuals.filter(c=>c.visualReview?.status==='needs-correction'&&!c.visualReview.override).length,unreviewedVisuals=currentVisuals.filter(c=>!c.visualReview).length;
  const outdated=rows.filter(x=>x.lifecycle.outdated&&!x.lifecycle.approved).length;
  const scopeKind=sequence?'sequence':shot?'shot':scene?'scene':'project';
  const scopeTitle=actionId?(selectedAction?.name??'Selected action')+' · '+(scopedShots.flatMap(q=>q.sequences).find(x=>x.id===sequence)?.name??''):
    sequence?(scopedShots.flatMap(q=>q.sequences).find(x=>x.id===sequence)?.name??'Selected sequence'):
    shot?(scopedShots[0]?.title??'Selected shot'):scene?(scopedShots[0]?.sceneTitle??planning?.scenes.find(q=>q.id===scene)?.title??'Selected scene'):'All scenes';
  const assetEntries=isSceneAssets?rows.flatMap(row=>{
    const use=row.uses.find(inScope)!;
    const parent=scopedShots.find(q=>q.id===use.shotId);
    const parentSequence=parent?.sequences.find(s=>s.id===use.sequenceId),plannedAction=parentSequence?.actions?.find(a=>a.id===use.actionId);
    const stateDescription=plannedAction?.visualStates?.[use.actionFrame??0]?.description;
    const name=plannedAction?parentSequence!.name+' · '+plannedAction.name+' · state '+((use.actionFrame??0)+1)+(stateDescription?' · '+stateDescription:''):parentSequence?.name??row.role;
    return frameVersions(row,history[row.fingerprint]?.items).map(candidate=>({
      row,use,parent,name,candidate,key:'gallery:'+row.fingerprint+':'+candidate.id,approved:isApprovedVersion(row,candidate),
    }));
  }):[];
  const assetModels=[...new Set(['sdxl','animagine',...assetEntries.map(e=>e.candidate.model).filter(Boolean),...(assetModel?[assetModel]:[])])];
  const redoVersions=new Set((savedReviews.data?.reviews??[]).filter(r=>r.review?.verdict==='redo'&&!r.review.outdated).map(r=>r.key+'|'+r.resultId));
  const statusMatches=(row:Frame,c:Candidate)=>assetStatus==='all'||(assetStatus==='redo'?redoVersions.has('frame:'+row.fingerprint+'|'+c.id):assetStatus==='approved'?isApprovedVersion(row,c):assetStatus==='outdated'?(!currentCandidate(c)||row.referenceOutdated):assetStatus==='prepare'?currentCandidate(c)&&!row.referenceOutdated&&!c.prepared:assetStatus==='review'?currentCandidate(c)&&!row.referenceOutdated&&!isApprovedVersion(row,c)&&(!!c.prepared||!!c.visualReviewBasis&&!c.visualReview):assetStatus==='correction'?currentCandidate(c)&&!row.referenceOutdated&&c.visualReview?.status==='needs-correction'&&!c.visualReview.override:!isApprovedVersion(row,c)&&!c.outdated);
  // A state's time inside its shot: its sequence span divided evenly across the sequence's states. Computed here, so no server data changes.
  const sequenceById=new Map((sheet?.shots??[]).flatMap(q=>q.sequences.map(s=>[s.id,s] as const)));
  // CR-011: a scene that still has an unapproved shot is the default; its first unapproved shot is selected. A chosen scene is kept.
  useEffect(()=>{
    if(!sheet)return;
    const approved=new Map((sheet.approvals?.shots??[]).map(q=>[q.id,q.approved]));
    const sceneIds=[...new Set([...sheet.shots.map(q=>q.sceneId),...(planning?.scenes??[]).map(q=>q.id).filter(Boolean)])];
    const staleScene=scene==='auto'||!!scene&&!sceneIds.includes(scene);
    const nextScene=staleScene?(sceneIds.find(id=>sheet.shots.some(q=>q.sceneId===id&&!approved.get(q.id)))??sceneIds[0]??''):scene;
    const inScene=sheet.shots.filter(q=>!nextScene||q.sceneId===nextScene);
    const staleShot=shot==='auto'||!!shot&&!inScene.some(q=>q.id===shot);
    const nextShot=staleShot?(inScene.find(q=>!approved.get(q.id))?.id??inScene[0]?.id??''):shot;
    if(scene!==nextScene)setScene(nextScene);
    if(shot!==nextShot)setShot(nextShot);
  },[sheet,scene,shot,planning]);
  const stateSeconds=(use:Use,row:Frame,align=true)=>{const s=sequenceById.get(use.sequenceId);const count=row.visualContext?.stateCount;const at=s&&count?keyframeSeconds(s,count,use.frame,fps,align):null;return at==null?null:+at.toFixed(2);};
  const selectedShot=isSceneAssets&&view==='Visuals'&&shot&&!sequence&&scopedShots[0]?.sequences.some(seq=>seq.fullFrame)?scopedShots[0]:undefined;
  // Missing references close the artwork step, so Reference Artwork offers the shot's prompt and upload for a chosen shot.
  const [externalShot,setExternalShot]=useState(''),[externalPick,setExternalPick]=useState('');
  const [referencePrompt,setReferencePrompt]=useState<ReferencePromptScope|null>(null),[referenceUploadOpen,setReferenceUploadOpen]=useState(false);
  const referenceRows=ownReferences(sheet?.references??[]);
  const openExternalShot=(open:(value:boolean)=>void)=>{setExternalShot(externalShots.find(q=>q.id===externalPick)?.id??externalShots[0]?.id??'');open(true);};
  const externalShots=(sheet?.shots??[]).filter(q=>(!scene||scene==='auto'||q.sceneId===scene)&&q.sequences.some(seq=>seq.fullFrame));
  const workShot=selectedShot??externalShots.find(q=>q.id===externalShot);
  const sequenceOrder=(use:Use)=>scopedShots.findIndex(q=>q.id===use.shotId);
  const frameTime=(use:Use,row:Frame)=>stateSeconds(use,row,false)??sequenceById.get(use.sequenceId)?.start??0;
  const [videoPreviews,setVideoPreviews]=useState<Record<string,boolean>>({});
  function galleryFrameActions(row:Frame,use:Use,name:string){
    const isOpeningRow=!!sheet?.openingFrameApproval?.openings?.some(item=>item.fingerprint===row.fingerprint);
    const isKeyframeRow=!isOpeningRow&&!!row.fullFrame;
    const shown=row.candidates.length>0;
    const drafts=frameVersions(row,history[row.fingerprint]?.items).filter(c=>currentCandidate(c)&&!isApprovedVersion(row,c)&&!row.referenceOutdated);
    return <>
              {frameErrors[row.fingerprint]&&<p role="alert" className="error">{frameErrors[row.fingerprint]}</p>}
              {!shown&&!videoPreviews[row.fingerprint]&&<div className="popup-toggle">AI review <span className="pill neutral">No picture yet</span></div>}
              {!!drafts.length&&!videoPreviews[row.fingerprint]&&<button type="button" className="primary" onClick={()=>setVersions({row,use,title:name+' · Review drafts ('+drafts.length+')',items:drafts,next:null})}>Review {drafts.length===1?'draft':'drafts'} ({drafts.length})</button>}
              {/* Every frame, layered ones included, can take an uploaded picture and give its prompt. */}
              <FrameCardActions
                primary={(isOpeningRow||isKeyframeRow)&&<button type="button" className={!shown?'primary':undefined} disabled={queueBusy||waitingKeys.has(row.fingerprint)||pendingImages.has(row.fingerprint)||refNeeds.some(r=>r.frames.includes(row.fingerprint))||overBudget} onClick={()=>generate({...use,frame:use.frame},1,!!row.candidates.length)}><Wand2 size={15}/> {pendingImages.get(row.fingerprint)??(row.candidates.length?'Generate another '+(isOpeningRow?'opening frame':'keyframe'):'Generate '+(isOpeningRow?'opening frame':'keyframe'))}</button>}
                uploadImage={<button type="button" disabled={busy||!!upload} onClick={()=>setImageDialogFor(row.fingerprint)}>Upload Image</button>}
                uploadVideo={(isOpeningRow||isKeyframeRow)&&<button type="button" disabled={busy||!!upload} onClick={()=>setVideoDialogFor(row.fingerprint)}>Upload Video</button>}
                copyPrompt={<details className="copy-menu frame-copy-menu">
                  <summary aria-haspopup="menu"><Images size={15}/> Copy Prompt <ChevronDown size={15}/></summary>
                  <div className="copy-menu-items" role="menu">
                    <button type="button" role="menuitem" disabled={busy||!!upload} onClick={e=>{closeMenu(e);void viewPrompt(name,row.fingerprint,'image',undefined,{...use,...(model?{model}:{}),...(frameModels[row.fingerprint]?{models:{[row.fingerprint]:frameModels[row.fingerprint]}}:{})});}}>Copy Image Prompt</button>
                    {isOpeningRow&&<button type="button" role="menuitem" disabled={busy||!!upload} onClick={e=>{closeMenu(e);void viewPrompt(name,row.fingerprint,'video','opening');}}>Copy Video Prompt · Opening Interval</button>}
                    {isOpeningRow&&<button type="button" role="menuitem" disabled={busy||!!upload} onClick={e=>{closeMenu(e);void viewPrompt(name,row.fingerprint,'video','shot');}}>Copy Video Prompt · Entire Shot</button>}
                    {isKeyframeRow&&<button type="button" role="menuitem" disabled={busy||!!upload} onClick={e=>{closeMenu(e);void viewPrompt(name,row.fingerprint,'video','keyframe');}}>Copy Video Prompt · Keyframe Interval</button>}
                  </div>
                </details>}
              />

      <button type="button" aria-haspopup="dialog" onClick={()=>openVersionHistory(row,use,name)}>Version history{row.candidateCount?` (${row.candidateCount})`:""}</button>
    </>;
  }
  function frameMediaPreview(row:Frame,use:Use,fallback:ReactNode){
    const isOpeningRow=!!sheet?.openingFrameApproval?.openings?.some(item=>item.fingerprint===row.fingerprint);
    const isKeyframeRow=!isOpeningRow&&!!row.fullFrame;
    return (isOpeningRow||isKeyframeRow)?<OpeningVideos pictureApproved={row.lifecycle.approved} onCoverageWork={working=>setWork(working?'Switching video coverage':'')} compact fallback={fallback} onPreviewChange={video=>setVideoPreviews(prior=>prior[row.fingerprint]===video?prior:{...prior,[row.fingerprint]:video})} frameLabel={(isOpeningRow?'Opening Frame':'Keyframe')+' · '+frameTime(use,row).toFixed(2)+' s'} project={project.id} fingerprint={row.fingerprint} kind={isOpeningRow?'opening':'keyframe'} shotId={use.shotId} animated={!!row.fullFrame} hasDialogue={scopedShots.find(shot=>shot.id===use.shotId)?.sequences.some(sequence=>(sequence.kind==='dialogue'||sequence.kind==='narration')&&sequence.method==='audio')??false} refreshSignal={videoRefresh[row.fingerprint]??0} busy={busy||!!upload} onChanged={()=>{setVideoRefresh(prior=>({...prior,...Object.fromEntries((sheet?.assets??[]).filter(frame=>frame.uses.some(item=>item.shotId===use.shotId)).map(frame=>[frame.fingerprint,(prior[frame.fingerprint]??0)+1]))}));void reload();refresh();}}/>:fallback;
  }
  function frameUploadDialog(){
    const row=sheet?.assets.find(row=>row.fingerprint===(imageDialogFor??videoDialogFor));
    if(!row)return null;
    const use=row.uses[0];
    const name=sheet?.shots.find(shot=>shot.id===use?.shotId)?.sequences.find(sequence=>sequence.id===use?.sequenceId)?.name??row.role;
    const isOpeningRow=!!sheet?.openingFrameApproval?.openings?.some(item=>item.fingerprint===row.fingerprint);
    return <>
              {imageDialogFor===row.fingerprint&&<ImageUploadDialog title={'Upload Image · '+name} subtitle={isOpeningRow?'Opening frame':row.fullFrame?'Keyframe':'Frame'}
                upload={(file,onProgress,onXhr)=>uploadOpeningImage(project.id,row.fingerprint,file,onProgress,onXhr)}
                close={async uploaded=>{setImageDialogFor(null);if(uploaded){await reload();refresh();setStatus(isOpeningRow?'Opening image saved as a candidate. Prepare and approve it before use. The original file is kept.':'Frame imported as a candidate. Prepare and approve it before use.');}}}/>}
              {videoDialogFor===row.fingerprint&&<VideoUploadDialog target={{project:project.id,fingerprint:row.fingerprint,kind:isOpeningRow?'opening':'keyframe',coverageChoice:isOpeningRow,
                hasDialogue:scopedShots.find(q=>q.id===row.uses?.[0]?.shotId)?.sequences.some(s=>(s.kind==='dialogue'||s.kind==='narration')&&s.method==='audio')??false,
                upload:(file,coverage,keepAudio,onProgress,onXhr)=>uploadFrameVideo(project.id,row.fingerprint,isOpeningRow?'opening':'keyframe',coverage,file,onProgress,keepAudio,onXhr)}}
                close={uploaded=>{setVideoDialogFor(null);if(uploaded){setVideoRefresh(v=>({...v,[row.fingerprint]:(v[row.fingerprint]??0)+1}));setStatus('Video saved as a candidate. Approve it to record it; approval does not change production.');}}}/>}
    </>;
  }
  const compareFrames=(a:{use:Use;row:Frame},b:{use:Use;row:Frame})=>
    sequenceOrder(a.use)-sequenceOrder(b.use)||frameTime(a.use,a.row)-frameTime(b.use,b.row)||a.use.frame-b.use.frame;
  const shotStates=workShot?rows.flatMap(row=>row.uses.filter(use=>use.shotId===workShot.id).map(use=>({row,use}))).sort(compareFrames):[];
  const shotCoveredStates=shotStates.filter(({row})=>row.covered).length;
  const entireShotVideo=shotStates.length>0&&shotCoveredStates===shotStates.length;
  const opening=shotStates.find(({use})=>use.frame===0&&sequenceById.get(use.sequenceId)?.fullFrame)??shotStates[0];
  const openingRow=opening?.row;
  const shotFrames=shotStates.reduce<{key:string;label:string}[]>((list,{row,use})=>{
    if(list.some(item=>item.key===row.fingerprint))return list;
    const label=use===opening?.use?'Opening Frame':`Keyframe ${frameTime(use,row).toFixed(2)}s`;
    return [...list,{key:row.fingerprint,label}];
  },[]);
  const [batchUploadOpen,setBatchUploadOpen]=useState(false);
  const shotPromptRows=shotStates.filter(({row},index)=>shotStates.findIndex(other=>other.row.fingerprint===row.fingerprint)===index);
  const shotPromptStates=shotPromptRows.map(({row,use})=>({opening:use===opening?.use,at:frameTime(use,row),description:row.visualContext?.state??'',framing:row.visualContext?.framing,focus:row.visualContext?.focus,subjects:(row.visualContext?.identities??[]).map(item=>item.name??'').filter(Boolean),preserve:row.visualContext?.preserve}));
  const [shotPromptOpen,setShotPromptOpen]=useState(false);
  const openingCurrent=openingRow&&!openingRow.referenceOutdated?openingRow.candidates.find(c=>isApprovedVersion(openingRow,c))??openingRow.candidates.find(currentCandidate):undefined;
  const openingApproved=!!openingRow?.covered||!!openingRow?.lifecycle.approved&&(sheet?.openingFrameApproval?.openings?.find(item=>item.fingerprint===openingRow.fingerprint)?.approved??true);
  // The opening frame is reused only when its picture is approved; otherwise the prompt asks for it again.
  const openingReused=!!openingCurrent&&!!openingRow&&openingApproved&&isApprovedVersion(openingRow,openingCurrent);
  // Filenames carry the project, scene and shot, so an upload can tell which shot a picture was made for.
  const openingState=shotPromptStates.find(state=>state.opening);
  const shotFileId={projectId:project.id,
    scene:[...new Set((sheet?.shots??[]).map(item=>item.sceneId))].indexOf(workShot?.sceneId??'')+1,
    shot:(sheet?.shots??[]).filter(item=>item.sceneId===workShot?.sceneId).findIndex(item=>item.id===workShot?.id)+1};
  const shotReferenceList=[
    // Shown whenever there is a picture; it is attached to the run only once approved.
    ...(openingCurrent?[openingReference(openingCurrent.prepared?.asset_id??openingCurrent.id,openingReused,openingState?shotImageBlock(openingState,0).join('\n'):'')]:[]),
    ...shotReferences(workShot?.cast??[],sheet?.references??[]),
  ];
  // The frames of this shot, then its references: one upload takes both ZIP files.
  const uploadTargets=[
    ...shotFrames.map((frame,index)=>({...frame,approved:!!shotStates.find(state=>state.row.fingerprint===frame.key)?.row.lifecycle.approved,...(index===0&&openingReused?{keep:true,label:'Opening Frame (approved)'}:{})})),
    ...referenceTargets((sheet?.references??[]).filter(row=>shotReferenceList.some(item=>item.id===row.id))),
  ];
  const openingPending=openingRow&&(pendingImages.get(openingRow.fingerprint)??(openingRow.lifecycle.status==='generating'?'Generating…':undefined));
  const shotPending=shotStates.some(({row})=>isGenerating(row));
  const shotDecision=sheet?.approvals.shots.find(row=>row.id===selectedShot?.id);
  // The artwork workspace uses the same resolved source/timing as export without requiring a separate motion-review click.
  const playbackShotId=selectedShot?.id,playbackFingerprint=shotDecision?.fingerprint;
  // Approval readiness can be blocked by missing image reviews even when a full-shot clip can play.
  const playbackSnapshot=playbackShotId&&!playbackFingerprint?sheet:undefined;
  const playbackKey=playbackShotId?base+':'+playbackShotId+':'+(playbackFingerprint??'unreviewed')+':'+fps:'';
  useEffect(()=>{
    if(!playbackKey){setShotPlayback({key:'',loading:false});return;}
    let live=true;
    setShotPlayback({key:playbackKey,snapshot:playbackSnapshot??undefined,loading:true});
    void request<Preview>(base+'/preview',{shotId:playbackShotId,fps,visualOnly:true}).then(data=>{
      if(!live)return;
      if(playbackFingerprint&&data.reviewVersions?.[playbackShotId!]!==playbackFingerprint)throw new Error('The shot changed while loading. Refresh the preview.');
      setShotPlayback({key:playbackKey,snapshot:playbackSnapshot??undefined,loading:false,data});
    }).catch(error=>{if(live)setShotPlayback({key:playbackKey,snapshot:playbackSnapshot??undefined,loading:false,error:(error as Error).message});});
    return()=>{live=false;};
  },[base,playbackKey,playbackShotId,playbackFingerprint,fps,shotPlaybackRetry,playbackSnapshot]);
  const currentPlayback=shotPlayback.key===playbackKey&&(!playbackSnapshot||shotPlayback.snapshot===playbackSnapshot)?shotPlayback:undefined;
  const manualShot=selectedShot&&shotDecision?.fingerprint&&preview?.reviewVersions?.[selectedShot.id]===shotDecision.fingerprint&&
    preview.shots.length===1&&preview.shots[0]?.id===selectedShot.id&&!preview.titles?preview:null;
  const nativeShot=manualShot??currentPlayback?.data??null;
  const nativeVisual=nativeShot?.shots[0];
  const nativeMotionLabel=nativeVisual?.sourceVideo?'Uploaded video playback':nativeVisual?.sourceIntervals?.length?'Hybrid video / native playback':nativeVisual?.layers.some(layer=>layer.actionSchedule||layer.frames.length>1)?'Native keyframe playback'
    :nativeVisual?.layers.some(layer=>layer.travel||layer.autoMouthFrames)||nativeVisual?.effects.length?'Native motion playback'
    :nativeVisual&&(nativeVisual.camera.pan||nativeVisual.camera.tilt||nativeVisual.camera.zoom||nativeVisual.camera.shake||nativeVisual.layers.some(layer=>layer.scroll))
    ?'Native camera-only playback':'Native still playback';
  const shotDuration=selectedShot?.seconds??1;
  const stillPreview=useMemo(()=>({seconds:shotDuration,shots:[]}),[shotDuration]);
  const motionConfirmationKey=selectedShot?.id+':'+shotDecision?.motionBasis;
  const shotVisuals=shotStates.map(({row,use},index):ShotPreviewState=>{
    const candidate=row.candidates.find(c=>isApprovedVersion(row,c))??row.candidates.find(currentCandidate)??row.candidates[0];
    return {meta:candidate?.meta,key:use.sequenceId+':'+(use.actionId??'')+':'+(use.actionFrame??use.frame),title:use===opening?.use?'Opening Frame':`State ${index+1}`,
      at:frameTime(use,row),seek:stateSeconds(use,row,true)??frameTime(use,row),
      src:candidate?media(candidate.prepared?.asset_id??candidate.id):undefined,approved:row.lifecycle.approved,
      status:row.covered?'Covered by active video':pendingImages.get(row.fingerprint)??(row.continuityReview?'Needs continuity review':artworkStatusText(row.lifecycle))};
  });
  const openingKeys=new Set(shotStates.filter(({use})=>use.frame===0&&sequenceById.get(use.sequenceId)?.fullFrame).map(({row})=>row.fingerprint));
  const allOpeningsApproved=!!openingApproved&&[...openingKeys].every(key=>{
    const row=rows.find(row=>row.fingerprint===key);
    return !!row?.covered||!!row?.lifecycle.approved&&(sheet?.openingFrameApproval?.openings?.find(item=>item.fingerprint===key)?.approved??true);
  });
  const subsequent=rows.filter(row=>!openingKeys.has(row.fingerprint));
  const missingKeyframes=subsequent.filter(row=>!row.covered&&!row.lifecycle.hasArtwork);
  const eligibleMissing=missingKeyframes.filter(row=>row.lifecycle.needsGeneration&&!waitingKeys.has(row.fingerprint));
  const existingKeyframes=subsequent.filter(row=>!row.covered&&row.lifecycle.hasArtwork);
  const reviewStates=shotStates.filter(({row})=>!row.covered&&row.lifecycle.hasArtwork&&!row.lifecycle.approved);
  const draftedStates=shotStates.filter(({row})=>!row.covered&&!row.lifecycle.approved&&row.lifecycle.hasArtwork).length;
  const focusFrame=(fingerprint:string)=>{
    setAssetModel('');setAssetStatus('all');setContactSheet(false);setViewing('');
    requestAnimationFrame(()=>{
      const frame=document.getElementById('gallery-frame-'+fingerprint);
      frame?.focus({preventScroll:true});frame?.scrollIntoView({block:'nearest'});
    });
  };
  const matchingAssets=assetEntries.filter(e=>(!assetModel||assetModel===e.candidate.model)&&statusMatches(e.row,e.candidate));
  // One card per frame: the newest version that matches, or the one just chosen from Version history until a newer one arrives.
  const newestId=(row:Frame)=>row.candidates[0]?.id??'';
  const cardRank=(e:(typeof matchingAssets)[number])=>{
    const pin=pinned[e.row.fingerprint];
    if(pin&&pin.newest===newestId(e.row)&&pin.id===e.candidate.id)return -1;
    const at=e.row.candidates.findIndex(c=>c.id===e.candidate.id);
    return at<0?e.row.candidates.length:at;
  };
  const shownAssets=matchingAssets.filter(e=>!matchingAssets.some(o=>o.row.fingerprint===e.row.fingerprint&&cardRank(o)<cardRank(e))).sort(compareFrames);
  const galleryEntries:(typeof shownAssets[number]|{row:Frame;use:Use;candidate?:never})[]=[...shownAssets];
  if(assetStatus==='all')for(const row of rows){
    if((!row.lifecycle.needsGeneration&&!row.fullFrame)||row.candidates.some(currentCandidate))continue;
    const use=row.uses.find(inScope);
    if(use)galleryEntries.push({row,use});
  }
  galleryEntries.sort(compareFrames);
  const selectedAssets=[...new Map(shownAssets.filter(e=>selectedCandidates[e.row.fingerprint]===e.candidate.id).map(e=>[e.row.fingerprint,e])).values()];
  const selectedNeedPreparation=selectedAssets.filter(e=>!e.candidate.prepared&&currentCandidate(e.candidate)&&!e.row.referenceOutdated);
  const canLoadVersions=(row:Frame)=>history[row.fingerprint]?.next!==null&&
    (row.fingerprint!==row.baseFingerprint||row.candidateCount>frameVersions(row,history[row.fingerprint]?.items).length);
  const firstVisibleVersion=new Map<string,string>();
  for(const entry of shownAssets)if(!firstVisibleVersion.has(entry.row.fingerprint))firstVisibleVersion.set(entry.row.fingerprint,entry.key);
  const hiddenVersionRows=isSceneAssets?rows.filter(row=>canLoadVersions(row)&&!firstVisibleVersion.has(row.fingerprint)):[];
  function selectCandidate(row:Frame,candidate:Candidate,selected:boolean){
    setSelectedCandidates(current=>{const next={...current};if(selected)next[row.fingerprint]=candidate.id;else delete next[row.fingerprint];return next;});
  }
  function prepareSelected(){
    const selections=selectedNeedPreparation.map(e=>({fingerprint:e.row.fingerprint,candidateId:e.candidate.id}));
    if(!selections.length)return;
    void act('Preparing selected artwork','/prepare',{selections});
    setSelectedCandidates({});
  }
  function retryPreparation(fingerprints?:string[]){
    const failed=sheet?.failedPreparation;if(!failed?.items.length)return;
    void act('Retrying failed preparation','/jobs/'+failed.jobId+'/sequence-retry',fingerprints?{fingerprints}:{});
  }
  function previewSelectedMovement(){
    const q=chosenShot;if(!q)return;
    setAudioFocus(false);setView('Animation');setTab('Scene Preview');
    void act('Assembling movement preview','/preview',{shotId:q.id,all:false},true);
  }
  function inspectShotComposition(){
    const q=chosenShot??scopedShots[0];if(!q)return;
    setAudioFocus(false);setView('Animation');setTab('Scene Preview');
    void act('Inspecting shot composition','/preview',{shotId:q.id,composition:true,all:false},true);
  }
  const scopeFrames=new Set(rows.map(r=>r.fingerprint));
  const refNeeds=(sheet?.referenceNeeds??[]).filter(r=>r.frames.some(key=>scopeFrames.has(key)));
  const missingReferences=(sheet?.missingReferences??[]).filter(r=>r.frames.some(key=>scopeFrames.has(key)));
  const referenceReadiness=(sheet?.referenceReadiness??[]).filter(r=>r.frames.some(key=>scopeFrames.has(key)));
  // Reference artwork is shared; the gallery covers the scene, not only its selected shot.
  const requiredSceneIds=new Set(sceneReferenceReadiness.flatMap(r=>r.id?[r.id]:[]));
  const referenceStage=view==='Visuals'&&tab==='References';
  const displayRefNeeds=referenceStage?(showAllReferences||!scene?(sheet?.referenceReadiness??[]):sceneReferenceReadiness).filter(r=>r.stage!=='approved'):[];
  const displayReferenceReadiness=referenceStage?(showAllReferences||!scene?(sheet?.referenceReadiness??[]):sceneReferenceReadiness):referenceReadiness;
  const galleryReferences=scene&&referenceStage&&!showAllReferences&&sheet?.referenceReadiness?sheet.references.filter(r=>requiredSceneIds.has(r.id)||!!r.face_of&&requiredSceneIds.has(r.face_of)||referenceFocus.includes(r.id)):(sheet?.references??[]);
  const referenceCounts=Object.fromEntries((['missing','outdated','review','failed','approved'] as const).map(stage=>[stage,displayReferenceReadiness.filter(r=>r.stage===stage).length]));
  // Scoped reference batches: Generate all missing covers every kind; the selector narrows the single action and More actions.
  // With nothing selected, the batch covers every project reference, the same list the cards show. Otherwise it covers what the selected shots require.
  // Shared identities are approved on their owner's card, so they are not batch items.
  const projectReferenceRows=(sheet?.references??[]).filter(r=>!r.identity_source).map(r=>({key:r.id,kind:r.kind,name:r.name,stage:r.referenceStatus??'missing'}));
  const sceneReferenceRows=(referenceStage?sceneReferenceReadiness:referenceReadiness).flatMap(r=>r.id?[{key:r.id,kind:r.kind,name:r.name,stage:r.stage}]:[]);
  const batchRows=[...new Map((scopeKind==='project'||referenceStage&&(showAllReferences||!scene)?projectReferenceRows:sceneReferenceRows).map(row=>[row.key,row])).values()];
  const allCounts=batchCounts(batchRows,'required'),scopedCounts=batchCounts(batchRows,refKind);
  const referenceKindLabel={required:'required',background:'environment',character:'character',object:'object'} as const;
  const referenceScopeName={required:'Required',background:'Environments',object:'Objects',character:'Characters'} as const;
  const outsideBatch=scopeKind==='project'||referenceStage&&(showAllReferences||!scene)?[]:referencesOutsideScope(sheet?.references??[],sceneReferenceRows,refKind);
  const refLabel={'review':'Needs approval','missing':'Needs an image','outdated':'Needs an updated image',failed:'Failed: retry or replace',approved:'Approved'};
  // Missing references start from the current selection with one click.
  function askBatch(mode:ReferenceBatchMode,scope:ReferenceScope=refKind){
    if(queueBusy)return;
    const batch=referenceBatch(batchRows,scope,mode);
    if(!batch.count){setError('');setStatus('No missing references in this selection. Existing drafts and approved references were kept.');return;}
    if(mode==='missing'){void generateReferenceBatch(batch.keys);return;}
    setRefBatch(batch);
  }
  async function generateReferenceBatch(requirementIds:string[]){
    if(operation.current||queueBusy)return;
    await runLifecycle({
      begin:()=>{operation.current=true;setWork('Generating references');setError('');setStatus('');},
      fail:setError,
      end:()=>{operation.current=false;setWork('');refresh();},
    },async()=>{
      const plan=await request<BatchPlan>('/projects/'+project.id+'/imagegen/plan',{scope:'selected',requirementIds});
      await request('/projects/'+project.id+'/imagegen/batch',{inspectionId:plan.inspectionId,confirm:true});
      setStatus('Reference generation started. Track progress in Jobs.');
      await reload();
    },'Could not start reference generation.');
  }
  // Confirmed batch: the same prompt inspection and generation path the reference cards use, so any project reference can run.
  function startBatch(batch:NonNullable<typeof refBatch>){
    const current=referenceBatch(batchRows,batch.scope,batch.mode);
    if(queueBusy||current.keys.length!==batch.keys.length||current.keys.some(k=>!batch.keys.includes(k))||current.keys.some(k=>pendingImages.has(k))){setRefBatch(null);setError('Reference batch changed or contains an active job. Review the current selection before confirming again.');return;}
    setRefBatch(null);
    setReferenceInspect(current.keys);
  }
  function showDraftCards(){
    setReferenceFocus(batchRows.filter(r=>r.stage==='review').map(r=>r.key));
    setView('Visuals');setTab('References');
  }
  const committedSlots=sheet?.assets.filter(row=>!row.lifecycle.needsGeneration||isGenerating(row)).length??0;
  const overBudget=sheet?.budget!=null&&readyMissing>0&&committedSlots+readyMissing>sheet.budget;
  const scopeHelp=!online?'Reconnect to WanderHub to generate artwork.':active?(active.imagegen?'Images are generating. New requests wait their turn in the queue.':'A local production job is running.'):overBudget?'This selection exceeds the saved image budget. Select a smaller scope or update the budget in Creative Studio.':
    !rows.length?'No images are required for this selection. Motion and audio sequences do not generate still artwork.':
    missing?missing+' missing '+(missing===1?'image':'images')+'. Already generated or approved artwork is kept.':
    unprepared||prepared?'No missing images. Prepare or review your existing artwork.':'All artwork in this selection is approved.';
  function resetScopeFeedback(){setAudioEditId('');setMotionEditId('');setTimelineSeek(undefined);setTimelinePosition(0);setPreview(null);setError('');setStatus('');setReferenceFocus([]);setShowAllReferences(false);setRefBatch(null);}

  // The estimate follows the Scene, Shot and Sequence filters: the server's time per image times what is still missing here.
  const perImage=sheet?.summary.missing?sheet.summary.estimatedSeconds/sheet.summary.missing:180;
  const measuredTime=sheet?.summary.measured===true;
  const artEstimate=(count:number)=>localImageEstimate(count,measuredTime?count*perImage:null);
  const hereMinutes=Math.ceil(readyMissing*perImage/60);
  const where=sequence?'this sequence':shot?'this shot':scene?'this scene':'the whole project';
  const timeText=readyMissing?`About ${hereMinutes} min for ${where}`:missing?`No images eligible to generate in ${where}`:rows.length?`Nothing left to generate in ${where}`:`No frames in ${where}`;
  const canGenerate=!referenceGate&&!queueBusy&&!!readyMissing&&!overBudget&&!refNeeds.length;
  function artworkHelp(kind:'opening'|'existing'|'missing',targets:Frame[]){
    if(!online)return 'Reconnect to WanderHub to generate artwork.';
    if(queueBusy||shotPending)return 'Wait for the current shot artwork job to finish.';
    if(referenceGate)return referenceGateReason;
    if(kind!=='opening'&&!allOpeningsApproved)return 'Approve the opening frame before generating subsequent keyframes.';
    if(!targets.length)return kind==='missing'?'All eligible keyframes already have artwork.':kind==='opening'?'Generate the opening frame first.':'Generate subsequent keyframes first.';
    if(targets.some(row=>waitingKeys.has(row.fingerprint)))return 'Approve the opening artwork for these states first.';
    if(sheet?.budget!=null&&committedSlots+targets.length>sheet.budget)return 'This selection exceeds the saved image budget.';
    return '';
  }
  function generateShotArtwork(kind:'opening'|'existing'|'missing',targets:Frame[],correction?:string){
    if(!selectedShot||artworkHelp(kind,targets))return;
    generate({shotId:selectedShot.id,sceneId:selectedShot.sceneId,shotArtwork:kind,targets:targets.map(row=>row.fingerprint),
      intent:kind==='missing'?'missing':'regenerate',...(correction?.trim()?{motionCorrection:correction.trim()}:{})},targets.length,kind!=='missing');
  }
  const plannedMovements=selectedShot?.motionIntents?.length?selectedShot.motionIntents:
    selectedShot?.sequences.filter(sequence=>sequence.fullFrame&&sequence.poses.length>1).map(sequence=>({
      id:sequence.id,type:sequence.poses.join(' ').toLowerCase().includes('walk')?'walk':'other',
      visible:sequence.poses.join(' → '),
    }))??[];
  // Offered for any shot with a character. They are ordinary instructions, compiled with the rest of the requirement.
  const faceIdeas=existingKeyframes.some(row=>row.visualContext?.identities?.some(x=>x.kind==='character'))?[
    ['detail','Draw the face clearly, with defined eyes, nose and mouth.'],
    ['identity','Match the face, hair and distinguishing features of the approved character.'],
    ['expression','Show the planned facial expression clearly.'],
    ['eyes','Draw both eyes evenly, looking the intended way.'],
    ['distortion','Correct facial proportions and remove distorted features.'],
  ].map(([key,text])=>({id:'face-'+key,movement:'Face',text:text!})):[];
  // Ordinary instructions for what is most often wrong between states. They leave the generation method unchanged.
  const actionIdeas=[
    ['visibility','Make the planned action clearly visible.'],
    ['posture','Correct the body posture to match this state.'],
    ['arm','Correct the arm and hand positions to match this state.'],
    ['placement','Place each character where this state says.'],
    ['object','Show the object interaction, with the object in its required state.'],
    ['distinct','Show a physically distinct pose from the preceding state.'],
    ['still','Keep subjects that should not move exactly where they are.'],
  ].map(([key,text])=>({id:'action-'+key,movement:'Action',text:text!}));
  const correctionIdeas=[...actionIdeas,...faceIdeas,...plannedMovements.flatMap(intent=>{
    const type=intent.type.toLowerCase();
    const suggestions=type.includes('walk')||type.includes('run')?[
      'Alternate the leading foot between adjacent states.',
      'Increase the stride and make weight transfer visible.',
      'Progress along the intended path at each timestamp.',
    ]:type.includes('turn')?['Rotate progressively toward the intended facing.','Keep the subject anchored as the facing changes.']:
      type.includes('reach')||type.includes('lift')||type.includes('interact')?['Show a clear starting, reaching and completed pose.','Keep the object in place as the hand approaches.']:
      ['Make adjacent poses visibly distinct.','Preserve identity and setting while showing the planned action.'];
    return suggestions.map(text=>({id:intent.id+':'+text,text,movement:intent.visible}));
  })];
  const correctionText=(picker:NonNullable<typeof keyframePicker>)=>[
    ...picker.suggestions.map(id=>correctionIdeas.find(item=>item.id===id)?.text).filter((text):text is string=>!!text),
    picker.custom.trim(),
  ].filter(Boolean).join(' ');
  // The server's assembled prompts for exactly this selection and instruction; anything changed since is not shown.
  const [correctionPreview,setCorrectionPreview]=useState<{key:string;error?:string;items?:{sequenceKey:string;name:string;positive:string}[]}>();
  const correctionKey=(picker:NonNullable<typeof keyframePicker>)=>JSON.stringify([picker.shotId,picker.targets,correctionText(picker)]);
  async function inspectCorrection(picker:NonNullable<typeof keyframePicker>){
    if(!selectedShot)return;
    const key=correctionKey(picker);setCorrectionPreview({key});
    try{
      const plan=await request<{items:{sequenceKey:string;name:string;recipe?:{dispatched:{positive:string}}}[]}>(base+'/inspect-generation',{shotId:selectedShot.id,sceneId:selectedShot.sceneId,shotArtwork:'existing',targets:picker.targets,intent:'regenerate',replace:true,fps,motionCorrection:correctionText(picker)});
      setCorrectionPreview({key,items:plan.items.map(item=>({sequenceKey:item.sequenceKey,name:item.name,positive:item.recipe?.dispatched.positive??''}))});
    }catch(e){setCorrectionPreview({key,error:(e as Error).message});}
  }
  const shotAction=(()=>{
    if(!selectedShot||!opening||!openingRow)return;
    const exact={fingerprint:openingRow.fingerprint,candidateId:openingCurrent?.id};
    const review=()=>{
      if(openingCurrent)keepVersion(openingRow,openingCurrent);
      focusFrame(openingRow.fingerprint);
    };
    if(entireShotVideo){
      if(displayAudio.some(cue=>!cue.hasAudio))return {label:'Prepare shot audio',help:'The active video covers every visual state. Prepare the planned audio before motion confirmation and shot approval.',disabled:busy,run:()=>openStep('Audio')};
      return {label:'Review Shot Motion',help:'Review the active entire-shot video and confirm motion and continuity before shot approval.',disabled:busy||!shotDecision?.fingerprint,run:()=>void act('Loading shot playback','/preview',{shotId:selectedShot.id,fps},true)};
    }
    if(openingPending)return {label:openingPending,help:'The opening frame will appear here when the image job saves it.',disabled:true,run:review};
    if(!openingCurrent&&!openingRow.lifecycle.hasArtwork)return {label:'Generate Opening Frame',help:'Generate the opening image first. Approve it to unlock the remaining keyframes.',
      disabled:!canGenerate,run:()=>askMissingArtwork(opening.use,1)};
    if(!openingApproved){
      if(!openingCurrent)return {label:'Review Opening Frame',help:'Review the saved opening artwork and its dependencies.',disabled:busy,run:review};
      if(!openingCurrent.prepared)return {label:'Prepare Opening Frame',help:'Prepare the saved opening image for approval.',disabled:queueBusy,run:()=>void act('Preparing opening frame','/prepare',exact)};
      if(openingCurrent.visualReview?.status==='accepted'||openingCurrent.visualReview?.override)
        return {label:'Approve Opening Frame',help:'Approve the prepared opening image to unlock the remaining keyframes.',disabled:busy,run:()=>approveArtwork(openingRow,openingCurrent)};
      return {label:'Review Opening Frame',help:'Review the prepared opening image before approving it.',disabled:busy,
        run:()=>openingCurrent.visualReviewBasis?setReviewOpening(openingCurrent.id):review()};
    }
    if(shotPending)return {label:'Generating keyframes…',help:'Finished images appear as they are saved.',disabled:true,run:review};
    if(draftedStates)return {label:`Review Keyframes (${draftedStates})`,help:'Prepare and approve the saved keyframes.',disabled:busy,run:()=>focusFrame(reviewStates[0]!.row.fingerprint)};
    if(eligibleMissing.length&&allOpeningsApproved)return {label:'Continue to Missing Artwork',help:'Generate the absent keyframes using the artwork controls below.',disabled:!!artworkHelp('missing',eligibleMissing),run:()=>document.getElementById('shot-generate-missing')?.focus()};
    if(!allOpeningsApproved)return {label:'Review Opening Artwork',help:'Approve each opening image to unlock its subsequent keyframes.',disabled:busy,run:()=>focusFrame(shotStates.find(({row})=>openingKeys.has(row.fingerprint)&&!row.lifecycle.approved)?.row.fingerprint??openingRow.fingerprint)};
    return {label:'Review Shot Motion',help:'Inspect native playback, then confirm motion and continuity.',disabled:busy||!shotDecision?.fingerprint,run:()=>void act('Loading shot playback','/preview',{shotId:selectedShot.id,fps},true)};
  })();
  const pictures:FrameShot[]=rows.flatMap(row=>{
    const shown=row.candidates.find(c=>isApprovedVersion(row,c))??row.candidates.find(currentCandidate)??row.candidates[0];
    const use=row.uses.find(u=>(!scene||u.sceneId===scene)&&(!shot||u.shotId===shot)&&(!sequence||u.sequenceId===sequence));
    if(!shown||!use)return [];
    const name=scopedShots.find(q=>q.id===use.shotId)?.sequences.find(s=>s.id===use.sequenceId)?.name??row.role;
    return [{key:row.fingerprint,src:media(shown.prepared?.asset_id??shown.id),originalSrc:media(shown.id),preparedSrc:shown.prepared?media(shown.prepared.asset_id):undefined,title:`${name} · frame ${use.frame+1}`,note:versionStatus(row,shown),alpha:row.alpha}];
  });
  async function act(name:string,path:string,params:unknown,previewMode=false){
    if(operation.current)return;
    const artworkRequest=!reviewOnly&&(path===''||path==='/production-assets')&&!(params as {referencesOnly?:boolean;reviewFirst?:boolean})?.referencesOnly&&!(params as {reviewFirst?:boolean})?.reviewFirst;
    if(artworkRequest&&referenceGate){setError(referenceGateReason);return;}
    const frameParams=params as Scope&{targets?:string[]};
    const affectedFrames=artworkRequest?rows.filter(row=>frameParams.targets?.includes(row.fingerprint)||!!frameParams.sequenceId&&row.uses.some(use=>use.sequenceId===frameParams.sequenceId&&use.frame===frameParams.frame)):[];
    const requestParams=artworkRequest?{...(params as Record<string,unknown>),requireSceneReferences:true}:params;
    const reportArtwork=path==='/prepare'||path==='/approve-frames'||path==='/approve-shots'||path.endsWith('/sequence-retry');
    // CR-SP-006: the same lifecycle as Creative Studio (runLifecycle). The request body below is unchanged.
    await runLifecycle({
      begin:()=>{operation.current=true;setFrameErrors(prior=>Object.fromEntries(Object.entries(prior).filter(([key])=>!affectedFrames.some(row=>row.fingerprint===key))));setError('');setStatus('');setWork(name);if(reportArtwork)setArtworkAction(name);if(previewMode)setPreview(null);},
      // A failed shot approval reloads the sheet, so the reviewed state is current when the user retries.
      fail:message=>{setError(message);setFrameErrors(prior=>({...prior,...Object.fromEntries(affectedFrames.map(row=>[row.fingerprint,message]))}));if(path==='/approve-shots'){setPreview(null);void reload().catch(()=>{});}},
      end:()=>{operation.current=false;setWork('');if(reportArtwork)setArtworkAction('');},
    },async()=>{
      if(previewMode)setPreview(await request<Preview>(base+path,params));
      else{
        const result=await request<{message?:string;referenceIds?:string[];id?:string;needsInspection?:boolean;requirementIds?:string[]}>(path.startsWith('/imagegen/')||path.startsWith('/jobs/')||path.startsWith('/projects/')?path:base+path,requestParams);
        if((path==='/prepare'||path.endsWith('/sequence-retry'))&&result.id)setPreparingJob({id:result.id,label:name});
        if(path!=='/confirm-shot-motion')setPreview(null);
        if(result.needsInspection&&result.requirementIds){setInspecting({requirementIds:result.requirementIds,params:params as Record<string,unknown>});return;}
        if(path==='/production-assets'){
          setReferenceFocus(result.referenceIds??[]);
          if(result.referenceIds?.length)setTab('References');
          else if(!(params as {referencesOnly?:boolean}).referencesOnly)setTab('Scene Assets');
        }
        refresh();await reload();
        setStatus(result.message??(result.id&&path==='/production-assets'?'Artwork generation queued for this selection. Track it in Jobs.':name+' submitted. See Jobs for any background work.'));
      }
    },'The sequence action did not finish.');
  }
  async function cancelProductionJob(id:string){
    if(operation.current)return;
    await runLifecycle({begin:()=>{operation.current=true;setWork('Cancelling production job');setError('');},fail:setError,end:()=>{operation.current=false;setWork('');refresh();}},async()=>{await request('/jobs/'+id+'/cancel',{});setStatus('Cancellation requested. See Jobs for the current state.');},'Could not cancel the production job.');
  }
  function generate(params:Scope&Record<string,unknown>,n:number,replace=false,after?:()=>void){
    const target=rows.find(row=>row.uses.some(use=>use.sequenceId===params.sequenceId&&use.frame===params.frame&&use.actionId===params.actionId&&use.actionFrame===params.actionFrame));
    if(referenceGate||target&&waitingKeys.has(target.fingerprint))return;
    const start=()=>{if(referenceGate)return;
      // Only the choices for frames in this project's plan are sent.
      const known=new Set(sheet?.assets.map(a=>a.fingerprint));
      const models=Object.fromEntries(Object.entries(frameModels).filter(([key])=>known.has(key)));
      void act('Generating sequence visuals','',{...params,...(model?{model}:{}),models,replace,confirm:replace||n>3||!!params.inspectionReceipt});
    };
    const own=rows.filter(a=>frameModels[a.fingerprint]).length;
    const one=replace&&n===1;
    setAsking({title:one?'Generate a new version of this frame?':`${replace?'Regenerate':'Generate'} ${n} ${n===1?'image':'images'}?`,confirm:'Confirm generation',run:()=>{start();after?.();},
      lines:[`${n} ${n===1?'image':'images'} for ${where}. Existing drafts and approved artwork are kept.`,artEstimate(n),
        ...(Array.isArray(params.targets)?['Regenerating: '+shotVisuals.filter((state,i)=>(params.targets as string[]).includes(shotStates[i]!.row.fingerprint)).map(state=>state.title).join(', ')+'.']:[]),
        `${n} new ${n===1?'candidate':'candidates'}. Nothing else is remade, and approved artwork stays in use until you approve a replacement.`,
        `Image model: ${typeof params.checkpoint==='string'?params.checkpoint:model?modelLabel(model):'automatic by picture type'}${own?'; frame overrides are applied where set':''}.`,
        localImageUsage,localImageWork]});
  }
  function approveArtwork(row:Frame,c:Candidate){
    const run=()=>void act('Approving scene asset','/approve-frames',{fingerprint:row.fingerprint,candidateId:c.id});
    if(row.binding?.original_id===c.id||!row.binding&&row.uses.length===1)run();
    else setAsking({title:'Approve this artwork version?',confirm:'Approve artwork',run,lines:[
      row.binding?'This version replaces the artwork currently in use. The previous version stays saved.':'This version becomes the approved artwork.',
      ...(row.uses.length>1?['This artwork is shared. Approval applies to all linked uses.']:[]),
      'Affected shot approvals and previews may need to be reviewed again.',
    ]});
  }
  function askMissingArtwork(params:Scope=scope,count=readyMissing){
    if(!canGenerate)return;
            const models=Object.fromEntries(rows.flatMap(a=>frameModels[a.fingerprint]?[[a.fingerprint,frameModels[a.fingerprint]]]:[]));
            const run=()=>void act('Checking references and starting artwork','/production-assets',{...params,...(model?{model}:{}),...(Object.keys(models).length?{models}:{}),confirm:true});
            setAsking({title:'Generate missing artwork for '+scopeTitle+'?',confirm:'Confirm generation',run,
              lines:[`${count} missing artwork ${count===1?'image':'images'} can generate now. Existing drafts and approved artwork are kept.`,...(deferred?[`${deferred} dependent states wait for opening-frame approval.`]:[]),
                `${reused} reused assets; ${satisfied} states already have artwork.`,
                artEstimate(count),`Image model: ${model?modelLabel(model):'automatic by picture type'}; frame overrides are applied where set.`,
                localImageUsage,localImageWork]});
  }
  // Five execution workspaces. Creative planning is available through a scoped return link.
  const workspaceSteps=[{id:'References',label:'Reference Artwork',Icon:BookOpen},{id:'Artwork',label:'Artwork & Keyframes',Icon:Images},{id:'Animation',label:'Motion & Animation',Icon:Clapperboard},{id:'Audio',label:'Audio & Effects',Icon:Music},{id:'Scene Preview',label:'Scene Preview & Approval',Icon:Film}] as const;
  const stepPressed=(id:string)=>id==='Audio'?workspace==='Animation'&&audioFocus:id==='Animation'?workspace==='Animation'&&!audioFocus:workspace===id;
  function openStep(id:string){
    if(id!=='References'&&referenceGate)return;
    // Keep scene and shot selection, but clear filters belonging to a different production workspace.
    if(id!==activeWorkspace){setAudioEditId('');setMotionEditId('');setTimelineSeek(undefined);setTimelinePosition(0);setSequence('');setActionId('');setActionFrame('');setSelectedCandidates({});setRefBatch(null);setError('');setStatus('');}
    if(id==='Audio'){setAudioFocus(true);show('Animation');return;}
    setAudioFocus(false);show(id);
  }
  function show(which:string){
    if(which!=='References'&&referenceGate)return;
    const destination:Record<string,[string,string]>={References:['Visuals','References'],Artwork:['Visuals','Scene Assets'],Animation:['Animation','Generate Motion'],'Scene Preview':['Animation','Scene Preview']};
    const [nextView,nextTab]=destination[which]??['Visuals','Scene Assets'];
    setView(nextView);setTab(nextTab);setViewing('');setPreview(null);
  }
  const workspace=view==='Visuals'?(tab==='References'?'References':'Artwork'):(tab==='Scene Preview'||tab==='Review & Approval'?'Scene Preview':'Animation');
  const activeWorkspace=workspace==='Animation'&&audioFocus?'Audio':workspace;
  const activeStep=workspaceSteps.findIndex(s=>s.id===activeWorkspace);
  useEffect(()=>{const nav=productionRoot.current?.querySelector<HTMLElement>('.seq-views.is-steps');const button=nav?.querySelector<HTMLElement>('[aria-pressed="true"]');if(!nav||!button||nav.scrollWidth<=nav.clientWidth)return;const n=nav.getBoundingClientRect(),b=button.getBoundingClientRect();if(b.left<n.left)nav.scrollLeft+=b.left-n.left;else if(b.right>n.right)nav.scrollLeft+=b.right-n.right;},[activeWorkspace,sheet!==null]);
  const previewSelection={all:!(scene||shot),sceneId:scene||undefined,shotId:shot||undefined,fps};
  const makePreview=()=>void act('Assembling preview','/preview',{...previewSelection,composition:reviewOnly,...(reviewOnly?{titles:readTitles(project.id)}:{})},true);
  const actions=view==='Visuals'?[]:['Generate Motion','Review & Approval','Scene Assets'];
  const scopeReady=sheet?.approvals.shots.filter(q=>scopedShots.some(s=>s.id===q.id))??[];
  const selectedSceneVersion=scene?sheet?.sceneVersions?.find(v=>v.sceneId===scene):undefined;
  const canRecordSceneVersion=!!scene&&!shot&&!!scopeReady.length&&scopeReady.every(q=>q.ready&&q.scenePlanApproved)&&!selectedSceneVersion?.current;
  const blockedApproval=busy||scopeReady.some(q=>!q.approved&&q.motionBasis&&!q.motionReviewed)||!preview?.reviewVersions||!!preview.actionWarnings?.length||(!scopeReady.some(q=>q.ready&&!q.approved)&&!canRecordSceneVersion)||scopeReady.some(q=>!q.approved&&!q.scenePlanApproved)||!!(scene||shot)&&scopeReady.some(q=>!q.ready);
  const approveSelection=()=>void act('Approving shot versions','/approve-shots',{sceneId:scene||undefined,shotId:shot||undefined,fps,expectedVersions:preview?.reviewVersions??undefined});
  const withImage=rows.filter(a=>a.lifecycle.hasArtwork).length;


  const readyShots=scopeReady.filter(q=>q.approved).length;
  const missingAudio=displayAudio.filter(a=>!a.hasAudio).length;
  const sceneRefs=scene?sceneReferenceReadiness:(sheet?.referenceReadiness??[]);
  const stageSummary:Record<string,string>={References:sceneRefs.length?sceneRefs.filter(r=>r.stage==='approved').length+'/'+sceneRefs.length+' approved':'Inspect requirements',Artwork:approvedStates+' approved'+(coveredStates?' · '+coveredStates+' covered by video':' of '+requiredStates+' keyframes'),Animation:activeWorkspace==='Animation'&&preview?'Preview prepared':'Inspect motion',Audio:(displayAudio.length-missingAudio)+'/'+displayAudio.length+' cues ready','Scene Preview':readyShots+'/'+scopeReady.length+' shots approved'};
  const reviewExistingArtwork=()=>{if(referenceGate)return;setAssetModel('');setAssetStatus(unprepared?'prepare':'review');setViewing('');setView('Visuals');setTab('Scene Assets');};
  const primaryAction=activeWorkspace==='References'?(allCounts.missing?{label:`Generate Missing References (${allCounts.missing})`,disabled:queueBusy,run:()=>askBatch('missing','required')}:allCounts.drafts?{label:`Review References (${allCounts.drafts})`,disabled:!!work,run:showDraftCards}:allCounts.outdated?{label:`Update Outdated References (${allCounts.outdated})`,disabled:queueBusy,run:()=>askBatch('outdated','required')}:{label:'Continue to Artwork',disabled:!!work||referenceGate,run:()=>openStep('Artwork')}):activeWorkspace==='Artwork'?(refNeeds.length?{label:`Resolve Required References (${refNeeds.length})`,disabled:!!work,run:()=>openStep('References')}:overBudget?{label:'Image Budget Exceeded',disabled:true,run:()=>{}}:missing&&!readyMissing&&(unprepared||prepared)?{label:'Review Opening Artwork',disabled:!!work,run:reviewExistingArtwork}:missing?{label:readyMissing?`Generate Missing ${shot?'Keyframes':'Artwork'} (${readyMissing})`:'Approve Opening Artwork First',disabled:!canGenerate,run:()=>askMissingArtwork()}:unprepared||prepared?{label:'Review Artwork',disabled:!!work,run:reviewExistingArtwork}:{label:'Continue to Motion',disabled:!!work||!scopedShots.length||approved<rows.length,run:()=>openStep('Animation')}):activeWorkspace==='Animation'?{label:'Prepare Motion Preview',disabled:busy||!scopedShots.length,run:makePreview}:activeWorkspace==='Audio'?(missingAudio?{label:`Prepare Audio (${missingAudio})`,disabled:busy,run:()=>void act('Preparing timed audio','/audio',scope)}:{label:'Continue to Preview',disabled:!!work||!scopedShots.length,run:()=>openStep('Scene Preview')}):preview?.reviewVersions?{label:shot?'Approve Shot':scene?'Approve Scene':'Approve Ready Shots',disabled:blockedApproval,run:approveSelection}:{label:'Prepare Scene Preview',disabled:busy||!scopedShots.length,run:makePreview};
  const referenceTotal=displayReferenceReadiness.length;
  const referenceStats=sheet&&!reviewOnly&&referenceStage?<div className={'seq-stats is-references'+(statsSlot?' panel compact':'')} role="group" aria-label="Reference progress">
      {([[ImageIcon,'missing references',referenceCounts.missing??0,referenceCounts.missing?'warn':'good'],[RefreshCw,'outdated references',referenceCounts.outdated??0,referenceCounts.outdated?'warn':''],[Clock3,'needs approval',referenceCounts.review??0,referenceCounts.review?'warn':''],[CircleAlert,'failed references',referenceCounts.failed??0,referenceCounts.failed?'warn':''],[CircleCheck,'approved references',referenceCounts.approved??0,referenceTotal&&referenceCounts.approved===referenceTotal?'good':'']] as const).map(([Icon,label,value,tone])=>
        <div key={label} className={'seq-stat '+tone}><Icon size={18}/><strong>{value}</strong><small>{label}</small></div>)}
      <div className="seq-meter" role="progressbar" aria-label="References approved" aria-valuemin={0} aria-valuemax={referenceTotal} aria-valuenow={referenceCounts.approved??0}><span style={{width:referenceTotal?`${100*(referenceCounts.approved??0)/referenceTotal}%`:'0%'}}/></div></div>:null;
  const stats=sheet&&!reviewOnly&&!referenceStage?<div className={'seq-stats'+(statsSlot?' panel compact':'')} aria-label="Progress in this selection">
      {([[Images,'planned keyframes',requiredStates,''],[Wand2,'still to generate',missing,missing?'warn':'good'],[CircleCheck,'keyframes approved / covered',`${approvedStates} approved${coveredStates?' · '+coveredStates+' covered':' of '+requiredStates}`,requiredStates&&approvedStates+coveredStates===requiredStates?'good':''],[Clapperboard,'shots approved',`${readyShots} of ${scopeReady.length}`,scopeReady.length&&readyShots===scopeReady.length?'good':'']] as const).map(([Icon,label,value,tone])=>
        <div key={label} className={'seq-stat '+tone}><Icon size={18}/><strong>{value}</strong><small>{label}</small></div>)}
      <div className="seq-meter" role="progressbar" aria-label="Frames with an image" aria-valuemin={0} aria-valuemax={rows.length} aria-valuenow={withImage}><span style={{width:rows.length?`${100*withImage/rows.length}%`:'0%'}}/></div></div>:null;
  const selectionControls=sheet&&<div className={reviewOnly?'direction-grid':'seq-filters sequence-scope-filters'} aria-label="Production selection">
        {reviewOnly&&<>
        <label>Scene<select aria-label="Scene" disabled={!!work} value={scene} onChange={e=>{setScene(e.target.value);setShot('');setSequence('');setActionId('');setActionFrame('');setSelectedCandidates({});resetScopeFeedback();}}>
          <option value="">All scenes</option>{[...new Map([...sheet.shots.map(q=>[q.sceneId,q.sceneTitle] as const),...(planning?.scenes??[]).filter(q=>!!q.id).map(q=>[q.id,q.title] as const)])].map(([id,title])=><option key={id} value={id}>{title}</option>)}
        </select></label>
        <label>Shot<select aria-label="Shot" disabled={!!work} value={shot} onChange={e=>{setShot(e.target.value);setSequence('');setActionId('');setActionFrame('');setSelectedCandidates({});resetScopeFeedback();}}><option value="">All shots</option>
          {sheet.shots.filter(q=>!scene||q.sceneId===scene).map(q=><option key={q.id} value={q.id}>{q.title} ({q.seconds}s)</option>)}</select></label>
        </>}
        {!reviewOnly&&<label>Sequence<select aria-label="Sequence" disabled={!!work} value={sequence} onChange={e=>{setSequence(e.target.value);setActionId('');setActionFrame('');setSelectedCandidates({});resetScopeFeedback();}}><option value="">All sequences</option>
          {scopedShots.flatMap(q=>q.sequences).map(s=><option key={s.id} value={s.id}>{s.name.trim().toLowerCase()===s.kind?s.name:`${s.name} · ${s.kind}`}</option>)}</select></label>}
        {!reviewOnly&&!!sequence&&<label>Action<select aria-label="Action" disabled={!!work} value={actionId} onChange={e=>{setActionId(e.target.value);setActionFrame('');setSelectedCandidates({});setViewing('');setContactSheet(false);}}>
          <option value="">All actions</option>{(scopedShots.flatMap(q=>q.sequences).find(s=>s.id===sequence)?.actions??[]).map(a=><option key={a.id} value={a.id}>{a.name} · {a.channel}</option>)}</select></label>}
        {!reviewOnly&&!!actionId&&<label>Action frame<select aria-label="Action frame" disabled={!!work} value={actionFrame} onChange={e=>{setActionFrame(e.target.value===''?'':Number(e.target.value));setSelectedCandidates({});}}>
          <option value="">All states</option>{[...new Set(rows.flatMap(row=>row.uses.filter(u=>u.actionId===actionId).map(u=>u.actionFrame)).filter((x):x is number=>typeof x==='number'))].sort((a,b)=>a-b).map(i=><option key={i} value={i}>State {i+1}</option>)}</select></label>}
        {!reviewOnly&&(isSceneAssets?<label>Image model<select aria-label="Image model" value={assetModel} disabled={!!work} onChange={e=>{setAssetModel(e.target.value);setViewing('');}}>
          <option value="">All image models</option>{assetModels.map(id=><option key={id} value={id}>{modelLabel(id)}</option>)}</select></label>:
          <label>Image model<select aria-label="Image model" value={model} disabled={!!work} onChange={e=>setModel(e.target.value as typeof model)}>
            <option value="">Automatic (by picture type)</option><option value="sdxl">Stable Diffusion XL</option><option value="animagine">Animagine XL</option></select></label>)}
      </div>;
  // The prompt check for one shot picture, filled with a review's suggestion. Nothing generates until Generate is pressed there.
  const suggestionInspector=(use:object,suggestion:{positive:string;negative?:string},done:()=>void)=>sheet&&<ImagePromptInspector base={base} scope={use as Parameters<typeof generate>[0]} initial={suggestion} references={sheet.references} busy={queueBusy||rows.some(row=>frameGenerationLocks.has(row.fingerprint)&&row.uses.some(u=>u.sequenceId===(use as Use).sequenceId&&u.frame===(use as Use).frame))}
    assets={assets.filter(a=>!!a.scene_id&&sceneIds.has(a.scene_id)&&['image/png','image/jpeg','image/webp'].includes(a.mime))}
    onGenerate={options=>generate({...use,...options} as Parameters<typeof generate>[0],1,true,done)}/>;
  // Scene Production: scene navigator on the left, the workspace on the right. Composition review keeps its single column.
  return <div ref={productionRoot} className={reviewOnly?undefined:'scene-production scene-production-v2'} data-workspace={reviewOnly?undefined:activeWorkspace}>
    {promptDialog&&<ExternalPromptWorkspace contentKey={promptDialog.contentKey} promptTypes={promptDialog.promptTypes} promptType={promptDialog.promptType} onPromptTypeChange={promptDialog.onPromptTypeChange} title={promptDialog.label} kind={promptDialog.kind} profile={promptDialog.profile} positive={promptDialog.positive} negative={promptDialog.negative} seconds={promptDialog.seconds} warnings={promptDialog.warnings} attachments={promptDialog.references} reload={promptDialog.reloadProfile} loadOnOpen={promptDialog.loadOnOpen} onClose={()=>setPromptDialog(null)} media={media}/>}
    {!reviewOnly&&sheet&&(sheet.shots.length>0||(planning?.scenes.length??0)>0)&&<SceneNavigator shots={sheet.shots.map(q=>({...q,approved:!!(sheet.approvals?.shots??[]).find(a=>a.id===q.id)?.approved}))} scenes={planning?.scenes} composed={!!sheet.approvals?.compose} scene={scene} shot={shot} disabled={!!work}
      onScene={id=>{setScene(id);setShot('');setSequence('');setActionId('');setActionFrame('');setSelectedCandidates({});resetScopeFeedback();}}
      onShot={id=>{setShot(id);setSequence('');setActionId('');setActionFrame('');setSelectedCandidates({});resetScopeFeedback();}}/>}
  <section className="panel form seq sequence-production-panel" aria-label={reviewOnly?'Automatic composition':'Automatic sequence production'}>
    <header className="seq-head"><span className="shots-head-icon" aria-hidden="true">{reviewOnly?<Clapperboard size={20}/>:<Film size={20}/>}</span>
      <div><h2>{reviewOnly?'Automatic composition':'Scene Production'}</h2><p className="muted">{reviewOnly?'All approved shots are placed in Creative Studio order with their planned motion and sound.':'Make the frames your shots need, then animate them. Everything runs on this computer.'}</p></div>
      <label>Output frame rate<select aria-label="Output frame rate" value={fps} disabled={!!work} onChange={e=>void act('Revalidating action visibility','/output-rate',{fps:Number(e.target.value)})}><option value={24}>24 fps</option><option value={30}>30 fps</option></select></label>
    </header>
    {statsSlot?createPortal(referenceStats??stats,statsSlot):referenceStats??stats}
    {!reviewOnly&&sheet&&actionSlot&&createPortal(<>{!(activeWorkspace==='Artwork'&&shotAction)&&<button type="button" className="primary v2-primary-action" disabled={primaryAction.disabled} onClick={primaryAction.run}>{primaryAction.label}</button>}{error&&<button type="button" className="v2-feedback-link" aria-label="See production error" title="See production error" onClick={()=>productionRoot.current?.querySelector('[data-production-error]')?.scrollIntoView({block:'center',behavior:'auto'})}><CircleAlert size={16} aria-hidden="true"/><span>See production error</span></button>}</>,actionSlot)}
    {!reviewOnly&&<>
      <div className="seq-tabs">
        <div className="seq-views is-steps" aria-label="Production workspaces">{workspaceSteps.map(({id,label,Icon})=>
          <button type="button" key={id} aria-label={label} title={id!=='References'&&referenceGate?referenceGateReason:label} aria-pressed={stepPressed(id)} disabled={!!work||id!=='References'&&referenceGate} onClick={()=>openStep(id)}><span className="asset-group-icon"><Icon size={17}/></span><span><strong>{label}</strong>{sheet&&<small>{stageSummary[id]}</small>}</span></button>)}</div>
      {sheet&&workspace!=='References'&&(view==='Visuals'?null:<details className="sequence-more-tools"><summary>Advanced animation tools</summary><nav className="sequence-sections" aria-label="Workspace sections">{actions.map(name=><button type="button" key={name} aria-pressed={tab===name} disabled={!!work} onClick={()=>{setAudioFocus(false);setTab(name);setViewing('');setPreview(null);}}>{name}</button>)}</nav></details>)}
      </div>
    </>}
    {!sheet&&!error&&<Progress label="Reading approved sequence plan"/>}
    {sheet&&<>
      {reviewOnly&&planning&&<SceneLibrary scenes={planning.scenes}/>}
      {reviewOnly&&<MusicPanel projectId={project.id} online={online}/>}
      {reviewOnly&&sheet.approvals.visuals&&<SequenceComposition base={base} fps={fps} disabled={busy} onDirty={setTimelineDirty} onSaved={()=>{setPreview(null);void reload().catch(e=>setError(e.message));refresh();}}/>}
      {!reviewOnly&&planning&&onPlanShots&&<section className="sequence-scope-card" aria-label="Creative plan context">
        <div className="line"><div><strong>{planning.scenes.find(s=>s.id===scene)?.title??'Creative plan'}</strong><p className="muted" role="status">{scene?(planning.scenes.find(s=>s.id===scene)?.approved?'Shot plan approved':planning.scenes.find(s=>s.id===scene)?.planned?(planning.approvable?'Shot plan awaits approval in Creative Studio':'Shot plan available'):'Plan this scene in Creative Studio'):'Select a scene to view its shot plan status.'}</p></div><button type="button" disabled={!!work||!online} onClick={()=>{const index=planning.scenes.findIndex(s=>s.id===scene);onPlanShots(index>=0?index:undefined);}}> {scene?'Edit Shot Plan':'Open Scene & Shot Planning'} </button></div>
      </section>}
      {reviewOnly&&selectionControls}

      {!reviewOnly&&view==='Visuals'&&<section className="sequence-scope-card reference-selection-card" aria-label={referenceStage?'Generate references for selection':'Generate artwork for selection'}>
        <header className="selection-head">
          {shotAction&&selectedShot&&openingRow?<><div>
            <p className="reference-selection-scope">Shot Selection · Shot {sheet.shots.filter(q=>q.sceneId===selectedShot.sceneId).indexOf(selectedShot)+1} · {selectedShot.sceneTitle}</p>
            <h3>{selectedShot.title}</h3>
            <small>{selectedShot.seconds}s · {selectedShot.motionIntents?.length??0} {(selectedShot.motionIntents?.length??0)===1?'movement':'movements'} · {shotStates.length} visual {shotStates.length===1?'state':'states'}</small>
          </div><span className={'vi-pill '+(openingApproved?'approved':'locked')}>{entireShotVideo?'Entire-shot video · Active':'Opening frame · '+(openingPending??(openingApproved?'Approved':openingRow.lifecycle.approved?'Needs review':artworkStatusText(openingRow.lifecycle)))}</span></>:<div><p className="reference-selection-scope">{referenceStage?'REFERENCE ARTWORK':scopeKind.toUpperCase()+' SELECTION'}</p><h3>{referenceStage?(scene?planning?.scenes.find(s=>s.id===scene)?.title??scopedShots[0]?.sceneTitle??'Selected scene':'All scenes'):scopeTitle}</h3></div>}
          {!referenceStage&&!shotAction&&missing>0&&<small className="selection-time"><Clock3 size={14} aria-hidden="true"/>{timeText} ({sheet.summary.estimate})</small>}
        </header>
        <div className="selection-layout">
        {referenceStage&&<div className="selection-column selection-references" aria-label="References">
          {!!displayRefNeeds.length&&<details className="reference-attention-list" open={displayRefNeeds.length<=3}><summary className="reference-attention" role="status"><CircleAlert size={16}/><strong>{displayRefNeeds.length} {displayRefNeeds.length===1?'reference requires':'references require'} attention{!showAllReferences&&scene&&scene!=='auto'?projectReferenceNote:''}</strong></summary>
          <ul className="sequence-reference-blockers" aria-label="Required references">
            {displayRefNeeds.map(r=><li key={r.key}><button type="button" disabled={busy} className="reference-review-link" onClick={()=>{
              if(r.id){setReferenceFocus([r.id]);setTab('References');setError('');setStatus('');}
              else void act('Refreshing reference requirements','/projects/'+project.id+'/asset-list/sync',{});
            }}><span className="reference-review-identity"><strong>{r.name}</strong><small>{r.kind==='background'?'Environment':r.kind==='character'?'Character':'Object'}</small></span>
              <span className={'reference-state reference-state-'+r.stage}>{r.stage==='review'?'Needs approval':r.stage==='outdated'?'Outdated':r.stage==='failed'?'Failed':'Missing'}</span></button></li>)}
          </ul></details>}
          {!!displayRefNeeds.length&&<button type="button" disabled={busy} onClick={()=>{setReferenceFocus(displayRefNeeds.flatMap(r=>r.id?[r.id]:[]));if(displayRefNeeds.some(r=>!r.id))void act('Refreshing reference requirements','/projects/'+project.id+'/asset-list/sync',{});}}>Review required references</button>}
          {!!refNeeds.length&&overBudget&&<small>{scopeHelp}</small>}
        <div className="selection-step reference-selection-actions" role="group" aria-label="Reference tools">
          <h4>References</h4>
          {referenceGate&&<p role="status" className="reference-gate-message"><CircleAlert size={16} aria-hidden="true"/> {referenceGateReason}</p>}
          <p className="muted">Batch covers {referenceStage?(showAllReferences||!scene?'all project references':planning?.scenes.find(s=>s.id===scene)?.title??'the selected scene'):scopeTitle}.</p>
          <p className="reference-counts">All references: {allCounts.missing} missing · {allCounts.drafts} to review · {allCounts.outdated} outdated · {allCounts.approved} approved</p>
          {!allCounts.missing&&<p role="status">No missing references.{allCounts.drafts>0?` Approve the ${allCounts.drafts} ${allCounts.drafts===1?'draft':'drafts'} next.`:''}</p>}
          {!allCounts.missing&&!!allCounts.drafts&&<button type="button" onClick={showDraftCards}>Review drafts ({allCounts.drafts})</button>}
          <div className="reference-scope" role="group" aria-label="Reference scope">
            {(['required','background','object','character'] as const).map(kind=>{const c=batchCounts(batchRows,kind);return <button key={kind} type="button" className="reference-scope-option" aria-pressed={refKind===kind} disabled={queueBusy} onClick={()=>{setRefKind(kind);setRefBatch(null);}}><strong>{referenceScopeName[kind]}</strong><small>{c.missing} missing · {c.drafts} to review · {c.all} total</small></button>;})}
          </div>
          <div className="reference-generation-actions">
          <button type="button" className="primary" disabled={queueBusy||!scopedCounts.missing} onClick={()=>askBatch('missing')}>{scopedCounts.missing?`Generate ${scopedCounts.missing} missing ${referenceKindLabel[refKind]} ${scopedCounts.missing===1?'reference':'references'}`:`Generate missing ${referenceKindLabel[refKind]} references (none missing)`}</button>
            <button type="button" className="primary" disabled={queueBusy||!scopedCounts.all} onClick={()=>askBatch('regenerate')}>Regenerate all {referenceKindLabel[refKind]} references ({scopedCounts.all})</button>
          </div>
          {!!outsideBatch.length&&<details><summary>{outsideBatch.length} reference{outsideBatch.length===1?'':'s'} outside this batch</summary><p className="muted">{outsideBatch.map(r=>r.name).join(', ')}.</p></details>}
          {refBatch&&<section className="form reference-batch-confirm" role="region" aria-label="Confirm reference batch">
            <h4>{refBatch.mode==='regenerate'?'Regenerate':refBatch.mode==='outdated'?'Update outdated':'Generate missing'} {referenceKindLabel[refBatch.scope]} references?</h4>
            <ul>{refBatch.names.map(name=><li key={name}>{name}</li>)}</ul>
            <p>{refBatch.count} {refBatch.count===1?'image':'images'}. {localImageEstimate(refBatch.count,measuredTime?refBatch.count*perImage:null)} No LLM tokens: this uses your local image generator only.</p>
            <div className="inline">
              <button type="button" className="primary" disabled={queueBusy} onClick={()=>startBatch(refBatch)}>Start {refBatch.count} {refBatch.count===1?'reference image':'reference images'}</button>
              <button type="button" onClick={()=>setRefBatch(null)}>Cancel</button>
            </div>
          </section>}
          <details className="reference-more-actions">
            <summary>More actions</summary>
            <button type="button" disabled={queueBusy||!scopedCounts.outdated} onClick={()=>askBatch('outdated')}>Update outdated references ({scopedCounts.outdated})</button>
          </details>
        </div>
        </div>}
        {!referenceStage&&<div className="selection-column selection-artwork-column" aria-label="Artwork">
          {scopedShots.some(q=>sheet.recoveredShots?.includes(q.id))&&<small>Older shot directions didn’t include image layers. WanderHub derived still artwork from the approved plan. The original plan is unchanged.</small>}
        {shotAction&&openingRow&&selectedShot?<div className="shot-artwork-body" key={selectedShot.id}>
          <div className="shot-preview-column">
            {currentPlayback?.loading&&<Progress label="Loading shot preview"/>}
            {currentPlayback?.error&&<div role="alert"><p className="error">{currentPlayback.error}</p><button type="button" onClick={()=>setShotPlaybackRetry(n=>n+1)}>Retry shot preview</button></div>}
            <SequencePlayer data={nativeShot??stillPreview} format={project.format} states={shotVisuals} seek={shotSeek?.shotId===selectedShot.id?shotSeek:undefined}/>
            <p className="muted">{nativeShot?nativeMotionLabel+' · Uses the same frame timing and rendering as export. Keyframe changes can be held poses or blends.':`Still-frame preview · ${shotVisuals.filter(state=>state.src).length}/${shotVisuals.length} states available. Draft artwork may appear; missing states are shown at their planned positions.`}</p>
            {!!nativeShot?.missingAudio?.length&&<p role="status" className="muted">Visual preview only · Audio pending: {nativeShot.missingAudio.map(cue=>cue.title).join(', ')}. Prepare audio before shot approval or export.</p>}
            {!nativeVisual?.sourceVideo&&!nativeVisual?.sourceIntervals?.length&&<small className="muted">To use an approved video here, activate it in Video versions.</small>}
          </div>
          <div className="shot-keyframes">
            <h4>{entireShotVideo?'Video coverage':'Keyframes'}</h4>
            <label className="shot-artwork-progress">{entireShotVideo?`Entire-shot video active · ${shotCoveredStates}/${shotStates.length} states covered`:`${approvedStates}/${shotStates.length} images approved${shotCoveredStates?' · '+shotCoveredStates+' covered by video':''}`}
              <progress max={shotStates.length} value={approvedStates+shotCoveredStates}/></label>
            {!entireShotVideo&&<p>{shotStates.filter(({row})=>!row.covered&&row.lifecycle.hasArtwork).length} generated · {shotStates.filter(({row})=>!row.covered&&!row.lifecycle.hasArtwork).length} missing</p>}
            <ol aria-label="Visual states">{shotVisuals.map(state=><li key={state.key}>
              <button type="button" className="shot-state-link" onClick={()=>setShotSeek(value=>({shotId:selectedShot.id,at:state.seek,serial:(value?.serial??0)+1}))}>
                {state.src?<img src={state.src} alt=""/>:<ImageIcon size={20} aria-hidden="true"/>}
                <span><strong>{state.title}</strong><small>{state.at}s</small>{state.src&&<StyleLine compact meta={state.meta} selected={sheet?.renderingStyle}/>}</span>
                <span className={'vi-pill '+(state.approved||state.status==='Covered by active video'?'approved':'locked')}>{state.status}</span>
              </button>
            </li>)}</ol>
            <div className="selection-step selection-artwork" role="group" aria-label="Artwork actions">
              <h4>Artwork Actions</h4>
              <p id="sequence-generation-help">{shotAction.help}</p>
              <button type="button" className="primary" aria-describedby="sequence-generation-help" disabled={shotAction.disabled} onClick={shotAction.run}>{shotAction.label}</button>
              <ShotExternalButtons ids={{copy:'shot-copy-prompt',upload:'shot-upload-images'}} copy={()=>setShotPromptOpen(true)} upload={()=>setBatchUploadOpen(true)} copyDisabled={!shotPromptStates.length} uploadDisabled={busy||!shotFrames.length}/>
              {!entireShotVideo&&<div className="shot-secondary-actions">
                {([
                  {kind:'missing',id:'shot-generate-missing',label:`Generate Missing Keyframes (${eligibleMissing.length})`,targets:eligibleMissing,run:()=>generateShotArtwork('missing',eligibleMissing)},
                  {kind:'existing',id:'shot-regenerate-keyframes',label:`Regenerate Keyframes (${existingKeyframes.length})`,targets:existingKeyframes.slice(0,1),run:()=>setKeyframePicker({shotId:selectedShot.id,targets:[],suggestions:[],custom:''})},
                  {kind:'opening',id:'shot-regenerate-opening',label:'Regenerate Opening Frame',targets:openingRow.lifecycle.hasArtwork?[openingRow]:[],run:()=>generateShotArtwork('opening',[openingRow])},
                ] as const).map(action=>{
                  const help=artworkHelp(action.kind,action.targets);
                  return <div key={action.id}><button type="button" id={action.id} disabled={!!help} aria-describedby={help?action.id+'-help':undefined} onClick={action.run}>{action.label}</button>
                    {help&&<small id={action.id+'-help'}>{help}</small>}</div>;
                })}
              </div>}
            </div>
          <section className="shot-motion-review" aria-label="Motion review">
              <h4>Motion Review</h4>
              {!!selectedShot.motionIntents?.length&&<div className="shot-movement-card">{selectedShot.motionIntents.map(intent=><p key={intent.id}><strong>{intent.start}–{intent.end}s</strong> · {intent.visible}</p>)}</div>}
              <div className="shot-validation-rows">
                <div><span>Artwork</span><strong>{entireShotVideo?'Covered by entire-shot video':`${approvedStates} approved · ${shotCoveredStates} covered`}</strong></div>
                <div><span>Playback</span><strong>{nativeShot?nativeMotionLabel:'Not reviewed'}</strong></div>
                <div><span>Motion &amp; continuity</span><strong>{shotDecision?.motionReviewed?'Confirmed':'Needs confirmation'}</strong></div>
              </div>
              <div className="shot-motion-warnings"><ShotSimilarity states={shotVisuals} exempt={entireShotVideo||!(selectedShot.motionIntents?.length)&&!selectedShot.sequences.some(seq=>seq.method==='frames'&&(seq.poses.length>1||seq.actions?.length))}/>
              {!nativeShot&&<small>{shotDecision?.reason??'Load native playback to review this shot.'}</small>}
              {shotDecision?.ready&&!shotDecision.scenePlanApproved&&<small>Approve the scene’s shot plan before approving this shot.</small>}
              {shotDecision?.ready&&!shotDecision.motionReviewed&&<small>Confirm motion and continuity before approving this shot.</small>}
              {shotDecision?.approved&&<small>Changes to artwork or timing require a new motion review.</small>}</div>
              {nativeShot&&shotDecision?.motionBasis===nativeShot.motionReviewVersions?.[selectedShot.id]&&shotDecision?.motionBasis&&!shotDecision.motionReviewed&&<>
                <label><input type="checkbox" checked={motionConfirmation===motionConfirmationKey} onChange={event=>setMotionConfirmation(event.target.checked?motionConfirmationKey:'')}/> I reviewed the intended movement and continuity.</label>
                <button type="button" disabled={busy||motionConfirmation!==motionConfirmationKey} onClick={()=>{setMotionConfirmation('');void act('Saving motion review','/confirm-shot-motion',{shotId:selectedShot.id,fps,basis:shotDecision.motionBasis,confirmed:true});}}>Confirm Motion &amp; Continuity</button>
              </>}
              <button type="button" className="shot-full-action" disabled={!!artworkHelp('existing',existingKeyframes.slice(0,1))} onClick={()=>setKeyframePicker({shotId:selectedShot.id,targets:[],suggestions:[],custom:''})}>Request Motion Correction</button>
              <button type="button" className="shot-full-action primary" title={!shotDecision?.scenePlanApproved?'Approve the scene shot plan first':!shotDecision?.ready?'Resolve shot readiness first':!shotDecision?.motionReviewed?'Confirm motion and continuity first':undefined} disabled={busy||!shotDecision?.ready||!shotDecision.scenePlanApproved||!shotDecision.motionReviewed||shotDecision.approved} onClick={()=>void act('Approving shot','/approve-shots',{shotId:selectedShot.id,fps,expectedVersions:{[selectedShot.id]:shotDecision?.fingerprint}})}>Approve Shot</button>
            </section>
            {keyframePicker?.shotId===selectedShot.id&&<Popup title="Request Motion Correction" onClose={()=>setKeyframePicker(undefined)}>
              <div className="form shot-correction-dialog">
                {!!selectedShot.motionIntents?.length&&<section><h3>Planned movement</h3>{selectedShot.motionIntents.map(intent=><p key={intent.id}>{intent.start}–{intent.end}s · {intent.visible}</p>)}</section>}
                <section aria-label="Affected keyframes"><h3>Affected keyframes</h3>
                {existingKeyframes.map(row=>{const state=shotVisuals.find(item=>item.key===row.uses[0]?.sequenceId+':'+(row.uses[0]?.actionId??'')+':'+(row.uses[0]?.actionFrame??row.uses[0]?.frame));if(!state)return null;const checked=keyframePicker.targets.includes(row.fingerprint);return <label key={row.fingerprint}><input type="checkbox" checked={checked} disabled={!!artworkHelp('existing',[row])} onChange={()=>setKeyframePicker({...keyframePicker,targets:checked?keyframePicker.targets.filter(key=>key!==row.fingerprint):[...keyframePicker.targets,row.fingerprint]})}/>{state.title} · {state.at}s</label>;})}</section>
                <section><h3>Suggested corrections</h3><p className="muted">Suggestions cover the action, the face and the planned movement. Similarity warnings only flag images for human review.</p>
                  {correctionIdeas.map(idea=><label key={idea.id}><input type="checkbox" checked={keyframePicker.suggestions.includes(idea.id)} onChange={()=>setKeyframePicker({...keyframePicker,suggestions:keyframePicker.suggestions.includes(idea.id)?keyframePicker.suggestions.filter(id=>id!==idea.id):[...keyframePicker.suggestions,idea.id]})}/>{idea.movement}: {idea.text}</label>)}
                </section>
                <label>Additional instruction (optional)<textarea maxLength={600} value={keyframePicker.custom} onChange={event=>setKeyframePicker({...keyframePicker,custom:event.target.value})}/></label>
                <section><h3>Instructions by state</h3>{existingKeyframes.filter(row=>keyframePicker.targets.includes(row.fingerprint)).map(row=>{const state=shotVisuals.find(item=>item.key===row.uses[0]?.sequenceId+':'+(row.uses[0]?.actionId??'')+':'+(row.uses[0]?.actionFrame??row.uses[0]?.frame));return <p key={row.fingerprint}><strong>{state?.title} · {state?.at}s</strong><br/>{correctionText(keyframePicker)||'Choose a suggestion or add an instruction.'}</p>;})}</section>
                <button type="button" disabled={!keyframePicker.targets.length||!correctionText(keyframePicker)} onClick={()=>void inspectCorrection(keyframePicker)}>Inspect final prompts</button>
                {correctionPreview?.key===correctionKey(keyframePicker)&&<section aria-label="Final prompts">{correctionPreview.error?<p role="alert" className="error">{correctionPreview.error}</p>:correctionPreview.items?correctionPreview.items.map(item=><p key={item.sequenceKey} className="style-line"><strong>{item.name}</strong><br/>{item.positive}</p>):<p role="status">Preparing the exact prompts…</p>}</section>}
                <button type="button" className="primary" disabled={!keyframePicker.targets.length||!correctionText(keyframePicker)||!!artworkHelp('existing',existingKeyframes.filter(row=>keyframePicker.targets.includes(row.fingerprint)))} onClick={()=>{generateShotArtwork('existing',existingKeyframes.filter(row=>keyframePicker.targets.includes(row.fingerprint)),correctionText(keyframePicker));setKeyframePicker(undefined);}}>Confirm &amp; Regenerate</button>
              </div>
            </Popup>}
          </div>
        </div>:<div className="selection-step selection-artwork" role="group" aria-label="Artwork actions">
          <h4>Artwork</h4>
          <p id="sequence-generation-help">{refNeeds.length?'Artwork waits for '+refNeeds.length+' required '+(refNeeds.length===1?'reference.':'references.')+' Approve each identity once, then reuse it across shots.':scopeHelp}</p>
          {sheet.openingFrameApproval?.enabled&&<small role="status">Opening-frame approval enabled. {deferred?`${deferred} states wait for an approved opening image.`:'No missing states are waiting.'} {sheet.preflight?.policy==='guided'?'Prepare, visually accept and approve opening artwork to continue.':'Prepare and approve opening artwork to continue.'}</small>}
          <div className="selection-buttons">
          <button type="button" className={actionSlot?'':canGenerate||!(unprepared||prepared)?'primary':''} aria-label="Generate missing artwork" aria-describedby="sequence-generation-help" disabled={!canGenerate} onClick={()=>askMissingArtwork()}>{shot?'Generate Missing Keyframes':'Generate All Missing Artwork'} ({readyMissing}){refNeeds.length>0&&<small>Required references must be resolved first.</small>}</button>
          {!!(unprepared||prepared)&&<button type="button" className={actionSlot?'':canGenerate?'':'primary'} onClick={reviewExistingArtwork}>{unprepared?'Prepare existing artwork':'Review existing artwork'}</button>}
          </div>
        </div>}
          {sheet.preflight&&<details><summary>Visual production preflight · {sheet.preflight.policy==='guided'?'Guided':'Fast'}</summary>{sheet.preflight.summary&&<p className="muted">Project-wide: {sheet.preflight.summary.readyMissing} missing states eligible at opening gate · {sheet.preflight.summary.deferred} deferred · {sheet.preflight.summary.referenceBlockers} reference blockers · {sheet.preflight.summary.budgetRemaining===null?'No saved image budget':sheet.preflight.summary.budgetRemaining+' new slots left'} · estimate based on {sheet.preflight.summary.measuredSamples>=3?sheet.preflight.summary.measuredSamples+' measured image samples':'planning fallback'}.</p>}{sheet.preflight.resourceUsage&&<details><summary>Recorded resource usage</summary><p>{sheet.preflight.resourceUsage.imageSamples} measured original images · {Math.round(sheet.preflight.resourceUsage.imageSeconds/60)} minutes of recorded generation time (excludes unrecorded work).</p>{sheet.preflight.resourceUsage.generatedCandidatesPerAcceptedState!==undefined&&<p>Generated candidates per currently accepted generated state: {sheet.preflight.resourceUsage.generatedCandidatesPerAcceptedState===null?'Not measured yet':sheet.preflight.resourceUsage.generatedCandidatesPerAcceptedState.toFixed(2)}. Excludes failed submissions without saved images, imported artwork and historical requirements.</p>}{Object.entries(sheet.preflight.resourceUsage.aiByProcess).map(([process,u])=><p key={process}>{process}: {u.jobs} jobs with recorded result metadata · input {u.inputSamples?u.input.toLocaleString()+' tokens ('+u.inputSamples+' reported)':'unknown'} · output {u.outputSamples?u.output.toLocaleString()+' tokens ('+u.outputSamples+' reported)':'unknown'} · reasoning {u.reasoningSamples?u.reasoning.toLocaleString()+' tokens ('+u.reasoningSamples+' reported)':'unknown'}</p>)}<small>Provider usage is reported where available, not a billing or quota estimate.</small></details>}<p>Local model and node capabilities are checked again for each actual generation recipe. No images or AI requests are created by this check.</p><button type="button" disabled={!online||localCheck.loading} onClick={()=>void checkLocal()}>{localCheck.loading?'Checking local capabilities…':'Check local capabilities'}</button>{localCheck.error&&<p role="status">{localCheck.error}</p>}{localCheck.status&&<div role="status"><p>{localCheck.status.connection.ok?'ComfyUI reachable':'ComfyUI unavailable: '+(localCheck.status.connection.error??'connection failed')}</p>{localCheck.status.localProduction?.map(item=><p key={item.label}><strong>{item.label}:</strong> {item.state}. {item.reason}</p>)}</div>}{sheet.preflight.findings.filter(f=>rows.some(r=>r.fingerprint===f.fingerprint)).length?<ul>{sheet.preflight.findings.filter(f=>rows.some(r=>r.fingerprint===f.fingerprint)).map(f=><li key={f.fingerprint+':'+f.code}><strong>{f.severity==='blocking'?'Needs attention':'Warning'}:</strong> {f.detail} <button type="button" onClick={()=>{const frame=document.getElementById('production-frame-'+f.fingerprint);if(frame){const shelf=frame.closest('details');if(shelf)shelf.open=true;frame.scrollIntoView({block:'nearest',behavior:'smooth'});frame.focus({preventScroll:true});}}}>Inspect artwork requirements</button></li>)}</ul>:<p>No prompt or visual-review findings in this selection.</p>}{!!rows.length&&<><small>{unprepared} images to prepare · {prepared} to review · {approved} artwork approved{outdated?` · ${outdated} outdated`:''}</small>{currentVisuals.length>0&&<small aria-label="Visual assessment summary">{acceptedVisuals} visually accepted · {unreviewedVisuals} awaiting visual assessment · {correctionVisuals} need visual correction</small>}</>}</details>}
        </div>}
        </div>
      </section>}
      {work&&<Progress label={work} done={upload?.done} total={upload?.total}/>}
      {active&&<div className="sequence-job-row">
        <Progress label={active.stage} done={active.done} total={active.total}/>
        <button type="button" disabled={!!work} onClick={()=>void cancelProductionJob(active.id)}>Cancel job</button>
      </div>}
      {status&&<p role="status">{status}</p>}
      {error&&<p role="alert" className="error" data-production-error>{error}</p>}
      {view==='Visuals'&&openImageSettings&&((error&&/comfy|checkpoint|model|adapter|controlnet|clip vision/i.test(error))||current?.state==='failed'&&!!current.detail)&&
        <div className="inline">{current?.state==='failed'&&current.detail&&<p className="muted">{current.detail}</p>}<button type="button" onClick={openImageSettings}>Open Image Generation settings</button></div>}
      {isSceneAssets&&<section className="scene-assets-gallery" aria-label="Scene Assets gallery">
        <header className="scene-assets-head">
          <span className="frame-shelf-icon"><Images size={20} aria-hidden="true"/></span>
          <div><h3>Artwork &amp; Keyframes</h3><p className="muted">{scopeTitle} · {covered?`${covered} frames covered by video · ${approved} saved images approved`:`${approved} of ${rows.length} required frames approved`} · {shownAssets.length} saved {shownAssets.length===1?'version':'versions'}</p></div>
        </header>
        {active?.imagegen&&<small className="muted">Finished images appear here as drafts while the rest of the batch runs.</small>}
        <div className="scene-assets-toolbar">
          <div className="segments" role="group" aria-label="Asset status">
            {(['all','approved','draft','prepare','review','correction','outdated','redo'] as const).map(state=><button type="button" key={state} aria-pressed={assetStatus===state} onClick={()=>{setAssetStatus(state);setViewing('');}}>
              {({all:'All',approved:'Approved',draft:'Drafts',prepare:'Needs preparation',review:'Needs review',correction:'Needs correction',outdated:'Outdated',redo:'Redo'})[state]}
            </button>)}
          </div>
          <small className="muted">Image model and status filters apply to saved versions. Batch scope actions use the Scene, Shot and Sequence selection above.</small>
          <div className="inline scene-assets-batch" aria-label="Batch artwork actions">
            <ArtworkReview projectId={project.id} scene={scene} jobs={jobs} busy={reviewBusy} generateBusy={queueBusy} pending={frameGenerationLocks} version={sheet} only="frames" toolbarOnly inline
          batchLines={n=>[`${n} new ${n===1?'version':'versions'}, one per picture marked Redo. Existing drafts and approved artwork are kept.`,artEstimate(n),
            `Image model: ${model?modelLabel(model):'automatic by picture type'}.`,localImageUsage,localImageWork]}
          onBatchRedo={corrections=>{
            const known=new Set(sheet.assets.map(a=>a.fingerprint));
            void act('Generating sequence visuals','',{corrections,replace:true,confirm:true,...(model?{model}:{}),models:Object.fromEntries(Object.entries(frameModels).filter(([key])=>known.has(key)))});
          }}
          frameInspector={(item,suggestion,done)=>suggestionInspector(item.use!,suggestion,done)}/>
            <button type="button" disabled={busy||!rows.some(a=>a.lifecycle.canPrepare)} onClick={()=>void act('Preparing frames','/prepare',scope)}>Prepare generated frames</button>
            <button type="button" disabled={!selectedNeedPreparation.length||busy} onClick={()=>prepareSelected()}>Prepare selected ({selectedNeedPreparation.length})</button>
            <button type="button" disabled={!shownAssets.length} aria-pressed={contactSheet} onClick={()=>setContactSheet(v=>!v)}>{contactSheet?'Hide contact sheet':'Contact sheet'}</button>
            <button type="button" disabled={!shownAssets.some(e=>e.candidate.prepared)} aria-pressed={showOriginal} onClick={()=>setShowOriginal(v=>!v)}>{showOriginal?'Show prepared':'Compare original / prepared'}</button>
            {!!sheet.failedPreparation?.items.length&&<button type="button" disabled={busy} onClick={()=>retryPreparation()}>
              Retry failed preparation ({sheet.failedPreparation.items.length})
            </button>}
            {selectedAction&&chosenShot&&<button type="button" disabled={busy} onClick={previewSelectedMovement}>Preview action in shot</button>}
            {(chosenShot||scopedShots.length===1)&&<button type="button" disabled={busy} onClick={inspectShotComposition}>Inspect shot composition</button>}
          </div>
        </div>
        {contactSheet&&<div className="scene-contact-sheet" role="region" aria-label="Artwork contact sheet">
          {shownAssets.map(({row,candidate:c,name,key},i)=><figure key={row.fingerprint+':'+c.id}>
            <button type="button" className="artwork-thumbnail" aria-label={`View ${name} contact sheet image ${i+1} full size`} onClick={()=>setViewing(key)}><img loading="lazy" decoding="async" src={media(showOriginal?c.id:c.prepared?.asset_id??c.id)} alt=""/><span className="frame-zoom"><Maximize2 size={14} aria-hidden="true"/></span></button>
            <figcaption>{i+1}. {name}{c.prepared?' · Prepared':''}</figcaption>
          </figure>)}
        </div>}
        {selectedAction&&<div className="soft-details" role="region" aria-label="Selected action production">
          <strong>{selectedAction.name}</strong> · {selectedAction.productionMethod}
          <p className="muted">Planned {selectedAction.visualStates?.length??selectedActionStatus?.artworks??0} · Generated {new Set(sheet.assets.flatMap(row=>row.candidates.length?row.uses.filter(use=>use.actionId===selectedAction.id).map(use=>use.actionFrame):[])).size} · Approved {new Set(sheet.assets.flatMap(row=>row.lifecycle.approved?row.uses.filter(use=>use.actionId===selectedAction.id).map(use=>use.actionFrame):[])).size}</p>
          {selectedAction.visualStates?.map((state,index)=>{
            const artwork=sheet.assets.find(row=>row.uses.some(use=>use.actionId===selectedAction.id&&use.actionFrame===index));
            const status=artwork?artworkStatusText(artwork.lifecycle):'Planned';
            const candidate=artwork?.candidates.find(c=>isApprovedVersion(artwork,c))??artwork?.candidates.find(currentCandidate)??artwork?.candidates[0];
            return <div key={state.id} className="soft-details">
              <strong>State {index+1} · {state.at}s</strong><p>{state.description}</p>
              {candidate&&<ArtworkThumbnail frame={{key:candidate.id,src:media(candidate.prepared?.asset_id??candidate.id),originalSrc:media(candidate.id),preparedSrc:candidate.prepared?media(candidate.prepared.asset_id):undefined,title:selectedAction.name+' state '+(index+1),note:status,alpha:candidate.alpha}}/>}
              <small>{status}</small>{state.prompt&&<p className="muted">Image prompt · {state.prompt}</p>}
            </div>;
          })}
          {selectedActionStatus?.reason&&<p className="warn-text" role="status">{selectedActionStatus.reason}</p>}
        </div>}
        {sheet.preparationResults&&<p className="muted" role="status">
          Latest preparation batch: {sheet.preparationResults.items.filter(x=>x.state==='completed').length}/{sheet.preparationResults.items.length} prepared, {sheet.preparationResults.items.filter(x=>x.state==='failed').length} failed.
          {sheet.preparationResults.items.find(x=>x.state==='failed')?.detail?' '+sheet.preparationResults.items.find(x=>x.state==='failed')?.detail:''}
        </p>}
        {!!sheet.failedPreparation?.items.length&&<p className="muted" role="status">
          {sheet.failedPreparation.items.length} preparation item(s) failed. {sheet.failedPreparation.items[0]?.detail??'See job details.'}
        </p>}
        {!shownAssets.length&&<p className="frame-shelf-empty"><ImageIcon size={21} aria-hidden="true"/> {assetEntries.length?'No images match these filters.':'No saved artwork in this selection yet.'}</p>}
        {scene&&sheet&&<p className="scene-gallery-head"><strong>{sheet.shots.find(q=>q.sceneId===scene)?.sceneTitle}</strong><small>{sheet.shots.filter(q=>q.sceneId===scene).reduce((n,q)=>n+q.seconds,0)}s · {sheet.shots.filter(q=>q.sceneId===scene).length} shots</small></p>}
        <div className="sequence-gallery frame-grid scene-assets-grid" data-format={project.format}>
          {galleryEntries.map(entry=>{
            const {row,use}=entry;
            const frameId='gallery-frame-'+row.fingerprint;
            if(!entry.candidate){
            const parent=scopedShots.find(q=>q.id===use.shotId);
            const at=stateSeconds(use,row,false),waiting=waitingKeys.has(row.fingerprint),referenceBlocked=refNeeds.some(r=>r.frames.includes(row.fingerprint)),pending=pendingImages.get(row.fingerprint);
            return <article id={frameId} tabIndex={-1} key={'missing:'+row.fingerprint} className="frame-card v2-missing-frame" aria-label={parent?.title+' · missing keyframe '+(use.frame+1)}>
              {frameMediaPreview(row,use,<div className="frame-thumb"><div className="v2-missing-picture"><ImageIcon size={26}/><span>{pending??(row.covered?'Covered by active video':'Missing artwork')}</span></div><span className="frame-n">Frame {use.frame+1}{at!=null&&<> · {at} s</>}</span></div> )}
              <div className="frame-info"><strong>{parent?.title??row.role}</strong></div>
              {galleryFrameActions(row,use,parent?.title??row.role)}
              {(waiting||referenceBlocked||overBudget)&&<small role="status">{waiting?'Approve the opening artwork first.':referenceBlocked?'Resolve required references first.':'Review the image budget.'}</small>}
            </article>;
            }
            const {candidate:c,key,parent,name,approved:isApproved}=entry;
            return <article id={frameId} tabIndex={-1} key={key} className={'frame-card'+(isApproved?' is-approved':'')} aria-label={`${name} frame ${use.frame+1} · ${isApproved?'Approved':c.outdated?'Earlier reference':c.sourceOutdated||row.referenceOutdated?'Outdated':'Draft'}`}>
          {frameMediaPreview(row,use,<div className={'frame-thumb'+(c.alpha?' checker':'')}>
            <button type="button" className="frame-open" aria-label={`View ${name} frame ${use.frame+1} full size`} onClick={()=>setViewing(key)}>
              <img loading="lazy" src={media(showOriginal?c.id:c.prepared?.asset_id??c.id)} alt=""/><span className="frame-zoom"><Maximize2 size={14} aria-hidden="true"/></span>
            </button>
            <span className="frame-n">Frame {use.frame+1}{stateSeconds(use,row,false)!=null&&<> · {stateSeconds(use,row,false)} s</>}</span>
          </div> )}
          {!videoPreviews[row.fingerprint]&&<label className="scene-asset-select"><input type="checkbox" checked={selectedCandidates[row.fingerprint]===c.id} disabled={busy||!currentCandidate(c)||row.referenceOutdated} onChange={e=>selectCandidate(row,c,e.target.checked)}/> Select version for batch correction</label>}
          <div className="frame-info"><strong>{name}</strong>
            {!videoPreviews[row.fingerprint]&&<div className="frame-tags">
              <span className={'vi-pill '+(isApproved?'approved':c.outdated?'':'locked')}>{isApproved?'Approved':c.outdated?'Earlier reference':c.sourceOutdated||row.referenceOutdated?'Outdated':'Draft'}</span>
              <small>{modelLabel(c.model)}{!isApproved&&!c.outdated?' · '+versionStatus(row,c):''}</small><StyleLine meta={c.meta} selected={sheet.renderingStyle}/>{c.visualReviewBasis&&<small>{reviewLabel(c)}</small>}
            </div>}
          </div>
          <div className="scene-asset-actions">
            {/* Lettering: a word or sign the plan asks for can be checked and placed on any saved full picture. */}
            {!videoPreviews[row.fingerprint]&&!row.alpha&&!c.outdated&&!c.sourceOutdated&&!row.referenceOutdated&&<>
              {c.meta?.textLayer?<small>Text added: {c.meta.textLayer.boxes.map(b=>'“'+b.text+'”').join(', ')}</small>:requiredText(row.compiler?.visibleText)&&<small className="warn-text">Must show “{requiredText(row.compiler?.visibleText)}”. Check the lettering before approval.</small>}
              <button type="button" disabled={busy||!!upload} onClick={()=>setLettering({fingerprint:row.fingerprint,source:c.meta?.textLayer?.source??c.id,boxes:c.meta?.textLayer?.boxes,wording:requiredText(row.compiler?.visibleText),title:`${name} frame ${use.frame+1}`})}>{c.meta?.textLayer?'Edit text':'Add text'}</button>
            </>}
            {!videoPreviews[row.fingerprint]&&!c.outdated&&view==='Visuals'&&<AiAssessment saved={savedReviews} busy={reviewBusy} generateBusy={queueBusy} context={row.visualContext?.state&&<p className="asset-state"><strong>State {use.frame+1}</strong> · {row.visualContext.state}</p>} pending={frameGenerationLocks.get(row.fingerprint)} item={{key:'frame:'+row.fingerprint,kind:'frame',name:sheet?.shots.find(q=>q.id===use.shotId)?.title??name,resultId:c.id,frame:use.frame,asked:{direction:row.prompt??'',prompt:c.meta?.positive??'',negative:c.meta?.negative??''}}} inspector={(suggestion,done)=>suggestionInspector(use,suggestion,done)}/>}
                        {!videoPreviews[row.fingerprint]&&<RecordedGeneration meta={c.meta}/>}
            {!videoPreviews[row.fingerprint]&&(!isApproved||row===openingRow&&!openingApproved&&c.id===openingCurrent?.id)&&currentCandidate(c)&&!row.referenceOutdated&&(c.prepared?<button type="button" className="primary" disabled={busy} onClick={()=>approveArtwork(row,c)}>Approve</button>:<button type="button" disabled={queueBusy||pendingImages.has(row.fingerprint)} onClick={()=>void act('Preparing scene asset','/prepare',{fingerprint:row.fingerprint,candidateId:c.id})}>Prepare for approval</button>)}
            {!videoPreviews[row.fingerprint]&&!!sheet.failedPreparation?.items.some(x=>x.fingerprint===row.fingerprint&&x.candidateId===c.id)&&<button type="button" disabled={busy} onClick={()=>retryPreparation([row.fingerprint])}>Retry this item</button>}

            {galleryFrameActions(row,use,name)}
          </div>
        </article>;
          })}</div>
        {versions&&<Popup title={versions.title} onClose={()=>setVersions(null)} className="version-popup">
          {versions.row.visualContext?.state&&<p>{versions.row.visualContext.state}</p>}
          {versions.items.length?<div className="version-history">{versions.items.map((c,i)=>{
            const {row}=versions,inUse=isApprovedVersion(row,c),stale=c.outdated||c.sourceOutdated||row.referenceOutdated||!currentCandidate(c);
            return <div className="version-item" key={c.id}>
              <ArtworkThumbnail className={c.alpha?'checker':''} frame={{key:c.id,src:media(c.prepared?.asset_id??c.id),title:versions.title+' '+(i+1),note:'Saved frame version',alpha:!!c.alpha}}/>
              <small>{versionStatus(row,c)} · {modelLabel(c.model)}{c.meta?.seed!==undefined?' · seed '+c.meta.seed:''}</small>
              <StyleLine meta={c.meta} selected={sheet?.renderingStyle}/>
              <RecordedGeneration meta={c.meta} selectedStyle={sheet?.renderingStyle} approval={inUse?'Approved artwork':c.prepared?'Prepared candidate':'Unapproved candidate'}/>
              {inUse?<button type="button" disabled>Currently used in the shot</button>:stale?<small className="warn-text">Outdated. Kept for comparison.</small>:c.prepared?
                <button type="button" disabled={busy} onClick={()=>useVersion(row,c)}>Restore this artwork</button>:
                <button type="button" disabled={queueBusy} onClick={()=>{keepVersion(row,c);void act('Preparing scene asset','/prepare',{fingerprint:row.fingerprint,candidateId:c.id});}}>Prepare for approval</button>}
            </div>;
          })}</div>:<p className="muted">No saved versions yet.</p>}
          {versions.next&&<button type="button" onClick={()=>void loadOlder(versions.row,versions.use,versions.title,versions.items,versions.next)}>Show older versions</button>}
        </Popup>}
        {!!hiddenVersionRows.length&&<div className="inline" role="group" aria-label="Earlier versions outside the current filters">
          {hiddenVersionRows.map(row=>{
            const use=row.uses.find(u=>(!scene||scene===u.sceneId)&&(!shot||shot===u.shotId)&&(!sequence||sequence===u.sequenceId));
            const name=scopedShots.find(q=>q.id===use?.shotId)?.sequences.find(q=>q.id===use?.sequenceId)?.name??row.role;
            return use&&<button key={row.fingerprint} type="button" aria-haspopup="dialog" onClick={()=>openVersionHistory(row,use,name)}>Version history · {name} · frame {use.frame+1}</button>;
          })}
        </div>}
      </section>}
      {!reviewOnly&&view==='Visuals'&&<>
        {view==='Visuals'&&isSceneAssets&&<>
          <p className="muted">These are image assets, not rendered video frames. Estimated project generation: {Math.ceil(sheet.summary.estimatedSeconds/60)} min ({sheet.summary.estimate}).{sheet.budget!==null?' Project image budget: '+sheet.budget+'.':''}</p>
          <details><summary>Inspect shot readiness</summary>
            {scopeReady.map(q=><p key={q.id}>{scopedShots.find(s=>s.id===q.id)?.title} · {q.ready?'Ready':q.reason}</p>)}
          </details>
        </>}
        {tab==='References'&&<>
          {!reviewOnly&&(externalShots.length>0||referenceRows.length>0)&&<ExternalGenerationPanel busy={busy}
            shots={externalShots} shotId={externalShots.find(q=>q.id===externalPick)?.id??externalShots[0]?.id??''} pickShot={setExternalPick}
            copyShot={()=>openExternalShot(setShotPromptOpen)} uploadShot={()=>openExternalShot(setBatchUploadOpen)}
            references={{total:referenceRows.length,missing:referenceRows.filter(missingApproval).length}}
            copyMissing={()=>setReferencePrompt({mode:'missing',group:'all'})} copyAll={()=>setReferencePrompt({mode:'all',group:'all'})} uploadReferences={()=>setReferenceUploadOpen(true)}/>}
          <div className="reference-workflow-banner">
            <div><strong>{showAllReferences||!scene?'Project reference artwork':(planning?.scenes.find(s=>s.id===scene)?.title??scopedShots[0]?.sceneTitle??'Selected scene')+' · Reference artwork'}</strong>
              <p>{displayRefNeeds.length?'Create or choose the required references below, then approve them. This won’t start artwork generation.':'Review reference artwork, then open Artwork & Keyframes when you are ready.'}</p></div>
            {(!!referenceFocus.length||!!scene&&!showAllReferences)&&<button type="button" onClick={()=>{setReferenceFocus([]);setShowAllReferences(true);setRefBatch(null);}}>Show all references</button>}
            {scene&&showAllReferences&&<button type="button" onClick={()=>{setReferenceFocus([]);setShowAllReferences(false);setRefBatch(null);}}>Show only scene references</button>}
            {scene&&!showAllReferences&&!galleryReferences.length&&<small>No linked reference images in this scene. Check any unresolved requirements above.</small>}
            <ArtworkReview projectId={project.id} scene="" jobs={jobs} busy={reviewBusy} generateBusy={queueBusy} pending={pendingImages} version={sheet} only="references" toolbarOnly labels={false}
              batchLines={()=>[]} onBatchRedo={()=>{}} frameInspector={()=>null}/>
          </div>
          <ReferenceWorkspace onInteractivePrompt={id=>setReferencePrompt({mode:'all',group:'all',id})} projectId={project.id} rows={galleryReferences} focusIds={referenceFocus} results={sheet.referenceCandidates} busy={busy} generateBusy={queueBusy} reviewBusy={reviewBusy} saved={savedReviews} pending={pendingImages} onWorkChange={onWorkChange?setReferenceAction:undefined} onChange={async()=>{setStatus('');await reload();refresh();}}/>
        </>}
        {tab!=='References'&&rows.some(a=>frameModels[a.fingerprint])&&<p className="seq-own">{rows.filter(a=>frameModels[a.fingerprint]).length} frame(s) in this selection have their own model.
          <button type="button" disabled={busy} onClick={()=>setFrameModels(old=>Object.fromEntries(Object.entries(old).filter(([key])=>!rows.some(a=>a.fingerprint===key))) as typeof old)}>Reset frame model choices</button></p>}
        </>}
      {!reviewOnly&&((view==='Visuals'&&tab!=='References')||isSceneAssets)&&<>
        {sequence&&<details><summary>Frame consistency check</summary>
          {(()=>{
            const compared=rows.map(row=>row.candidates.find(c=>c.id===row.binding?.original_id&&c.prepared)?.prepared??row.candidates.find(c=>c.prepared)?.prepared).filter(x=>x!==null&&x!==undefined);
            const sizes=compared.map(p=>p.geometry.height/p.geometry.h);
            const repeats=compared.length-new Set(compared.map(p=>p.digest)).size;
            return <><p>{compared.length} of {rows.length} frames available for technical comparison. {repeats>0?repeats+' duplicate prepared frame(s).':'No duplicate prepared frames found.'}
              {sizes.length>1&&Math.max(...sizes)-Math.min(...sizes)>.22?' Large change in subject height across prepared frames; inspect before approving.':''}</p>
              <div className="sequence-gallery">{compared.map((p,i)=><ArtworkThumbnail key={p.asset_id+':'+i} frame={{key:p.asset_id+':'+i,src:media(p.asset_id),title:'Prepared comparison '+(i+1),note:'Prepared artwork',alpha:false}}/>)}</div>
              <small>Technical checks cannot judge artistic or character consistency.</small></>;
          })()}
        </details>}
        {!isSceneAssets&&<details className="seq-frames" open={!!sequence}>
          <summary className="frame-shelf-heading">
            <span className="frame-shelf-icon"><Images size={20} aria-hidden="true"/></span>
            <span className="frame-shelf-title"><strong>{isSceneAssets?'Opening frames & keyframes':'Frame details and versions'}</strong><small>{isSceneAssets?'Generate, upload, copy prompts, compare versions and refine individual frames.':'Inspect planned frames, generation prompts and saved versions.'}</small></span>
            <span className="chip">{rows.length} {rows.length===1?'frame':'frames'}</span><ChevronDown className="frame-chevron" size={18} aria-hidden="true"/>
          </summary>
          <div className="frame-shelf-content">
            {view==='Visuals'&&selectionControls}
            {rows.length?<div className="frame-shelf-status" role="group" aria-label="Frame gallery status">
              <span>{approved} approved</span><span>{prepared} to review</span><span>{unprepared} to prepare</span><span>{missing} to generate</span>{covered>0&&<span>{covered} covered by video</span>}{outdated>0&&<span>{outdated} outdated</span>}
            </div>:<p className="frame-shelf-empty"><ImageIcon size={20} aria-hidden="true"/> No artwork frames in this selection. Choose a different scene, shot, or sequence.</p>}
          <div className="sequence-gallery frame-grid">{rows.map(row=>({row,use:row.uses.find(inScope)!})).sort(compareFrames).map(({row,use})=>{
            const name=scopedShots.find(q=>q.id===use.shotId)?.sequences.find(s=>s.id===use.sequenceId)?.name??row.role;
            const older=history[row.fingerprint];
            const candidates=frameVersions(row,older?.items);
            // Opening and keyframe external prompts share one Copy Prompt menu and workspace.
            const isOpeningRow=!!sheet?.openingFrameApproval?.openings?.some(item=>item.fingerprint===row.fingerprint);
            // Phase 4: a keyframe is a complete picture of an animated shot's later state.
            const isKeyframeRow=!isOpeningRow&&!!row.fullFrame;
            const shown=row.candidates.find(c=>isApprovedVersion(row,c))??row.candidates.find(currentCandidate)??row.candidates[0],state=row.lifecycle.approved?'approved':row.candidates.length?'candidate':'missing';
            const preceding=row.visualContext&&use.frame>0?sheet.assets.find(f=>f.uses.some(u=>u.sequenceId===use.sequenceId&&u.shotId===use.shotId&&u.frame===use.frame-1)):undefined;
            const precedingCandidate=preceding?.candidates.find(c=>isApprovedVersion(preceding,c))??preceding?.candidates.find(currentCandidate);
            return <article key={row.fingerprint} id={'production-frame-'+row.fingerprint} tabIndex={-1} className={'frame-card is-'+state}>
              <div className="frame-info">
                <div className="frame-card-heading">
                  <span className="frame-role-label">{isOpeningRow?'Opening Frame':isKeyframeRow?'Keyframe':'Frame'} · {frameTime(use,row).toFixed(2)}s</span>
                  <strong>{name}</strong>
                  <span className={'vi-pill '+(state==='approved'?'approved':state==='candidate'?'locked':'')}>{isKeyframeRow&&row.covered?'Covered by active video':artworkStatusText(row.lifecycle)}</span>
                </div>
                {row.visualContext?.state&&<p className="muted">{row.visualContext.stateIndex===0?'Opening':row.visualContext.stateIndex===row.visualContext.stateCount-1?'Final':'Intermediate'} · {row.visualContext.state}</p>}
                {row.visualContext?.preserve&&<small>Preserve: {row.visualContext.preserve}</small>}
              </div>
              <div className={'frame-thumb'+(row.alpha?' checker':'')}>
                {shown?<button type="button" className="frame-open" aria-label={`View ${name} frame ${use.frame+1} full size`} onClick={()=>setViewing(row.fingerprint)}>
                  <img loading="lazy" src={media(shown.prepared?.asset_id??shown.id)} alt=""/><span className="frame-zoom"><Maximize2 size={14} aria-hidden="true"/></span>
                </button>:<span className="frame-placeholder"><ImageIcon size={28} aria-hidden="true"/><small>No artwork yet</small></span>}
                <span className="frame-n">Frame {use.frame+1}</span>
              </div>
              <div className="frame-tags">
                {shown&&<small>Source: {pictureSource(shown.meta)}</small>}
                {shown&&<small>{modelLabel(shown.model)}</small>}{shown?.visualReviewBasis&&<small>{reviewLabel(shown)}</small>}
              </div>
              {/* Every frame, layered ones included, can take an uploaded picture and give its prompt. */}
              <FrameCardActions
                primary={(isOpeningRow||isKeyframeRow)&&<button type="button" className={!shown?'primary':undefined} disabled={queueBusy||waitingKeys.has(row.fingerprint)||pendingImages.has(row.fingerprint)} onClick={()=>generate({...use,frame:use.frame},1,!!row.candidates.length)}><Wand2 size={15}/> {pendingImages.get(row.fingerprint)??(row.candidates.length?'Generate another '+(isOpeningRow?'opening frame':'keyframe'):'Generate '+(isOpeningRow?'opening frame':'keyframe'))}</button>}
                uploadImage={<button type="button" disabled={busy||!!upload} onClick={()=>setImageDialogFor(row.fingerprint)}>Upload Image</button>}
                uploadVideo={(isOpeningRow||isKeyframeRow)&&<button type="button" disabled={busy||!!upload} onClick={()=>setVideoDialogFor(row.fingerprint)}>Upload Video</button>}
                copyPrompt={<details className="copy-menu frame-copy-menu">
                  <summary aria-haspopup="menu"><Images size={15}/> Copy Prompt <ChevronDown size={15}/></summary>
                  <div className="copy-menu-items" role="menu">
                    <button type="button" role="menuitem" disabled={busy||!!upload} onClick={e=>{closeMenu(e);void viewPrompt(name,row.fingerprint,'image',undefined,{...use,...(model?{model}:{}),...(frameModels[row.fingerprint]?{models:{[row.fingerprint]:frameModels[row.fingerprint]}}:{})});}}>Copy Image Prompt</button>
                    {isOpeningRow&&<button type="button" role="menuitem" disabled={busy||!!upload} onClick={e=>{closeMenu(e);void viewPrompt(name,row.fingerprint,'video','opening');}}>Copy Video Prompt · Opening Interval</button>}
                    {isOpeningRow&&<button type="button" role="menuitem" disabled={busy||!!upload} onClick={e=>{closeMenu(e);void viewPrompt(name,row.fingerprint,'video','shot');}}>Copy Video Prompt · Entire Shot</button>}
                    {isKeyframeRow&&<button type="button" role="menuitem" disabled={busy||!!upload} onClick={e=>{closeMenu(e);void viewPrompt(name,row.fingerprint,'video','keyframe');}}>Copy Video Prompt · Keyframe Interval</button>}
                  </div>
                </details>}
              />
              <section className="frame-tools-main" aria-label="Frame versions and tools">
                <div className="frame-tools-heading"><strong>Versions &amp; tools</strong><span className="chip">{Math.max(row.candidateCount,candidates.length)} saved</span></div>
                {row.referenceOutdated&&<p className="warn-text">Approve a current identity reference. Older artwork remains in history.</p>}
                {candidates.length?<div className="frame-version-grid" role="group" aria-label="Saved frame versions">
                  {candidates.map((c,i)=><div key={c.id} className={'frame-version-card'+(isApprovedVersion(row,c)?' is-current':'')}>
                    <button type="button" className={'frame-version'+(row.alpha?' checker':'')} aria-label={`View saved image ${i+1} of ${name} frame ${use.frame+1}`} onClick={()=>setViewing(row.fingerprint+':'+c.id)}>
                      <img loading="lazy" src={media(c.prepared?.asset_id??c.id)} alt=""/><span className="frame-zoom"><Maximize2 size={13} aria-hidden="true"/></span>
                    </button>
                    <div className="frame-version-copy">
                      <strong>{versionStatus(row,c)}</strong>
                      {c.meta&&<><small>{c.meta.checkpoint??modelLabel(c.model)}{c.meta.method?' · '+c.meta.method:''}</small>{Number.isInteger(c.meta.seed)&&<small>Seed {c.meta.seed}</small>}{c.meta.reference?.asset&&<small>Reference: {c.meta.reference.asset}</small>}{c.meta.flags?.map((f,i)=><small className="warn-text" key={i}>{f}</small>)}</>}
                      {c.meta?.textLayer?<small>Text added: {c.meta.textLayer.boxes.map(b=>'“'+b.text+'”').join(', ')}</small>:requiredText(row.compiler?.visibleText)&&<small className="warn-text">Must show “{requiredText(row.compiler?.visibleText)}”. Check the lettering before approval.</small>}
                      {!row.alpha&&!c.outdated&&!c.sourceOutdated&&!row.referenceOutdated&&<button type="button" disabled={busy||!!upload} onClick={()=>setLettering({fingerprint:row.fingerprint,source:c.meta?.textLayer?.source??c.id,boxes:c.meta?.textLayer?.boxes,wording:requiredText(row.compiler?.visibleText),title:`${name} frame ${use.frame+1}`})}>{c.meta?.textLayer?'Edit text':'Add text'}</button>}
                      {!c.outdated&&view==='Visuals'&&<AiAssessment saved={savedReviews} busy={reviewBusy} generateBusy={queueBusy} pending={frameGenerationLocks.get(row.fingerprint)} item={{key:'frame:'+row.fingerprint,kind:'frame',name:sheet?.shots.find(q=>q.id===use.shotId)?.title??name,resultId:c.id,frame:use.frame,asked:{direction:row.prompt??'',prompt:c.meta?.positive??'',negative:c.meta?.negative??''}}} inspector={(suggestion,done)=>suggestionInspector(use,suggestion,done)}/>}
                                            <RecordedGeneration meta={c.meta}/>
                                            {row.fullFrame&&!c.outdated&&!c.sourceOutdated&&!row.referenceOutdated&&c.visualReviewBasis&&<button type="button" disabled={busy} onClick={()=>setLookReview({fingerprint:row.fingerprint,candidateId:c.id,basis:c.visualReviewBasis!,required:c.requiredVisualCriteria??[],initial:c.visualReview?.checks,shotId:use.shotId})}>Review look</button>}
                      {c.outdated||c.sourceOutdated||row.referenceOutdated?<small className="warn-text">Outdated dependency. Kept for comparison; generate a current candidate.</small>:c.prepared?
                        isApprovedVersion(row,c)?<small>Currently used in the shot.</small>:<button type="button" disabled={busy} onClick={()=>void act('Approving frame version','/approve-frames',{fingerprint:row.fingerprint,candidateId:c.id})}>Use this version</button>:
                        <button type="button" disabled={busy} onClick={()=>void act('Preparing selected frame','/prepare',{fingerprint:row.fingerprint,candidateId:c.id})}>Prepare this candidate</button>}
                    </div>
                  </div>)}
                </div>:<p className="muted">No versions loaded. New artwork will appear here.</p>}
                <button type="button" aria-haspopup="dialog" onClick={()=>openVersionHistory(row,use,name)}>Version history</button>
                {candidates.length>1&&<CompareArtworkVersions row={row} candidates={candidates}/>}
                {row.visualContext&&preceding&&<details className="soft-details"><summary>Compare physical progression with preceding state</summary><div className="artwork-compare"><div className="form"><strong>Preceding state</strong><p>{preceding.visualContext?.state??'Earlier composition'}</p>{precedingCandidate?<ArtworkThumbnail frame={{key:precedingCandidate.id,src:media(precedingCandidate.prepared?.asset_id??precedingCandidate.id),title:'Preceding visual state',note:versionStatus(preceding,precedingCandidate),alpha:preceding.alpha}}/>:<small>No current preceding artwork.</small>}</div><div className="form"><strong>Current state</strong><p>{row.visualContext.state}</p>{shown?<ArtworkThumbnail frame={{key:shown.id,src:media(shown.prepared?.asset_id??shown.id),title:'Current visual state',note:versionStatus(row,shown),alpha:row.alpha}}/>:<small>No current artwork.</small>}</div></div><p className="muted">Inspect whether the required physical change is visible while unaffected details remain consistent. This comparison does not automatically accept either version.</p></details>}
                <ImagePromptInspector base={base} scope={{...use,...(model?{model}:{}),...(frameModels[row.fingerprint]?{models:{[row.fingerprint]:frameModels[row.fingerprint]}}:{})}} assets={assets.filter(a=>!!a.scene_id&&sceneIds.has(a.scene_id)&&['image/png','image/jpeg','image/webp'].includes(a.mime))} references={sheet.references} busy={queueBusy||waitingKeys.has(row.fingerprint)||pendingImages.has(row.fingerprint)} onGenerate={options=>generate({...use,...options},1,!!row.candidates.length)}/>
              {(isOpeningRow||isKeyframeRow)&&<OpeningVideos onCoverageWork={working=>setWork(working?'Switching video coverage':'')} project={project.id} fingerprint={row.fingerprint} kind={isOpeningRow?'opening':'keyframe'} shotId={row.uses?.[0]?.shotId??''} animated={sheet.assets.some(a=>a.fullFrame&&a.fingerprint!==row.fingerprint&&a.uses[0]?.shotId===row.uses?.[0]?.shotId)} hasDialogue={scopedShots.find(q=>q.id===row.uses?.[0]?.shotId)?.sequences.some(s=>(s.kind==='dialogue'||s.kind==='narration')&&s.method==='audio')??false} refreshSignal={videoRefresh[row.fingerprint]??0} busy={busy||!!upload} onChanged={()=>{void reload();refresh();}}/>}
              {row.role==='character'&&<details><summary>Generate with a pose guide</summary>
                <form className="form" onSubmit={e=>{
                  e.preventDefault();const data=new FormData(e.currentTarget);
                  generate({...use,poseAssetId:String(data.get('pose')),poseDetect:data.get('detect')==='on',poseStrength:Number(data.get('strength'))},1,!!row.candidates.length);
                }}>
                  <label>Pose guide from project<select name="pose" required defaultValue="" disabled={busy}><option value="">Choose an imported image</option>
                    {assets.filter(a=>a.scene_id&&sceneIds.has(a.scene_id)&&['image/png','image/jpeg','image/webp'].includes(a.mime)).map(a=><option key={a.id} value={a.id}>{a.name}</option>)}
                  </select></label>
                  <label><input type="checkbox" name="detect" disabled={busy}/> Extract a pose from a photo; leave off for an existing pose map</label>
                  <label>Pose strength<input name="strength" type="number" min={.1} max={1} step={.05} defaultValue={.7}/></label>
                  {row.uses.length>1&&<p>This requirement is shared. Approving a replacement updates all linked shots.</p>}
                  <button disabled={busy||waitingKeys.has(row.fingerprint)}>Generate pose-guided candidate</button>
                </form>
              </details>}
              <label className="frame-pick">Model for this frame<select aria-label={`Model for ${name} frame ${use.frame+1}`} value={frameModels[row.fingerprint]??''} onChange={e=>setFrameModel(row.fingerprint,e.target.value)}>
                <option value="">Same as above</option><option value="sdxl">Stable Diffusion XL</option><option value="animagine">Animagine XL</option></select></label>
              {Number.isInteger(row.candidates[0]?.meta?.seed)&&<button type="button" disabled={busy||waitingKeys.has(row.fingerprint)} onClick={()=>generate({...use,frame:use.frame,seed:row.candidates[0]?.meta?.seed},1,true)}>Reuse previous seed</button>}
              </section>
            </article>;
          })}</div></div>
        </details>}
      </>}
      {!reviewOnly&&view==='Animation'&&tab==='Generate Motion'&&<>
        <h3>{audioFocus?'Audio & Effects':'Motion & Animation'}</h3>
        {!audioFocus&&<><p className="muted">Motion is assembled from approved artwork and saved timing. Camera motion is not proof of subject movement.</p>
        {preview?<SequencePlayer key={preview.shots.map(q=>q.id).join('-')} data={preview} format={project.format} seek={timelineSeek} onPosition={setTimelinePosition}/>:<div className="v2-preview-placeholder" style={{aspectRatio:project.format==='9:16'?'9/16':project.format==='1:1'?'1':'16/9'}}><Film size={36}/><strong>Shot motion preview</strong><small>Prepare a preview to inspect actual playback.</small></div>}
        <button className={actionSlot?'':'primary'} type="button" disabled={busy||!scopedShots.length} onClick={makePreview}>Generate motion preview</button>
        <MotionTimeline shots={scopedShots} adjustments={sheet.adjustments} selected={selectedMotion?.id??''} position={timelinePosition} disabled={busy} onSelect={setMotionEditId} onSeek={preview?seekPreview:undefined}/>
        {preview&&preview.shots.some(q=>q.layers.some(l=>l.actionSchedule?.states.length))&&<details><summary>Compiled action schedule · exact playback frames</summary>{preview.shots.flatMap(q=>q.layers.filter(l=>l.actionSchedule?.states.length).map(l=><section key={q.id+':'+l.id}><strong>{q.title} · {l.kind}</strong><div className="v2-action-states">{l.actionSchedule!.states.map((state,i)=><button type="button" key={i} disabled={busy} onClick={()=>seekPreview(q.playStart+state.startFrame/l.actionSchedule!.fps)}><span>{state.state}</span><small>{(state.startFrame/l.actionSchedule!.fps).toFixed(2)}–{(state.endFrame/l.actionSchedule!.fps).toFixed(2)}s</small></button>)}</div></section>))}</details>}
        {!!preview?.actionWarnings?.length&&<div role="alert" className="error">{preview.actionWarnings.map((w,i)=><p key={i}>{w.detail}</p>)}</div>}
        <div className="v2-motion-strip" aria-label="Planned keyframes">{scopedShots.flatMap(q=>rows.flatMap(row=>row.uses.filter(u=>u.shotId===q.id&&(!sequence||sequence===u.sequenceId)).map(use=>{
          const candidate=row.candidates.find(c=>isApprovedVersion(row,c))??row.candidates.find(currentCandidate),at=stateSeconds(use,row);
          const play=preview?.shots.find(p=>p.id===q.id),key=[q.id,use.sequenceId,use.actionId??'',use.actionFrame??use.frame,row.fingerprint].join(':');
          return <button type="button" className="v2-motion-keyframe" key={key} disabled={busy||!play||at==null||!!use.actionId||!!sheet.adjustments[use.sequenceId]} title={q.title+' · planned frame '+(use.frame+1)} onClick={()=>{if(play&&at!=null)seekPreview(play.playStart+at);}}>
            {candidate?<img src={media(candidate.prepared?.asset_id??candidate.id)} alt="" loading="lazy"/>:<div className="v2-missing-picture"><ImageIcon size={18}/></div>}<small>{q.title} · frame {use.frame+1}{at!=null?' · '+at+'s':''}</small><small>{row.lifecycle.approved?'Approved':'Not approved'}</small>
          </button>;
        })))}</div>
        <details className="v2-motion-settings" open={!!selectedMotion||undefined}><summary>Motion settings and advanced adjustments</summary>
        {selectedMotion&&<form className="form" key={selectedMotion.id+':'+JSON.stringify(sheet.adjustments[selectedMotion.id]??{})} onSubmit={e=>{
          e.preventDefault();const form=new FormData(e.currentTarget);
          const camera=selectedMotion.kind==='camera'?(form.get('manualCamera')==='on'?{pan:Number(form.get('pan'))/100,tilt:Number(form.get('tilt'))/100,zoom:Number(form.get('zoom'))/100,shake:Number(form.get('shake'))/100,easing:form.get('easing')}:null):undefined;
          void act('Saving motion adjustment','/adjust-motion',{sequenceId:selectedMotion.id,speed:Number(form.get('speed')??1),intensity:Number(form.get('intensity')),...(form.has('start')?{start:Number(form.get('start')),end:Number(form.get('end'))}:{}),...(camera!==undefined?{camera}:{})});
        }}><p>{selectedMotion.name} · local corrections keep approved artwork.</p>
          {selectedMotion.method==='frames'&&!selectedMotion.fullFrame&&<label>Playback speed <input name="speed" aria-label="Motion speed" type="number" min={.5} max={2} step={.05} defaultValue={sheet.adjustments[selectedMotion.id]?.speed??1}/></label>}
          {selectedMotion.kind!=='background'&&<div className="direction-grid">
            <label>Clip start (s)<input name="start" type="number" min={0} max={motionShot?.seconds} step="any" required defaultValue={sheet.adjustments[selectedMotion.id]?.start??selectedMotion.start}/></label>
            <label>Clip end (s)<input name="end" type="number" min={0} max={motionShot?.seconds} step="any" required defaultValue={sheet.adjustments[selectedMotion.id]?.end??selectedMotion.end}/></label>
          </div>}
          <label>Motion intensity <input name="intensity" type="number" min={0} max={2} step={.05} defaultValue={sheet.adjustments[selectedMotion.id]?.intensity??1}/></label>
          {selectedMotion.kind==='camera'&&<CameraControls current={sheet.adjustments[selectedMotion.id]?.camera} suggested={preview?.shots.find(q=>q.id===motionShot?.id)?.camera} disabled={busy}/>}
          <div className="inline"><button type="submit" disabled={busy}>Save motion adjustment</button>
            <button type="button" disabled={busy} onClick={()=>void act('Resetting motion adjustment','/adjust-motion',{sequenceId:selectedMotion.id,speed:1,intensity:1,...(selectedMotion.kind==='camera'?{camera:null}:{})})}>Reset</button></div>
        </form>}

        <p className="muted">Frame timing follows your approved shot plan. Full-frame keyframe cadence is authored in Creative Studio; action-frame seeking and adjusted-frame timing use the actual player scrubber. Frame interpolation is not available. Select a motion clip above to edit supported timing and intensity.</p></details>
        <button type="button" onClick={()=>openStep('Audio')}>Open Audio &amp; Effects</button></>}
        {audioFocus&&<><p className="muted">Prepare and review the selected scene or shot’s sound. Approved script wording stays in Creative Studio.</p>
        {preview&&<SequencePlayer key={preview.shots.map(q=>q.id).join('-')} data={preview} format={project.format} seek={timelineSeek} onPosition={setTimelinePosition}/>}
        <button type="button" disabled={busy||!scopedShots.length} onClick={makePreview}>Preview scene audio mix</button>
        <div className="v2-audio-timeline" aria-label="Planned audio timeline">
          {preview&&<label className="v2-timeline-scrub">Audio playhead<input type="range" min={0} max={preview.seconds} step={.01} value={Math.min(timelinePosition,preview.seconds)} onChange={e=>seekPreview(Number(e.target.value))}/><span>{timelinePosition.toFixed(2)}s</span></label>}
          {(['narration','dialogue','ambience','sound','music'] as const).map(kind=>{
            let offset=0;const duration=scopedShots.reduce((n,q)=>n+q.seconds,0);
            const clips=scopedShots.flatMap(q=>{const start=offset;offset+=q.seconds;return q.sequences.filter(s=>s.kind===kind&&s.method==='audio'&&(!sequence||sequence===s.id)).map(s=>{const a=displayAudio.find(a=>a.id===s.id),length=a?.duration!=null?Math.max(0,(a.mix.trimEnd??a.duration)-a.mix.trimStart):s.end-s.start;return {id:s.id,title:s.name,start:start+s.start,end:start+s.start+length,ready:a?.hasAudio};});});
            return <div className="v2-audio-lane" key={kind}><strong>{({narration:'Narration',dialogue:'Dialogue',ambience:'Ambience',sound:'Sound FX',music:'Scene music'})[kind]}</strong><div className="v2-audio-track">
              {clips.map(c=><button type="button" className={'v2-timeline-clip'+(c.ready?' is-ready':'')} key={c.id} aria-pressed={audioEditId===c.id} title={c.title+' · '+c.start.toFixed(2)+'–'+c.end.toFixed(2)+'s · '+(c.ready?'Ready':'Not prepared')} style={{left:duration?100*c.start/duration+'%':'0%',width:duration?100*Math.max(0,c.end-c.start)/duration+'%':'0%'}} onClick={()=>{setAudioEditId(c.id);if(preview)seekPreview(c.start);document.getElementById('cue-'+project.id+'-'+c.id)?.scrollIntoView({block:'nearest'});}}>{c.title}</button>)}
              {preview&&duration>0&&<span className="v2-playhead" aria-hidden="true" style={{left:100*Math.min(timelinePosition,duration)/duration+'%'}}/>}
            </div></div>;
          })}
          <small>Saved cue timing and source trim · {scopedShots.reduce((n,q)=>n+q.seconds,0)}s. Select a clip to locate its recording and mix controls.</small>
        </div>
        <button type="button" className="primary" disabled={busy||!displayAudio.some(a=>!a.hasAudio)} onClick={()=>void act('Preparing timed audio','/audio',scope)}>Prepare timed audio</button>
        {!displayAudio.length&&<p role="status" className="muted">No audio cues in the current selection.</p>}
        {!!displayAudio.length&&<details open><summary>Audio sources</summary>{displayAudio.map(a=>{
          const planShot=sheet.shots.find(q=>q.id===a.shotId);
          const localScene=scenes.find(s=>s.id===planShot?.localSceneId);
          return <div className="form v2-cue-card" id={'cue-'+project.id+'-'+a.id} data-selected={audioEditId===a.id} key={a.id}><strong>{a.title} · {a.hasAudio?'Ready':'Not prepared'}</strong>
            {a.assetId&&<CueMixEditor key={a.id+':'+a.assetId+':'+a.mix.revision} src={media(a.assetId)} title={a.title} duration={a.duration} mix={a.mix} speech={['dialogue','narration'].includes(a.kind)} disabled={busy||!!waveformWork} onWaveformWork={setWaveformWork} onSave={edit=>void act('Saving cue mix','/audio-mix',{sequenceId:a.id,assetId:a.assetId,revision:a.mix.revision,...edit})} onReset={()=>void act('Resetting cue mix','/audio-mix',{sequenceId:a.id,assetId:a.assetId,revision:a.mix.revision,gain:1,trimStart:0,trimEnd:null,fadeIn:0,fadeOut:0})}/>}
            {!!a.versions.length&&<details><summary>Recording history ({a.versions.length})</summary>{a.versions.map((v,i)=><div key={v.id??v.assetId+i} className="form">
              <small>{v.source} · {v.duration.toFixed(2)}s · {v.compatible?'Matches current cue':'Earlier script, voice or timing'}</small>
              <audio controls preload="none" src={media(v.assetId)} aria-label={a.title+' earlier recording'}/>
              {v.compatible&&v.id&&<button type="button" disabled={busy} onClick={()=>void act('Restoring previous recording','/audio-restore',{sequenceId:a.id,versionId:v.id})}>Restore recording</button>}
            </div>)}</details>}
            {['dialogue','narration'].includes(a.kind)&&a.language==='English'&&<label>{a.kind==='narration'?'Project narration voice':'Voice for this character'}<select disabled={busy} value={a.voice} onChange={e=>void act('Saving local voice','/voice',{sequenceId:a.id,voice:e.target.value})}>
              {!sheet.voiceOptions?.some(v=>v.id===a.voice)&&<option value={a.voice}>Saved voice (not currently available)</option>}
              {sheet.voiceOptions?.map(v=><option key={v.id} value={v.id}>{v.label}</option>)}
            </select></label>}
            {['dialogue','narration'].includes(a.kind)&&<div className="inline">
              <small>{a.engine? a.language+' · '+a.engine+' local speech': 'No local '+a.language+' voice configured. Import a recording.'}</small>
              {a.engine==='macOS system voice'&&<small>Local speech without phoneme timing. Captions use the measured audio duration.</small>}
              {a.engine&&a.hasAudio&&<button type="button" disabled={busy} onClick={()=>{
                setAsking({title:'Replace this cue with new local speech?',confirm:'Replace speech',lines:['The speech is made on this computer. No AI tokens are used.','The original recording is kept.'],
                  run:()=>void act('Regenerating local speech','/audio',{sequenceId:a.id,replaceSpeech:true})});
              }}>Regenerate this cue</button>}
            </div>}
            <form className="form" onSubmit={e=>{
              e.preventDefault();const data=new FormData(e.currentTarget);
              const transcript=String(data.get('transcript')??'').trim();
              void act('Assigning recording','/audio',{sequenceId:a.id,sourceId:data.get('recording'),analyse:data.get('analysis')==='on',...(transcript?{transcript}:{})});
            }}>
              <label>Existing recording<select required name="recording" defaultValue="" disabled={busy}>
                <option value="">Choose WAV or MP3</option>{assets.filter(x=>['audio/wav','audio/mpeg'].includes(x.mime)&&x.scene_id&&sceneIds.has(x.scene_id)).map(x=><option key={x.id} value={x.id}>{x.name}</option>)}</select></label>
              {['narration','dialogue'].includes(a.kind)&&<label>Recording transcript for captions (optional)<textarea name="transcript" maxLength={500} rows={2} disabled={busy} placeholder="Leave blank to use the approved script."/></label>}
              {a.kind==='dialogue'&&<label><input type="checkbox" name="analysis" disabled={busy}/> Analyze mouth timing with local Rhubarb (approximate; review the result)</label>}
              <button disabled={busy}>Assign recording</button>
            </form>
            {localScene&&<label>Import recording<input type="file" accept=".wav,.mp3,audio/wav,audio/mpeg" disabled={busy||!!upload} onChange={async e=>{
              const file=e.target.files?.[0];if(!file)return;
              setWork('Importing audio');setError('');
              try{await uploadSound(localScene.id,'voice',file,(done,total)=>setUpload({done,total}));refresh();setStatus('Recording imported. Assign it in the audio source list.');}
              catch(e){setError(e instanceof Error?e.message:'Could not import audio.');}
              finally{setUpload(null);setWork('');}
            }}/></label>}
          </div>;
        })}</details>}
        <button type="button" disabled={!!work} onClick={()=>openStep('Scene Preview')}>Open Scene Preview &amp; Approval</button></>}
      </>}
      {(reviewOnly||view==='Animation'&&(tab==='Scene Preview'||tab==='Review & Approval'))&&<>
        {!reviewOnly&&<><h3>Scene Preview &amp; Approval</h3>{scene&&shot&&<button type="button" disabled={!!work} onClick={()=>{setShot('');setSequence('');setActionId('');setActionFrame('');resetScopeFeedback();}}>Review whole selected scene</button>}{!preview&&<div className="v2-preview-placeholder" style={{aspectRatio:project.format==='9:16'?'9/16':project.format==='1:1'?'1':'16/9'}}><Film size={36}/><strong>{shot?'Shot':'Scene'} playback</strong><small>Assemble a preview using saved artwork and motion.</small></div>}</>}
        <button className="primary" type="button" disabled={busy||timelineDirty||!scopedShots.length} onClick={makePreview}>Preview {shot?'selected shot':scene?'selected scene':'all scenes'}</button>
        {preview?.actionWarnings?.length&&<div role="alert" className="message">Some authored action states cannot be displayed at {preview.fps} fps. Adjust their timing or choose a supported frame rate before shot approval.</div>}
        {preview&&<details><summary>Read-only production timeline</summary><ol>{preview.shots.map(q=><li key={q.id}>
          <strong>{q.title}</strong> · {q.playStart.toFixed(2)}s–{q.playEnd.toFixed(2)}s
          {!!q.actionEvents?.length&&<ul aria-label="Action events">{q.actionEvents.map((event,i)=><li key={event.actionId+':'+event.atMs+':'+i}>{event.name} · {event.eventKind} · {(q.playStart+event.atMs/1000).toFixed(3)}s</li>)}</ul>}
          <ul>{[...q.layers.map(l=>({id:l.id,label:l.kind,start:l.start,end:l.end})),...q.audio.map((a,i)=>({id:'audio'+i,label:'audio',start:a.start,end:a.start+a.duration}))].map(t=><li key={t.id}>
            {t.label} · {(q.playStart+t.start).toFixed(2)}s–{(q.playStart+t.end).toFixed(2)}s
          </li>)}</ul></li>)}</ol></details>}
        {preview&&<SequencePlayer key={preview.shots.map(q=>q.id).join('-')} data={preview} format={project.format}/>}
        {!reviewOnly&&scopeReady.some(q=>!q.approved&&!q.scenePlanApproved)&&<p className="muted" role="status">Approve this scene's shot plan in Creative Studio before approving its shots. Approved shots keep their approval.</p>}
        {!reviewOnly&&<div className="v2-readiness" aria-label="Scene readiness"><h4>Production readiness</h4>{selectedSceneVersion&&<p role="status">{selectedSceneVersion.fingerprint?(selectedSceneVersion.current?'Approved scene version · current':'Earlier approved scene version retained; review this revision before replacing it'):'No approved scene snapshot yet'} · {selectedSceneVersion.versions} saved {selectedSceneVersion.versions===1?'version':'versions'}</p>}<p><strong>{scopeReady.filter(q=>q.scenePlanApproved).length}/{scopeReady.length}</strong> shot plans approved</p><p><strong>{approved}/{rows.length}</strong> artwork requirements approved</p><p><strong>{displayAudio.filter(a=>a.hasAudio).length}/{displayAudio.length}</strong> audio cues available</p><p><strong>{scopeReady.filter(q=>q.ready||q.approved).length}/{scopeReady.length}</strong> shots technically ready</p><p className="muted">Technical readiness does not prove visual continuity or intended movement. Review actual playback before approving.</p>{blockedApproval&&<p role="status">{busy?'Wait for the current operation to finish.':!preview?.reviewVersions?'Assemble a current shot or scene preview before approving.':preview.actionWarnings?.length?'Resolve action timing warnings first.':scopeReady.some(q=>!q.approved&&q.motionBasis&&!q.motionReviewed)?'Confirm motion and continuity in Shot Selection first.':scopeReady.some(q=>!q.approved&&!q.scenePlanApproved)?'Approve the relevant shot plans in Creative Studio first.':scopeReady.some(q=>!q.ready)?'Resolve the shot readiness blockers listed below.':'No new shot versions are waiting for approval.'}</p>}</div>}
        {!reviewOnly&&<button type="button" className={actionSlot?'':'primary'} disabled={blockedApproval} onClick={approveSelection}>{shot?'Approve selected shot':scene?'Approve selected scene':'Approve all ready shots'}</button>}
        <ol className="seq-shots">{scopeReady.map(q=><li key={q.id}><strong>{scopedShots.find(s=>s.id===q.id)?.title}</strong> · <span className={'vi-pill '+(q.approved?'approved':q.ready?'locked':'')}>{q.approved?'Approved':q.ready?'Ready to review':q.reason}</span></li>)}</ol>
      </>}
    </>}
    {!sheet&&error&&<div className="form"><p role="alert" className="error">{error}</p><button type="button" disabled={!!work||!online} onClick={async()=>{setWork('Refreshing production plan');try{await reload();setError('');}catch(e){setError((e as Error).message);}finally{setWork('');}}}>Reload production plan</button>{work&&<Progress label={work}/>}</div>}
    {!reviewOnly&&sheet&&<nav className="v2-stage-footer" aria-label="Production workspace navigation"><button type="button" disabled={!!work||activeStep<=0} onClick={()=>openStep(workspaceSteps[activeStep-1]!.id)}>Previous workspace</button><span className="muted">{activeStep+1} of {workspaceSteps.length} · {workspaceSteps[activeStep]?.label}</span><button type="button" disabled={!!work||referenceGate||activeStep>=workspaceSteps.length-1} onClick={()=>openStep(workspaceSteps[activeStep+1]!.id)}>Next workspace</button></nav>}
    {frameUploadDialog()}
    {referencePrompt&&<ReferencePromptDialog project={project} rows={sheet?.references??[]} renderingStyle={sheet?.renderingStyle} artisticDirection={sheet?.artisticDirection} scope={referencePrompt} close={()=>setReferencePrompt(null)}/>}
    {referenceUploadOpen&&<BatchImageUploadDialog frames={referenceTargets(sheet?.references??[])} projectId={project.id} upload={(key,file)=>uploadReference(key.slice(4),file,()=>{})} close={async(uploaded,approved)=>{setReferenceUploadOpen(false);if(uploaded>0){await reload();refresh();setStatus(approved===uploaded?`${approved} ${approved===1?'reference':'references'} uploaded and approved.`:`${uploaded} ${uploaded===1?'reference':'references'} saved as candidates${approved?`, ${approved} approved`:''}. Review and approve the others before use.`);}}}/>}
    {batchUploadOpen&&workShot&&<BatchImageUploadDialog shot={shotFileId} frames={uploadTargets} openingKey={openingRow?.fingerprint} upload={(key,file)=>key.startsWith('ref:')?uploadReference(key.slice(4),file,()=>{}):uploadOpeningImage(project.id,key,file,()=>{},()=>{})} close={async(uploaded,approved)=>{setBatchUploadOpen(false);setExternalShot('');if(uploaded>0){await reload();refresh();setStatus(approved===uploaded?`${approved} ${approved===1?'image':'images'} uploaded and approved.`:`${uploaded} ${uploaded===1?'image':'images'} saved as candidates${approved?`, ${approved} approved`:''}. Prepare and approve the others before use.`);}}}/>}
    {shotPromptOpen&&workShot&&<ShotPromptDialog title={workShot.title} seconds={workShot.seconds} aspectRatio={project.format} style={sheet?.renderingStyle??'Not set'} states={shotPromptStates}
      options={{aspectRatio:project.format,renderingStyle:sheet?.renderingStyle,artisticDirection:sheet?.artisticDirection,projectName:project.title,sceneTitle:workShot.sceneTitle,shotTitle:workShot.title,seconds:workShot.seconds,files:shotFileId}}
      missing={shotPromptRows.flatMap(({row},index)=>row.covered||row.lifecycle.hasArtwork?[]:[index])} openingApproved={openingReused} references={shotReferenceList} unlisted={unlistedCast(workShot.cast??[],sheet?.references??[])}
      close={()=>{setShotPromptOpen(false);setExternalShot('');}}/>}
    {lookReview&&<Popup title="Review look" onClose={()=>setLookReview(null)} className="big-image"><LookReview busy={busy} required={lookReview.required} initial={lookReview.initial} onClose={()=>setLookReview(null)}
      onSave={(checks,notes)=>{const pick=lookReview;setLookReview(null);void act('Saving look review','/visual-review',{fingerprint:pick.fingerprint,candidateId:pick.candidateId,basis:pick.basis,checks,notes,confirm:true});}}
      onUseSuggestions={text=>{const pick=lookReview;setLookReview(null);setKeyframePicker({shotId:pick.shotId,targets:[pick.fingerprint],suggestions:[],custom:text});}}/></Popup>}
    {openingRow&&openingCurrent&&reviewOpening===openingCurrent.id&&<Popup title="Review Opening Frame" onClose={()=>setReviewOpening('')} className="big-image">
      <div className="big-frame"><img src={media(openingCurrent.prepared?.asset_id??openingCurrent.id)} alt="Opening artwork prepared for approval"/></div>
      <p>Check the composition, framing, and visible details against the planned opening.</p>
      {openingRow.visualContext?.state&&<p className="muted">{openingRow.visualContext.state}</p>}
      <button type="button" className="primary" disabled={busy} onClick={()=>{
        const required=openingCurrent.requiredVisualCriteria??[];
        const checks=Object.fromEntries(visualReviewCriteria.map(criterion=>[criterion.id,criterion.optional&&!required.includes(criterion.id)?'not-applicable':'pass']));
        setReviewOpening('');
        void act('Saving opening frame review','/visual-review',{fingerprint:openingRow.fingerprint,candidateId:openingCurrent.id,
          basis:openingCurrent.visualReviewBasis,checks,notes:'Opening artwork reviewed and accepted.',confirm:true});
      }}>Accept Opening Frame</button>
    </Popup>}
    {viewing&&(()=>{
      if(viewing.startsWith('gallery:')){
        const frames=shownAssets.map(({candidate:c,key,name,use,row})=>({key,src:media(showOriginal?c.id:c.prepared?.asset_id??c.id),originalSrc:media(c.id),preparedSrc:c.prepared?media(c.prepared.asset_id):undefined,title:`${name} · frame ${use.frame+1}`,note:versionStatus(row,c),alpha:c.alpha}));
        return <FrameViewer frames={frames} at={viewing} change={setViewing}/>;
      }
      const [fingerprint,version]=viewing.split(':');
      const row=rows.find(r=>r.fingerprint===fingerprint),picture=pictures.find(p=>p.key===fingerprint);
      const versions=version&&row?frameVersions(row,history[row.fingerprint]?.items).map((c,i)=>({
        key:fingerprint+':'+c.id,src:media(c.prepared?.asset_id??c.id),originalSrc:media(c.id),preparedSrc:c.prepared?media(c.prepared.asset_id):undefined,title:(picture?.title??'Frame')+' · saved image '+(i+1),note:versionStatus(row,c),alpha:row.alpha,
      })):pictures;
      return <FrameViewer frames={versions} at={viewing} change={setViewing}/>;
    })()}
    {lettering&&<TextOverlayDialog projectId={project.id} {...lettering} onCancel={()=>setLettering(null)}
      onSaved={()=>{setLettering(null);setStatus('Picture with text saved as a new version. Prepare and approve it before use.');void reload().then(refresh).catch(e=>setError(e.message));}}/>}
    {referenceInspect&&<ReferenceInspectDialog projectId={project.id} requirementIds={referenceInspect} onCancel={()=>setReferenceInspect(null)} onGenerate={inspectionId=>{setReferenceInspect(null);void act('Generating references','/projects/'+project.id+'/imagegen/batch',{inspectionId,confirm:true});}}/>}
    {inspecting&&<ReferenceInspectDialog projectId={project.id} requirementIds={inspecting.requirementIds} onCancel={()=>setInspecting(null)}
      onGenerate={inspectionId=>{const {params}=inspecting;setInspecting(null);void act('Generating references','/production-assets',{...params,inspectionId,confirm:true});}}/>}
    {asking&&<ComputeConfirmDialog title={asking.title} lines={sheet?.renderingStyle?[...asking.lines,...(asking.confirm==='Confirm generation'?['Rendering style: '+sheet.renderingStyle+', sent with every prompt. The look is checked by you, not automatically.']:[])]:asking.lines} confirm={asking.confirm} onCancel={()=>setAsking(null)} onConfirm={()=>{const run=asking.run;setAsking(null);run();}}/>}
  </section></div>;
}

import {VideoThumbnail,videoCoverageLabel} from './video-preview.tsx';
import {StyleLine} from './style-line.tsx';
import {ShotSimilarity,type ShotPreviewState} from './shot-preview.tsx';
import {scenePlayback,stillAt,type Still} from '../shared/scene-playback.ts';
import {shotImageBlock,type ShotBatchState} from '../shared/shot-batch-prompt.ts';
import {shotFileStem} from '../shared/shot-file-names.ts';
import type {BatchFrame} from '../shared/batch-upload.ts';
import {cueEnvelopeGain,type CueFade} from '../shared/cue-envelope.ts';
import {MotionTimeline,CueMixEditor,CameraControls} from './production-timelines.tsx';
import {SequenceComposition} from './sequence-composition.tsx';
import {MusicPanel} from './music-panel.tsx';
import {SceneNavigator} from './scene-navigator.tsx';
import {RecordedGeneration} from './visual-review.tsx';
import {Popup} from './popup.tsx';
import {BatchImageUploadDialog} from './batch-image-upload.tsx';
import {ShotPromptDialog} from './shot-prompt-dialog.tsx';
import {openingReference,shotReferences,unlistedCast,type ShotReference} from '../shared/shot-references.ts';
import {visualReviewCriteria} from '../shared/visual-review.ts';
import {LookReview} from './visual-review.tsx';
import type {VisualReview,VisualReviewChoice} from '../shared/visual-review.ts';
import {candidateApproved,currentCandidate,artworkStatusText} from '../shared/artwork-lifecycle.ts';
import {shotSource} from '../shared/media-source.ts';
import {ImageUploadDialog,VideoUploadDialog} from './upload-dialogs.tsx';
import type {ArtworkLifecycle} from '../shared/artwork-lifecycle.ts';
import {ReferenceWorkspace} from './reference-workspace.tsx';
import {ExternalGenerationPanel,ShotExternalButtons} from './external-generation-panel.tsx';
import {missingApproval,ownReferences,referenceTargets,ReferencePromptDialog,type ReferencePromptScope} from './reference-prompt-dialog.tsx';
import {ArtworkReview,AiAssessment,useSavedReviews} from './artwork-review.tsx';
import {TextOverlayDialog} from './text-overlay.tsx';
import {requiredText} from '../shared/text-layer.ts';
import type {TextBox,TextLayer} from '../shared/text-layer.ts';
import {createPortal} from 'react-dom';
import {oneOf,useRemembered} from './remember.ts';
import {FrameViewer,ArtworkThumbnail} from './frame-viewer.tsx';
import {ComputeConfirmDialog} from './ai-confirm.tsx';
import {referenceCounts as batchCounts} from '../shared/reference-batch.ts';
import {needsGeneration} from '../shared/reference-eligibility.ts';
import type {FrameShot} from './frame-viewer.tsx';
import {Check,CheckCheck,Wand2,ChevronDown,CircleCheck,CircleAlert,Clapperboard,Film,Image as ImageIcon,Images,Maximize2,RefreshCw,BookOpen,Clock3,Music,Play,Pause,SkipBack,SkipForward,Repeat,Maximize} from 'lucide-react';
import {useEffect,useMemo,useRef,useState,useCallback} from 'react';
import type {ReactNode} from 'react';
import {SceneLibrary} from './scene-library.tsx';
import {request,uploadSound,uploadOpeningImage,uploadReference,openingPrompt,videoPrompt,uploadFrameVideo,frameVideos,approveOpeningVideo,shotSourceVideo,useShotSourceVideo,stopShotSourceVideo,shotIntervals,useShotInterval,removeShotInterval,shotContinuity,timedCopy,changeVideoCoverage,replaceVideoCoverage,pictureReferences,type ShotInterval,type ContinuityNotes} from './api.ts';
import type {OpeningVideo} from './api.ts';
import {shotSourceAt} from '../shared/shot-source.ts';
import {sourceAt} from '../shared/source-timeline.ts';
import {Progress,type Work} from './progress.tsx';
import {runLifecycle} from './action-lifecycle.ts';
import {drawSequence,sequenceFramesAt} from '../shared/sequence-frame.ts';
import type {SequenceShot} from '../shared/sequence-frame.ts';
import type {Asset,Job,Project,Scene,ImageGenRequirement,ImageGenResult} from '../shared/model.ts';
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
type Sheet={renderingStyle?:string;artisticDirection?:string;preflight?:{policy:'guided'|'fast';capabilities:'unverified';resourceUsage?:{imageSamples:number;imageSeconds:number;acceptedGeneratedStates?:number;candidatesForAccepted?:number;generatedCandidatesPerAcceptedState?:number|null;aiByProcess:Record<string,{jobs:number;input:number;output:number;reasoning:number;inputSamples:number;outputSamples:number;reasoningSamples:number}>};summary?:{planned:number;currentSlots:number;missing:number;readyMissing:number;deferred:number;referenceBlockers:number;budgetRemaining:number|null};findings:{fingerprint:string;severity:'blocking'|'warning';code:string;detail:string}[]};openingFrameApproval?:{enabled:boolean;openings?:{fingerprint:string;approved:boolean}[];waiting:{fingerprint:string;openingFingerprint:string;shotId:string;sequenceId:string}[];readyMissing:number};selectedFps?:24|30;preparationResults?:{jobId:string;items:{fingerprint:string;candidateId:string;state:string;detail:string|null}[]}|null;failedPreparation?:{jobId:string;items:{fingerprint:string;candidateId:string;detail:string|null}[]}|null;sequences:{sequenceId:string;actionRequirements:{actionId:string;method:string;artworks:number;capabilityStatus:string;reason?:string}[]}[];voiceOptions?:{id:string;label:string}[];recoveredShots?:string[];referenceReadiness?:ReferenceNeed[];referenceNeeds?:ReferenceNeed[];missingReferences?:ReferenceNeed[];references:ImageGenRequirement[];referenceCandidates:ImageGenResult[];shots:Shot[];assets:Frame[];summary:{unsupported:number;missing:number;estimatedSeconds:number;estimate:string;measured?:boolean;exceedsBudget:boolean};budget:number|null;
  adjustments:Record<string,{speed:number;intensity:number;start?:number;end?:number;camera?:{pan:number;tilt:number;zoom:number;shake:number;easing:'smooth'|'linear'|'ease-in'|'ease-out'|'ease-in-out'}}>;audio:{id:string;title:string;shotId:string;hasAudio:boolean;kind:string;voice:string;language:string;engine:string|null;assetId:string|null;duration:number|null;mix:{revision:number;gain:number;trimStart:number;trimEnd:number|null;fadeIn:number;fadeOut:number};versions:{id:string|null;assetId:string;duration:number;created:number;compatible:boolean;source:string}[]}[];approvals:{visuals:boolean;compose:boolean;shots:Decision[]};sceneVersions?:{sceneId:string;fingerprint:string|null;approvedAt:number|null;versions:number;current:boolean}[]};
// Master audio timed on the whole-project clock: scene sound (sound effects and beds) and background music (D3, D4).
type MasterCue={src:string;start:number;duration:number;mediaStart:number;volume:number};
type Preview={missingAudio?:{id:string;title:string}[];seconds:number;fps?:24|30;titles?:{intro:{text:string;seconds:number};outro:{text:string;seconds:number};leadSeconds:number;sceneEnd:number};actionWarnings?:{actionId:string;state:string;fps:number;detail:string}[];reviewVersions?:Record<string,string>|null;motionReviewVersions?:Record<string,string>;shots:(SequenceShot&{stills?:Still[];playStart:number;playEnd:number;title:string;cues:{start:number;end:number;text:string}[];audio:{src:string;start:number;duration:number;offset:number;gain:number;fade?:CueFade}[];sourceVideo?:{candidateId:string;mime:string;src:string}|null;sourceIntervals?:{candidateId:string;startSeconds:number;endSeconds:number;trimStartSeconds:number;mime:string;src:string}[]})[]; master?:{sceneCues:MasterCue[];music:MasterCue[]}};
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
type PromptView={contentKey?:string;promptTypes?:{id:string;label:string}[];promptType?:string;onPromptTypeChange?:(type:string)=>void;label:string;kind:'image'|'video';positive:string;negative:string;seconds?:number;loadOnOpen?:boolean;references?:PromptAttachment[];warnings?:{code:string;level:string;message:string;action?:string}[];profile?:string;reloadProfile?:(profile:string,appearance:string)=>Promise<{positive:string;negative:string;warnings?:PromptView['warnings'];seconds?:number;attachments?:PromptAttachment[];assetType?:ExternalAssetType;compilerVersion?:string;renderingStyle?:string;aspectRatio?:string|null;note?:string;provenance?:string}>};

function FrameCardActions({uploadImage,uploadVideo,copyPrompt}:{uploadImage:ReactNode;uploadVideo:ReactNode;copyPrompt:ReactNode}){
  return <div className="frame-card-actions">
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

/** Whether the planned physical change is visible: this state beside the one before it. It approves nothing. */
function ComparePrecedingState({row,use,frames}:{row:Frame;use:Use;frames:Frame[]}){
  const preceding=row.visualContext&&use.frame>0?frames.find(f=>f.uses.some(u=>u.sequenceId===use.sequenceId&&u.shotId===use.shotId&&u.frame===use.frame-1)):undefined;
  if(!row.visualContext||!preceding)return null;
  const newest=(frame:Frame)=>frame.candidates.find(c=>isApprovedVersion(frame,c))??frame.candidates.find(currentCandidate);
  const sides=[{label:'Preceding state',frame:preceding,state:preceding.visualContext?.state??'Earlier composition',title:'Preceding visual state',none:'No current preceding artwork.'},
    {label:'Current state',frame:row,state:row.visualContext.state,title:'Current visual state',none:'No current artwork.'}];
  return <details className="soft-details"><summary>Compare physical progression with preceding state</summary>
    <div className="artwork-compare preceding-compare">{sides.map(side=>{const c=newest(side.frame);return <div key={side.label} className="form"><strong>{side.label}</strong><p>{side.state}</p>
      {c?<ArtworkThumbnail frame={{key:c.id,src:media(c.prepared?.asset_id??c.id),title:side.title,note:versionStatus(side.frame,c),alpha:side.frame.alpha}}/>:<small>{side.none}</small>}</div>;})}</div>
    <p className="muted">Check that the required physical change is visible while unaffected details stay consistent. This does not approve either picture.</p>
  </details>;
}

// A shot that cannot play yet shows its keyframe's picture, fitted inside the frame.
function drawStill(ctx:CanvasRenderingContext2D,w:number,h:number,image?:HTMLImageElement){
  ctx.fillStyle='#15171b';ctx.fillRect(0,0,w,h);
  if(image){
    const scale=Math.min(w/image.naturalWidth,h/image.naturalHeight),width=image.naturalWidth*scale,height=image.naturalHeight*scale;
    ctx.drawImage(image,(w-width)/2,(h-height)/2,width,height);
    return;
  }
  ctx.fillStyle='#d1d5da';ctx.font='16px sans-serif';ctx.textAlign='center';ctx.fillText('Artwork missing',w/2,h/2);
}

type SceneShot={id:string;title:string;seconds:number;basis:string;states:ShotPreviewState[];
  /** In the player for all scenes: the shot's scene and its number there. */
  scene?:string;number?:number};
type ScenePreview={key:string;data:Preview;finished:number};
// Scenes already built since the page was loaded, so opening one again does not wait for them.
const scenePreviews=new Map<string,ScenePreview>();
const sceneStills=(shot:SceneShot)=>shot.states.map(state=>({at:state.seek,src:state.asset}));

// Every shot of a scene, or of all scenes when there is no sceneId, in order, with its keyframes beside the player. The pictures show at once; motion is added when it is built.
// The whole-scene preview carries the export's sound. Until every shot is ready for it, each ready shot plays its own motion.
function ScenePlayer({base,sceneId,fps,format,style,shots,children}:{base:string;sceneId?:string;fps:24|30;format:string;style?:string|null;shots:SceneShot[];children:React.ReactNode}){
  const slot=JSON.stringify([base,sceneId??'',fps]);
  const key=JSON.stringify(shots.map(q=>[q.id,q.seconds,q.basis,q.states.map(s=>[s.key,s.seek,s.asset,s.status])]));
  const latest=useRef(shots);latest.current=shots;
  const [loaded,setLoaded]=useState(()=>scenePreviews.get(slot)),[done,setDone]=useState(0);
  const [seek,setSeek]=useState<{at:number;serial:number}>();
  const position=useRef(0),onPosition=useCallback((at:number)=>{position.current=at;},[]);
  const goTo=(at:number)=>setSeek(value=>({at,serial:(value?.serial??0)+1}));
  const current=loaded?.key===key?loaded:undefined;
  // All scenes can be many shots, and building them holds up the app, so it waits to be asked. A scene is built at once.
  const [asked,setAsked]=useState('');
  const build=!!sceneId||asked===key||!!current;
  useEffect(()=>{
    if(!build)return;
    let live=true;setDone(0);
    const show=(preview:ScenePreview)=>{scenePreviews.set(slot,preview);setLoaded(preview);goTo(position.current);};
    const cached=scenePreviews.get(slot);
    if(cached?.key===key){setLoaded(cached);return;}
    void (async()=>{
      const list=latest.current;
      const whole=()=>request<Preview>(base+'/preview',sceneId?{sceneId,fps}:{all:true,fps}).catch(()=>null);
      // Asking for the whole scene is pointless while a shot is known not to be ready.
      const all=list.every(item=>item.basis)?await whole():null;
      if(!live)return;
      if(all){show({key,data:all,finished:list.length});return;}
      const parts=[];
      let finished=0,complete=true,failed=false;
      for(const item of list){
        // A shot whose pictures are not approved cannot be built, so it is not asked for.
        const can=!!item.basis||item.states.every(state=>state.approved||state.status==='Covered by active video');
        const data=can?await request<Preview>(base+'/preview',{shotId:item.id,fps,visualOnly:true}).catch(()=>null):null;
        if(!live)return;
        if(data)finished++;
        if(!data&&item.basis)failed=true;
        if(!data||data.missingAudio?.length)complete=false;
        setDone(parts.push({id:item.id,title:item.title,seconds:item.seconds,shot:data?.shots[0],stills:sceneStills(item)}));
      }
      const upgraded=complete&&!list.every(item=>item.basis)?await whole():null;
      if(!live)return;
      const preview={key,data:upgraded??{...scenePlayback(parts),fps} as Preview,finished};
      // A ready shot that could not be read is tried again next time.
      if(failed){setLoaded(preview);goTo(position.current);}else show(preview);
    })();
    return()=>{live=false;};
  },[slot,key,build]);
  const pictures=useMemo(()=>({...scenePlayback(shots.map(item=>({id:item.id,title:item.title,seconds:item.seconds,stills:sceneStills(item)}))),fps} as Preview),[key]);
  const data=current?.data??pictures;
  const groups=shots.map((item,index)=>{
    const start=data.shots.find(q=>q.id===item.id)?.playStart??0;
    const number=item.number??index+1;
    return {id:item.id,scene:item.scene&&item.scene!==shots[index-1]?.scene?item.scene:'',name:`Shot ${number} · ${item.title}`,states:item.states.map(state=>({...state,key:item.id+':'+state.key,seek:start+state.seek,at:+(start+state.at).toFixed(2),name:state.title,title:`${item.scene?item.scene+' · ':''}Shot ${number} · ${state.title}`}))};
  });
  const states=groups.flatMap(group=>group.states);
  const waiting=current?shots.length-current.finished:0;
  return <div className={'shot-artwork-body scene-artwork-body'+(sceneId?'':' all-scenes-body')}>
    <div className="shot-preview-column">
      <SequencePlayer title={sceneId?'Scene Preview':'All Scenes Preview'} data={data} format={format} states={states} seek={seek} onPosition={onPosition}/>
      {!build?<button type="button" className="scene-add-motion" onClick={()=>setAsked(key)}><Film size={17} aria-hidden="true"/>Add motion and sound</button>
        :!current?<Progress label="Adding motion" done={done||null} total={shots.length}/>
        :<p className="muted" role="status">All {shots.length} {shots.length===1?'shot plays':'shots play'} in order.{!!waiting&&` ${waiting} ${waiting===1?'is':'are'} not ready yet and ${waiting===1?'shows its':'show their'} pictures without motion.`}</p>}
    </div>
    <div className="shot-keyframes">
      <h4>Keyframes</h4>
      <p>{states.filter(state=>state.approved).length} of {states.length} images approved</p>
      <ol aria-label={sceneId?'Scene keyframes':'All scenes keyframes'}>{groups.map(group=><li key={group.id}>
        {group.scene&&<strong className="scene-group-name">{group.scene}</strong>}
        <strong className="scene-shot-name">{group.name}</strong>
        <ol>{group.states.map(state=><li key={state.key}>
          <button type="button" className="shot-state-link" onClick={()=>goTo(state.seek)}>
            {state.src?<img src={state.src} alt="" loading="lazy"/>:<ImageIcon size={20} aria-hidden="true"/>}
            <span><span className="shot-state-name"><strong>{state.name}</strong><small>{state.at}s</small></span>{state.src&&<StyleLine compact meta={state.meta} selected={style}/>}</span>
            <span className={'vi-pill '+(state.approved||state.status==='Covered by active video'?'approved':'locked')}>{state.status}</span>
          </button>
        </li>)}</ol>
      </li>)}</ol>
      {children}
    </div>
  </div>;
}

function SequencePlayer({data,format,seek,onPosition,states,title='Shot Preview'}:{data:Preview;format:string;seek?:{at:number;serial:number};onPosition?:(at:number)=>void;states?:ShotPreviewState[];title?:'Shot Preview'|'Scene Preview'|'All Scenes Preview'}){
  const region=useRef<HTMLElement>(null);
  const settings=useRef({speed:1,loop:false});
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
      if(shot?.stills){const src=stillAt(shot.stills,t-shot.playStart)?.src;return new Set(src?[src]:[]);}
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
        }else if(shot.stills){drawStill(ctx,w,h,pool.get(stillAt(shot.stills,local)?.src??''));drawn=t;}
        else{drawSequence(ctx,w,h,shot,pool,local);drawn=t;}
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
  const picture=(state:ShotPreviewState|undefined)=>state?.src?<img src={state.src} alt={state.title}/>:<span>{state?.title??'State'} · Artwork missing</span>;
  return <section ref={region} className={states?'form shot-player':'form'} aria-label={states?title.replace('Preview','preview'):'Sequence preview'}>
    {states&&<h4>{title}</h4>}
    <div className="shot-viewer">
      <canvas ref={canvas} width={w} height={h} hidden={isDraft} className="sequence-preview" aria-label="Animated sequence"/>
      {isDraft&&<div className="shot-preview-picture" style={{aspectRatio:w/h}}>{picture(current)}</div>}
      {buffering&&!isDraft&&<Progress label="Buffering preview frames"/>}
      {failure&&<div className="inline"><p role="alert" className="error">{failure}</p><button type="button" onClick={()=>setRetry(x=>x+1)}>Retry</button></div>}
      <div className="shot-viewer-controls">
        {states?<div className="shot-timeline">
          {/* The dots sit on the slider's own track, where its thumb would be at each keyframe's time. */}
          <div className="shot-timeline-track">
            <input type="range" aria-label="Preview timeline" min={0} max={data.seconds} step={.01} value={at} style={{['--at' as string]:Math.max(0,Math.min(1,at/data.seconds))}} onChange={e=>go(+e.target.value)}/>
            <div className="shot-timeline-markers" role="group" aria-label="Keyframe positions">{states.map((state,index)=><button key={state.key} type="button" style={{['--at' as string]:Math.max(0,Math.min(1,state.seek/data.seconds))}} title={state.title+' · '+state.at+' s'} aria-label={state.title+' at '+state.at+' seconds'} aria-current={index===activeState?'step':undefined} onClick={()=>{pause();go(state.seek);}}><span aria-hidden="true"/></button>)}</div>
          </div>
          <div className="shot-timeline-scale" aria-hidden="true"><span>0 s</span><span>{data.seconds} s</span></div>
        </div>:<label className="sequence-preview-seek">Position<input type="range" aria-label="Preview position" min={0} max={data.seconds} step={.01} value={at} onChange={e=>go(+e.target.value)}/></label>}
        <div className="shot-player-buttons">
          {states&&<button type="button" aria-label="Previous keyframe" title="Previous keyframe" onClick={()=>step(-1)}><SkipBack size={16}/></button>}
          <button type="button" aria-label={isPlaying?'Pause':'Play'} title={isPlaying?'Pause':'Play'} disabled={!!failure||buffering&&!isPlaying} onClick={()=>{if(!playing.current&&time.current>=data.seconds)go(0);playing.current=!playing.current;setPlaying(playing.current);}}>{isPlaying?<Pause size={16}/>:<Play size={16}/>}</button>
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

export function SequenceProduction({project,scenes,assets,jobs,savedImagesKey,planVersion,refresh,online,reviewOnly=false,statsSlot,actionSlot,onWorkChange,onPlanShots,planning}:{project:Project;scenes:Scene[];assets:Asset[];jobs:Job[];savedImagesKey:string;planVersion?:string;refresh:()=>void;online:boolean;openImageSettings?:()=>void;reviewOnly?:boolean;statsSlot?:HTMLElement|null;actionSlot?:HTMLElement|null;onWorkChange?:(work:Work)=>void;onPlanShots?:(index?:number)=>void;planning?:{approvable:boolean;scenes:{id:string;title:string;planned:boolean;approved?:boolean;seconds?:number}[]}}){
  const base='/projects/'+project.id+'/sequences';
  const [shotSeek,setShotSeek]=useState<{shotId:string;at:number;serial:number}>();
  const [motionConfirmation,setMotionConfirmation]=useState('');
  const [timelineDirty,setTimelineDirty]=useState(false);
  const operation=useRef(false);
  const [referenceFocus,setReferenceFocus]=useState<string[]>([]);
  const [showAllReferences,setShowAllReferences]=useState(false);
  const [sheet,setSheet]=useState<Sheet|null>(null),[error,setError]=useState(''),[status,setStatus]=useState(''),[work,setWork]=useState('');
  const viewKey=project.id+(reviewOnly?'.composition':'.production');
  const [savedView,setView]=useRemembered<string>(viewKey+'.view','Visuals',oneOf('Visuals','Animation')),[savedTab,setTab]=useRemembered<string>(viewKey+'.tab','Scene Assets',oneOf('References','Scene Assets','Generate Motion','Review & Approval','Scene Preview'));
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
  const [lookReview,setLookReview]=useState<{fingerprint:string;candidateId:string;basis:string;required:string[];initial?:Record<string,VisualReviewChoice>}|null>(null);
  const [artworkAction,setArtworkAction]=useState(''),[referenceAction,setReferenceAction]=useState('');
  const [preparingJob,setPreparingJob]=useState<{id:string;label:string}|null>(null);
  const [asking,setAsking]=useState<{title:string;lines:string[];confirm:string;run:()=>void}|null>(null);
  const [lettering,setLettering]=useState<{fingerprint:string;source:string;boxes?:TextBox[];wording:string;title:string}|null>(null);
  // CR-011: the scene and shot selection is remembered per project. 'auto' means "choose the first unfinished scene" until the sheet loads.

  // Audio & Effects presents the existing audio handlers in a focused workspace.
  const [motionEditId,setMotionEditId]=useState('');
  const [audioEditId,setAudioEditId]=useState(''),[waveformWork,setWaveformWork]=useState('');
  const [timelinePosition,setTimelinePosition]=useState(0);
  const [timelineSeek,setTimelineSeek]=useState<{at:number;serial:number}>();
  const seekPreview=(at:number)=>setTimelineSeek(old=>({at,serial:(old?.serial??0)+1}));
  const [savedAudioFocus,setAudioFocus]=useRemembered<boolean>(viewKey+'.audioFocus',false,value=>typeof value==='boolean');
  const audioFocus=!referenceGate&&savedAudioFocus;
  useEffect(()=>{if(!reviewOnly&&sheet&&scene!=='auto'&&referenceGate&&(savedView!=='Visuals'||savedTab!=='References'||savedAudioFocus)){setView('Visuals');setTab('References');setAudioFocus(false);setViewing('');setSelectedCandidates({});setAsking(null);setVersions(null);}},[reviewOnly,sheet,scene,referenceGate,savedView,savedTab,savedAudioFocus]);
  // Planning is owned by Creative Studio. Production shows read-only scene plan context and a return link.
  const productionRoot=useRef<HTMLDivElement>(null);
  const savedReviews=useSavedReviews(project.id,jobs,view==='Visuals'&&!reviewOnly);
  // Phase 7: a prompt is shown in a dialog when the clipboard is unavailable, or opened from the Copy menu.
  const [promptDialog,setPromptDialog]=useState<PromptView|null>(null);
  // Phase 9: covered keyframes come from the server (an active full-shot video, or both neighbouring intervals played by clips).
  /** Phase 7: the Copy menu closes itself once an item is chosen. */
  function closeMenu(e:{currentTarget:HTMLElement}){(e.currentTarget.closest('details') as HTMLDetailsElement|null)?.removeAttribute('open');}
  /** Every external prompt route opens the shared workspace first; the workspace owns profile loading and clipboard behavior. */
  async function viewPrompt(name:string,fingerprint:string,kind:'image'|'video'='image',coverage?:'shot'|'opening'|'keyframe'){
    setError('');
    const profile=kind==='image'?'universal':'universal-video';
    const load=async(selected:string)=>{
      const p:any=kind==='image'?await openingPrompt(project.id,fingerprint,selected):await videoPrompt(project.id,fingerprint,coverage!,selected);
      const refs=kind==='image'?await pictureReferences(project.id,fingerprint).catch(()=>({attachments:[],warnings:[]})):{attachments:(p as Awaited<ReturnType<typeof videoPrompt>>).attachments??[],warnings:[]};
      return {positive:p.positive,negative:p.negative,seconds:kind==='video'?(p as Awaited<ReturnType<typeof videoPrompt>>).requiredSeconds:undefined,
        warnings:[...(p.warnings??[]),...refs.warnings],attachments:refs.attachments,
        assetType:(kind==='video'?'video':(p as Awaited<ReturnType<typeof openingPrompt>>).assetType) as ExternalAssetType|undefined,
        compilerVersion:(p as Awaited<ReturnType<typeof openingPrompt>>).compilerVersion,
        renderingStyle:(p as Awaited<ReturnType<typeof openingPrompt>>).renderingStyle,aspectRatio:(p as Awaited<ReturnType<typeof openingPrompt>>).aspectRatio,
        provenance:(p as Awaited<ReturnType<typeof openingPrompt>>).provenance,note:p.note};
    };
    const opening=sheet?.openingFrameApproval?.openings?.some(item=>item.fingerprint===fingerprint);
    const promptTypes=[{id:'image',label:'Opening / keyframe image'},...(opening?[{id:'opening',label:'Video — Opening Interval'},{id:'shot',label:'Video — Entire Shot'}]:[{id:'keyframe',label:'Video — Keyframe Interval'}])];
    setPromptDialog({contentKey:fingerprint+':'+kind+':'+(coverage??'image'),promptTypes,promptType:kind==='image'?'image':coverage,onPromptTypeChange:type=>{void viewPrompt(name,fingerprint,type==='image'?'image':'video',type==='image'?undefined:type as 'shot'|'opening'|'keyframe');},label:'External prompt · '+name,kind,profile,positive:'',negative:'',loadOnOpen:true,reloadProfile:async selected=>load(selected)});
  }
  const [shotPlayback,setShotPlayback]=useState<{key:string;loading:boolean;snapshot?:Sheet;data?:Preview;error?:string}>({key:'',loading:false});
  const [shotPlaybackRetry,setShotPlaybackRetry]=useState(0);
  const [preview,setPreview]=useState<Preview|null>(null),[upload,setUpload]=useState<{done:number;total:number}|null>(null);
  // Phase 6.1/6.2: the shared upload dialogs, open for at most one picture's image or video at a time.
  const [imageDialogFor,setImageDialogFor]=useState<string|null>(null);
  const [videoDialogFor,setVideoDialogFor]=useState<string|null>(null);
  const [videoRefresh,setVideoRefresh]=useState<Record<string,number>>({});
  const sceneIds=new Set(scenes.map(s=>s.id));
  // Sequence preparation and analysis jobs, by stored kind rather than label.
  const relevant=jobs.filter(j=>(j.project_id===project.id||!!j.scene_id&&sceneIds.has(j.scene_id))&&(j.sequence_operation==='prepare'||j.sequence_operation==='landmarks'));
  const active=relevant.find(j=>j.state==='running');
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
  const operationLabel=artworkLabel||work||waveformWork||(shotPlayback.loading?'Loading shot preview':'')||(active?.stage??'');
  const operationValue=artworkLabel?artworkValue:work||waveformWork||shotPlayback.loading?undefined:activeValue;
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
  const reviewBusy=!!work||!!referenceAction||!online;
  // Preparing artwork waits for the local job that is running.
  const prepareBusy=busy;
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
  const isCovered=(x:Frame)=>x.covered===true;
  const covered=rows.filter(isCovered).length;
  const missing=rows.filter(x=>x.lifecycle.needsGeneration&&!isCovered(x)).length;
  const waitingKeys=new Set((sheet?.openingFrameApproval?.waiting??[]).map(x=>x.fingerprint));
  const readyMissing=rows.filter(row=>row.lifecycle.needsGeneration&&!waitingKeys.has(row.fingerprint)).length;
  const deferred=rows.filter(x=>x.lifecycle.needsGeneration&&waitingKeys.has(x.fingerprint)).length;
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
  const [flash,setFlash]=useState('');
  useEffect(()=>{if(!flash)return;const timer=setTimeout(()=>setFlash(''),2500);return()=>clearTimeout(timer);},[flash]);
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
              {!shown&&!videoPreviews[row.fingerprint]&&<div className="popup-toggle">AI review <span className="pill neutral">No picture yet</span></div>}
              {!!drafts.length&&!videoPreviews[row.fingerprint]&&<button type="button" className="primary" onClick={()=>setVersions({row,use,title:name+' · Review drafts ('+drafts.length+')',items:drafts,next:null})}>Review {drafts.length===1?'draft':'drafts'} ({drafts.length})</button>}
              {/* Every frame, layered ones included, can take an uploaded picture and give its prompt. */}
              <FrameCardActions
                uploadImage={<button type="button" className={!shown?'primary':undefined} disabled={busy||!!upload} onClick={()=>setImageDialogFor(row.fingerprint)}>Upload Image</button>}
                uploadVideo={(isOpeningRow||isKeyframeRow)&&<button type="button" disabled={busy||!!upload} onClick={()=>setVideoDialogFor(row.fingerprint)}>Upload Video</button>}
                copyPrompt={<details className="copy-menu frame-copy-menu">
                  <summary aria-haspopup="menu"><Images size={15}/> Copy Prompt <ChevronDown size={15}/></summary>
                  <div className="copy-menu-items" role="menu">
                    <button type="button" role="menuitem" disabled={busy||!!upload} onClick={e=>{closeMenu(e);void viewPrompt(name,row.fingerprint,'image');}}>Copy Image Prompt</button>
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
  const statesOf=(shotId:string)=>rows.flatMap(row=>row.uses.filter(use=>use.shotId===shotId).map(use=>({row,use}))).sort(compareFrames);
  const openingOf=(states:ReturnType<typeof statesOf>)=>states.find(({use})=>use.frame===0&&sequenceById.get(use.sequenceId)?.fullFrame)??states[0];
  const shotStates=workShot?statesOf(workShot.id):[];
  const shotCoveredStates=shotStates.filter(({row})=>row.covered).length;
  const entireShotVideo=shotStates.length>0&&shotCoveredStates===shotStates.length;
  const opening=openingOf(shotStates);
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
  const visualsOf=(states:ReturnType<typeof statesOf>)=>{const first=openingOf(states);return states.map(({row,use},index):ShotPreviewState=>{
    const candidate=row.candidates.find(c=>isApprovedVersion(row,c))??row.candidates.find(currentCandidate)??row.candidates[0];
    return {meta:candidate?.meta,key:use.sequenceId+':'+(use.actionId??'')+':'+(use.actionFrame??use.frame),title:use===first?.use?'Opening Frame':`State ${index+1}`,
      at:frameTime(use,row),seek:stateSeconds(use,row,true)??frameTime(use,row),
      src:candidate?media(candidate.prepared?.asset_id??candidate.id):undefined,asset:candidate?.prepared?.asset_id??candidate?.id,approved:row.lifecycle.approved,
      status:row.covered?'Covered by active video':(row.continuityReview?'Needs continuity review':artworkStatusText(row.lifecycle))};
  });};
  const shotVisuals=visualsOf(shotStates);
  const sceneShots:SceneShot[]=scene&&scene!=='auto'&&!shot?(sheet?.shots??[]).filter(q=>q.sceneId===scene).map(q=>({id:q.id,title:q.title,seconds:q.seconds,
    basis:sheet?.approvals.shots.find(row=>row.id===q.id)?.fingerprint??'',states:visualsOf(statesOf(q.id))})):[];
  const sceneOrder=[...new Set((sheet?.shots??[]).map(q=>q.sceneId))];
  const allShots:SceneShot[]=scene===''&&!shot?(sheet?.shots??[]).map(q=>({id:q.id,title:q.title,seconds:q.seconds,
    basis:sheet?.approvals.shots.find(row=>row.id===q.id)?.fingerprint??'',states:visualsOf(statesOf(q.id)),
    scene:`Scene ${sceneOrder.indexOf(q.sceneId)+1} · ${q.sceneTitle}`,number:(sheet?.shots??[]).filter(other=>other.sceneId===q.sceneId).indexOf(q)+1})):[];
  // Everything the whole scene's prompt and upload need, built the same way as one shot's.
  const [scenePromptOpen,setScenePromptOpen]=useState(false),[sceneUploadOpen,setSceneUploadOpen]=useState(false);
  const sceneRun=(()=>{
    const all=sheet?.shots??[],list=sceneShots.map(item=>all.find(q=>q.id===item.id)!);
    const number=[...new Set(all.map(item=>item.sceneId))].indexOf(scene??'')+1;
    const states:ShotBatchState[]=[],openingPictures:ShotReference[]=[],targets:BatchFrame[]=[],openings:Record<string,string>={},missing:number[]=[];
    list.forEach((item,index)=>{
      const shotStates=statesOf(item.id),first=openingOf(shotStates);
      const firstRow=first?.row;
      const current=firstRow&&!firstRow.referenceOutdated?firstRow.candidates.find(c=>isApprovedVersion(firstRow,c))??firstRow.candidates.find(currentCandidate):undefined;
      const approvedOpening=!!firstRow?.covered||!!firstRow?.lifecycle.approved&&(sheet?.openingFrameApproval?.openings?.find(o=>o.fingerprint===firstRow.fingerprint)?.approved??true);
      const reused=!!current&&!!firstRow&&approvedOpening&&isApprovedVersion(firstRow,current);
      const unique=shotStates.filter(({row},i)=>shotStates.findIndex(other=>other.row.fingerprint===row.fingerprint)===i);
      const stem=shotFileStem({projectId:project.id,scene:number,shot:index+1});
      unique.forEach(({row,use},i)=>{
        const isFirst=use===first?.use;
        if(!row.lifecycle.hasArtwork&&!row.covered)missing.push(states.length);
        const state:ShotBatchState={shot:{number:index+1,title:item.title},number:i+1,file:`${stem}-img-${i+1}.png`,reused:isFirst&&reused,opening:isFirst,at:frameTime(use,row),
          description:row.visualContext?.state??'',framing:row.visualContext?.framing,focus:row.visualContext?.focus,subjects:(row.visualContext?.identities??[]).map(x=>x.name??'').filter(Boolean),preserve:row.visualContext?.preserve};
        states.push(state);
        if(isFirst&&current){
          const picture=openingReference(current.prepared?.asset_id??current.id,reused,shotImageBlock(state,0).join('\n'));
          openingPictures.push({...picture,id:'opening-frame-'+(index+1),name:`Shot ${index+1} · Opening Frame`,file:`shot${index+1}-${picture.file}`});
        }
        if(!targets.some(target=>target.key===row.fingerprint)){
          targets.push({key:row.fingerprint,label:`Shot ${index+1} · ${isFirst?'Opening Frame':`Keyframe ${frameTime(use,row).toFixed(2)}s`}`,approved:row.lifecycle.approved,
            at:{scene:number,shot:index+1,number:i+1},...(isFirst&&reused?{keep:true}:{})});
          if(firstRow)openings[row.fingerprint]=firstRow.fingerprint;
        }
      });
    });
    const cast=list.flatMap(item=>item.cast??[]);
    const references=[...openingPictures,...shotReferences(cast,sheet?.references??[])];
    return {number,states,missing,openings,references,unlisted:[...new Set(unlistedCast(cast,sheet?.references??[]))],
      targets:[...targets,...referenceTargets((sheet?.references??[]).filter(row=>references.some(item=>item.id===row.id)))],
      title:list[0]?.sceneTitle??'Selected scene',seconds:list.reduce((sum,item)=>sum+item.seconds,0)};
  })();
  const openingKeys=new Set(shotStates.filter(({use})=>use.frame===0&&sequenceById.get(use.sequenceId)?.fullFrame).map(({row})=>row.fingerprint));
  const allOpeningsApproved=!!openingApproved&&[...openingKeys].every(key=>{
    const row=rows.find(row=>row.fingerprint===key);
    return !!row?.covered||!!row?.lifecycle.approved&&(sheet?.openingFrameApproval?.openings?.find(item=>item.fingerprint===key)?.approved??true);
  });
  const subsequent=rows.filter(row=>!openingKeys.has(row.fingerprint));
  const missingKeyframes=subsequent.filter(row=>!row.covered&&!row.lifecycle.hasArtwork);
  const eligibleMissing=missingKeyframes.filter(row=>row.lifecycle.needsGeneration&&!waitingKeys.has(row.fingerprint));
  const reviewStates=shotStates.filter(({row})=>!row.covered&&row.lifecycle.hasArtwork&&!row.lifecycle.approved);
  const draftedStates=shotStates.filter(({row})=>!row.covered&&!row.lifecycle.approved&&row.lifecycle.hasArtwork).length;
  const focusFrame=(fingerprint:string)=>{
    setAssetStatus('all');setContactSheet(false);setViewing('');
    requestAnimationFrame(()=>{
      const frame=document.getElementById('gallery-frame-'+fingerprint);
      frame?.focus({preventScroll:true});frame?.scrollIntoView({block:'nearest'});
    });
  };
  const matchingAssets=assetEntries.filter(e=>statusMatches(e.row,e.candidate));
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
  const allCounts=batchCounts(batchRows,'required');
  function showDraftCards(){
    setReferenceFocus(batchRows.filter(r=>r.stage==='review').map(r=>r.key));
    setView('Visuals');setTab('References');
  }
  const scopeHelp=!online?'Reconnect to WanderHub to add artwork.':active?'A local production job is running.':
    !rows.length?'No images are required for this selection. Motion and audio sequences do not use still artwork.':
    missing?missing+' missing '+(missing===1?'image':'images')+'. Copy a prompt on each frame card, make the picture, then upload it.':
    unprepared||prepared?'No missing images. Prepare or review your existing artwork.':'All artwork in this selection is approved.';
  function resetScopeFeedback(){setAudioEditId('');setMotionEditId('');setTimelineSeek(undefined);setTimelinePosition(0);setPreview(null);setError('');setStatus('');setReferenceFocus([]);setShowAllReferences(false);}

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
    if(!openingCurrent&&!openingRow.lifecycle.hasArtwork)return {label:'Upload Opening Frame',help:'Copy the image prompt, make the picture, then upload it. Approve it to unlock the remaining keyframes.',
      disabled:busy,run:()=>setImageDialogFor(openingRow.fingerprint)};
    if(!openingApproved){
      if(!openingCurrent)return {label:'Review Opening Frame',help:'Review the saved opening artwork and its dependencies.',disabled:busy,run:review};
      if(!openingCurrent.prepared)return {label:'Prepare Opening Frame',help:'Prepare the saved opening image for approval.',disabled:prepareBusy,run:()=>void act('Preparing opening frame','/prepare',exact)};
      if(openingCurrent.visualReview?.status==='accepted'||openingCurrent.visualReview?.override)
        return {label:'Approve Opening Frame',help:'Approve the prepared opening image to unlock the remaining keyframes.',disabled:busy,run:()=>approveArtwork(openingRow,openingCurrent)};
      return {label:'Review Opening Frame',help:'Review the prepared opening image before approving it.',disabled:busy,
        run:()=>openingCurrent.visualReviewBasis?setReviewOpening(openingCurrent.id):review()};
    }
    if(draftedStates)return {label:`Review Keyframes (${draftedStates})`,help:'Prepare and approve the saved keyframes.',disabled:busy,run:()=>focusFrame(reviewStates[0]!.row.fingerprint)};
    if(eligibleMissing.length&&allOpeningsApproved)return {label:'Upload Missing Artwork',help:'Copy the entire shot prompt, then upload the remaining keyframes.',disabled:busy,run:()=>setBatchUploadOpen(true)};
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
  // Every picture in the current selection at once. The server leaves out pictures marked as needing correction.
  const toPrepare=rows.filter(x=>!x.covered&&x.lifecycle.canPrepare).length;
  const toApprove=rows.filter(x=>!x.covered&&x.lifecycle.canApprove&&x.lifecycle.status!=='needs-correction').length;
  const bulkArtwork=<div className="selection-buttons bulk-artwork">
    <button type="button" aria-label={`Prepare All Artwork (${toPrepare})`} disabled={prepareBusy||!toPrepare} onClick={()=>void act('Preparing all artwork','/prepare',scope)}><span className="bulk-icon"><Wand2 size={17} aria-hidden="true"/></span><span><strong>Prepare All Artwork</strong><small>{toPrepare?`${toPrepare} ready to prepare`:'Nothing to prepare'}</small></span></button>
    <button type="button" aria-label={`Approve All Artworks (${toApprove})`} disabled={busy||!toApprove} onClick={()=>setAsking({title:'Approve all artworks?',confirm:'Approve '+toApprove,run:()=>void act('Approving all artwork','/approve-frames',scope),lines:[
      toApprove===1?'1 prepared picture becomes the approved artwork.':toApprove+' prepared pictures become the approved artwork.',
      'Approving records that you accept how each one looks. Pictures marked as needing correction are left out.',
      'Affected shot approvals and previews may need to be reviewed again.',
    ]})}><span className="bulk-icon"><CheckCheck size={17} aria-hidden="true"/></span><span><strong>Approve All Artworks</strong><small>{toApprove?`${toApprove} waiting for approval`:'Nothing to approve'}</small></span></button>
  </div>;
  async function act(name:string,path:string,params:unknown,previewMode=false){
    if(operation.current)return;
    const reportArtwork=path==='/prepare'||path==='/approve-frames'||path==='/approve-shots'||path.endsWith('/sequence-retry');
    // CR-SP-006: the same lifecycle as Creative Studio (runLifecycle). The request body below is unchanged.
    await runLifecycle({
      begin:()=>{operation.current=true;setError('');setStatus('');setWork(name);if(reportArtwork)setArtworkAction(name);if(previewMode)setPreview(null);},
      // A failed shot approval reloads the sheet, so the reviewed state is current when the user retries.
      fail:message=>{setError(message);if(path==='/approve-shots'){setPreview(null);void reload().catch(()=>{});}},
      end:()=>{operation.current=false;setWork('');if(reportArtwork)setArtworkAction('');},
    },async()=>{
      if(previewMode)setPreview(await request<Preview>(base+path,params));
      else{
        const result=await request<{message?:string;id?:string}>(path.startsWith('/jobs/')||path.startsWith('/projects/')?path:base+path,params);
        if((path==='/prepare'||path.endsWith('/sequence-retry'))&&result.id)setPreparingJob({id:result.id,label:name});
        if(path!=='/confirm-shot-motion')setPreview(null);
        refresh();await reload();
        setStatus(result.message??name+' submitted. See Jobs for any background work.');
      }
    },'The sequence action did not finish.');
  }
  async function cancelProductionJob(id:string){
    if(operation.current)return;
    await runLifecycle({begin:()=>{operation.current=true;setWork('Cancelling production job');setError('');},fail:setError,end:()=>{operation.current=false;setWork('');refresh();}},async()=>{await request('/jobs/'+id+'/cancel',{});setStatus('Cancellation requested. See Jobs for the current state.');},'Could not cancel the production job.');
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
  // Five execution workspaces. Creative planning is available through a scoped return link.
  const workspaceSteps=[{id:'References',label:'Reference Artwork',Icon:BookOpen},{id:'Artwork',label:'Artwork & Keyframes',Icon:Images},{id:'Animation',label:'Motion & Animation',Icon:Clapperboard},{id:'Audio',label:'Audio & Effects',Icon:Music},{id:'Scene Preview',label:'Scene Preview & Approval',Icon:Film}] as const;
  const stepPressed=(id:string)=>id==='Audio'?workspace==='Animation'&&audioFocus:id==='Animation'?workspace==='Animation'&&!audioFocus:workspace===id;
  function openStep(id:string){
    if(id!=='References'&&referenceGate)return;
    // Keep scene and shot selection, but clear filters belonging to a different production workspace.
    if(id!==activeWorkspace){setAudioEditId('');setMotionEditId('');setTimelineSeek(undefined);setTimelinePosition(0);setSequence('');setActionId('');setActionFrame('');setSelectedCandidates({});setError('');setStatus('');}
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
  const reviewExistingArtwork=()=>{if(referenceGate)return;setAssetStatus(unprepared?'prepare':'review');setViewing('');setView('Visuals');setTab('Scene Assets');};
  const showOutdatedReferences=()=>{setReferenceFocus(batchRows.filter(r=>r.stage==='outdated').map(r=>r.key));setView('Visuals');setTab('References');};
  const primaryAction=activeWorkspace==='References'?(allCounts.missing?{label:`Copy Missing Reference Prompts (${allCounts.missing})`,disabled:!!work,run:()=>setReferencePrompt({mode:'counted',group:'all',ids:batchRows.filter(r=>needsGeneration(r.stage)).map(r=>r.key)})}:allCounts.drafts?{label:`Review References (${allCounts.drafts})`,disabled:!!work,run:showDraftCards}:allCounts.outdated?{label:`Update Outdated References (${allCounts.outdated})`,disabled:!!work,run:showOutdatedReferences}:{label:'Continue to Artwork',disabled:!!work||referenceGate,run:()=>openStep('Artwork')}):activeWorkspace==='Artwork'?(refNeeds.length?{label:`Resolve Required References (${refNeeds.length})`,disabled:!!work,run:()=>openStep('References')}:missing&&!readyMissing&&(unprepared||prepared)?{label:'Review Opening Artwork',disabled:!!work,run:reviewExistingArtwork}:unprepared||prepared?{label:'Review Artwork',disabled:!!work,run:reviewExistingArtwork}:{label:'Continue to Motion',disabled:!!work||!scopedShots.length||approved<rows.length,run:()=>openStep('Animation')}):activeWorkspace==='Animation'?{label:'Prepare Motion Preview',disabled:busy||!scopedShots.length,run:makePreview}:activeWorkspace==='Audio'?(missingAudio?{label:`Prepare Audio (${missingAudio})`,disabled:busy,run:()=>void act('Preparing timed audio','/audio',scope)}:{label:'Continue to Preview',disabled:!!work||!scopedShots.length,run:()=>openStep('Scene Preview')}):preview?.reviewVersions?{label:shot?'Approve Shot':scene?'Approve Scene':'Approve Ready Shots',disabled:blockedApproval,run:approveSelection}:{label:'Prepare Scene Preview',disabled:busy||!scopedShots.length,run:makePreview};
  const referenceTotal=displayReferenceReadiness.length;
  const referenceStats=sheet&&!reviewOnly&&referenceStage?<div className={'seq-stats is-references'+(statsSlot?' panel compact':'')} role="group" aria-label="Reference progress">
      {([[ImageIcon,'missing references',referenceCounts.missing??0,referenceCounts.missing?'warn':'good'],[RefreshCw,'outdated references',referenceCounts.outdated??0,referenceCounts.outdated?'warn':''],[Clock3,'needs approval',referenceCounts.review??0,referenceCounts.review?'warn':''],[CircleAlert,'failed references',referenceCounts.failed??0,referenceCounts.failed?'warn':''],[CircleCheck,'approved references',referenceCounts.approved??0,referenceTotal&&referenceCounts.approved===referenceTotal?'good':'']] as const).map(([Icon,label,value,tone])=>
        <div key={label} className={'seq-stat '+tone}><Icon size={18}/><strong>{value}</strong><small>{label}</small></div>)}
      <div className="seq-meter" role="progressbar" aria-label="References approved" aria-valuemin={0} aria-valuemax={referenceTotal} aria-valuenow={referenceCounts.approved??0}><span style={{width:referenceTotal?`${100*(referenceCounts.approved??0)/referenceTotal}%`:'0%'}}/></div></div>:null;
  const stats=sheet&&!reviewOnly&&!referenceStage?<div className={'seq-stats'+(statsSlot?' panel compact':'')} aria-label="Progress in this selection">
      {([[Images,'planned keyframes',requiredStates,''],[ImageIcon,'missing images',missing,missing?'warn':'good'],[CircleCheck,'keyframes approved / covered',`${approvedStates} approved${coveredStates?' · '+coveredStates+' covered':' of '+requiredStates}`,requiredStates&&approvedStates+coveredStates===requiredStates?'good':''],[Clapperboard,'shots approved',`${readyShots} of ${scopeReady.length}`,scopeReady.length&&readyShots===scopeReady.length?'good':'']] as const).map(([Icon,label,value,tone])=>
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
      </div>;
  // Scene Production: scene navigator on the left, the workspace on the right. Composition review keeps its single column.
  return <div ref={productionRoot} className={reviewOnly?undefined:'scene-production scene-production-v2'} data-workspace={reviewOnly?undefined:activeWorkspace}>
    {promptDialog&&<ExternalPromptWorkspace contentKey={promptDialog.contentKey} promptTypes={promptDialog.promptTypes} promptType={promptDialog.promptType} onPromptTypeChange={promptDialog.onPromptTypeChange} title={promptDialog.label} kind={promptDialog.kind} profile={promptDialog.profile} positive={promptDialog.positive} negative={promptDialog.negative} seconds={promptDialog.seconds} warnings={promptDialog.warnings} attachments={promptDialog.references} reload={promptDialog.reloadProfile} loadOnOpen={promptDialog.loadOnOpen} onClose={()=>setPromptDialog(null)} media={media}/>}
    {!reviewOnly&&sheet&&(sheet.shots.length>0||(planning?.scenes.length??0)>0)&&<SceneNavigator shots={sheet.shots.map(q=>({...q,approved:!!(sheet.approvals?.shots??[]).find(a=>a.id===q.id)?.approved}))} scenes={planning?.scenes} composed={!!sheet.approvals?.compose} scene={scene} shot={shot} disabled={!!work}
      onScene={id=>{setScene(id);setShot('');setSequence('');setActionId('');setActionFrame('');setSelectedCandidates({});resetScopeFeedback();}}
      onShot={id=>{setShot(id);setSequence('');setActionId('');setActionFrame('');setSelectedCandidates({});resetScopeFeedback();}}/>}
  <section className="panel form seq sequence-production-panel" aria-label={reviewOnly?'Automatic composition':'Automatic sequence production'}>
    <header className="seq-head"><span className="shots-head-icon" aria-hidden="true">{reviewOnly?<Clapperboard size={20}/>:<Film size={20}/>}</span>
      <div><h2>{reviewOnly?'Automatic composition':'Scene Production'}</h2><p className="muted">{reviewOnly?'All approved shots are placed in Creative Studio order with their planned motion and sound.':'Add the frames your shots need, then animate them.'}</p></div>
      <label>Output frame rate<select aria-label="Output frame rate" value={fps} disabled={!!work} onChange={e=>void act('Revalidating action visibility','/output-rate',{fps:Number(e.target.value)})}><option value={24}>24 fps</option><option value={30}>30 fps</option></select></label>
    </header>
    {!reviewOnly&&sheet&&actionSlot&&createPortal(<>{!(activeWorkspace==='Artwork'&&shotAction)&&<button type="button" className="primary v2-primary-action" disabled={primaryAction.disabled} onClick={primaryAction.run}>{primaryAction.label}</button>}{error&&<button type="button" className="v2-feedback-link" aria-label="See production error" title="See production error" onClick={()=>productionRoot.current?.querySelector('[data-production-error]')?.scrollIntoView({block:'center',behavior:'auto'})}><CircleAlert size={16} aria-hidden="true"/><span>See production error</span></button>}</>,actionSlot)}
    {!reviewOnly&&<>
      <div className="seq-tabs">
        <div className="seq-views is-steps" aria-label="Production workspaces">{workspaceSteps.map(({id,label,Icon})=>
          <button type="button" key={id} aria-label={label} title={id!=='References'&&referenceGate?referenceGateReason:label} aria-pressed={stepPressed(id)} disabled={!!work||id!=='References'&&referenceGate} onClick={()=>openStep(id)}><span className="asset-group-icon"><Icon size={17}/></span><span><strong>{label}</strong>{sheet&&<small>{stageSummary[id]}</small>}</span></button>)}</div>
      {sheet&&workspace!=='References'&&(view==='Visuals'?null:<details className="sequence-more-tools"><summary>Advanced animation tools</summary><nav className="sequence-sections" aria-label="Workspace sections">{actions.map(name=><button type="button" key={name} aria-pressed={tab===name} disabled={!!work} onClick={()=>{setAudioFocus(false);setTab(name);setViewing('');setPreview(null);}}>{name}</button>)}</nav></details>)}
      </div>
    </>}
    {/* The counts follow the tabs, so the figures sit beside the work they describe. */}
    {statsSlot?createPortal(referenceStats??stats,statsSlot):referenceStats??stats}
    {!sheet&&!error&&<Progress label="Reading approved sequence plan"/>}
    {sheet&&<>
      {reviewOnly&&planning&&<SceneLibrary scenes={planning.scenes}/>}
      {reviewOnly&&<MusicPanel projectId={project.id} online={online}/>}
      {reviewOnly&&sheet.approvals.visuals&&<SequenceComposition base={base} fps={fps} disabled={busy} onDirty={setTimelineDirty} onSaved={()=>{setPreview(null);void reload().catch(e=>setError(e.message));refresh();}}/>}
      {!reviewOnly&&planning&&onPlanShots&&<section className="sequence-scope-card" aria-label="Creative plan context">
        <div className="line"><div><strong>{planning.scenes.find(s=>s.id===scene)?.title??'Creative plan'}</strong><p className="muted" role="status">{scene?(planning.scenes.find(s=>s.id===scene)?.approved?'Shot plan approved':planning.scenes.find(s=>s.id===scene)?.planned?(planning.approvable?'Shot plan awaits approval in Creative Studio':'Shot plan available'):'Plan this scene in Creative Studio'):'Select a scene to view its shot plan status.'}</p></div><button type="button" disabled={!!work||!online} onClick={()=>{const index=planning.scenes.findIndex(s=>s.id===scene);onPlanShots(index>=0?index:undefined);}}> {scene?'Edit Shot Plan':'Open Scene & Shot Planning'} </button></div>
      </section>}
      {reviewOnly&&selectionControls}

      {!reviewOnly&&view==='Visuals'&&<section className="sequence-scope-card reference-selection-card" aria-label={referenceStage?'References for selection':'Artwork for selection'}>
        <header className="selection-head">
          {shotAction&&selectedShot&&openingRow?<><div>
            <p className="reference-selection-scope">Shot Selection · Shot {sheet.shots.filter(q=>q.sceneId===selectedShot.sceneId).indexOf(selectedShot)+1} · {selectedShot.sceneTitle}</p>
            <h3>{selectedShot.title}</h3>
            <small>{selectedShot.seconds}s · {selectedShot.motionIntents?.length??0} {(selectedShot.motionIntents?.length??0)===1?'movement':'movements'} · {shotStates.length} visual {shotStates.length===1?'state':'states'}</small>
          </div><span className={'vi-pill '+(openingApproved?'approved':'locked')}>{entireShotVideo?'Entire-shot video · Active':'Opening frame · '+(openingApproved?'Approved':openingRow.lifecycle.approved?'Needs review':artworkStatusText(openingRow.lifecycle))}</span></>:<div><p className="reference-selection-scope">{referenceStage?'REFERENCE ARTWORK':scopeKind.toUpperCase()+' SELECTION'}</p><h3>{referenceStage?(scene?planning?.scenes.find(s=>s.id===scene)?.title??scopedShots[0]?.sceneTitle??'Selected scene':'All scenes'):scopeTitle}</h3></div>}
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
        <div className="selection-step reference-selection-actions" role="group" aria-label="Reference tools">
          <h4>References</h4>
          {referenceGate&&<p role="status" className="reference-gate-message"><CircleAlert size={16} aria-hidden="true"/> {referenceGateReason}</p>}
          <p className="reference-counts">All references: {allCounts.missing} missing · {allCounts.drafts} to review · {allCounts.outdated} outdated · {allCounts.approved} approved</p>
          {!allCounts.missing&&<p role="status">No missing references.{allCounts.drafts>0?` Approve the ${allCounts.drafts} ${allCounts.drafts===1?'draft':'drafts'} next.`:''}</p>}
          {!allCounts.missing&&!!allCounts.drafts&&<button type="button" onClick={showDraftCards}>Review drafts ({allCounts.drafts})</button>}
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
            {!entireShotVideo&&<p>{shotStates.filter(({row})=>!row.covered&&row.lifecycle.hasArtwork).length} with a picture · {shotStates.filter(({row})=>!row.covered&&!row.lifecycle.hasArtwork).length} missing</p>}
            <ol aria-label="Visual states">{shotVisuals.map(state=><li key={state.key}>
              <button type="button" className="shot-state-link" onClick={()=>setShotSeek(value=>({shotId:selectedShot.id,at:state.seek,serial:(value?.serial??0)+1}))}>
                {state.src?<img src={state.src} alt=""/>:<ImageIcon size={20} aria-hidden="true"/>}
                <span><span className="shot-state-name"><strong>{state.title}</strong><small>{state.at}s</small></span>{state.src&&<StyleLine compact meta={state.meta} selected={sheet?.renderingStyle}/>}</span>
                <span className={'vi-pill '+(state.approved||state.status==='Covered by active video'?'approved':'locked')}>{state.status}</span>
              </button>
            </li>)}</ol>
            <div className="selection-step selection-artwork" role="group" aria-label="Artwork actions">
              <h4>Artwork Actions</h4>
              <p id="sequence-generation-help">{shotAction.help}</p>
              <button type="button" className="primary" aria-describedby="sequence-generation-help" disabled={shotAction.disabled} onClick={shotAction.run}>{shotAction.label}</button>
              {bulkArtwork}
              <ShotExternalButtons ids={{copy:'shot-copy-prompt',upload:'shot-upload-images'}} copy={()=>setShotPromptOpen(true)} upload={()=>setBatchUploadOpen(true)} copyDisabled={!shotPromptStates.length} uploadDisabled={busy||!shotFrames.length}/>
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
              <button type="button" className="shot-full-action primary" title={!shotDecision?.scenePlanApproved?'Approve the scene shot plan first':!shotDecision?.ready?'Resolve shot readiness first':!shotDecision?.motionReviewed?'Confirm motion and continuity first':undefined} disabled={busy||!shotDecision?.ready||!shotDecision.scenePlanApproved||!shotDecision.motionReviewed||shotDecision.approved} onClick={()=>void act('Approving shot','/approve-shots',{shotId:selectedShot.id,fps,expectedVersions:{[selectedShot.id]:shotDecision?.fingerprint}})}>Approve Shot</button>
            </section>
          </div>
        </div>:(()=>{const complete=rows.length>0&&approved+covered>=rows.length;const actions=<div className="selection-step selection-artwork" role="group" aria-label="Artwork actions">
          <h4>{sceneShots.length||allShots.length?'Artwork Actions':'Artwork'}</h4>
          {rows.length>0&&<div className="artwork-summary">
            <p><strong>{approved+covered}</strong> of {rows.length} {rows.length===1?'picture':'pictures'} approved</p>
            <div className="seq-meter" role="progressbar" aria-label="Pictures approved" aria-valuemin={0} aria-valuemax={rows.length} aria-valuenow={approved+covered}><span style={{width:`${100*(approved+covered)/rows.length}%`}}/></div>
            <ul>{([[missing,'missing','warn'],[unprepared,'to prepare',''],[prepared,'to review','']] as const).filter(([count])=>count>0).map(([count,label,tone])=><li key={label} className={tone}>{count} {label}</li>)}</ul>
          </div>}
          {complete?<p id="sequence-generation-help" className="artwork-complete"><CircleCheck size={18} aria-hidden="true"/>All {rows.length} {rows.length===1?'picture is':'pictures are'} approved</p>
          :<p id="sequence-generation-help">{refNeeds.length?'Artwork waits for '+refNeeds.length+' required '+(refNeeds.length===1?'reference.':'references.')+' Approve each identity once, then reuse it across shots.':scopeHelp}</p>}
          {!complete&&sheet.openingFrameApproval?.enabled&&<small role="status">Opening-frame approval enabled. {deferred?`${deferred} states wait for an approved opening image.`:'No missing states are waiting.'} {sheet.preflight?.policy==='guided'?'Prepare, visually accept and approve opening artwork to continue.':'Prepare and approve opening artwork to continue.'}</small>}
          {!!(unprepared||prepared)&&<div className="selection-buttons">
          <button type="button" className={actionSlot?'':'primary'} onClick={reviewExistingArtwork}>{unprepared?'Prepare existing artwork':'Review existing artwork'}</button>
          </div>}
          {bulkArtwork}
          {sceneShots.length>0&&<ShotExternalButtons scene ids={{copy:'scene-copy-prompt',upload:'scene-upload-images'}} copy={()=>setScenePromptOpen(true)} upload={()=>setSceneUploadOpen(true)} copyDisabled={!sceneRun.states.length} uploadDisabled={busy||!sceneRun.targets.length}/>}
        </div>;
        const played=sceneShots.length?sceneShots:allShots;
        return played.length?<ScenePlayer key={scene||'all'} base={base} sceneId={scene||undefined} fps={fps} format={project.format} style={sheet?.renderingStyle} shots={played}>{actions}</ScenePlayer>:actions;})()}
          {sheet.preflight&&<details><summary>Artwork checks</summary>{sheet.preflight.findings.filter(f=>rows.some(r=>r.fingerprint===f.fingerprint)).length?<ul>{sheet.preflight.findings.filter(f=>rows.some(r=>r.fingerprint===f.fingerprint)).map(f=><li key={f.fingerprint+':'+f.code}><strong>{f.severity==='blocking'?'Needs attention':'Warning'}:</strong> {f.detail} <button type="button" onClick={()=>{focusFrame(f.fingerprint);}}>Inspect artwork requirements</button></li>)}</ul>:<p>No prompt or visual-review findings in this selection.</p>}{!!rows.length&&<><small>{unprepared} images to prepare · {prepared} to review · {approved} artwork approved{outdated?` · ${outdated} outdated`:''}</small>{currentVisuals.length>0&&<small aria-label="Visual assessment summary">{acceptedVisuals} visually accepted · {unreviewedVisuals} awaiting visual assessment · {correctionVisuals} need visual correction</small>}</>}</details>}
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
      {isSceneAssets&&<section className="scene-assets-gallery" aria-label="Scene Assets gallery">
        <header className="scene-assets-head">
          <span className="frame-shelf-icon"><Images size={20} aria-hidden="true"/></span>
          <div><h3>Artwork &amp; Keyframes</h3><p className="muted">{scopeTitle} · {covered?`${covered} frames covered by video · ${approved} saved images approved`:`${approved} of ${rows.length} required frames approved`} · {shownAssets.length} saved {shownAssets.length===1?'version':'versions'}</p></div>
        </header>
        <div className="scene-assets-toolbar">
          <div className="segments" role="group" aria-label="Asset status">
            {(['all','approved','draft','prepare','review','correction','outdated','redo'] as const).map(state=><button type="button" key={state} aria-pressed={assetStatus===state} onClick={()=>{setAssetStatus(state);setViewing('');}}>
              {({all:'All',approved:'Approved',draft:'Drafts',prepare:'Needs preparation',review:'Needs review',correction:'Needs correction',outdated:'Outdated',redo:'Redo'})[state]}
            </button>)}
          </div>
          <small className="muted">Status filters apply to saved versions. Batch actions use the Scene, Shot and Sequence selection above.</small>
          <div className="inline scene-assets-batch" aria-label="Batch artwork actions">
            <ArtworkReview projectId={project.id} scene={scene} jobs={jobs} busy={reviewBusy} version={sheet} only="frames" toolbarOnly inline/>
            <button type="button" disabled={busy||!rows.some(a=>a.lifecycle.canPrepare)} onClick={()=>void act('Preparing frames','/prepare',scope)}>Prepare frames</button>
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
          <p className="muted">Planned {selectedAction.visualStates?.length??selectedActionStatus?.artworks??0} · With a picture {new Set(sheet.assets.flatMap(row=>row.candidates.length?row.uses.filter(use=>use.actionId===selectedAction.id).map(use=>use.actionFrame):[])).size} · Approved {new Set(sheet.assets.flatMap(row=>row.lifecycle.approved?row.uses.filter(use=>use.actionId===selectedAction.id).map(use=>use.actionFrame):[])).size}</p>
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
            const at=stateSeconds(use,row,false),waiting=waitingKeys.has(row.fingerprint),referenceBlocked=refNeeds.some(r=>r.frames.includes(row.fingerprint));
            return <article id={frameId} tabIndex={-1} key={'missing:'+row.fingerprint} className="frame-card v2-missing-frame" aria-label={parent?.title+' · missing keyframe '+(use.frame+1)}>
              {frameMediaPreview(row,use,<div className="frame-thumb"><div className="v2-missing-picture"><ImageIcon size={26}/><span>{row.covered?'Covered by active video':'Missing artwork'}</span></div><span className="frame-n">Frame {use.frame+1}{at!=null&&<> · {at} s</>}</span></div> )}
              <div className="frame-info"><strong>{parent?.title??row.role}</strong></div>
              {galleryFrameActions(row,use,parent?.title??row.role)}
              {(waiting||referenceBlocked)&&<small role="status">{waiting?'Approve the opening artwork first.':'Resolve required references first.'}</small>}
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
          {!videoPreviews[row.fingerprint]&&<label className="scene-asset-select"><input type="checkbox" checked={selectedCandidates[row.fingerprint]===c.id} disabled={busy||!currentCandidate(c)||row.referenceOutdated} onChange={e=>selectCandidate(row,c,e.target.checked)}/> Select version for batch preparation</label>}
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
            {!videoPreviews[row.fingerprint]&&row.fullFrame&&!c.outdated&&!c.sourceOutdated&&!row.referenceOutdated&&c.visualReviewBasis&&<button type="button" disabled={busy} onClick={()=>setLookReview({fingerprint:row.fingerprint,candidateId:c.id,basis:c.visualReviewBasis!,required:c.requiredVisualCriteria??[],initial:c.visualReview?.checks})}>Review look</button>}
            {!videoPreviews[row.fingerprint]&&!c.outdated&&view==='Visuals'&&<AiAssessment saved={savedReviews} busy={reviewBusy} context={row.visualContext?.state&&<p className="asset-state"><strong>State {use.frame+1}</strong> · {row.visualContext.state}</p>} item={{key:'frame:'+row.fingerprint,kind:'frame',name:sheet?.shots.find(q=>q.id===use.shotId)?.title??name,resultId:c.id,frame:use.frame,asked:{direction:row.prompt??'',prompt:c.meta?.positive??'',negative:c.meta?.negative??''}}}/>}
            {!videoPreviews[row.fingerprint]&&(!isApproved||row===openingRow&&!openingApproved&&c.id===openingCurrent?.id)&&currentCandidate(c)&&!row.referenceOutdated&&(c.prepared?<button type="button" className="primary" disabled={busy} onClick={()=>approveArtwork(row,c)}>Approve</button>:<button type="button" disabled={prepareBusy} onClick={()=>void act('Preparing scene asset','/prepare',{fingerprint:row.fingerprint,candidateId:c.id})}>Prepare for approval</button>)}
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
              <small>{versionStatus(row,c)} · {modelLabel(c.model)}{Number.isInteger(c.meta?.seed)?' · seed '+c.meta!.seed:''}</small>
              <StyleLine meta={c.meta} selected={sheet?.renderingStyle}/>
              <RecordedGeneration meta={c.meta} selectedStyle={sheet?.renderingStyle} approval={inUse?'Approved artwork':c.prepared?'Prepared candidate':'Unapproved candidate'}/>
              {inUse?<button type="button" disabled>Currently used in the shot</button>:stale?<small className="warn-text">Outdated. Kept for comparison.</small>:c.prepared?
                <button type="button" disabled={busy} onClick={()=>useVersion(row,c)}>Restore this artwork</button>:
                <button type="button" disabled={prepareBusy} onClick={()=>{keepVersion(row,c);void act('Preparing scene asset','/prepare',{fingerprint:row.fingerprint,candidateId:c.id});}}>Prepare for approval</button>}
            </div>;
          })}</div>:<p className="muted">No saved versions yet.</p>}
          {versions.items.length>1&&<CompareArtworkVersions row={versions.row} candidates={versions.items}/>}
          <ComparePrecedingState row={versions.row} use={versions.use} frames={sheet?.assets??[]}/>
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
          <p className="muted">These are image assets, not rendered video frames.</p>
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
              <p>{displayRefNeeds.length?'Add a picture for each required reference below, then approve it.':'Review reference artwork, then open Artwork & Keyframes when you are ready.'}</p></div>
            {(!!referenceFocus.length||!!scene&&!showAllReferences)&&<button type="button" onClick={()=>{setReferenceFocus([]);setShowAllReferences(true);}}>Show all references</button>}
            {scene&&showAllReferences&&<button type="button" onClick={()=>{setReferenceFocus([]);setShowAllReferences(false);}}>Show only scene references</button>}
            {scene&&!showAllReferences&&!galleryReferences.length&&<small>No linked reference images in this scene. Check any unresolved requirements above.</small>}
            <ArtworkReview projectId={project.id} scene="" jobs={jobs} busy={reviewBusy} version={sheet} only="references" toolbarOnly labels={false}/>
          </div>
          <ReferenceWorkspace onInteractivePrompt={id=>setReferencePrompt({mode:'all',group:'all',id})} projectId={project.id} rows={galleryReferences} focusIds={referenceFocus} results={sheet.referenceCandidates} busy={busy} reviewBusy={reviewBusy} saved={savedReviews} onWorkChange={onWorkChange?setReferenceAction:undefined} onChange={async()=>{setStatus('');await reload();refresh();}}/>
        </>}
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
    {flash&&<div className="job-toasts copy-flash" role="status"><div className="job-toast ok"><Check size={20} aria-hidden="true"/><strong>{flash}</strong></div></div>}
    {sceneUploadOpen&&sceneShots.length>0&&<BatchImageUploadDialog scene={{projectId:project.id,scene:sceneRun.number}} frames={sceneRun.targets} openings={sceneRun.openings} upload={(key,file)=>key.startsWith('ref:')?uploadReference(key.slice(4),file,()=>{}):uploadOpeningImage(project.id,key,file,()=>{},()=>{})} close={async(uploaded,approved)=>{setSceneUploadOpen(false);if(uploaded>0){await reload();refresh();setStatus(approved===uploaded?`${approved} ${approved===1?'image':'images'} uploaded and approved.`:`${uploaded} ${uploaded===1?'image':'images'} saved as candidates${approved?`, ${approved} approved`:''}. Prepare and approve the others before use.`);}}}/>}
    {scenePromptOpen&&sceneShots.length>0&&<ShotPromptDialog scene onCopied={setFlash} title={sceneRun.title} seconds={sceneRun.seconds} aspectRatio={project.format} style={sheet?.renderingStyle??'Not set'} states={sceneRun.states}
      options={{aspectRatio:project.format,renderingStyle:sheet?.renderingStyle??undefined,artisticDirection:sheet?.artisticDirection,projectName:project.title,sceneTitle:sceneRun.title,seconds:sceneRun.seconds,files:{projectId:project.id,scene:sceneRun.number,shot:1}}}
      missing={sceneRun.missing} openingApproved={false} references={sceneRun.references} unlisted={sceneRun.unlisted} close={()=>setScenePromptOpen(false)}/>}
    {shotPromptOpen&&workShot&&<ShotPromptDialog onCopied={setFlash} title={workShot.title} seconds={workShot.seconds} aspectRatio={project.format} style={sheet?.renderingStyle??'Not set'} states={shotPromptStates}
      options={{aspectRatio:project.format,renderingStyle:sheet?.renderingStyle,artisticDirection:sheet?.artisticDirection,projectName:project.title,sceneTitle:workShot.sceneTitle,shotTitle:workShot.title,seconds:workShot.seconds,files:shotFileId}}
      missing={shotPromptRows.flatMap(({row},index)=>row.covered||row.lifecycle.hasArtwork?[]:[index])} openingApproved={openingReused} references={shotReferenceList} unlisted={unlistedCast(workShot.cast??[],sheet?.references??[])}
      close={()=>{setShotPromptOpen(false);setExternalShot('');}}/>}
    {lookReview&&<Popup title="Review look" onClose={()=>setLookReview(null)} className="big-image"><LookReview busy={busy} required={lookReview.required} initial={lookReview.initial} onClose={()=>setLookReview(null)}
      onSave={(checks,notes)=>{const pick=lookReview;setLookReview(null);void act('Saving look review','/visual-review',{fingerprint:pick.fingerprint,candidateId:pick.candidateId,basis:pick.basis,checks,notes,confirm:true});}}
/></Popup>}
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
    {asking&&<ComputeConfirmDialog title={asking.title} lines={asking.lines} confirm={asking.confirm} onCancel={()=>setAsking(null)} onConfirm={()=>{const run=asking.run;setAsking(null);run();}}/>}
  </section></div>;
}

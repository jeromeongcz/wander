import {interactivePrompt} from '../../shared/interactive-prompt.ts';
import {armCopy} from '../copy-text.ts';
import {type Use,type Candidate,type Frame,type Sheet,type Preview,type Scope,type PromptView,type SceneShot,media,frameVersions,isApprovedVersion,versionStatus,type EditorTab} from './production-types.ts';
import type {CaptionLook} from '../../shared/caption-look.ts';
import type {PresetId} from '../../shared/camera-presets.ts';
import type {ShotPreviewState} from '../shot-preview.tsx';
import {shotImageBlock,type ShotBatchState} from '../../shared/shot-batch-prompt.ts';
import {shotFileStem} from '../../shared/shot-file-names.ts';
import type {BatchFrame} from '../../shared/batch-upload.ts';
import {openingReference,shotReferences,unlistedCast,type ShotReference} from '../../shared/shot-references.ts';
import type {VisualReviewChoice} from '../../shared/visual-review.ts';
import {currentCandidate,artworkStatusText} from '../../shared/artwork-lifecycle.ts';
import {ownReferences,referenceTargets,type ReferencePromptScope} from '../reference-prompt-dialog.tsx';
import {useSavedReviews} from '../artwork-review.tsx';
import type {TextBox} from '../../shared/text-layer.ts';
import {oneOf,useRemembered} from '../remember.ts';
import {referenceCounts as batchCounts} from '../../shared/reference-batch.ts';
import {needsGeneration} from '../../shared/reference-eligibility.ts';
import type {FrameShot} from '../frame-viewer.tsx';
import {Clapperboard,Film,Images,BookOpen,Music} from 'lucide-react';
import {useEffect,useMemo,useRef,useState} from 'react';
import {request,openingPrompt,videoPrompt,pictureReferences} from '../api.ts';
import type {Work} from '../progress.tsx';
import {runLifecycle} from '../action-lifecycle.ts';
import type {Asset,Job,Project,Scene} from '../../shared/model.ts';
import {keyframeSeconds} from '../../shared/keyframe-time.ts';
import {readTitles} from '../title-settings.ts';
import type {ExternalAssetType} from '../../shared/external-prompts/types.ts';

export type SequenceProductionProps={project:Project;scenes:Scene[];assets:Asset[];jobs:Job[];savedImagesKey:string;planVersion?:string;refresh:()=>void;online:boolean;openImageSettings?:()=>void;reviewOnly?:boolean;statsSlot?:HTMLElement|null;actionSlot?:HTMLElement|null;onWorkChange?:(work:Work)=>void;onPlanShots?:(index?:number)=>void;planning?:{approvable:boolean;scenes:{id:string;title:string;planned:boolean;approved?:boolean;seconds?:number}[]}};

/** All state, derived values and actions of Scene Production. The workspaces only read it and call it. */
export function useSequenceProduction({project,scenes,assets,jobs,savedImagesKey,planVersion,refresh,online,reviewOnly=false,statsSlot,actionSlot,onWorkChange,onPlanShots,planning}:SequenceProductionProps){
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
  const referenceGateReason=!sheet||!Array.isArray(sheet.referenceReadiness)||scene==='auto'?'Checking required reference approvals.':`Approve all ${sceneReferenceBlockers.length} remaining required reference${sceneReferenceBlockers.length===1?'':'s'}${projectReferenceNote} in Scene References before continuing.`;
  // Derive the effective workspace during rendering, so persisted tabs and scene changes cannot briefly reveal blocked artwork.
  const view=referenceGate||savedTab==='Scene Assets'?'Visuals':savedView,tab=referenceGate?'References':savedTab;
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

  const [motionEditId,setMotionEditId]=useState('');
  const [captionDraft,setCaptionDraft]=useState<{shotId:string;look:CaptionLook}|null>(null);
  // An unsaved camera choice for one shot. The shared preview draws it; nothing is sent until it is saved.
  const [cameraDraft,setCameraDraft]=useState<{shotId:string;preset:PresetId|'custom';intensity:number}|null>(null);
  const [audioEditId,setAudioEditId]=useState(''),[waveformWork,setWaveformWork]=useState('');
  const [timelinePosition,setTimelinePosition]=useState(0);
  const [timelineSeek,setTimelineSeek]=useState<{at:number;serial:number}>();
  const seekPreview=(at:number)=>setTimelineSeek(old=>({at,serial:(old?.serial??0)+1}));
  // Scene Editor's tab. Before V3, Audio & Effects was its own workspace; that remembered choice opens the audio tab once.
  const [savedAudioFocus]=useRemembered<boolean>(viewKey+'.audioFocus',false,value=>typeof value==='boolean');
  const [editorTab,setEditorTab]=useRemembered<EditorTab>(viewKey+'.editorTab',savedAudioFocus?'audio':'motion',oneOf('motion','audio','captions'));
  useEffect(()=>{if(!reviewOnly&&sheet&&scene!=='auto'&&referenceGate&&(savedView!=='Visuals'||savedTab!=='References')){setView('Visuals');setTab('References');setViewing('');setSelectedCandidates({});setAsking(null);setVersions(null);}},[reviewOnly,sheet,scene,referenceGate,savedView,savedTab]);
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
      return {positive:interactivePrompt(p.positive,{kind,project:{name:project.title,aspectRatio:project.format,renderingStyle:sheet?.renderingStyle,artisticDirection:sheet?.artisticDirection},
        references:(refs.attachments as {filename:string;label:string;available:boolean}[]).filter(item=>item.available!==false).map(item=>({file:item.filename,name:item.label}))}),negative:p.negative,seconds:kind==='video'?(p as Awaited<ReturnType<typeof videoPrompt>>).requiredSeconds:undefined,
        warnings:[...(p.warnings??[]),...refs.warnings],attachments:refs.attachments,
        assetType:(kind==='video'?'video':(p as Awaited<ReturnType<typeof openingPrompt>>).assetType) as ExternalAssetType|undefined,
        compilerVersion:(p as Awaited<ReturnType<typeof openingPrompt>>).compilerVersion,
        renderingStyle:(p as Awaited<ReturnType<typeof openingPrompt>>).renderingStyle,aspectRatio:(p as Awaited<ReturnType<typeof openingPrompt>>).aspectRatio,
        provenance:(p as Awaited<ReturnType<typeof openingPrompt>>).provenance,note:p.note};
    };
    const opening=sheet?.openingFrameApproval?.openings?.some(item=>item.fingerprint===fingerprint);
    const keyframe=sheet?.assets.some(row=>row.fingerprint===fingerprint&&row.fullFrame);
    const promptTypes=[{id:'image',label:'Opening / keyframe image'},...(opening?[{id:'opening',label:'Video — Opening Interval'},{id:'shot',label:'Video — Entire Shot'}]:keyframe?[{id:'keyframe',label:'Video — Keyframe Interval'}]:[])];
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
  const relevant=jobs.filter(j=>(j.project_id===project.id||!!j.scene_id&&sceneIds.has(j.scene_id))&&(j.sequence_operation==='prepare'||j.sequence_operation==='landmarks'||j.sequence_operation==='audio'));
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
  // The shared preview and keyframe panel serve both Scene Keyframes and Scene Editor.
  const editing=!reviewOnly&&view==='Animation'&&tab==='Generate Motion';
  const playShot=(editing||isSceneAssets&&view==='Visuals')&&shot&&!sequence&&scopedShots[0]?.sequences.some(seq=>seq.fullFrame)?scopedShots[0]:undefined;
  const selectedShot=editing?undefined:playShot;
  // Camera settings also apply to an older layered shot, which has no keyframe list.
  const motionTarget=playShot??(shot&&!sequence&&scopedShots.length===1?scopedShots[0]:undefined);
  // Missing references close the artwork step, so Scene References offers the shot's prompt and upload for a chosen shot.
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
  const playDecision=sheet?.approvals.shots.find(row=>row.id===playShot?.id);
  const playbackShotId=playShot?.id,playbackFingerprint=playDecision?.fingerprint;
  // Approval readiness can be blocked by missing image reviews even when a full-shot clip can play.
  const playbackSnapshot=playbackShotId&&!playbackFingerprint?sheet:undefined;
  const playbackKey=playbackShotId?base+':'+playbackShotId+':'+(playbackFingerprint??'unreviewed')+':'+fps+':'+JSON.stringify(playShot?.visualEffects??[]):'';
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
  const manualShot=playShot&&playDecision?.fingerprint&&preview?.reviewVersions?.[playShot.id]===playDecision.fingerprint&&
    preview.shots.length===1&&preview.shots[0]?.id===playShot.id&&!preview.titles?preview:null;
  const nativeShot=manualShot??currentPlayback?.data??null;
  const nativeVisual=nativeShot?.shots[0];
  const nativeMotionLabel=nativeVisual?.sourceVideo?'Uploaded video playback':nativeVisual?.sourceIntervals?.length?'Hybrid video / native playback':nativeVisual?.layers.some(layer=>layer.actionSchedule||layer.frames.length>1)?'Native keyframe playback'
    :nativeVisual?.layers.some(layer=>layer.travel||layer.autoMouthFrames)||nativeVisual?.effects.length?'Native motion playback'
    :nativeVisual&&(nativeVisual.camera.pan||nativeVisual.camera.tilt||nativeVisual.camera.zoom||nativeVisual.camera.shake||nativeVisual.layers.some(layer=>layer.scroll))
    ?'Native camera-only playback':'Native still playback';
  const shotDuration=playShot?.seconds??1;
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
    setView('Animation');setTab('Scene Preview');
    void act('Assembling movement preview','/preview',{shotId:q.id,all:false},true);
  }
  function inspectShotComposition(){
    const q=chosenShot??scopedShots[0];if(!q)return;
    setView('Animation');setTab('Scene Preview');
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
      if(displayAudio.some(cue=>!cue.hasAudio))return {label:'Prepare shot audio',help:'The active video covers every visual state. Prepare the planned audio before motion confirmation and shot approval.',disabled:busy,run:()=>openEditor('audio')};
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
  async function act(name:string,path:string,params:unknown,previewMode=false){
    if(operation.current)return false;
    let succeeded=false;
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
      succeeded=true;
    },'The sequence action did not finish.');
    return succeeded;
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
  // Four workspaces. Creative planning is available through a scoped return link.
  const workspaceSteps=[{id:'References',label:'Scene References',Icon:BookOpen},{id:'Artwork',label:'Scene Keyframes',Icon:Images},{id:'Editor',label:'Scene Editor',Icon:Clapperboard},{id:'Scene Preview',label:'Scene Preview',Icon:Film}] as const;
  function openStep(id:string){
    if(id!=='References'&&referenceGate)return;
    // Keep scene and shot selection, but clear filters belonging to a different production workspace.
    if(id!==activeWorkspace){setAudioEditId('');setMotionEditId('');setTimelineSeek(undefined);setTimelinePosition(0);setSequence('');setActionId('');setActionFrame('');setSelectedCandidates({});setError('');setStatus('');}
    show(id);
  }
  function show(which:string){
    if(which!=='References'&&referenceGate)return;
    const destination:Record<string,[string,string]>={References:['Visuals','References'],Artwork:['Visuals','Scene Assets'],Editor:['Animation','Generate Motion'],'Scene Preview':['Animation','Scene Preview']};
    const [nextView,nextTab]=destination[which]??['Visuals','Scene Assets'];
    setView(nextView);setTab(nextTab);setViewing('');setPreview(null);
  }
  const activeWorkspace=view==='Visuals'?(tab==='References'?'References':'Artwork'):(tab==='Scene Preview'||tab==='Review & Approval'?'Scene Preview':'Editor');
  // Changing tab inside the editor keeps the preview, playhead and unsaved input.
  function openEditor(next:EditorTab){setEditorTab(next);if(activeWorkspace!=='Editor')openStep('Editor');}
  const activeStep=workspaceSteps.findIndex(s=>s.id===activeWorkspace);
  useEffect(()=>{const nav=productionRoot.current?.querySelector<HTMLElement>('.seq-views.is-steps');const button=nav?.querySelector<HTMLElement>('[aria-pressed="true"]');if(!nav||!button||nav.scrollWidth<=nav.clientWidth)return;const n=nav.getBoundingClientRect(),b=button.getBoundingClientRect();if(b.left<n.left)nav.scrollLeft+=b.left-n.left;else if(b.right>n.right)nav.scrollLeft+=b.right-n.right;},[activeWorkspace,sheet!==null]);
  const previewSelection={all:!(scene||shot),sceneId:scene||undefined,shotId:shot||undefined,fps};
  const makePreview=()=>void act('Assembling preview','/preview',{...previewSelection,composition:reviewOnly,...(reviewOnly?{titles:readTitles(project.id)}:{})},true);
  const scopeReady=sheet?.approvals.shots.filter(q=>scopedShots.some(s=>s.id===q.id))??[];
  const selectedSceneVersion=scene?sheet?.sceneVersions?.find(v=>v.sceneId===scene):undefined;
  const canRecordSceneVersion=!!scene&&!shot&&!!scopeReady.length&&scopeReady.every(q=>q.ready&&q.scenePlanApproved)&&!selectedSceneVersion?.current;
  const blockedApproval=busy||scopeReady.some(q=>!q.approved&&q.motionBasis&&!q.motionReviewed)||!preview?.reviewVersions||!!preview.actionWarnings?.length||(!scopeReady.some(q=>q.ready&&!q.approved)&&!canRecordSceneVersion)||scopeReady.some(q=>!q.approved&&!q.scenePlanApproved)||!!(scene||shot)&&scopeReady.some(q=>!q.ready);
  const approveSelection=()=>void act('Approving shot versions','/approve-shots',{sceneId:scene||undefined,shotId:shot||undefined,fps,expectedVersions:preview?.reviewVersions??undefined});
  const withImage=rows.filter(a=>a.lifecycle.hasArtwork).length;


  const readyShots=scopeReady.filter(q=>q.approved).length;
  const missingAudio=displayAudio.filter(a=>!a.hasAudio).length;
  const sceneRefs=scene?sceneReferenceReadiness:(sheet?.referenceReadiness??[]);
  const stageSummary:Record<string,string>={References:sceneRefs.length?sceneRefs.filter(r=>r.stage==='approved').length+'/'+sceneRefs.length+' approved':'Inspect requirements',Artwork:approvedStates+' approved'+(coveredStates?' · '+coveredStates+' covered by video':' of '+requiredStates+' keyframes'),Editor:activeWorkspace==='Editor'&&preview?'Preview prepared':displayAudio.length?(displayAudio.length-missingAudio)+'/'+displayAudio.length+' audio cues ready':'Motion, audio and captions','Scene Preview':readyShots+'/'+scopeReady.length+' shots approved'};
  const reviewExistingArtwork=()=>{if(referenceGate)return;setAssetStatus(unprepared?'prepare':'review');setViewing('');setView('Visuals');setTab('Scene Assets');};
  const showOutdatedReferences=()=>{setReferenceFocus(batchRows.filter(r=>r.stage==='outdated').map(r=>r.key));setView('Visuals');setTab('References');};
  const primaryAction=activeWorkspace==='References'?(allCounts.missing?{label:`Copy Missing Reference Prompts (${allCounts.missing})`,disabled:!!work,run:()=>{armCopy();setReferencePrompt({mode:'counted',group:'all',ids:batchRows.filter(r=>needsGeneration(r.stage)).map(r=>r.key)});}}:allCounts.drafts?{label:`Review References (${allCounts.drafts})`,disabled:!!work,run:showDraftCards}:allCounts.outdated?{label:`Update Outdated References (${allCounts.outdated})`,disabled:!!work,run:showOutdatedReferences}:{label:'Continue to Keyframes',disabled:!!work||referenceGate,run:()=>openStep('Artwork')}):activeWorkspace==='Artwork'?(refNeeds.length?{label:`Resolve Required References (${refNeeds.length})`,disabled:!!work,run:()=>openStep('References')}:missing&&!readyMissing&&(unprepared||prepared)?{label:'Review Opening Artwork',disabled:!!work,run:reviewExistingArtwork}:unprepared||prepared?{label:'Review Artwork',disabled:!!work,run:reviewExistingArtwork}:{label:'Continue to Scene Editor',disabled:!!work||!scopedShots.length||approved<rows.length,run:()=>openStep('Editor')}):activeWorkspace==='Editor'&&editorTab==='motion'?{label:'Prepare Motion Preview',disabled:busy||!scopedShots.length,run:makePreview}:activeWorkspace==='Editor'?(editorTab==='audio'&&missingAudio?{label:`Prepare Audio (${missingAudio})`,disabled:busy,run:()=>void act('Preparing timed audio','/audio',scope)}:{label:'Continue to Preview',disabled:!!work||!scopedShots.length,run:()=>openStep('Scene Preview')}):preview?.reviewVersions?{label:shot?'Approve Shot':scene?'Approve Scene':'Approve Ready Shots',disabled:blockedApproval,run:approveSelection}:{label:'Prepare Scene Preview',disabled:busy||!scopedShots.length,run:makePreview};
  const referenceTotal=displayReferenceReadiness.length;
  return {captionDraft,setCaptionDraft,motionTarget,cameraDraft,setCameraDraft,editing,playShot,playDecision,project,scenes,assets,jobs,savedImagesKey,planVersion,refresh,online,reviewOnly,statsSlot,actionSlot,onWorkChange,onPlanShots,planning,base,shotSeek,setShotSeek,motionConfirmation,setMotionConfirmation,timelineDirty,setTimelineDirty,operation,referenceFocus,setReferenceFocus,showAllReferences,setShowAllReferences,sheet,setSheet,error,setError,status,setStatus,work,setWork,viewKey,savedView,setView,savedTab,setTab,assetStatus,setAssetStatus,actionId,setActionId,actionFrame,setActionFrame,selectedCandidates,setSelectedCandidates,contactSheet,setContactSheet,showOriginal,setShowOriginal,scene,setScene,shot,setShot,sequence,setSequence,sceneReferenceFrames,sceneReferenceReadiness,sceneReferenceBlockers,projectReferenceBlockers,projectReferenceNote,referencesReady,referenceGate,referenceGateReason,view,tab,isSceneAssets,history,setHistory,viewing,setViewing,reviewOpening,setReviewOpening,lookReview,setLookReview,artworkAction,setArtworkAction,referenceAction,setReferenceAction,preparingJob,setPreparingJob,asking,setAsking,lettering,setLettering,motionEditId,setMotionEditId,audioEditId,setAudioEditId,waveformWork,setWaveformWork,timelinePosition,setTimelinePosition,timelineSeek,setTimelineSeek,seekPreview,productionRoot,savedReviews,promptDialog,setPromptDialog,closeMenu,viewPrompt,shotPlayback,setShotPlayback,shotPlaybackRetry,setShotPlaybackRetry,preview,setPreview,upload,setUpload,imageDialogFor,setImageDialogFor,videoDialogFor,setVideoDialogFor,videoRefresh,setVideoRefresh,sceneIds,relevant,active,preparing,activePreparation,activeArtworkJob,waitingForPreparation,artworkLabel,artworkDone,artworkTotal,artworkValue,activeValue,operationLabel,operationValue,jobsKey,reload,fps,versions,setVersions,loadOlder,openVersionHistory,pinned,setPinned,keepVersion,useVersion,busy,reviewBusy,prepareBusy,scope,scopedShots,inScope,rows,stateCount,requiredStates,approvedStates,coveredStates,displayAudio,selectedMotion,motionShot,chosenShot,selectedAction,selectedActionStatus,isCovered,covered,missing,waitingKeys,readyMissing,deferred,prepared,unprepared,approved,currentVisuals,acceptedVisuals,correctionVisuals,unreviewedVisuals,outdated,scopeKind,scopeTitle,assetEntries,redoVersions,statusMatches,sequenceById,stateSeconds,selectedShot,externalShot,setExternalShot,externalPick,setExternalPick,flash,setFlash,referencePrompt,setReferencePrompt,referenceUploadOpen,setReferenceUploadOpen,referenceRows,openExternalShot,externalShots,workShot,sequenceOrder,frameTime,videoPreviews,setVideoPreviews,compareFrames,statesOf,openingOf,shotStates,shotCoveredStates,entireShotVideo,opening,openingRow,shotFrames,batchUploadOpen,setBatchUploadOpen,shotPromptRows,shotPromptStates,shotPromptOpen,setShotPromptOpen,openingCurrent,openingApproved,openingReused,openingState,shotFileId,shotReferenceList,uploadTargets,shotDecision,playbackShotId,playbackFingerprint,playbackSnapshot,playbackKey,currentPlayback,manualShot,nativeShot,nativeVisual,nativeMotionLabel,shotDuration,stillPreview,motionConfirmationKey,visualsOf,shotVisuals,sceneShots,sceneOrder,allShots,scenePromptOpen,setScenePromptOpen,sceneUploadOpen,setSceneUploadOpen,sceneRun,openingKeys,allOpeningsApproved,subsequent,missingKeyframes,eligibleMissing,reviewStates,draftedStates,focusFrame,matchingAssets,newestId,cardRank,shownAssets,galleryEntries,selectedAssets,selectedNeedPreparation,canLoadVersions,firstVisibleVersion,hiddenVersionRows,selectCandidate,prepareSelected,retryPreparation,previewSelectedMovement,inspectShotComposition,scopeFrames,refNeeds,referenceReadiness,requiredSceneIds,referenceStage,displayRefNeeds,displayReferenceReadiness,galleryReferences,referenceCounts,projectReferenceRows,sceneReferenceRows,batchRows,allCounts,showDraftCards,scopeHelp,resetScopeFeedback,shotAction,pictures,act,cancelProductionJob,approveArtwork,workspaceSteps,openStep,show,activeWorkspace,activeStep,previewSelection,makePreview,scopeReady,selectedSceneVersion,canRecordSceneVersion,blockedApproval,approveSelection,withImage,readyShots,missingAudio,sceneRefs,stageSummary,reviewExistingArtwork,showOutdatedReferences,primaryAction,referenceTotal,editorTab,setEditorTab,openEditor};
}
export type Production=ReturnType<typeof useSequenceProduction>;

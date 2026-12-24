import {useEffect,useMemo,useState} from 'react';
import {ArrowLeft,Scissors} from 'lucide-react';
import {request} from '../api.ts';
import {Progress} from '../progress.tsx';
import {ProductionReferences,type ReferenceDesk} from '../production-references.tsx';
import {isMust,type Finding} from '../../shared/shot-check.ts';
import {AudioCueCard} from './audio-cue-card.tsx';
import {AudioMixingCard} from './audio-mixing-card.tsx';
import {CaptionsPanel} from './captions-panel.tsx';
import {ClonedNarrationCard,WaitingLine} from './cloned-narration-card.tsx';
import {SequencePlayer} from './sequence-player.tsx';
import {ShotApproval} from './shot-approval.tsx';
import {StickStageEditor,type Stage} from './stick-stage-editor.tsx';
import type {Preview} from './production-types.ts';
import type {Production} from './use-production.ts';

/** One shot on its own: watch it, and either approve it or change what is in it. Unsaved changes show in the player. */
function ShotWork({production,shotId,edit,onApproved}:{production:Production;shotId:string;edit:boolean;onApproved:()=>void}){
  const {sheet,base,fps,project}=production,shot=sheet!.shots.find(q=>q.id===shotId),decision=sheet!.approvals.shots.find(q=>q.id===shotId);
  const [loaded,setLoaded]=useState<{key:string;data?:Preview;error?:string}>({key:''}),[draft,setDraft]=useState<Stage|null>(null);
  const key=JSON.stringify([shotId,fps,shot?.stage,decision?.fingerprint]);
  useEffect(()=>{let live=true;request<Preview>(base+'/preview',{shotId,fps,visualOnly:true}).then(data=>{if(live)setLoaded({key,data});},e=>{if(live)setLoaded({key,error:e instanceof Error?e.message:'The shot could not be played.'});});return()=>{live=false;};},[key]);
  const data=useMemo(()=>loaded.data&&draft?{...loaded.data,shots:loaded.data.shots.map(q=>({...q,stick:{...(q as {stick?:object}).stick,stage:draft}}))} as Preview:loaded.data,[loaded.data,draft]);
  if(!shot)return null;
  return <><div className="stick-player">{loaded.key!==key?<Progress label="Loading the shot"/>:loaded.error?<p role="alert" className="error">{loaded.error}</p>:<SequencePlayer data={data!} format={project.format}/>}</div>
    {!edit&&<section aria-label="Shot approval" className="form"><ShotApproval production={production} shotId={shotId} shown={loaded.key===key&&!!loaded.data?.motionReviewVersions?.[shotId]&&loaded.data.motionReviewVersions[shotId]===decision?.motionBasis} onApproved={onApproved}/></section>}
    {edit&&<StickStageEditor key={shotId} production={production} shot={shot} onPreview={(_id,stage)=>setDraft(stage)} openActions/>}</>;
}

/** The tool that puts a finding right, inside the check popup, so nobody has to leave it. */
export function ShotFix({production,finding,note,references,onBack,onNext}:{production:Production;finding:Finding;note?:string;references?:ReferenceDesk;onBack:()=>void;onNext:()=>void}){
  const {sheet,act,busy,work,active,error,status,project,online}=production;if(!sheet)return null;
  const {line,shotId,cueId}=finding,cue=sheet.audio.find(a=>a.id===cueId),shot=sheet.shots.find(q=>q.id===(shotId??cue?.shotId)),sequence=shot?.sequences.find(s=>s.id===cueId);
  const missing=sheet.audio.filter(a=>!a.hasAudio&&!a.pending).length,cuts=sheet.audio.some(a=>a.pending&&!a.pending.trimmed);
  const captions=finding.tab==='Captions';
  return <div className="shot-fix">
    <button type="button" className="shot-fix-back" onClick={onBack}><ArrowLeft size={15} aria-hidden="true"/> Back to the list</button>
    <p>{finding.text}{note&&<small className="muted"> {note}</small>}</p>
    {(work||active)&&<Progress label={work||active!.stage} done={work?undefined:active!.done} total={work?undefined:active!.total}/>}
    {error?<p role="alert" className="error">{error}</p>:status&&<p role="status" className="muted">{status}</p>}
    {finding.tab==='References'?references?<ProductionReferences project={project} desk={references} style={sheet.renderingStyle??''} online={online}/>:<Progress label="Loading references"/>
    :line==='recorded'?<>{missing>0&&<button type="button" className="primary" disabled={busy} onClick={()=>void act('Generating voice takes','/audio',{speechOnly:true})}>Generate {missing} missing {missing===1?'recording':'recordings'}</button>}<ClonedNarrationCard production={production} open/></>
    :line==='music'?<AudioMixingCard production={production}/>
    :captions?<CaptionsPanel production={production}/>
    :cue&&shot?<>
      {cue.pending?.overlong&&cuts&&<button type="button" className="primary" disabled={busy} onClick={()=>void act('Trimming silence','/audio-fit',{waiting:true})}><Scissors size={15} aria-hidden="true"/> Trim silence from every waiting line</button>}
      {cue.pending&&<ul className="cloned-review"><WaitingLine production={production} cue={cue}/></ul>}
      {cue.pending?.overlong&&!cuts&&<p className="muted">There is no silence left to trim. Shorten the words below, or give the shot more time in Creative Studio.</p>}
      {sequence&&<AudioCueCard production={production} cue={cue} shot={shot} sequence={sequence}/>}</>
    :shotId?<ShotWork production={production} shotId={shotId} edit={line!=='approved'} onApproved={onNext}/>
    :<p className="muted">{isMust(finding)?'Open the scene to put this right.':'Nothing to change here.'}</p>}
  </div>;
}

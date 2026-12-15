import {ChevronLeft,ChevronRight} from 'lucide-react';
import {useEffect,useState} from 'react';
import {FrameViewer} from '../frame-viewer.tsx';
import {VideoPlayer} from '../video-preview.tsx';
import {Popup} from '../popup.tsx';
import {Progress} from '../progress.tsx';
import {frameVideos,shotIntervals,shotSourceVideo,type OpeningVideo} from '../api.ts';
import {currentCandidate} from '../../shared/artwork-lifecycle.ts';
import {CandidateActions,frameKind} from './frame-actions.tsx';
import {media,modelLabel,isApprovedVersion} from './production-types.ts';
import type {KeyItem} from './keyframe-panel.tsx';
import type {Production} from './use-production.ts';

type Found={key:string;video?:OpeningVideo;active:boolean;error?:string};

// The video this frame shows: the shot's active source, the interval clip it owns, or an upload waiting for review.
async function frameVideo(production:Production,item:KeyItem):Promise<Omit<Found,'key'>>{
  const project=production.project.id,shotId=item.use.shotId,kind=frameKind(production,item.row);
  const [source,{intervals}]=await Promise.all([shotSourceVideo(project,shotId),shotIntervals(project,shotId)]);
  const openings=production.sheet?.openingFrameApproval?.openings??[];
  const opening=production.sheet?.assets.find(row=>row.uses.some(use=>use.shotId===shotId)&&openings.some(o=>o.fingerprint===row.fingerprint));
  if(source.active&&opening){
    const video=(await frameVideos(project,opening.fingerprint,'opening')).find(v=>v.id===source.candidateId);
    if(video)return {video,active:true};
  }
  const interval=intervals.find(v=>v.fingerprint===item.row.fingerprint);
  if(kind){
    const list=(await frameVideos(project,item.row.fingerprint,kind)).filter(v=>v.state!=='discarded'&&(!v.kind||v.kind==='video'));
    if(interval){const video=list.find(v=>v.id===interval.candidateId);if(video)return {video,active:true};}
    // Without a picture, an uploaded video is all there is to look at.
    if(!item.src&&list[0])return {video:list[0],active:false};
  }
  return {active:false};
}

/** One frame full size, or its video, with its status, its source and the explicit review steps. Looking approves nothing. */
export function KeyframePreview({production,items,at,change}:{production:Production;items:KeyItem[];at:string;change:(key:string)=>void}){
  const {videoRefresh}=production;
  const i=items.findIndex(item=>item.key===at),item=items[i];
  const [found,setFound]=useState<Found>();
  useEffect(()=>{
    if(!item)return;
    let live=true;
    frameVideo(production,item).then(value=>{if(live)setFound({key:item.key,...value});}).catch(error=>{if(live)setFound({key:item.key,active:false,error:(error as Error).message});});
    return()=>{live=false;};
  },[item?.key,videoRefresh]);
  if(!item)return null;
  if(found?.key!==item.key)return <Popup title="Keyframe preview" onClose={()=>change('')}><Progress label="Loading preview"/></Popup>;
  const candidate=item.row.candidates.find(c=>isApprovedVersion(item.row,c))??item.row.candidates.find(currentCandidate)??item.row.candidates[0];
  const step=(d:number)=>change(items[(i+d+items.length)%items.length]!.key);
  const details=<>
    <dl className="keyframe-preview-details">
      <div><dt>Frame</dt><dd>{item.label}</dd></div><div><dt>Shot</dt><dd>{item.shotTitle}</dd></div><div><dt>Time</dt><dd>{item.at} s</dd></div>
      <div><dt>Status</dt><dd>{item.status}</dd></div>
      <div><dt>Source</dt><dd>{found.video?'Uploaded video · '+found.video.name+(found.active?' · in use':''):candidate?modelLabel(candidate.model):'None yet'}</dd></div>
    </dl>
    {found.error&&<p role="alert" className="error">{found.error}</p>}
    {!found.video&&candidate&&<div className="keyframe-preview-actions"><CandidateActions production={production} row={item.row} use={item.use} name={item.label} candidate={candidate} approved={isApprovedVersion(item.row,candidate)}/></div>}
  </>;
  if(found.video)return <VideoPlayer key={item.key} project={production.project.id} video={found.video} active={found.active} close={()=>change('')}>
    <div className="viewer-nav">
      <button type="button" aria-label="Previous frame" disabled={items.length<2} onClick={()=>step(-1)}><ChevronLeft size={18} aria-hidden="true"/></button>
      <p className="muted">{item.label} · {i+1} of {items.length}</p>
      <button type="button" aria-label="Next frame" disabled={items.length<2} onClick={()=>step(1)}><ChevronRight size={18} aria-hidden="true"/></button>
    </div>
    {details}
  </VideoPlayer>;
  const picture=(entry:KeyItem)=>{
    const c=entry.row.candidates.find(x=>isApprovedVersion(entry.row,x))??entry.row.candidates.find(currentCandidate)??entry.row.candidates[0];
    return {key:entry.key,src:entry.src??'',title:entry.label,note:entry.shotTitle,alpha:!!c?.alpha,originalSrc:c?media(c.id):undefined,preparedSrc:c?.prepared?media(c.prepared.asset_id):undefined};
  };
  return <FrameViewer label="Keyframe preview" frames={items.map(picture)} at={item.key} change={change}>{details}</FrameViewer>;
}

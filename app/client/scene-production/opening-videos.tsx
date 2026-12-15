import {VideoThumbnail,videoCoverageLabel} from '../video-preview.tsx';
import {Popup} from '../popup.tsx';
import {shotSource} from '../../shared/media-source.ts';
import {VideoUploadDialog} from '../upload-dialogs.tsx';
import {useEffect,useRef,useState,type ReactNode} from 'react';
import {frameVideos,approveOpeningVideo,shotSourceVideo,useShotSourceVideo,stopShotSourceVideo,shotIntervals,useShotInterval,removeShotInterval,shotContinuity,timedCopy,changeVideoCoverage,replaceVideoCoverage,type ShotInterval,type ContinuityNotes,type OpeningVideo} from '../api.ts';

/** Phase 3B: videos for one opening frame. Uploading never activates a clip; approval records it and changes nothing in production. */
export function OpeningVideos({project,fingerprint,kind,shotId,animated,hasDialogue,refreshSignal,busy,onChanged,compact=false,fallback,frameLabel,onPreviewChange,onCoverageWork,pictureApproved=false}:{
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

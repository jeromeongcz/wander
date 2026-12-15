import {ShotReview} from './shot-review.tsx';
import {SequencePlayer} from './sequence-player.tsx';
import type {Production} from './use-production.ts';
import {Film} from 'lucide-react';

/** Preview, readiness and approval. Also the preview of Automatic composition. */
export function ScenePreviewPanel({production}:{production:Production}){
  const {setScene,project,reviewOnly,actionSlot,timelineDirty,sheet,work,setActionId,setActionFrame,scene,shot,setShot,setSequence,view,tab,preview,busy,scopedShots,rows,displayAudio,approved,resetScopeFeedback,makePreview,scopeReady,selectedSceneVersion,blockedApproval,approveSelection}=production;
  if(!sheet)return null;
  const first=scopedShots[0];
  const resetScope=()=>{setSequence('');setActionId('');setActionFrame('');resetScopeFeedback();};
  return <>
      {(reviewOnly||view==='Animation'&&(tab==='Scene Preview'||tab==='Review & Approval'))&&<>
        {!reviewOnly&&<><h3>Scene Preview</h3>
          <div className="motion-actions" role="group" aria-label="Playback scope">
            <button type="button" disabled={!!work||!first} aria-pressed={!!shot} onClick={()=>{if(first){setScene(first.sceneId);setShot(first.id);}resetScope();}}>This shot</button>
            <button type="button" disabled={!!work||!first} aria-pressed={!shot&&!!scene} onClick={()=>{if(first)setScene(scene||first.sceneId);setShot('');resetScope();}}>Whole scene</button>
            <button type="button" disabled={!!work} aria-pressed={!shot&&!scene} onClick={()=>{setScene('');setShot('');resetScope();}}>All scenes</button>
          </div>{!preview&&<div className="v2-preview-placeholder" style={{aspectRatio:project.format==='9:16'?'9/16':project.format==='1:1'?'1':'16/9'}}><Film size={36}/><strong>{shot?'Shot':'Scene'} playback</strong><small>Assemble a preview using saved artwork and motion.</small></div>}</>}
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
        <h4>Shot review</h4>
        <ShotReview production={production}/>
      </>}
    </>;
}

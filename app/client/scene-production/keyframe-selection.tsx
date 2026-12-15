import {SequencePlayer} from './sequence-player.tsx';
import {ScenePlayer} from './scene-player.tsx';
import type {Production} from './use-production.ts';
import {BulkArtwork} from './bulk-artwork.tsx';
import {StyleLine} from '../style-line.tsx';
import {ShotSimilarity} from '../shot-preview.tsx';
import {ShotExternalButtons} from '../external-generation-panel.tsx';
import {CircleCheck,Image as ImageIcon} from 'lucide-react';
import {Progress} from '../progress.tsx';

/** Artwork & Keyframes: one shot with its player and keyframes, or a scene’s player and artwork actions. */
export function KeyframeSelection({production}:{production:Production}){
  const {project,actionSlot,base,shotSeek,setShotSeek,motionConfirmation,setMotionConfirmation,sheet,scene,setShotPlaybackRetry,fps,busy,scopedShots,rows,approvedStates,covered,missing,deferred,prepared,unprepared,approved,currentVisuals,acceptedVisuals,correctionVisuals,unreviewedVisuals,outdated,selectedShot,shotStates,shotCoveredStates,entireShotVideo,openingRow,shotFrames,setBatchUploadOpen,shotPromptStates,setShotPromptOpen,shotDecision,currentPlayback,nativeShot,nativeVisual,nativeMotionLabel,stillPreview,motionConfirmationKey,shotVisuals,sceneShots,allShots,setScenePromptOpen,setSceneUploadOpen,sceneRun,focusFrame,refNeeds,referenceStage,scopeHelp,shotAction,act,reviewExistingArtwork}=production;
  if(!sheet)return null;
  return <>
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
              <BulkArtwork production={production}/>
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
          <BulkArtwork production={production}/>
          {sceneShots.length>0&&<ShotExternalButtons scene ids={{copy:'scene-copy-prompt',upload:'scene-upload-images'}} copy={()=>setScenePromptOpen(true)} upload={()=>setSceneUploadOpen(true)} copyDisabled={!sceneRun.states.length} uploadDisabled={busy||!sceneRun.targets.length}/>}
        </div>;
        const played=sceneShots.length?sceneShots:allShots;
        return played.length?<ScenePlayer key={scene||'all'} base={base} sceneId={scene||undefined} fps={fps} format={project.format} style={sheet?.renderingStyle} shots={played}>{actions}</ScenePlayer>:actions;})()}
          {sheet.preflight&&<details><summary>Artwork checks</summary>{sheet.preflight.findings.filter(f=>rows.some(r=>r.fingerprint===f.fingerprint)).length?<ul>{sheet.preflight.findings.filter(f=>rows.some(r=>r.fingerprint===f.fingerprint)).map(f=><li key={f.fingerprint+':'+f.code}><strong>{f.severity==='blocking'?'Needs attention':'Warning'}:</strong> {f.detail} <button type="button" onClick={()=>{focusFrame(f.fingerprint);}}>Inspect artwork requirements</button></li>)}</ul>:<p>No prompt or visual-review findings in this selection.</p>}{!!rows.length&&<><small>{unprepared} images to prepare · {prepared} to review · {approved} artwork approved{outdated?` · ${outdated} outdated`:''}</small>{currentVisuals.length>0&&<small aria-label="Visual assessment summary">{acceptedVisuals} visually accepted · {unreviewedVisuals} awaiting visual assessment · {correctionVisuals} need visual correction</small>}</>}</details>}
        </div>}
    </>;
}

import {media,isApprovedVersion} from './production-types.ts';
import {SequencePlayer} from './sequence-player.tsx';
import type {Production} from './use-production.ts';
import {MotionTimeline,CameraControls} from '../production-timelines.tsx';
import {currentCandidate} from '../../shared/artwork-lifecycle.ts';
import {Film,Image as ImageIcon} from 'lucide-react';

/** Motion preview, timeline and per-clip settings. */
export function MotionAnimationPanel({production}:{production:Production}){
  const {project,actionSlot,sheet,sequence,setMotionEditId,timelinePosition,setTimelinePosition,timelineSeek,seekPreview,audioFocus,preview,busy,scopedShots,rows,selectedMotion,motionShot,stateSeconds,act,openStep,makePreview}=production;
  if(!sheet)return null;
  return <>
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
    </>;
}

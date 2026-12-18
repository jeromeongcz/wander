import type {Production} from './use-production.ts';
import {MotionReview} from './motion-review.tsx';
import {cameraSequence} from './camera-sequence.ts';
import {MotionTimeline,CameraControls} from '../production-timelines.tsx';
import {cameraPresets,presetCamera,savedCameraChoice,type PresetId} from '../../shared/camera-presets.ts';
import {MotionEffectsPanel} from './motion-effects-panel.tsx';

// What actually moves in the playback, never more than it shows.
function motionSource(visual:NonNullable<Production['nativeVisual']>|undefined){
  if(!visual)return 'Shown once the shot preview can play';
  if(visual.sourceVideo)return 'Imported full-shot video';
  if(visual.sourceIntervals?.length)return 'Imported interval video, with native playback between clips';
  if(visual.layers.some(layer=>layer.actionSchedule||layer.frames.length>1))return 'Approved full-frame keyframes';
  const camera=visual.camera;
  return camera.pan||camera.tilt||camera.zoom||camera.shake||visual.effects.length||visual.layers.some(layer=>layer.scroll||layer.travel)
    ?'Supported procedural movement or effects':'Intentional still';
}

/** The camera and intensity of the shot in the shared preview. */
function CameraSimple({production}:{production:Production}){
  const {sheet,motionTarget:target,playDecision,nativeVisual,cameraDraft,setCameraDraft,setPreview,act,busy,onPlanShots,planning,scene}=production;
  if(!target)return <p className="muted">Choose a shot to change its camera movement.</p>;
  const shot=sheet!.shots.filter(q=>q.sceneId===target.sceneId).indexOf(target)+1;
  const sequence=cameraSequence(target),saved=sequence&&sheet!.adjustments[sequence.id],stored=savedCameraChoice(saved);
  const draft=cameraDraft?.shotId===target.id?cameraDraft:undefined,choice=draft??stored;
  const video=!!nativeVisual?.sourceVideo;
  const changed=!!draft&&(draft.preset!==stored.preset||draft.intensity!==stored.intensity);
  const choose=(next:{preset:PresetId|'custom';intensity:number})=>setCameraDraft({shotId:target.id,...next});
  const save=(body:Record<string,unknown>)=>void act('Saving motion adjustment','/adjust-motion',{sequenceId:sequence!.id,...body}).then(()=>{setCameraDraft(null);setPreview(null);});
  const timing={...(saved?.start===undefined?{}:{start:saved.start}),...(saved?.end===undefined?{}:{end:saved.end})};
  const editPlan=onPlanShots&&<button type="button" disabled={busy} onClick={()=>{const index=planning?.scenes.findIndex(item=>item.id===scene)??-1;onPlanShots(index>=0?index:undefined);}}>Edit Shot Plan</button>;
  return <>
    <h4>Camera movement · Shot {shot} · {target.title}</h4>
    <dl className="motion-source"><dt>Active motion source</dt><dd>{motionSource(nativeVisual)}</dd></dl>
    <div className="motion-planned"><strong>Planned movement</strong>
      {target.motionIntents?.length?<ul>{target.motionIntents.map(intent=><li key={intent.id}>{intent.visible} <small>{intent.start}–{intent.end}s · {intent.coverage==='covered'?'Covered by the plan':'Not covered: '+intent.reason}</small></li>)}</ul>
        :<p className="muted">No subject movement is planned for this shot.</p>}
    </div>
    {!sequence?<><p className="muted">This shot plans no camera movement. Camera settings come from the shot plan.</p>{editPlan}</>
    :video?<p className="muted">The imported video keeps its own movement, so camera settings do not apply.</p>
    :<>
      <div className="camera-presets" role="group" aria-label="Camera movement">{cameraPresets.map(preset=><button type="button" key={preset.id} disabled={busy} aria-pressed={choice.preset===preset.id}
        onClick={()=>choose({preset:preset.id,intensity:choice.intensity})}><span className="camera-demo" data-move={preset.id} aria-hidden="true"><i/></span><span>{preset.label}</span></button>)}</div>
      {choice.preset==='custom'&&<p className="muted">A custom camera setting is saved. Edit it in Advanced motion settings, or choose a preset to replace it.</p>}
      <label className="motion-intensity">Motion intensity
        <input type="range" min={0} max={200} step={5} value={Math.round(choice.intensity*100)} disabled={busy||choice.preset==='static'||choice.preset==='custom'} onChange={event=>choose({preset:choice.preset,intensity:Number(event.target.value)/100})}/>
        <output>{Math.round(choice.intensity*100)}%</output></label>
      <small className="muted">100% is the planned intensity.</small>
      <p className="muted">Camera movement and zoom move the picture. They do not animate a character.</p>
      {changed&&<p role="status">Previewing an unsaved change.{choice.preset==='planned'&&stored.preset!=='planned'?' Save to see the planned movement.':''}</p>}
      {changed&&playDecision?.approved&&<p role="status" className="warn-text">Saving needs a new motion review and approval for this shot.</p>}
      <div className="motion-actions">
        <button type="button" className="primary" disabled={busy||!changed} onClick={()=>save({speed:saved?.speed??1,intensity:choice.intensity,...timing,
          camera:choice.preset==='custom'?saved?.camera??null:presetCamera(choice.preset,choice.intensity)})}>Save changes</button>
        <button type="button" disabled={busy||!changed} onClick={()=>setCameraDraft(null)}>Discard</button>
        <button type="button" disabled={busy||!saved&&!draft} onClick={()=>save({speed:1,intensity:1,camera:null})}>Reset to planned</button>
      </div>
    </>}
    <MotionReview production={production}/>
  </>;
}

/** Scene Editor's Motion & Animation tab: the simple camera controls, then every exact setting behind one disclosure. */
export function MotionAnimationPanel({production}:{production:Production}){
  const {actionSlot,sheet,setMotionEditId,timelinePosition,seekPreview,preview,busy,scopedShots,selectedMotion,motionShot,act,makePreview,openEditor}=production;
  if(!sheet)return null;
  return <>
        <CameraSimple production={production}/>
        <MotionEffectsPanel production={production}/>
        <button className={actionSlot?'':'primary'} type="button" disabled={busy||!scopedShots.length} onClick={makePreview}>Generate motion preview</button>
        {!!preview?.actionWarnings?.length&&<div role="alert" className="error">{preview.actionWarnings.map((w,i)=><p key={i}>{w.detail}</p>)}</div>}
        <details className="v2-motion-settings"><summary>Advanced motion settings</summary>
        <p className="muted">Exact timing, playback speed, easing and camera amounts. Motion is assembled from approved artwork and saved timing.</p>
        <MotionTimeline shots={scopedShots} adjustments={sheet.adjustments} selected={selectedMotion?.id??''} position={timelinePosition} disabled={busy} onSelect={setMotionEditId} onSeek={preview?seekPreview:undefined}/>
        {preview&&preview.shots.some(q=>q.layers.some(l=>l.actionSchedule?.states.length))&&<details><summary>Compiled action schedule · exact playback frames</summary>{preview.shots.flatMap(q=>q.layers.filter(l=>l.actionSchedule?.states.length).map(l=><section key={q.id+':'+l.id}><strong>{q.title} · {l.kind}</strong><div className="v2-action-states">{l.actionSchedule!.states.map((state,i)=><button type="button" key={i} disabled={busy} onClick={()=>seekPreview(q.playStart+state.startFrame/l.actionSchedule!.fps)}><span>{state.state}</span><small>{(state.startFrame/l.actionSchedule!.fps).toFixed(2)}–{(state.endFrame/l.actionSchedule!.fps).toFixed(2)}s</small></button>)}</div></section>))}</details>}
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
        <p className="muted">Frame timing follows your approved shot plan. Frame interpolation is not available. Select a motion clip above to edit supported timing and intensity.</p></details>
        <button type="button" onClick={()=>openEditor('audio')}>Open Audio &amp; Effects</button>
    </>;
}

import type {Production} from './use-production.ts';
import type {EditorTab} from './production-types.ts';
import {cameraSequence} from './camera-sequence.ts';
import {cameraPresets,savedCameraChoice} from '../../shared/camera-presets.ts';
import {captionPreset,resolveCaptionLook} from '../../shared/caption-look.ts';
import {effectKind} from '../../shared/sequence-readiness.ts';

/** One line per shot in the final review: what plays, what is missing, and where to fix it. Nothing here approves. */
export function ShotReview({production}:{production:Production}){
  const {sheet,scopedShots,scopeReady,displayAudio,setScene,setShot,openStep,openEditor,onPlanShots,planning,busy}=production;
  if(!sheet)return null;
  return <ol className="shot-reviews">{scopeReady.map(decision=>{
    const shot=scopedShots.find(q=>q.id===decision.id)!;
    const cues=displayAudio.filter(cue=>cue.shotId===shot.id),ready=cues.filter(cue=>cue.hasAudio).length;
    const sequence=cameraSequence(shot),camera=savedCameraChoice(sequence&&sheet.adjustments[sequence.id]);
    const effects=shot.sequences.filter(item=>item.method==='procedural'&&item.kind!=='camera'&&effectKind(item)&&(sheet.adjustments[item.id]?.intensity??1)>0);
    const level=(scope:string,target:string)=>sheet.captions.styles.find(x=>x.scope===scope&&x.targetId===target)?.style;
    const look=resolveCaptionLook([level('project',''),level('scene',shot.sceneId),level('shot',shot.id)]);
    const unconfirmed=!decision.approved&&!!decision.motionBasis&&!decision.motionReviewed;
    // Selecting the shot first, so the place that opens is about this shot.
    const select=()=>{setScene(shot.sceneId);setShot(shot.id);};
    const go=(tab:EditorTab)=>{select();openEditor(tab);};
    const creative=()=>{const index=planning?.scenes.findIndex(item=>item.id===shot.sceneId)??-1;onPlanShots?.(index>=0?index:undefined);};
    const artwork=sheet.assets.filter(frame=>frame.uses.some(use=>use.shotId===shot.id)&&frame.lifecycle.needsGeneration).length;
    const fix=decision.approved?null
      :!decision.scenePlanApproved&&onPlanShots?{label:'Fix in Creative Studio',run:creative}
      :artwork?{label:'Fix in Scene Keyframes',run:()=>{select();openStep('Artwork');}}
      :ready<cues.length?{label:'Fix in Audio & Effects',run:()=>go('audio')}
      :unconfirmed?{label:'Confirm movement',run:()=>go('motion')}:null;
    return <li key={shot.id} data-review-shot={shot.id}>
      <div className="audio-cue-head"><strong>{shot.title}</strong><span className={'vi-pill '+(decision.approved?'approved':decision.ready?'locked':'')}>{decision.approved?'Approved':decision.ready?'Ready to review':'Blocked'}</span></div>
      <dl className="review-facts">
        <dt>Motion</dt><dd>{sequence?cameraPresets.find(item=>item.id===camera.preset)?.label??'Custom camera setting':'No camera movement'}{camera.preset!=='custom'&&camera.intensity!==1?` · ${Math.round(camera.intensity*100)}%`:''}{decision.motionBasis?decision.motionReviewed||decision.approved?' · movement confirmed':' · movement not confirmed':''}</dd>
        <dt>Audio</dt><dd>{cues.length?`${ready} of ${cues.length} audio cues ready`:'No audio cues'}</dd>
        <dt>Effects</dt><dd>{effects.length?effects.map(item=>item.name).join(', '):'None'}</dd>
        <dt>Captions</dt><dd>{!sheet.captions.enabled||!look.enabled?'Off':captionPreset(look.preset).label+' · '+look.position}</dd>
      </dl>
      {!decision.approved&&!decision.ready&&decision.reason&&<p className="warn-text">{decision.reason}</p>}
      <div className="motion-actions">
        {fix&&<button type="button" className="primary" disabled={busy} onClick={fix.run}>{fix.label}</button>}
        <button type="button" onClick={()=>{select();openStep('References');}}>Scene References</button>
        <button type="button" onClick={()=>{select();openStep('Artwork');}}>Scene Keyframes</button>
        <button type="button" onClick={()=>go('motion')}>Scene Editor</button>
        {onPlanShots&&<button type="button" disabled={busy} onClick={creative}>Creative Studio</button>}
      </div>
    </li>;
  })}</ol>;
}

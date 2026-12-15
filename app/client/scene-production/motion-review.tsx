import type {Production} from './use-production.ts';
import {ShotSimilarity} from '../shot-preview.tsx';

/** The human motion and continuity review of the shot in the shared preview, with its approval. */
export function MotionReview({production}:{production:Production}){
  const {playShot,playDecision,statesOf,visualsOf,nativeShot,nativeMotionLabel,motionConfirmation,setMotionConfirmation,busy,act,fps}=production;
  if(!playShot)return null;
  const states=statesOf(playShot.id),covered=states.filter(({row})=>row.covered).length,entire=!!states.length&&covered===states.length;
  const approved=states.filter(({row})=>!row.covered&&row.lifecycle.approved).length;
  const confirmationKey=playShot.id+':'+playDecision?.motionBasis;
  return <section className="shot-motion-review" aria-label="Motion review">
              <h4>Motion Review</h4>
              {!!playShot.motionIntents?.length&&<div className="shot-movement-card">{playShot.motionIntents.map(intent=><p key={intent.id}><strong>{intent.start}–{intent.end}s</strong> · {intent.visible}</p>)}</div>}
              <div className="shot-validation-rows">
                <div><span>Artwork</span><strong>{entire?'Covered by entire-shot video':`${approved} approved · ${covered} covered`}</strong></div>
                <div><span>Playback</span><strong>{nativeShot?nativeMotionLabel:'Not reviewed'}</strong></div>
                <div><span>Motion &amp; continuity</span><strong>{playDecision?.motionReviewed?'Confirmed':'Needs confirmation'}</strong></div>
              </div>
              <div className="shot-motion-warnings"><ShotSimilarity states={visualsOf(states)} exempt={entire||!(playShot.motionIntents?.length)&&!playShot.sequences.some(seq=>seq.method==='frames'&&(seq.poses.length>1||seq.actions?.length))}/>
              {!nativeShot&&<small>{playDecision?.reason??'Load native playback to review this shot.'}</small>}
              {playDecision?.ready&&!playDecision.scenePlanApproved&&<small>Approve the scene’s shot plan before approving this shot.</small>}
              {playDecision?.ready&&!playDecision.motionReviewed&&<small>Confirm motion and continuity before approving this shot.</small>}
              {playDecision?.approved&&<small>Changes to artwork or timing require a new motion review.</small>}</div>
              {nativeShot&&playDecision?.motionBasis===nativeShot.motionReviewVersions?.[playShot.id]&&playDecision?.motionBasis&&!playDecision.motionReviewed&&<>
                <label><input type="checkbox" checked={motionConfirmation===confirmationKey} onChange={event=>setMotionConfirmation(event.target.checked?confirmationKey:'')}/> I reviewed the intended movement and continuity.</label>
                <button type="button" disabled={busy||motionConfirmation!==confirmationKey} onClick={()=>{setMotionConfirmation('');void act('Saving motion review','/confirm-shot-motion',{shotId:playShot.id,fps,basis:playDecision.motionBasis,confirmed:true});}}>Confirm Motion &amp; Continuity</button>
              </>}
              <button type="button" className="shot-full-action primary" title={!playDecision?.scenePlanApproved?'Approve the scene shot plan first':!playDecision?.ready?'Resolve shot readiness first':!playDecision?.motionReviewed?'Confirm motion and continuity first':undefined} disabled={busy||!playDecision?.ready||!playDecision.scenePlanApproved||!playDecision.motionReviewed||playDecision.approved} onClick={()=>void act('Approving shot','/approve-shots',{shotId:playShot.id,fps,expectedVersions:{[playShot.id]:playDecision?.fingerprint}})}>Approve Shot</button>
  </section>;
}

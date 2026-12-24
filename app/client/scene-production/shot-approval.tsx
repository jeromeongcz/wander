import type {Production} from './use-production.ts';

/** One button approves a shot: its motion review and the shot itself. `shown` is true once this exact version is on screen. */
export function ShotApproval({production,shotId,shown,onApproved}:{production:Production;shotId:string;shown:boolean;onApproved?:()=>void}){
  const {sheet,busy,act,fps}=production,decision=sheet?.approvals.shots.find(row=>row.id===shotId);
  if(!decision)return null;
  const approve=async()=>{
    if(!decision.motionReviewed&&!await act('Saving motion review','/confirm-shot-motion',{shotId,fps,basis:decision.motionBasis,confirmed:true}))return;
    if(await act('Approving shot','/approve-shots',{shotId,fps,expectedVersions:{[shotId]:decision.fingerprint}}))onApproved?.();
  };
  return <><p role="status"><strong>{decision.approved?'Approved':decision.ready?'Ready to approve':'Blocked'}</strong>{decision.reason?' · '+decision.reason:''}</p>
    <button type="button" className="primary" disabled={busy||!decision.ready||decision.approved||!shown} onClick={()=>void approve()}>Approve shot</button></>;
}

import type {Production} from './use-production.ts';
import {CircleAlert} from 'lucide-react';

/** Reference Artwork: what still needs a picture or approval. */
export function ReferenceSelection({production}:{production:Production}){
  const {project,setReferenceFocus,showAllReferences,sheet,setError,setStatus,setTab,scene,projectReferenceNote,referenceGate,referenceGateReason,busy,referenceStage,displayRefNeeds,allCounts,showDraftCards,act}=production;
  if(!sheet)return null;
  return <>
        {referenceStage&&<div className="selection-column selection-references" aria-label="References">
          {!!displayRefNeeds.length&&<details className="reference-attention-list" open={displayRefNeeds.length<=3}><summary className="reference-attention" role="status"><CircleAlert size={16}/><strong>{displayRefNeeds.length} {displayRefNeeds.length===1?'reference requires':'references require'} attention{!showAllReferences&&scene&&scene!=='auto'?projectReferenceNote:''}</strong></summary>
          <ul className="sequence-reference-blockers" aria-label="Required references">
            {displayRefNeeds.map(r=><li key={r.key}><button type="button" disabled={busy} className="reference-review-link" onClick={()=>{
              if(r.id){setReferenceFocus([r.id]);setTab('References');setError('');setStatus('');}
              else void act('Refreshing reference requirements','/projects/'+project.id+'/asset-list/sync',{});
            }}><span className="reference-review-identity"><strong>{r.name}</strong><small>{r.kind==='background'?'Environment':r.kind==='character'?'Character':'Object'}</small></span>
              <span className={'reference-state reference-state-'+r.stage}>{r.stage==='review'?'Needs approval':r.stage==='outdated'?'Outdated':r.stage==='failed'?'Failed':'Missing'}</span></button></li>)}
          </ul></details>}
          {!!displayRefNeeds.length&&<button type="button" disabled={busy} onClick={()=>{setReferenceFocus(displayRefNeeds.flatMap(r=>r.id?[r.id]:[]));if(displayRefNeeds.some(r=>!r.id))void act('Refreshing reference requirements','/projects/'+project.id+'/asset-list/sync',{});}}>Review required references</button>}
        <div className="selection-step reference-selection-actions" role="group" aria-label="Reference tools">
          <h4>References</h4>
          {referenceGate&&<p role="status" className="reference-gate-message"><CircleAlert size={16} aria-hidden="true"/> {referenceGateReason}</p>}
          <p className="reference-counts">All references: {allCounts.missing} missing · {allCounts.drafts} to review · {allCounts.outdated} outdated · {allCounts.approved} approved</p>
          {!allCounts.missing&&<p role="status">No missing references.{allCounts.drafts>0?` Approve the ${allCounts.drafts} ${allCounts.drafts===1?'draft':'drafts'} next.`:''}</p>}
          {!allCounts.missing&&!!allCounts.drafts&&<button type="button" onClick={showDraftCards}>Review drafts ({allCounts.drafts})</button>}
        </div>
        </div>}
    </>;
}

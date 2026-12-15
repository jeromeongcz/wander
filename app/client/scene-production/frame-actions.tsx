import {requiredText} from '../../shared/text-layer.ts';
import {currentCandidate} from '../../shared/artwork-lifecycle.ts';
import type {Frame,Use,Candidate} from './production-types.ts';
import type {Production} from './use-production.ts';
import type {ReactNode} from 'react';

// Per-frame actions shared by the gallery, the keyframe rows and the keyframe preview.
export const frameKind=(production:Production,row:Frame)=>production.sheet?.openingFrameApproval?.openings?.some(item=>item.fingerprint===row.fingerprint)?'opening' as const
  :row.fullFrame?'keyframe' as const:undefined;

export type PromptOption={label:string;kind:'image'|'video';coverage?:'shot'|'opening'|'keyframe'};
export const promptOptions=(kind:ReturnType<typeof frameKind>):PromptOption[]=>[
  {label:'Copy Image Prompt',kind:'image'},
  ...(kind==='opening'?[{label:'Copy Video Prompt · Opening Interval',kind:'video' as const,coverage:'opening' as const},{label:'Copy Video Prompt · Entire Shot',kind:'video' as const,coverage:'shot' as const}]:[]),
  ...(kind==='keyframe'?[{label:'Copy Video Prompt · Keyframe Interval',kind:'video' as const,coverage:'keyframe' as const}]:[]),
];

/** Lettering, look review, preparation and approval of one saved picture. `children` sits before the approval step. */
export function CandidateActions({production,row,use,name,candidate:c,approved,children}:{production:Production;row:Frame;use:Use;name:string;candidate:Candidate;approved:boolean;children?:ReactNode}){
  const {sheet,busy,upload,prepareBusy,setLettering,setLookReview,openingRow,openingApproved,openingCurrent,approveArtwork,act,retryPreparation}=production;
  // An opening picture can be approved as artwork and still wait for its approval as the opening frame.
  const awaitsOpening=row===openingRow&&!openingApproved&&c.id===openingCurrent?.id;
  const current=!c.outdated&&!c.sourceOutdated&&!row.referenceOutdated;
  return <>
    {/* Lettering: a word or sign the plan asks for can be checked and placed on any saved full picture. */}
    {!row.alpha&&current&&<>
      {c.meta?.textLayer?<small>Text added: {c.meta.textLayer.boxes.map(b=>'“'+b.text+'”').join(', ')}</small>:requiredText(row.compiler?.visibleText)&&<small className="warn-text">Must show “{requiredText(row.compiler?.visibleText)}”. Check the lettering before approval.</small>}
      <button type="button" disabled={busy||!!upload} onClick={()=>setLettering({fingerprint:row.fingerprint,source:c.meta?.textLayer?.source??c.id,boxes:c.meta?.textLayer?.boxes,wording:requiredText(row.compiler?.visibleText),title:`${name} frame ${use.frame+1}`})}>{c.meta?.textLayer?'Edit text':'Add text'}</button>
    </>}
    {row.fullFrame&&current&&c.visualReviewBasis&&<button type="button" disabled={busy} onClick={()=>setLookReview({fingerprint:row.fingerprint,candidateId:c.id,basis:c.visualReviewBasis!,required:c.requiredVisualCriteria??[],initial:c.visualReview?.checks})}>Review look</button>}
    {children}
    {(!approved||awaitsOpening)&&currentCandidate(c)&&!row.referenceOutdated&&(c.prepared?<button type="button" className="primary" disabled={busy} onClick={()=>approveArtwork(row,c)}>Approve</button>:<button type="button" disabled={prepareBusy} onClick={()=>void act('Preparing scene asset','/prepare',{fingerprint:row.fingerprint,candidateId:c.id})}>Prepare for approval</button>)}
    {!!sheet?.failedPreparation?.items.some(x=>x.fingerprint===row.fingerprint&&x.candidateId===c.id)&&<button type="button" disabled={busy} onClick={()=>retryPreparation([row.fingerprint])}>Retry this item</button>}
  </>;
}

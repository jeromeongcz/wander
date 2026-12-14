import {copyText} from './copy-text.ts';
import {styleEvidence,styleMatch} from '../shared/style-compatibility.ts';
import {useState} from 'react';
import {Popup} from './popup.tsx';
import {visualReviewCriteria,correctionSuggestions} from '../shared/visual-review.ts';
import type {VisualReview,VisualReviewChoice} from '../shared/visual-review.ts';
import type {ImageGenResult} from '../shared/model.ts';

type ReviewPayload={basis:string;checks:Record<string,VisualReviewChoice>;notes:string;confirm:true};
export function RecordedGeneration({meta,approval,selectedStyle}:{meta?:ImageGenResult['meta'];approval?:string;selectedStyle?:string|null}){
 const [showGraph,setShowGraph]=useState(false),[showEvidence,setShowEvidence]=useState(false);
 if(!meta)return null;
 return <>
 <button type="button" className="popup-toggle" aria-haspopup="dialog" onClick={()=>setShowEvidence(true)}>Generation Evidence</button>
 {showEvidence&&<Popup title="Generation Evidence" onClose={()=>setShowEvidence(false)} className="evidence-popup"><div className="recorded-generation">
 <p>{meta.dispatchEvidence==='confirmed'?'Confirmed: the workflow that made this picture was recorded.':'Unverified: no workflow was recorded for this version.'}</p>
 <p>1. Requested style: {meta.renderingStyle??'Not recorded'}{selectedStyle?' · '+(styleMatch(meta.renderingStyle,selectedStyle)==='match'?'matches the project':styleMatch(meta.renderingStyle,selectedStyle)==='other'?'the project now uses '+selectedStyle:'cannot be compared'):''}</p>
 <p>2. Style wording sent: {styleEvidence(meta).split(' · ').find(x=>/sent|prompt/.test(x))??'not recorded'}</p>
 <p>3. Look reviewed by you: {meta.visualReview?.status==='accepted'?'accepted':meta.visualReview?.status==='needs-correction'?'needs correction':'not reviewed'}. Records alone do not show that pictures look consistent.</p>
 {(meta.reason||approval)&&<p>{[meta.reason?'Made as: '+meta.reason:'',approval].filter(Boolean).join(' · ')}</p>}
 {meta.recipeHash&&<p>Recipe {meta.recipeHash}{meta.parentId?' · follows version '+meta.parentId:''}</p>}
 {meta.checkpoint&&<p>{meta.checkpoint} · {meta.method??'Unknown method'} · seed {meta.seed} · {meta.steps} steps · CFG {meta.cfg} · denoise {meta.denoise??'Unknown'}</p>}
 {meta.continuityDecision&&<p>{meta.continuityDecision.reason}</p>}
 {meta.reference&&<p>Reference {meta.reference.libraryId??meta.reference.asset} · {meta.reference.purpose??'Purpose not recorded'} · weight {meta.reference.weight??'Unknown'} · window {meta.reference.startAt??'Unknown'}–{meta.reference.endAt??'Unknown'}</p>}
 {meta.referenceSelection&&<ul>{meta.referenceSelection.references.map((r,i)=><li key={r.id+':'+i}>{r.name} · {r.selected?'Selected':'Omitted'} · {r.reason}</li>)}</ul>}
 {meta.source&&<p>Source artwork: {meta.source.asset}{meta.source.provisional?' (provisional)':''}</p>}
 <strong>Exact positive prompt sent</strong><p>{meta.dispatchedPositive??meta.positive??'Not recorded'}</p>
 <strong>Exact negative prompt sent</strong><p>{(meta.dispatchedNegative??meta.negative)||'None recorded'}</p>
 {meta.dispatchedPositive!==undefined&&meta.dispatchedPositive!==meta.positive&&<><strong>Your editable prompt</strong><p>{meta.positive}</p></>}
 {meta.dispatchedWorkflow&&<><button type="button" aria-expanded={showGraph} onClick={()=>setShowGraph(s=>!s)}>{showGraph?'Hide':'Show'} exact workflow JSON</button>{showGraph&&<pre>{JSON.stringify(meta.dispatchedWorkflow,null,2)}</pre>}</>}
 </div></Popup>}
 </>;
}

const choiceLabels:Record<VisualReviewChoice,string>={pass:'Correct',issue:'Wrong: needs correction','not-applicable':'Not applicable',unverified:'Cannot tell'};
/** Records a per-criterion look review. Nothing is accepted until every criterion has an answer. Suggestions for wrong criteria are
 * deterministic and editable; they can be copied into the tool the picture is made in. */
export function LookReview({required=[],initial,busy,onSave,onClose}:{required?:readonly string[];initial?:Record<string,VisualReviewChoice>;busy:boolean;onSave:(checks:Record<string,VisualReviewChoice>,notes:string)=>void;onClose:()=>void}){
  const [checks,setChecks]=useState<Partial<Record<string,VisualReviewChoice>>>(initial??{});
  const [notes,setNotes]=useState(''),[copied,setCopied]=useState('');
  const [edited,setEdited]=useState<Record<string,string>>({});
  const suggestions=correctionSuggestions(checks);
  const complete=visualReviewCriteria.every(c=>checks[c.id]!==undefined);
  const options=(c:(typeof visualReviewCriteria)[number]):VisualReviewChoice[]=>['pass','issue','unverified',...(c.optional&&!required.includes(c.id)?['not-applicable' as const]:[])];
  return <div className="form look-review">
    <p className="muted">Answer every criterion. Technical success does not count as a visual acceptance, and a cannot-tell answer is kept as unverified.</p>
    <fieldset className="form"><legend>Criteria</legend>
      {visualReviewCriteria.map(c=><label key={c.id}>{c.label}{required.includes(c.id)&&<small> · required</small>}
        <select aria-label={c.label} value={checks[c.id]??''} onChange={e=>setChecks({...checks,[c.id]:e.target.value as VisualReviewChoice})}>
          <option value="">Choose…</option>{options(c).map(o=><option key={o} value={o}>{choiceLabels[o]}</option>)}
        </select></label>)}
    </fieldset>
    {suggestions.length>0&&<fieldset className="form"><legend>Suggested corrections</legend>
      <p className="muted">Based on the planned requirements. Edit them before using them.</p>
      {suggestions.map(s=><label key={s.criterion}>{s.label}<textarea rows={2} maxLength={600} value={edited[s.criterion]??s.text} onChange={e=>setEdited({...edited,[s.criterion]:e.target.value})}/></label>)}
      <button type="button" onClick={()=>void copyText(suggestions.map(s=>(edited[s.criterion]??s.text).trim()).filter(Boolean).join(' ')).then(()=>setCopied('Copied.'),()=>setCopied('The clipboard is not available here. Select the text and copy it by hand.'))}>Copy suggested corrections</button>{copied&&<small role="status">{copied}</small>}
    </fieldset>}
    <label>Notes (optional)<textarea rows={2} maxLength={1500} value={notes} onChange={e=>setNotes(e.target.value)}/></label>
    <div className="inline"><button type="button" onClick={onClose}>Cancel</button>
      <button type="button" className="primary" disabled={busy||!complete} onClick={()=>onSave(checks as Record<string,VisualReviewChoice>,notes)}>Save look review</button></div>
  </div>;
}

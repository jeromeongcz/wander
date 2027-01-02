import {useEffect,useState} from 'react';
import {request} from './api.ts';
import type {ExportRecord} from '../shared/export.ts';

export type ReviewFinding={kind:'blocker'|'suggestion'|'unverified';source:string;text:string;sceneId?:string;shotId?:string;tab?:'Script'|'Storyboard'|'Audio'|'Video'};
type Review={scenes:{id:string;title:string}[];findings:ReviewFinding[]};

/** Planning checks and measurements stay separate from the viewer's judgment. */
export function ProductionReview({projectId,version,runUpdated,exportRecord,onFinding}:{projectId:string;version:number;runUpdated?:number;exportRecord?:ExportRecord;onFinding:(finding:ReviewFinding)=>void}){
  const [review,setReview]=useState<Review|null>(null),[error,setError]=useState(''),[retry,setRetry]=useState(0);
  const [filter,setFilter]=useState<'all'|ReviewFinding['kind']>('all');
  useEffect(()=>{let live=true;setReview(null);setError('');
    request<Review>('/projects/'+projectId+'/autopilot/review').then(r=>{if(live)setReview(r);},()=>{if(live)setError('The production review could not be loaded.');});
    return()=>{live=false;};
  },[projectId,version,runUpdated,retry]);
  const labels={blocker:'Needs attention',suggestion:'Suggestions',unverified:'Unverified'} as const;
  const quality=exportRecord?.result?.quality;
  return <section className="ap-card ap-review" aria-label="Production review">
    <h3>Production review</h3>
    <p>Saved plan checks and creative suggestions. Playback still needs your review.</p>
    {error?<p role="alert">{error} <button onClick={()=>setRetry(n=>n+1)}>Retry</button></p>:!review?<p>Loading checks…</p>:<>
      <div className="inline ap-review-filters" aria-label="Filter findings">
        <button aria-pressed={filter==='all'} onClick={()=>setFilter('all')}>All</button>
        {(['blocker','suggestion','unverified'] as const).map(k=><button key={k} aria-pressed={filter===k} onClick={()=>setFilter(k)}>{labels[k]} ({review.findings.filter(f=>f.kind===k).length})</button>)}
      </div>
      {review.findings.filter(f=>filter==='all'||filter===f.kind).map((f,i)=><article className="ap-review-finding" key={i}>
        <small>{labels[f.kind]} · {f.source}{f.sceneId?' · '+(review.scenes.find(s=>s.id===f.sceneId)?.title??'Scene'):''}</small>
        <p>{f.text}</p>{f.tab&&<button onClick={()=>onFinding(f)}>Review {f.tab.toLowerCase()}</button>}
      </article>)}
      {!review.findings.some(f=>filter==='all'||filter===f.kind)&&<p>No findings in this category.</p>}
    </>}
    <h4>Saved video measurements</h4>
    {!exportRecord?<p>No full video has been rendered yet.</p>:<>
      {exportRecord.sequenceStale&&<p role="alert">These measurements belong to an earlier plan.</p>}
      {quality?<><p>{quality.frameSamples} frame samples · Peak {quality.peakDb===null?'unavailable':quality.peakDb+' dB'} · Longest quiet span {quality.maxSilence===null?'unavailable':quality.maxSilence+'s'}</p>
        {quality.concerns.length?<ul>{quality.concerns.map((c,i)=><li key={i}>{c}</li>)}</ul>:<p>No concerns reported by the saved technical checks.</p>}</>:<p>Measurements are unavailable for this export.</p>}
    </>}
  </section>;
}

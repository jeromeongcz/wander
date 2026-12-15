import {type Use,type Candidate,type Frame,media,isApprovedVersion,reviewLabel,versionStatus} from './production-types.ts';
import {currentCandidate} from '../../shared/artwork-lifecycle.ts';
import {ArtworkThumbnail} from '../frame-viewer.tsx';
import {useState} from 'react';

export function CompareArtworkVersions({row,candidates}:{row:Frame;candidates:Candidate[]}){
  const [left,setLeft]=useState(''),[right,setRight]=useState('');
  const a=candidates.find(c=>c.id===left)??candidates[0];
  const b=candidates.find(c=>c.id===right)??candidates.find(c=>c.id!==a?.id);
  if(!a||!b)return null;
  const values=(c:Candidate)=>({Checkpoint:c.meta?.checkpoint??c.model,Seed:c.meta?.seed,Method:c.meta?.method,Denoise:c.meta?.denoise,Reference:c.meta?.reference?.asset,Source:c.meta?.source?.asset,Steps:c.meta?.steps,CFG:c.meta?.cfg,Sampler:c.meta?.sampler,Scheduler:c.meta?.scheduler,'Positive prompt':c.meta?.positive,'Negative prompt':c.meta?.negative});
  const first=values(a),second=values(b);
  const changed=(Object.keys(first) as (keyof typeof first)[]).filter(k=>first[k]!==second[k]);
  return <details className="soft-details"><summary>Compare saved artwork versions</summary>
    <div className="artwork-compare">{([a,b] as const).map((c,i)=><div key={i} className="form"><label>{i===0?'First version':'Second version'}<select value={c.id} onChange={e=>(i===0?setLeft:setRight)(e.target.value)}>{candidates.map((v,j)=><option key={v.id} value={v.id}>Version {j+1} · {versionStatus(row,v)}</option>)}</select></label><ArtworkThumbnail frame={{key:c.id,src:media(c.prepared?.asset_id??c.id),title:'Comparison version '+(i+1),note:reviewLabel(c),alpha:row.alpha}}/></div>)}</div>
    {a.id===b.id?<p>Select different versions to compare.</p>:!a.meta||!b.meta?<p>Complete recorded recipe metadata is unavailable for one or both versions.</p>:changed.length?<div className="form">{changed.map(key=><details key={key}><summary>{key} changed</summary><p className="muted">First: {String(first[key]??'Not recorded')}</p><p>Second: {String(second[key]??'Not recorded')}</p></details>)}</div>:<p>No differences in these recorded settings. Visual results still require review.</p>}
  </details>;
}

/** Whether the planned physical change is visible: this state beside the one before it. It approves nothing. */
export function ComparePrecedingState({row,use,frames}:{row:Frame;use:Use;frames:Frame[]}){
  const preceding=row.visualContext&&use.frame>0?frames.find(f=>f.uses.some(u=>u.sequenceId===use.sequenceId&&u.shotId===use.shotId&&u.frame===use.frame-1)):undefined;
  if(!row.visualContext||!preceding)return null;
  const newest=(frame:Frame)=>frame.candidates.find(c=>isApprovedVersion(frame,c))??frame.candidates.find(currentCandidate);
  const sides=[{label:'Preceding state',frame:preceding,state:preceding.visualContext?.state??'Earlier composition',title:'Preceding visual state',none:'No current preceding artwork.'},
    {label:'Current state',frame:row,state:row.visualContext.state,title:'Current visual state',none:'No current artwork.'}];
  return <details className="soft-details"><summary>Compare physical progression with preceding state</summary>
    <div className="artwork-compare preceding-compare">{sides.map(side=>{const c=newest(side.frame);return <div key={side.label} className="form"><strong>{side.label}</strong><p>{side.state}</p>
      {c?<ArtworkThumbnail frame={{key:c.id,src:media(c.prepared?.asset_id??c.id),title:side.title,note:versionStatus(side.frame,c),alpha:side.frame.alpha}}/>:<small>{side.none}</small>}</div>;})}</div>
    <p className="muted">Check that the required physical change is visible while unaffected details stay consistent. This does not approve either picture.</p>
  </details>;
}

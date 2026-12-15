import type {Production} from './use-production.ts';

/** The Scene, Shot, Sequence, Action and Action frame selects. */
export function SelectionControls({production}:{production:Production}){
  const {reviewOnly,planning,sheet,work,actionId,setActionId,actionFrame,setActionFrame,setSelectedCandidates,setContactSheet,scene,setScene,shot,setShot,sequence,setSequence,setViewing,scopedShots,rows,resetScopeFeedback}=production;
  const selectionControls=sheet&&<div className={reviewOnly?'direction-grid':'seq-filters sequence-scope-filters'} aria-label="Production selection">
        {reviewOnly&&<>
        <label>Scene<select aria-label="Scene" disabled={!!work} value={scene} onChange={e=>{setScene(e.target.value);setShot('');setSequence('');setActionId('');setActionFrame('');setSelectedCandidates({});resetScopeFeedback();}}>
          <option value="">All scenes</option>{[...new Map([...sheet.shots.map(q=>[q.sceneId,q.sceneTitle] as const),...(planning?.scenes??[]).filter(q=>!!q.id).map(q=>[q.id,q.title] as const)])].map(([id,title])=><option key={id} value={id}>{title}</option>)}
        </select></label>
        <label>Shot<select aria-label="Shot" disabled={!!work} value={shot} onChange={e=>{setShot(e.target.value);setSequence('');setActionId('');setActionFrame('');setSelectedCandidates({});resetScopeFeedback();}}><option value="">All shots</option>
          {sheet.shots.filter(q=>!scene||q.sceneId===scene).map(q=><option key={q.id} value={q.id}>{q.title} ({q.seconds}s)</option>)}</select></label>
        </>}
        {!reviewOnly&&<label>Sequence<select aria-label="Sequence" disabled={!!work} value={sequence} onChange={e=>{setSequence(e.target.value);setActionId('');setActionFrame('');setSelectedCandidates({});resetScopeFeedback();}}><option value="">All sequences</option>
          {scopedShots.flatMap(q=>q.sequences).map(s=><option key={s.id} value={s.id}>{s.name.trim().toLowerCase()===s.kind?s.name:`${s.name} · ${s.kind}`}</option>)}</select></label>}
        {!reviewOnly&&!!sequence&&<label>Action<select aria-label="Action" disabled={!!work} value={actionId} onChange={e=>{setActionId(e.target.value);setActionFrame('');setSelectedCandidates({});setViewing('');setContactSheet(false);}}>
          <option value="">All actions</option>{(scopedShots.flatMap(q=>q.sequences).find(s=>s.id===sequence)?.actions??[]).map(a=><option key={a.id} value={a.id}>{a.name} · {a.channel}</option>)}</select></label>}
        {!reviewOnly&&!!actionId&&<label>Action frame<select aria-label="Action frame" disabled={!!work} value={actionFrame} onChange={e=>{setActionFrame(e.target.value===''?'':Number(e.target.value));setSelectedCandidates({});}}>
          <option value="">All states</option>{[...new Set(rows.flatMap(row=>row.uses.filter(u=>u.actionId===actionId).map(u=>u.actionFrame)).filter((x):x is number=>typeof x==='number'))].sort((a,b)=>a-b).map(i=><option key={i} value={i}>State {i+1}</option>)}</select></label>}
      </div>;
  return selectionControls||null;
}

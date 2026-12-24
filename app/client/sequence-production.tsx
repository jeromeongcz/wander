import {useSequenceProduction,type SequenceProductionProps} from './scene-production/use-production.ts';
import {ProductionStats} from './scene-production/production-stats.tsx';
import {ProductionDialogs} from './scene-production/production-dialogs.tsx';
import {ShotCheck} from './scene-production/shot-check.tsx';
import {StickProduction} from './scene-production/stick-production.tsx';
import {SequencePlayer} from './scene-production/sequence-player.tsx';
import {TeaserCard} from './scene-production/teaser-card.tsx';
import {SequenceComposition} from './sequence-composition.tsx';
import {SceneLibrary} from './scene-library.tsx';
import {Progress} from './progress.tsx';
import {createPortal} from 'react-dom';
import {Clapperboard} from 'lucide-react';

// Scene Production and Automatic composition share one state hook.
export function SequenceProduction(props:SequenceProductionProps){
  const production=useSequenceProduction(props);
  const {project,refresh,online,reviewOnly,statsSlot,planning,base,setTimelineDirty,timelineDirty,sheet,error,setError,status,work,setWork,scene,setScene,shot,setShot,fps,busy,preview,setPreview,reload,act,active,cancelProductionJob,makePreview,scopedShots,productionRoot}=production;
  if(!reviewOnly)return <><StickProduction production={production} references={props.references}/>{props.check&&<ShotCheck production={production} references={props.references} ask={props.check}/>}</>;
  return <div ref={productionRoot}>
  <section className="panel form seq sequence-production-panel" aria-label="Automatic composition">
    <header className="seq-head"><span className="shots-head-icon" aria-hidden="true"><Clapperboard size={20}/></span>
      <div><h2>Automatic composition</h2><p className="muted">All approved shots are placed in Creative Studio order with their planned motion and sound.</p></div>
      <label>Output frame rate<select aria-label="Output frame rate" value={fps} disabled={!!work} onChange={e=>void act('Revalidating shots','/output-rate',{fps:Number(e.target.value)})}><option value={24}>24 fps</option><option value={30}>30 fps</option></select></label>
    </header>
    {statsSlot?createPortal(<ProductionStats production={production}/>,statsSlot):null}
    {!sheet&&!error&&<Progress label="Reading approved sequence plan"/>}
    {sheet&&<>
      {planning&&<SceneLibrary scenes={planning.scenes}/>}
      <TeaserCard production={production}/>
      {sheet.approvals.visuals&&<SequenceComposition base={base} fps={fps} disabled={busy} onDirty={setTimelineDirty} onSaved={()=>{setPreview(null);void reload().catch(e=>setError(e.message));refresh();}}/>}
      <div className="direction-grid" aria-label="Production selection">
        <label>Scene<select aria-label="Scene" disabled={!!work} value={scene} onChange={e=>{setScene(e.target.value);setShot('');}}>
          <option value="">All scenes</option>{[...new Map(sheet.shots.map(q=>[q.sceneId,q.sceneTitle]))].map(([id,title])=><option key={id} value={id}>{title}</option>)}</select></label>
        <label>Shot<select aria-label="Shot" disabled={!!work} value={shot} onChange={e=>setShot(e.target.value)}><option value="">All shots</option>
          {sheet.shots.filter(q=>!scene||q.sceneId===scene).map(q=><option key={q.id} value={q.id}>{q.title} ({q.seconds}s)</option>)}</select></label>
      </div>
      {work&&<Progress label={work}/>}
      {active&&<div className="sequence-job-row"><Progress label={active.stage} done={active.done} total={active.total}/><button type="button" disabled={!!work} onClick={()=>void cancelProductionJob(active.id)}>Cancel job</button></div>}
      {status&&<p role="status">{status}</p>}
      {error&&<p role="alert" className="error" data-production-error>{error}</p>}
      <button className="primary" type="button" disabled={busy||timelineDirty||!scopedShots.length} onClick={makePreview}>Preview {shot?'selected shot':scene?'selected scene':'all scenes'}</button>
      {preview&&<details><summary>Read-only production timeline</summary><ol>{preview.shots.map(q=><li key={q.id}>
        <strong>{q.title}</strong> · {q.playStart.toFixed(2)}s–{q.playEnd.toFixed(2)}s
        <ul>{[...q.layers.map(l=>({id:l.id,label:l.kind,start:l.start,end:l.end})),...q.audio.map((a,i)=>({id:'audio'+i,label:'audio',start:a.start,end:a.start+a.duration}))].map(t=><li key={t.id}>
          {t.label} · {(q.playStart+t.start).toFixed(2)}s–{(q.playStart+t.end).toFixed(2)}s</li>)}</ul></li>)}</ol></details>}
      {preview&&<SequencePlayer key={preview.shots.map(q=>q.id).join('-')} data={preview} format={project.format}/>}
    </>}
    {!sheet&&error&&<div className="form"><p role="alert" className="error">{error}</p><button type="button" disabled={!!work||!online} onClick={async()=>{setWork('Refreshing production plan');try{await reload();setError('');}catch(e){setError((e as Error).message);}finally{setWork('');}}}>Reload production plan</button>{work&&<Progress label={work}/>}</div>}
    <ProductionDialogs production={production}/>
  </section></div>;
}

import {Clapperboard,Play,SlidersHorizontal} from 'lucide-react';
import {Progress} from '../progress.tsx';
import {DrawnCover} from '../drawn-cover.tsx';
import {SequenceComposition} from '../sequence-composition.tsx';
import {SequencePlayer} from './sequence-player.tsx';
import {TeaserCard} from './teaser-card.tsx';
import {NarratorSoundCard} from './narrator-sound-card.tsx';
import {ProductionDialogs} from './production-dialogs.tsx';
import type {Production} from './use-production.ts';
import './video-stage.css';

const clock=(seconds:number)=>Math.floor(Math.round(seconds)/60)+':'+String(Math.round(seconds)%60).padStart(2,'0');
/** Video Production: the video first, then what can still be changed about it as a whole. */
export function VideoStage({production}:{production:Production}){
  const {project,sheet,error,setError,status,scene,setScene,shot,setShot,fps,busy,work,setWork,preview,setPreview,reload,refresh,act,active,cancelProductionJob,base,setTimelineDirty,timelineDirty,online,scopedShots,makePreview,productionRoot}=production;
  const retry=async()=>{setWork('Refreshing production plan');try{await reload();setError('');}catch(e){setError((e as Error).message);}finally{setWork('');}};
  const shots=sheet?.shots??[],scenes=[...new Set(shots.map(q=>q.sceneId))].map(id=>({id,title:shots.find(q=>q.sceneId===id)!.sceneTitle,seconds:shots.filter(q=>q.sceneId===id).reduce((n,q)=>n+q.seconds,0)}));
  const total=shots.reduce((n,q)=>n+q.seconds,0),chosen=scopedShots.reduce((n,q)=>n+q.seconds,0);
  const choose=(id:string)=>{setScene(id);setShot('');setPreview(null);};
  return <div ref={productionRoot}>
    <section className="panel seq sequence-production-panel vp" aria-label="Automatic composition">
      <header className="vp-head"><span className="shots-head-icon" aria-hidden="true"><Clapperboard size={20}/></span>
        <div><h2>Your video</h2><p className="muted">{sheet?`${scenes.length} ${scenes.length===1?'scene':'scenes'} · ${shots.length} ${shots.length===1?'shot':'shots'} · ${clock(total)}`:'Every approved shot, in order, with its sound.'}</p></div></header>
      {!sheet&&!error&&<Progress label="Reading approved sequence plan"/>}
      {!sheet&&error&&<div className="form"><p role="alert" className="error">{error}</p><button type="button" disabled={!!work||!online} onClick={()=>void retry()}>Reload production plan</button>{work&&<Progress label={work}/>}</div>}
      {sheet&&<>
        <div className="vp-grid">
          <div className="vp-stage" data-tall={project.format==='9:16'||undefined}>
            <div className="vp-screen">{preview?<SequencePlayer key={preview.shots.map(q=>q.id).join('-')} data={preview} format={project.format}/>
              :<DrawnCover projectId={project.id} format={project.format} fps={fps} shotId={scopedShots[0]?.id??''} note={clock(chosen)} icon={<Play size={30}/>} work={work} disabled={busy||timelineDirty||!scopedShots.length} onClick={makePreview} label={'Preview '+(shot?'selected shot':scene?'selected scene':'all scenes')}/>}</div>
            {timelineDirty&&<p className="muted">Save or undo your timeline edits to play the video.</p>}
            {active&&<div className="sequence-job-row"><Progress label={active.stage} done={active.done} total={active.total}/><button type="button" disabled={!!work} onClick={()=>void cancelProductionJob(active.id)}>Cancel job</button></div>}
            {status&&<p role="status">{status}</p>}
            {error&&<p role="alert" className="error" data-production-error>{error}</p>}
          </div>
          <div className="vp-scenes" role="group" aria-label="Choose what to play">
            <button type="button" aria-pressed={!scene&&!shot} disabled={!!work} onClick={()=>choose('')}><b>All</b><span>Whole video</span><small>{clock(total)}</small></button>
            {scenes.map((s,i)=><button key={s.id} type="button" aria-pressed={scene===s.id&&!shot} disabled={!!work} onClick={()=>choose(s.id)}><b>{i+1}</b><span>{s.title}</span><small>{clock(s.seconds)}</small></button>)}
          </div>
          <div className="vp-side">
            <TeaserCard production={production}/>
            <NarratorSoundCard production={production}/>
            <details className="soft-details vp-options"><summary><SlidersHorizontal size={15} aria-hidden="true"/> Options</summary><div className="form">
              <label>Output frame rate<select aria-label="Output frame rate" value={fps} disabled={!!work} onChange={e=>void act('Revalidating shots','/output-rate',{fps:Number(e.target.value)})}><option value={24}>24 fps</option><option value={30}>30 fps</option></select></label>
              <label>Play one shot<select aria-label="Shot" disabled={!!work} value={shot} onChange={e=>{setShot(e.target.value);setPreview(null);}}><option value="">All shots</option>
                {shots.filter(q=>!scene||q.sceneId===scene).map(q=><option key={q.id} value={q.id}>{q.title} ({q.seconds}s)</option>)}</select></label></div></details>
          </div>
        </div>
        {sheet.approvals.visuals&&<SequenceComposition base={base} fps={fps} disabled={busy} onDirty={setTimelineDirty} onSaved={()=>{setPreview(null);void reload().catch(e=>setError(e.message));refresh();}}/>}
      </>}
      <ProductionDialogs production={production}/>
    </section></div>;
}

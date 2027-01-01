import {useMemo,useState} from 'react';
import {Captions,Clapperboard,ListChecks,Play,SlidersHorizontal} from 'lucide-react';
import {Progress} from '../progress.tsx';
import {DrawnCover} from '../drawn-cover.tsx';
import {SequenceComposition} from '../sequence-composition.tsx';
import {SequencePlayer} from './sequence-player.tsx';
import {TeaserCard} from './teaser-card.tsx';
import {AudioMixingCard} from './audio-mixing-card.tsx';
import {CaptionsPanel,withDraft} from './captions-panel.tsx';
import {ClonedNarrationCard} from './cloned-narration-card.tsx';
import {NarratorSoundCard} from './narrator-sound-card.tsx';
import {ProductionDialogs} from './production-dialogs.tsx';
import type {CheckAsk} from './shot-check.tsx';
import {VideoCheck} from './video-check.tsx';
import {VoiceGeneratorCard} from './voice-generator-card.tsx';
import type {Production} from './use-production.ts';
import type {ReferenceDesk} from '../production-references.tsx';
import {VideoCharacterReferences} from './video-character-references.tsx';
import './video-stage.css';

const clock=(seconds:number)=>Math.floor(Math.round(seconds)/60)+':'+String(Math.round(seconds)%60).padStart(2,'0');
/** Video Production: the video first, then what can still be changed about it as a whole. */
export function VideoStage({production,check,references}:{production:Production;check?:CheckAsk;references?:ReferenceDesk}){
  const {project,sheet,error,setError,status,scene,setScene,shot,setShot,fps,busy,work,setWork,preview,setPreview,reload,refresh,act,active,cancelProductionJob,base,setTimelineDirty,timelineDirty,online,scopedShots,makePreview,productionRoot,resetScopeFeedback,timelineSeek,timelinePosition,setTimelinePosition,captionDraft}=production;
  const [captions,setCaptions]=useState(false),shown=useMemo(()=>preview&&sheet&&captionDraft?withDraft(preview,sheet,captionDraft):preview,[preview,sheet,captionDraft]);
  /** What is changed beside the video plays again from where it was. */
  const replay=()=>{production.seekPreview(preview?timelinePosition:0);return makePreview();},story=preview?.shots.find(q=>!q.teaser)?.playStart??0;
  const desk:Production={...production,makePreview:replay,
    act:async(name,path,params,previewMode)=>{
      const approving=path==='/audio-accept',ok=await act(name,path,approving?{...params as object,keepShots:true}:params,previewMode);
      if(ok&&approving&&preview)await replay();return ok;
    },
    timelinePosition:Math.max(0,timelinePosition-story),setPreview:next=>{if(next===null&&preview)void replay();else setPreview(next);},
    seekPreview:(at,shotId)=>{const q=preview?.shots.find(x=>x.id===shotId);if(q)production.seekPreview(q.playStart+at-(q.sourceOffset??0));else if(!preview)play();}};
  const play=()=>{resetScopeFeedback();void makePreview();};
  const retry=async()=>{setWork('Refreshing production plan');try{await reload();setError('');}catch(e){setError((e as Error).message);}finally{setWork('');}};
  const shots=sheet?.shots??[],scenes=[...new Set(shots.map(q=>q.sceneId))].map(id=>({id,title:shots.find(q=>q.sceneId===id)!.sceneTitle,seconds:shots.filter(q=>q.sceneId===id).reduce((n,q)=>n+q.seconds,0)}));
  const total=shots.reduce((n,q)=>n+q.seconds,0),chosen=scopedShots.reduce((n,q)=>n+q.seconds,0);
  const choose=(id:string)=>{setScene(id);setShot('');resetScopeFeedback();};
  return <div ref={productionRoot}>
    <section className="panel seq sequence-production-panel vp" aria-label="Automatic composition">
      <header className="vp-head"><span className="shots-head-icon" aria-hidden="true"><Clapperboard size={20}/></span>
        <div><h2>Your video</h2><p className="muted">{sheet?`${scenes.length} ${scenes.length===1?'scene':'scenes'} · ${shots.length} ${shots.length===1?'shot':'shots'} · ${clock(total)}`:'Every approved shot, in order, with its sound.'}</p></div>
        {sheet&&check&&<button type="button" className="vp-check" disabled={!!work} onClick={check.show}><ListChecks size={17} aria-hidden="true"/> Check video</button>}</header>
      {check?.open&&sheet&&<VideoCheck production={production} ask={check}/>}
      {!sheet&&!error&&<Progress label="Reading approved sequence plan"/>}
      {!sheet&&error&&<div className="form"><p role="alert" className="error">{error}</p><button type="button" disabled={!!work||!online} onClick={()=>void retry()}>Reload production plan</button>{work&&<Progress label={work}/>}</div>}
      {sheet&&<>
        <div className="vp-grid">
          <div className="vp-stage" data-tall={project.format==='9:16'||undefined}>
            <div className="vp-screen">{shown?<SequencePlayer key={shown.shots.map(q=>q.id).join('-')} data={shown} format={project.format} seek={timelineSeek} onPosition={setTimelinePosition}/>
              :<DrawnCover projectId={project.id} format={project.format} fps={fps} shotId={scopedShots[0]?.id??''} note={clock(chosen)} icon={<Play size={30}/>} work={work} disabled={busy||timelineDirty||!scopedShots.length} onClick={play} label={'Preview '+(shot?'selected shot':scene?'selected scene':'all scenes')}/>}</div>
            {timelineDirty&&<p className="muted">Save or undo your timeline edits to play the video.</p>}
            {active&&<div className="sequence-job-row"><Progress label={active.stage} done={active.done} total={active.total}/><button type="button" disabled={!!work} onClick={()=>void cancelProductionJob(active.id)}>Cancel job</button></div>}
            {status&&<p role="status">{status}</p>}
            {error&&<p role="alert" className="error" data-production-error>{error}</p>}
            <div className="vp-scenes" role="group" aria-label="Choose what to play">
              <button type="button" aria-pressed={!scene&&!shot} disabled={!!work} onClick={()=>choose('')}><b>All</b><span>Whole video</span><small>{clock(total)}</small></button>
              {scenes.map((s,i)=><button key={s.id} type="button" aria-pressed={scene===s.id&&!shot} disabled={!!work} onClick={()=>choose(s.id)}><b>{i+1}</b><span>{s.title}</span><small>{clock(s.seconds)}</small></button>)}
            </div>
          </div>
          <div className="vp-side">
            <TeaserCard production={production}/>
            <VideoCharacterReferences production={production} references={references}/>
            <VoiceGeneratorCard production={desk}/>
            <ClonedNarrationCard production={desk}/>
            <NarratorSoundCard production={desk}/>
            <AudioMixingCard production={desk}/>
            <details className="soft-details vp-captions" onToggle={e=>{if(e.target===e.currentTarget)setCaptions(e.currentTarget.open);}}><summary><Captions size={15} aria-hidden="true"/> Captions</summary>{captions&&<div className="form"><CaptionsPanel production={desk}/></div>}</details>
            <details className="soft-details vp-options"><summary><SlidersHorizontal size={15} aria-hidden="true"/> Options</summary><div className="form">
              <label>Output frame rate<select aria-label="Output frame rate" value={fps} disabled={!!work} onChange={e=>void act('Revalidating shots','/output-rate',{fps:Number(e.target.value)})}><option value={24}>24 fps</option><option value={30}>30 fps</option></select></label>
              <label>Play one shot<select aria-label="Shot" disabled={!!work} value={shot} onChange={e=>{setShot(e.target.value);resetScopeFeedback();}}><option value="">All shots</option>
                {shots.filter(q=>!scene||q.sceneId===scene).map(q=><option key={q.id} value={q.id}>{q.title} ({q.seconds}s)</option>)}</select></label></div></details>
          </div>
        </div>
        {sheet.approvals.visuals&&<SequenceComposition base={base} fps={fps} disabled={busy} onDirty={setTimelineDirty} onSaved={()=>{setPreview(null);void reload().catch(e=>setError(e.message));refresh();}}/>}
      </>}
      <ProductionDialogs production={production}/>
    </section></div>;
}

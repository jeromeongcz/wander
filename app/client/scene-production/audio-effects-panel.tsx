import type {ReactNode} from 'react';
import {AudioLines,Clock,MessageCircle,Music,Sparkles,Trees,Volume2} from 'lucide-react';
import type {Production} from './use-production.ts';
import {AudioCueCard} from './audio-cue-card.tsx';
import {SceneFit} from './narration-fit.tsx';
import {VisualEffectCard} from './visual-effect-card.tsx';
import {ClonedNarrationCard} from './cloned-narration-card.tsx';
import {VoiceGeneratorCard} from './voice-generator-card.tsx';
import {SoundLevelsCard} from './sound-levels-card.tsx';
import {StickSoundsCard} from './stick-sounds-card.tsx';
import {VoiceProfilesCard} from './voice-profiles-card.tsx';
import {ExternalAudioPromptCard} from './external-audio-prompt-card.tsx';
import {RecordingSourceCard} from './recording-source-card.tsx';
import {SyncReportCard} from './sync-report-card.tsx';
import {AudioMixingCard} from './audio-mixing-card.tsx';
import {effectKind} from '../../shared/sequence-readiness.ts';
import {revealCue,type Shot} from './production-types.ts';

const audioGroups=[['narration','Narration'],['dialogue','Character Dialogue'],['ambience','Ambience'],['sound','Sound Effects'],['music','Scene Music']] as const;
const groupIcons:Record<string,typeof Music>={'Narration':AudioLines,'Character Dialogue':MessageCircle,'Ambience':Trees,'Sound Effects':Volume2,'Scene Music':Music,'Visual Effects':Sparkles};
const timelineLabels={narration:'Narration',dialogue:'Dialogue',ambience:'Ambience',sound:'Sound FX',music:'Scene music'};

/** Scene Editor's Audio tab: cues in compact groups, the cue timing folded away. */
export function AudioEffectsPanel({production,section="all"}:{production:Production;section?:"all"|"voices"|"sound"|"timing"}){
  const {project,sheet,sequence,audioEditId,setAudioEditId,timelinePosition,seekPreview,preview,busy,scope,scopedShots,displayAudio,act,makePreview,onPlanShots,planning,scene}=production;
  if(!sheet)return null;
  const planStatus=(sceneId:string)=>{
    const planned=planning?.scenes.find(item=>item.id===sceneId);
    if(planned?.approved!==undefined)return planned.approved?'Approved':'Draft';
    const decisions=sheet.approvals.shots.filter(item=>item.sceneId===sceneId);
    return decisions.length?decisions.every(item=>item.scenePlanApproved)?'Approved':'Draft':'Draft';
  };
  const durationLabel=(seconds:number)=>Number(seconds.toFixed(3))+'s';
  const shotSummary=(shot:Shot)=>durationLabel(shot.seconds)+' · '+planStatus(shot.sceneId);
  const sceneSummary=(sceneId:string)=>{
    const all=sheet.shots.filter(item=>item.sceneId===sceneId);
    const seconds=all.reduce((sum,item)=>sum+item.seconds,0);
    return [durationLabel(seconds),planStatus(sceneId),all.length+' '+(all.length===1?'shot':'shots')].join(' · ');
  };
  const numberOf=(shotId:string)=>{const shot=sheet.shots.find(q=>q.id===shotId)!;return sheet.shots.filter(q=>q.sceneId===shot.sceneId).indexOf(shot)+1;};
  const editPlan=onPlanShots&&<button type="button" disabled={busy} onClick={()=>{const index=planning?.scenes.findIndex(item=>item.id===scene)??-1;onPlanShots(index>=0?index:undefined);}}>Edit Shot Plan</button>;
  const one=!!production.shot;
  const group=(name:string,count:number,summary:string,children:ReactNode)=>{const Icon=groupIcons[name];return <details className="audio-group" aria-label={name} key={name} open={one&&count>0}>
    <summary>{Icon&&<i className="audio-group-icon" aria-hidden="true"><Icon size={17}/></i>}<strong>{name}</strong><span>{summary}</span></summary>{children}
  </details>;};
  /** Cues folded into one toggle per scene, and inside it one per shot. Closed unless one shot is picked, so a long video stays short. */
  const folded=(cues:typeof displayAudio)=>{
    const shots=sheet.shots.filter(shot=>cues.some(cue=>cue.shotId===shot.id)),scenes=[...new Set(shots.map(shot=>shot.sceneId))];
    const sceneNumber=(id:string)=>[...new Set(sheet.shots.map(shot=>shot.sceneId))].indexOf(id)+1;
    return scenes.map(sceneId=>{
      const inScene=shots.filter(shot=>shot.sceneId===sceneId);
      return <details className="cue-scene" key={sceneId} open={one}>
        <summary><strong>Scene {sceneNumber(sceneId)}</strong><span className="cue-plan-summary">{sceneSummary(sceneId)}</span></summary>
        {cues.some(cue=>(cue.kind==='narration'||cue.kind==='dialogue')&&cue.assetId&&inScene.some(shot=>shot.id===cue.shotId))&&<SceneFit production={production} sceneId={sceneId} number={sceneNumber(sceneId)}/>}
        {inScene.map(shot=>{
          const own=cues.filter(cue=>cue.shotId===shot.id),long=own.some(cue=>cue.overlong),ready=own.every(cue=>cue.hasAudio);
          return <details className="cue-shot" key={shot.id} open={one}>
            <summary><strong>Shot {numberOf(shot.id)}</strong><span className="cue-plan-summary">{shotSummary(shot)}</span><span className={'vi-pill '+(ready&&!long?'approved':'locked')}>{long?'Too long':ready?'Ready':'Not prepared'}</span></summary>
            {own.map(cue=>{
              const item=shot.sequences.find(q=>q.id===cue.id);
              return item?<AudioCueCard key={cue.id} production={production} cue={cue} shot={shot} sequence={item}/>:null;
            })}
          </details>;
        })}
      </details>;
    });
  };
  const kindGroup=(kind:string,name:string)=>{
    const cues=displayAudio.filter(cue=>cue.kind===kind),ready=cues.filter(cue=>cue.hasAudio).length;
    if(!cues.length&&kind!=='sound')return null;
    return group(name,cues.length,cues.length?`${cues.length} ${cues.length===1?'cue':'cues'} · ${ready} ready`:'None planned',<>
      {folded(cues)}
      {kind==='sound'&&<><small className="muted">Sound effects come from the shot plan.</small>{editPlan}</>}
      {kind==='music'&&<small className="muted">Music for the whole project is in Audio Mixing, so it is not mixed twice.</small>}
    </>);
  };
  const duration=scopedShots.reduce((n,q)=>n+q.seconds,0);
  const empty=audioGroups.filter(([kind])=>!displayAudio.some(cue=>cue.kind===kind)).map(([,name])=>name);
  return <>
    {(section==="all"||section==="voices")&&<><p className="muted">Prepare and review the selected scene or shot’s sound. Approved script wording stays in Creative Studio.</p>
    <div className="audio-cue-actions">
      <button type="button" className="primary" disabled={busy||!displayAudio.some(a=>!a.hasAudio&&!a.pending)} onClick={()=>void act('Preparing timed audio','/audio',scope)}>Prepare timed audio</button>
      <button type="button" disabled={busy||!scopedShots.length} onClick={makePreview}>Preview scene audio mix</button>
    </div>
    <VoiceGeneratorCard production={production}/>
    <ClonedNarrationCard production={production}/>
    {audioGroups.filter(([kind])=>kind==='dialogue').map(([kind,name])=>kindGroup(kind,name))}

    <VoiceProfilesCard production={production}/>
    <ExternalAudioPromptCard production={production}/>
    <RecordingSourceCard production={production}/>
    <SyncReportCard production={production}/>
    </>}
    {(section==="all"||section==="sound")&&<>
    <AudioMixingCard production={production}/>
    <SoundLevelsCard production={production}/>
    <StickSoundsCard production={production}/>
    {audioGroups.filter(([kind])=>!['dialogue','narration'].includes(kind)).map(([kind,name])=>kindGroup(kind,name))}
    </>}
    {(section==="all"||section==="voices")&&kindGroup('narration','Narration')}
    {section==="all"&&!!empty.length&&<small className="muted">Nothing planned for: {empty.filter(name=>name!=='Sound Effects').join(', ')||'—'}. Music for the whole project is set in Video Production.</small>}
    {(section==="all"||section==="timing")&&<details className="audio-timing"><summary><i className="audio-group-icon" aria-hidden="true"><Clock size={17}/></i><strong>Cue timing</strong><span>{duration}s</span></summary>
      <div className="v2-audio-timeline" aria-label="Planned audio timeline">
        {preview&&<label className="v2-timeline-scrub">Audio playhead<input type="range" min={0} max={preview.seconds} step={.01} value={Math.min(timelinePosition,preview.seconds)} onChange={e=>seekPreview(Number(e.target.value))}/><span>{timelinePosition.toFixed(2)}s</span></label>}
        {audioGroups.map(([kind])=>{
          let offset=0;
          const clips=scopedShots.flatMap(q=>{const start=offset;offset+=q.seconds;return q.sequences.filter(s=>s.kind===kind&&s.method==='audio'&&(!sequence||sequence===s.id)).map(s=>{const a=displayAudio.find(a=>a.id===s.id),length=a?.duration!=null?Math.max(0,(a.mix.trimEnd??a.duration)-a.mix.trimStart):s.end-s.start;return {id:s.id,title:s.name,start:start+s.start,end:start+s.start+length,ready:a?.hasAudio};});});
          return <div className="v2-audio-lane" key={kind}><strong>{timelineLabels[kind]}</strong><div className="v2-audio-track">
            {clips.map(c=><button type="button" className={'v2-timeline-clip'+(c.ready?' is-ready':'')} key={c.id} aria-pressed={audioEditId===c.id} title={c.title+' · '+c.start.toFixed(2)+'–'+c.end.toFixed(2)+'s · '+(c.ready?'Ready':'Not prepared')} style={{left:duration?100*c.start/duration+'%':'0%',width:duration?100*Math.max(0,c.end-c.start)/duration+'%':'0%'}} onClick={()=>{setAudioEditId(c.id);if(preview)seekPreview(c.start);revealCue(project.id,c.id);}}>{c.title}</button>)}
            {preview&&duration>0&&<span className="v2-playhead" aria-hidden="true" style={{left:100*Math.min(timelinePosition,duration)/duration+'%'}}/>}
          </div></div>;
        })}
        <small>Saved cue timing and source trim. Select a clip to find its recording and mix controls.</small>
      </div>
    </details>}
  </>;
}

/** Motion & Animation tab: the visual effects the shot plans and the renderer draws. */
export function VisualEffectsPanel({production}:{production:Production}){
  const {sheet,sequence,scopedShots}=production;
  if(!sheet)return null;
  const effects=scopedShots.flatMap(shot=>shot.sequences.flatMap(item=>{
    const kind=item.method==='procedural'&&item.kind!=='camera'&&(!sequence||sequence===item.id)?effectKind(item):null;
    return kind?[{item,kind,shotId:shot.id}]:[];
  }));
  const numberOf=(shotId:string)=>{const shot=sheet.shots.find(q=>q.id===shotId)!;return sheet.shots.filter(q=>q.sceneId===shot.sceneId).indexOf(shot)+1;};
  return <details className="audio-group" aria-label="Visual Effects" open={!!production.shot&&effects.length>0}>
    <summary><i className="audio-group-icon" aria-hidden="true"><Sparkles size={17}/></i><strong>Visual Effects</strong><span>{effects.length?`${effects.length} ${effects.length===1?'effect':'effects'}`:'None planned'}</span></summary>
    {effects.map(({item,kind,shotId})=><VisualEffectCard key={item.id} production={production} sequence={item} kind={kind} shotNumber={numberOf(shotId)}/>)}
    <small className="muted">Only effects the shot plans and the renderer draws are listed.</small>
  </details>;
}

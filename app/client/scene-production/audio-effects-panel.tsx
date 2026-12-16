import type {ReactNode} from 'react';
import {AudioLines,MessageCircle,Music,Sparkles,Trees,Volume2} from 'lucide-react';
import type {Production} from './use-production.ts';
import {AudioCueCard} from './audio-cue-card.tsx';
import {VisualEffectCard} from './visual-effect-card.tsx';
import {NarratorVoiceCard} from './narrator-voice-card.tsx';
import {ClonedNarrationCard} from './cloned-narration-card.tsx';
import {SoundLevelsCard} from './sound-levels-card.tsx';
import {VoiceProfilesCard} from './voice-profiles-card.tsx';
import {ExternalAudioPromptCard} from './external-audio-prompt-card.tsx';
import {RecordingSourceCard} from './recording-source-card.tsx';
import {SyncReportCard} from './sync-report-card.tsx';
import {effectKind} from '../../shared/sequence-readiness.ts';

const audioGroups=[['narration','Narration'],['dialogue','Character Dialogue'],['ambience','Ambience'],['sound','Sound Effects'],['music','Scene Music']] as const;
const groupIcons:Record<string,typeof Music>={'Narration':AudioLines,'Character Dialogue':MessageCircle,'Ambience':Trees,'Sound Effects':Volume2,'Scene Music':Music,'Visual Effects':Sparkles};
const timelineLabels={narration:'Narration',dialogue:'Dialogue',ambience:'Ambience',sound:'Sound FX',music:'Scene music'};

/** Scene Editor's Audio & Effects tab: cues and effects in compact groups, the cue timing folded away. */
export function AudioEffectsPanel({production}:{production:Production}){
  const {project,sheet,sequence,audioEditId,setAudioEditId,timelinePosition,seekPreview,preview,busy,scope,scopedShots,displayAudio,act,openStep,makePreview,work,onPlanShots,planning,scene}=production;
  if(!sheet)return null;
  const numberOf=(shotId:string)=>{const shot=sheet.shots.find(q=>q.id===shotId)!;return sheet.shots.filter(q=>q.sceneId===shot.sceneId).indexOf(shot)+1;};
  const effects=scopedShots.flatMap(shot=>shot.sequences.flatMap(item=>{
    const kind=item.method==='procedural'&&item.kind!=='camera'&&(!sequence||sequence===item.id)?effectKind(item):null;
    return kind?[{item,kind,shotId:shot.id}]:[];
  }));
  const editPlan=onPlanShots&&<button type="button" disabled={busy} onClick={()=>{const index=planning?.scenes.findIndex(item=>item.id===scene)??-1;onPlanShots(index>=0?index:undefined);}}>Edit Shot Plan</button>;
  const group=(name:string,count:number,summary:string,children:ReactNode)=>{const Icon=groupIcons[name];return <details className="audio-group" aria-label={name} key={name} open={count>0}>
    <summary>{Icon&&<i className="audio-group-icon" aria-hidden="true"><Icon size={17}/></i>}<strong>{name}</strong><span>{summary}</span></summary>{children}
  </details>;};
  const duration=scopedShots.reduce((n,q)=>n+q.seconds,0);
  const empty=audioGroups.filter(([kind])=>!displayAudio.some(cue=>cue.kind===kind)).map(([,name])=>name);
  return <>
    <p className="muted">Prepare and review the selected scene or shot’s sound and effects. Approved script wording stays in Creative Studio.</p>
    <div className="audio-cue-actions">
      <button type="button" className="primary" disabled={busy||!displayAudio.some(a=>!a.hasAudio)} onClick={()=>void act('Preparing timed audio','/audio',scope)}>Prepare timed audio</button>
      <button type="button" disabled={busy||!scopedShots.length} onClick={makePreview}>Preview scene audio mix</button>
    </div>
    <NarratorVoiceCard production={production}/>
    <ClonedNarrationCard production={production}/>
    <VoiceProfilesCard production={production}/>
    <ExternalAudioPromptCard production={production}/>
    <RecordingSourceCard production={production}/>
    <SyncReportCard production={production}/>
    <SoundLevelsCard production={production}/>
    {audioGroups.map(([kind,name])=>{
      const cues=displayAudio.filter(cue=>cue.kind===kind),ready=cues.filter(cue=>cue.hasAudio).length;
      if(!cues.length&&kind!=='sound')return null;
      return group(name,cues.length,cues.length?`${cues.length} ${cues.length===1?'cue':'cues'} · ${ready} ready`:'None planned',<>
        {cues.map(cue=>{
          const shot=sheet.shots.find(q=>q.id===cue.shotId),item=shot?.sequences.find(q=>q.id===cue.id);
          return shot&&item?<AudioCueCard key={cue.id} production={production} cue={cue} shot={shot} sequence={item}/>:null;
        })}
        {kind==='sound'&&<><small className="muted">Sound effects come from the shot plan.</small>{editPlan}</>}
        {kind==='music'&&<small className="muted">Music for the whole project is set in Video Production, so it is not mixed twice.</small>}
      </>);
    })}
    {!!empty.length&&<small className="muted">Nothing planned for: {empty.filter(name=>name!=='Sound Effects').join(', ')||'—'}. Music for the whole project is set in Video Production.</small>}
    {group('Visual Effects',effects.length,effects.length?`${effects.length} ${effects.length===1?'effect':'effects'}`:'None planned',<>
      {effects.map(({item,kind,shotId})=><VisualEffectCard key={item.id} production={production} sequence={item} kind={kind} shotNumber={numberOf(shotId)}/>)}
      <small className="muted">Only effects the shot plans and the renderer draws are listed.</small>
    </>)}
    <details className="audio-timing"><summary><strong>Cue timing</strong><span>{duration}s</span></summary>
      <div className="v2-audio-timeline" aria-label="Planned audio timeline">
        {preview&&<label className="v2-timeline-scrub">Audio playhead<input type="range" min={0} max={preview.seconds} step={.01} value={Math.min(timelinePosition,preview.seconds)} onChange={e=>seekPreview(Number(e.target.value))}/><span>{timelinePosition.toFixed(2)}s</span></label>}
        {audioGroups.map(([kind])=>{
          let offset=0;
          const clips=scopedShots.flatMap(q=>{const start=offset;offset+=q.seconds;return q.sequences.filter(s=>s.kind===kind&&s.method==='audio'&&(!sequence||sequence===s.id)).map(s=>{const a=displayAudio.find(a=>a.id===s.id),length=a?.duration!=null?Math.max(0,(a.mix.trimEnd??a.duration)-a.mix.trimStart):s.end-s.start;return {id:s.id,title:s.name,start:start+s.start,end:start+s.start+length,ready:a?.hasAudio};});});
          return <div className="v2-audio-lane" key={kind}><strong>{timelineLabels[kind]}</strong><div className="v2-audio-track">
            {clips.map(c=><button type="button" className={'v2-timeline-clip'+(c.ready?' is-ready':'')} key={c.id} aria-pressed={audioEditId===c.id} title={c.title+' · '+c.start.toFixed(2)+'–'+c.end.toFixed(2)+'s · '+(c.ready?'Ready':'Not prepared')} style={{left:duration?100*c.start/duration+'%':'0%',width:duration?100*Math.max(0,c.end-c.start)/duration+'%':'0%'}} onClick={()=>{setAudioEditId(c.id);if(preview)seekPreview(c.start);const card=document.getElementById('cue-'+project.id+'-'+c.id);card?.closest('details')?.setAttribute('open','');card?.scrollIntoView({block:'nearest'});}}>{c.title}</button>)}
            {preview&&duration>0&&<span className="v2-playhead" aria-hidden="true" style={{left:100*Math.min(timelinePosition,duration)/duration+'%'}}/>}
          </div></div>;
        })}
        <small>Saved cue timing and source trim. Select a clip to find its recording and mix controls.</small>
      </div>
    </details>
    <button type="button" disabled={!!work} onClick={()=>openStep('Scene Preview')}>Open Scene Preview</button>
  </>;
}

import {media} from './production-types.ts';
import {SequencePlayer} from './sequence-player.tsx';
import type {Production} from './use-production.ts';
import {CueMixEditor} from '../production-timelines.tsx';
import {uploadSound} from '../api.ts';

/** Audio timeline, recordings, voices and cue mix. */
export function AudioEffectsPanel({production}:{production:Production}){
  const {project,scenes,assets,refresh,sheet,setError,setStatus,work,setWork,sequence,setAsking,audioEditId,setAudioEditId,waveformWork,setWaveformWork,timelinePosition,setTimelinePosition,timelineSeek,seekPreview,audioFocus,preview,upload,setUpload,sceneIds,busy,scope,scopedShots,displayAudio,act,openStep,makePreview}=production;
  if(!sheet)return null;
  return <>
        {audioFocus&&<><p className="muted">Prepare and review the selected scene or shot’s sound. Approved script wording stays in Creative Studio.</p>
        {preview&&<SequencePlayer key={preview.shots.map(q=>q.id).join('-')} data={preview} format={project.format} seek={timelineSeek} onPosition={setTimelinePosition}/>}
        <button type="button" disabled={busy||!scopedShots.length} onClick={makePreview}>Preview scene audio mix</button>
        <div className="v2-audio-timeline" aria-label="Planned audio timeline">
          {preview&&<label className="v2-timeline-scrub">Audio playhead<input type="range" min={0} max={preview.seconds} step={.01} value={Math.min(timelinePosition,preview.seconds)} onChange={e=>seekPreview(Number(e.target.value))}/><span>{timelinePosition.toFixed(2)}s</span></label>}
          {(['narration','dialogue','ambience','sound','music'] as const).map(kind=>{
            let offset=0;const duration=scopedShots.reduce((n,q)=>n+q.seconds,0);
            const clips=scopedShots.flatMap(q=>{const start=offset;offset+=q.seconds;return q.sequences.filter(s=>s.kind===kind&&s.method==='audio'&&(!sequence||sequence===s.id)).map(s=>{const a=displayAudio.find(a=>a.id===s.id),length=a?.duration!=null?Math.max(0,(a.mix.trimEnd??a.duration)-a.mix.trimStart):s.end-s.start;return {id:s.id,title:s.name,start:start+s.start,end:start+s.start+length,ready:a?.hasAudio};});});
            return <div className="v2-audio-lane" key={kind}><strong>{({narration:'Narration',dialogue:'Dialogue',ambience:'Ambience',sound:'Sound FX',music:'Scene music'})[kind]}</strong><div className="v2-audio-track">
              {clips.map(c=><button type="button" className={'v2-timeline-clip'+(c.ready?' is-ready':'')} key={c.id} aria-pressed={audioEditId===c.id} title={c.title+' · '+c.start.toFixed(2)+'–'+c.end.toFixed(2)+'s · '+(c.ready?'Ready':'Not prepared')} style={{left:duration?100*c.start/duration+'%':'0%',width:duration?100*Math.max(0,c.end-c.start)/duration+'%':'0%'}} onClick={()=>{setAudioEditId(c.id);if(preview)seekPreview(c.start);document.getElementById('cue-'+project.id+'-'+c.id)?.scrollIntoView({block:'nearest'});}}>{c.title}</button>)}
              {preview&&duration>0&&<span className="v2-playhead" aria-hidden="true" style={{left:100*Math.min(timelinePosition,duration)/duration+'%'}}/>}
            </div></div>;
          })}
          <small>Saved cue timing and source trim · {scopedShots.reduce((n,q)=>n+q.seconds,0)}s. Select a clip to locate its recording and mix controls.</small>
        </div>
        <button type="button" className="primary" disabled={busy||!displayAudio.some(a=>!a.hasAudio)} onClick={()=>void act('Preparing timed audio','/audio',scope)}>Prepare timed audio</button>
        {!displayAudio.length&&<p role="status" className="muted">No audio cues in the current selection.</p>}
        {!!displayAudio.length&&<details open><summary>Audio sources</summary>{displayAudio.map(a=>{
          const planShot=sheet.shots.find(q=>q.id===a.shotId);
          const localScene=scenes.find(s=>s.id===planShot?.localSceneId);
          return <div className="form v2-cue-card" id={'cue-'+project.id+'-'+a.id} data-selected={audioEditId===a.id} key={a.id}><strong>{a.title} · {a.hasAudio?'Ready':'Not prepared'}</strong>
            {a.assetId&&<CueMixEditor key={a.id+':'+a.assetId+':'+a.mix.revision} src={media(a.assetId)} title={a.title} duration={a.duration} mix={a.mix} speech={['dialogue','narration'].includes(a.kind)} disabled={busy||!!waveformWork} onWaveformWork={setWaveformWork} onSave={edit=>void act('Saving cue mix','/audio-mix',{sequenceId:a.id,assetId:a.assetId,revision:a.mix.revision,...edit})} onReset={()=>void act('Resetting cue mix','/audio-mix',{sequenceId:a.id,assetId:a.assetId,revision:a.mix.revision,gain:1,trimStart:0,trimEnd:null,fadeIn:0,fadeOut:0})}/>}
            {!!a.versions.length&&<details><summary>Recording history ({a.versions.length})</summary>{a.versions.map((v,i)=><div key={v.id??v.assetId+i} className="form">
              <small>{v.source} · {v.duration.toFixed(2)}s · {v.compatible?'Matches current cue':'Earlier script, voice or timing'}</small>
              <audio controls preload="none" src={media(v.assetId)} aria-label={a.title+' earlier recording'}/>
              {v.compatible&&v.id&&<button type="button" disabled={busy} onClick={()=>void act('Restoring previous recording','/audio-restore',{sequenceId:a.id,versionId:v.id})}>Restore recording</button>}
            </div>)}</details>}
            {['dialogue','narration'].includes(a.kind)&&a.language==='English'&&<label>{a.kind==='narration'?'Project narration voice':'Voice for this character'}<select disabled={busy} value={a.voice} onChange={e=>void act('Saving local voice','/voice',{sequenceId:a.id,voice:e.target.value})}>
              {!sheet.voiceOptions?.some(v=>v.id===a.voice)&&<option value={a.voice}>Saved voice (not currently available)</option>}
              {sheet.voiceOptions?.map(v=><option key={v.id} value={v.id}>{v.label}</option>)}
            </select></label>}
            {['dialogue','narration'].includes(a.kind)&&<div className="inline">
              <small>{a.engine? a.language+' · '+a.engine+' local speech': 'No local '+a.language+' voice configured. Import a recording.'}</small>
              {a.engine==='macOS system voice'&&<small>Local speech without phoneme timing. Captions use the measured audio duration.</small>}
              {a.engine&&a.hasAudio&&<button type="button" disabled={busy} onClick={()=>{
                setAsking({title:'Replace this cue with new local speech?',confirm:'Replace speech',lines:['The speech is made on this computer. No AI tokens are used.','The original recording is kept.'],
                  run:()=>void act('Regenerating local speech','/audio',{sequenceId:a.id,replaceSpeech:true})});
              }}>Regenerate this cue</button>}
            </div>}
            <form className="form" onSubmit={e=>{
              e.preventDefault();const data=new FormData(e.currentTarget);
              const transcript=String(data.get('transcript')??'').trim();
              void act('Assigning recording','/audio',{sequenceId:a.id,sourceId:data.get('recording'),analyse:data.get('analysis')==='on',...(transcript?{transcript}:{})});
            }}>
              <label>Existing recording<select required name="recording" defaultValue="" disabled={busy}>
                <option value="">Choose WAV or MP3</option>{assets.filter(x=>['audio/wav','audio/mpeg'].includes(x.mime)&&x.scene_id&&sceneIds.has(x.scene_id)).map(x=><option key={x.id} value={x.id}>{x.name}</option>)}</select></label>
              {['narration','dialogue'].includes(a.kind)&&<label>Recording transcript for captions (optional)<textarea name="transcript" maxLength={500} rows={2} disabled={busy} placeholder="Leave blank to use the approved script."/></label>}
              {a.kind==='dialogue'&&<label><input type="checkbox" name="analysis" disabled={busy}/> Analyze mouth timing with local Rhubarb (approximate; review the result)</label>}
              <button disabled={busy}>Assign recording</button>
            </form>
            {localScene&&<label>Import recording<input type="file" accept=".wav,.mp3,audio/wav,audio/mpeg" disabled={busy||!!upload} onChange={async e=>{
              const file=e.target.files?.[0];if(!file)return;
              setWork('Importing audio');setError('');
              try{await uploadSound(localScene.id,'voice',file,(done,total)=>setUpload({done,total}));refresh();setStatus('Recording imported. Assign it in the audio source list.');}
              catch(e){setError(e instanceof Error?e.message:'Could not import audio.');}
              finally{setUpload(null);setWork('');}
            }}/></label>}
          </div>;
        })}</details>}
        <button type="button" disabled={!!work} onClick={()=>openStep('Scene Preview')}>Open Scene Preview &amp; Approval</button></>}
    </>;
}

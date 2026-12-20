import {useEffect,useMemo,useState} from 'react';
import {Sparkles,Trash2} from 'lucide-react';
import {request} from '../api.ts';
import type {Job} from '../../shared/model.ts';
import type {MotionEffectPreset} from '../../shared/motion-effects.ts';
import {motionEffectById} from '../../shared/motion-effects.ts';
import {MotionEffectLibrary} from '../motion-effect-library.tsx';
import type {Production} from './use-production.ts';
import {Sam2SubjectMaskPanel} from './sam2-models-panel.tsx';

type Proposal={jobId:string;version:number;request:string;shotIds:string[];stale:boolean;applied:boolean;proposal:{shots:{shotId:string;effects:{presetId:string;start:number;end:number;intensity:number;direction:number;speed:number}[]}[]}};
const wait=()=>new Promise(resolve=>window.setTimeout(resolve,900));

/** Natural-language effect design, review, and application to existing deterministic rendering. */
export function MotionEffectsPanel({production:p}:{production:Production}){
  const {project,sheet,base,scene,shot,scopedShots,act,busy,setPreview,cancelProductionJob,fps}=p;
  const [requestText,setRequestText]=useState(''),[scope,setScope]=useState<'selection'|'shot'|'scenes'|'project'>('selection');
  const [selectedScenes,setSelectedScenes]=useState<string[]>([]),[proposal,setProposal]=useState<Proposal|null>(null),[chosen,setChosen]=useState<string[]>([]),[job,setJob]=useState(''),[error,setError]=useState('');
  const [intensity,setIntensity]=useState(.55),[direction,setDirection]=useState(0),[speed,setSpeed]=useState(1);
  const [starting,setStarting]=useState(false),[watching,setWatching]=useState(false),[watchAttempt,setWatchAttempt]=useState(0);
  const sceneRows=useMemo(()=>[...new Map((sheet?.shots??[]).map(q=>[q.sceneId,{id:q.sceneId,title:q.sceneTitle}])).values()],[sheet]);
  const selectedScene=scene&&scene!=='auto'?scene:sceneRows[0]?.id??'';
  const targetShots=useMemo(()=>{
    const all=sheet?.shots??[];
    if(scope==='project')return all;
    if(scope==='shot')return shot?all.filter(q=>q.id===shot):[];
    if(scope==='scenes')return all.filter(q=>selectedScenes.includes(q.sceneId));
    if(shot)return all.filter(q=>q.id===shot);
    return selectedScene?all.filter(q=>q.sceneId===selectedScene):[];
  },[sheet,scope,shot,selectedScenes,selectedScene]);
  const currentInstances=scopedShots.flatMap(q=>(q.visualEffects??[]).map(effect=>({shot:q,effect})));
  const targetIds=targetShots.map(q=>q.id);
  const [subjectChoice,setSubjectChoice]=useState(''),[previewChoice,setPreviewChoice]=useState('');
  const previewShot=targetIds.includes(previewChoice)?previewChoice:targetIds.length===1?targetIds[0]:'';
  const subjectShotId=subjectChoice&&targetShots.some(q=>q.id===subjectChoice)?subjectChoice:
    shot&&shot!=='auto'&&targetShots.some(q=>q.id===shot)?shot:targetShots.length===1?targetShots[0]?.id:undefined;
  // Jobs continue on the server when the editor closes. Reattach without holding the shared busy state.
  useEffect(()=>{
    setProposal(null);setError('');setWatching(false);
    setJob(localStorage.getItem('wanderhub.motion-effects.'+project.id)??'');
  },[project.id,base]);
  useEffect(()=>{
    if(!job||localStorage.getItem('wanderhub.motion-effects.'+project.id)!==job)return;
    let cancelled=false;
    setWatching(true);
    async function watch(){
      try{
        while(!cancelled){
          const state=await request<{jobs:Job[]}>('/state?project='+encodeURIComponent(project.id));
          if(cancelled)return;
          const current=state.jobs.find(item=>item.id===job);
          if(!current)throw new Error('The effect request disappeared from Jobs. Check the project Job Queue.');
          if(['failed','cancelled','limit','interrupted'].includes(current.state)){localStorage.removeItem('wanderhub.motion-effects.'+project.id);throw new Error(current.detail??current.stage);}
          if(current.state==='completed'){
            const value=await request<Proposal|null>(base+'/effects/proposals/'+job);
            if(cancelled)return;
            if(!value)throw new Error('The effect proposal is unavailable. Request a new suggestion.');
            if(value.applied){localStorage.removeItem('wanderhub.motion-effects.'+project.id);setProposal(null);}
            else{setProposal(value);setChosen(value.proposal.shots.flatMap(row=>row.effects.map((_,index)=>row.shotId+':'+index)));p.setStatus('Effect suggestions are ready to review. Nothing has been applied yet.');}
            return;
          }
          await wait();
        }
      }catch(e){if(!cancelled)setError(e instanceof Error?e.message:'Could not request effect suggestions.');}
      finally{if(!cancelled)setWatching(false);}
    }
    void watch();
    return()=>{cancelled=true;};
  },[job,base,project.id,watchAttempt]);
  async function suggest(){
    if(!requestText.trim()||!targetIds.length||busy||starting||watching)return;
    setError('');setProposal(null);setStarting(true);
    try{
      const started=await request<{id:string}>(base+'/effects/propose',{request:requestText.trim(),shotIds:targetIds});
      localStorage.setItem('wanderhub.motion-effects.'+project.id,started.id);setJob(started.id);
    }catch(e){setError(e instanceof Error?e.message:'Could not request effect suggestions.');}
    finally{setStarting(false);}
  }
  const proposalChoices=proposal?.proposal.shots.flatMap(row=>row.effects.map((effect,index)=>({shotId:row.shotId,index,key:row.shotId+':'+index,effect,shot:sheet?.shots.find(q=>q.id===row.shotId)})))??[];
  const applyProposal=()=>{
    if(!proposal||!chosen.length)return;
    void act('Applying reviewed effects','/effects/apply',{confirm:true,jobId:proposal.jobId,choices:chosen.map(key=>{const [shotId,index]=key.split(':');return {shotId,index:Number(index)};})}).then(ok=>{if(ok){setProposal(null);localStorage.removeItem('wanderhub.motion-effects.'+project.id);setPreview(null);}});
  };
  const applyPreset=(preset:MotionEffectPreset)=>{
    if(!targetIds.length)return;
    void act('Applying '+preset.name,'/effects/library',{confirm:true,shotIds:targetIds,presetId:preset.id,intensity,direction,speed});
  };
  const remove=(instanceId:string)=>void act('Removing motion effect','/effects/remove',{instanceId});
  return <section className="motion-effects-workflow" aria-label="Visual motion effects">
    <details className="panel sam2-workflow" open>
      <summary><span className="motion-workflow-heading"><span className="motion-step-number">1</span><span><strong>Target a character or object</strong><small>Mark, review and move a subject in the selected shot</small></span></span></summary>
      <p className="muted">Choose one shot, mark the subject, and inspect its mask. Apply an effect after approval. Set up the runtime and checkpoints in Settings → Production.</p>
      {targetShots.length>1&&<label>Shot to target<select value={subjectShotId??''} onChange={event=>setSubjectChoice(event.target.value)}>
        <option value="">Choose a shot</option>{targetShots.map(q=><option key={q.id} value={q.id}>{q.sceneTitle} · {q.title}</option>)}
      </select></label>}
      {!targetShots.length&&<p className="muted">Select a scene or shot above to target a subject.</p>}
      <Sam2SubjectMaskPanel projectId={project.id} shotId={subjectShotId} shotSeconds={targetShots.find(q=>q.id===subjectShotId)?.seconds} frames={sheet?.assets??[]}
        onChanged={async()=>{setPreview(null);p.refresh();await p.reload();}}
        onApply={(maskId,presetId,motionOptions)=>{if(subjectShotId)void act('Applying subject effect','/effects/library',{confirm:true,shotIds:[subjectShotId],presetId,intensity,direction,speed,maskId,motionOptions});}}/>
    </details>
    <section className="panel motion-effect-preview">
      <h3>Preview the selected shot</h3>
      <p className="muted">Check the motion in the scene preview after applying it. This does not approve the shot.</p>
      {targetShots.length>1&&<label>Shot to preview<select value={previewShot} onChange={event=>setPreviewChoice(event.target.value)}>
        <option value="">Choose a shot</option>{targetShots.map(q=><option key={q.id} value={q.id}>{q.sceneTitle} · {q.title}</option>)}
      </select></label>}
      <button type="button" disabled={busy||!previewShot} onClick={()=>void act('Preparing effect preview','/preview',{shotId:previewShot,fps,visualOnly:true},true)}>Preview Effect</button>
    </section>
    <section className="panel motion-effects-request">
      <div className="line"><h2><span className="motion-step-number">2</span><Sparkles size={18}/> Describe the effect</h2><small>AI suggestion · local rendering</small></div>
      <p className="muted">Describe the look you want. WanderHub will suggest allowlisted effects; review them before applying. Existing artwork, script, movement, camera, and shot duration stay unchanged.</p>
      <label>Visual effect request<textarea aria-label="Visual effect request" maxLength={1200} rows={3} value={requestText} onChange={event=>setRequestText(event.target.value)} placeholder="Add a gentle mist drifting across the village street, with a few warm embers near the lantern."/></label>
      <label>Apply suggestions to<select aria-label="Effect scope" value={scope} onChange={event=>setScope(event.target.value as typeof scope)}>
        <option value="selection">Current scene or shot</option><option value="shot" disabled={!shot}>Selected shot</option><option value="scenes">Selected scenes</option><option value="project">All scenes</option>
      </select></label>
      {scope==='scenes'&&<fieldset className="motion-effect-scene-list"><legend>Select scenes</legend>{sceneRows.map(row=><label key={row.id}><input type="checkbox" checked={selectedScenes.includes(row.id)} onChange={event=>setSelectedScenes(old=>event.target.checked?[...new Set([...old,row.id])]:old.filter(id=>id!==row.id))}/>{row.title}</label>)}</fieldset>}
      <small className="muted">{targetShots.length} shot{targetShots.length===1?'':'s'} selected. AI suggestions and library presets cover the whole frame. Use Target a character or object for a reviewed subject mask.</small>
      <div className="inline"><button type="button" className="primary" disabled={busy||starting||watching||!requestText.trim()||!targetShots.length} onClick={()=>void suggest()}>Recommend Suitable Effects</button>
        {watching&&<small role="status">Waiting for effect suggestions. See Jobs for progress.</small>}
        {job&&watching&&<button type="button" className="subtle" onClick={()=>void cancelProductionJob(job)}>Cancel request</button>}</div>
      {error&&<p className="error" role="alert">{error} {job&&localStorage.getItem('wanderhub.motion-effects.'+project.id)===job&&<button type="button" onClick={()=>{setError('');setWatchAttempt(n=>n+1);}}>Retry loading</button>}</p>}
      {proposal&&<section className="motion-effect-proposal" aria-label="Effect proposal review">
        <div className="line"><h3>Review suggested effects</h3><span className={proposal.stale?'tag failed':'tag'}>{proposal.stale?'Plan changed':'Pending review'}</span></div>
        {proposal.stale&&<p className="error" role="alert">The shot plan changed. Request a fresh proposal before applying it.</p>}
        {proposalChoices.map(({shotId,index,key,effect,shot:target})=>{
          const preset=motionEffectById.get(effect.presetId as MotionEffectPreset['id']);return <label className="motion-effect-suggestion" key={key}><input type="checkbox" checked={chosen.includes(key)} disabled={proposal.stale||proposal.applied} onChange={event=>setChosen(old=>event.target.checked?[...old,key]:old.filter(x=>x!==key))}/>
            <span><strong>{preset?.name??effect.presetId}</strong><small>{target?.sceneTitle} · {target?.title} · {effect.start.toFixed(2)}–{effect.end.toFixed(2)}s · {Math.round(effect.intensity*100)}%</small></span></label>;
        })}
        {!proposalChoices.length&&<p className="muted">No supported effects were suggested. Try a more specific request or browse the library.</p>}
        <small className="muted">Applying creates a new pending motion review. It does not overwrite artwork or approve a shot.</small>
        <button type="button" className="primary" disabled={busy||proposal.stale||proposal.applied||!chosen.length} onClick={applyProposal}>Apply selected effects</button>
      </section>}
    </section>
    <details className="panel motion-effect-settings"><summary>Preset settings <small>Intensity, direction and speed</small></summary>
      <label>Intensity · {Math.round(intensity*100)}%<input type="range" min="0" max="1" step=".05" value={intensity} onChange={e=>setIntensity(Number(e.target.value))}/></label>
      <label>Direction · {direction}°<input type="range" min="0" max="359" step="1" value={direction} onChange={e=>setDirection(Number(e.target.value))}/></label>
      <label>Speed · {speed.toFixed(2)}×<input type="range" min=".25" max="2" step=".25" value={speed} onChange={e=>setSpeed(Number(e.target.value))}/></label>
      <small className="muted">These settings apply to the next library effect or subject mask effect.</small>
    </details>
    <details className="panel motion-effects-library"><summary><strong>Browse Effect Library</strong><small>Built-in reusable presets</small></summary><MotionEffectLibrary onApply={applyPreset} disabled={busy||!targetIds.length}/></details>
    <section className="panel motion-effects-current"><div className="line"><h3>Effects in current selection</h3><small>{currentInstances.length} active</small></div>
      {!currentInstances.length&&<p className="muted">No visual effects are applied to the current scene or shot selection.</p>}
      {currentInstances.map(({shot:target,effect})=><div className="motion-effect-row" key={effect.id}><span><strong>{motionEffectById.get(effect.presetId)?.name??effect.presetId}</strong><small>{target.title} · {effect.start.toFixed(2)}–{effect.end.toFixed(2)}s · Pending motion review</small></span><button className="icon" type="button" aria-label={'Remove '+(motionEffectById.get(effect.presetId)?.name??'effect')+' from '+target.title} disabled={busy} onClick={()=>remove(effect.id)}><Trash2 size={16}/></button></div>)}
      <small className="muted">Preview and confirm motion review for each affected shot before approving production.</small>
    </section>
  </section>;
}

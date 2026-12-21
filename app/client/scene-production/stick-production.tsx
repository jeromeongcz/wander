import {useEffect,useState} from 'react';
import {Film} from 'lucide-react';
import {createPortal} from 'react-dom';
import {request} from '../api.ts';
import {runLifecycle} from '../action-lifecycle.ts';
import {Progress} from '../progress.tsx';
import {oneOf,useRemembered} from '../remember.ts';
import {SceneNavigator} from '../scene-navigator.tsx';
import {StickPreview} from '../stick-references.tsx';
import {designKey} from '../../shared/stick/designs.mjs';
import {SequencePlayer} from './sequence-player.tsx';
import {AudioEffectsPanel} from './audio-effects-panel.tsx';
import {CaptionsPanel} from './captions-panel.tsx';
import {ProductionStats} from './production-stats.tsx';
import {ProductionDialogs} from './production-dialogs.tsx';
import {StickStageEditor} from './stick-stage-editor.tsx';
import {shotLabel,type Preview} from './production-types.ts';
import type {Production} from './use-production.ts';

const tabs=['Plan','References','Motion & Animation','Audio & Effects','Approval'] as const;
type Tab=typeof tabs[number];

/** Scene Production for drawn shots: the pictures are the animation itself, so there is nothing to upload or approve frame by frame. */
export function StickProduction({production}:{production:Production}){
  const {project,sheet,base,fps,busy,act,work,error,status,scene,shot,setScene,setShot,resetScopeFeedback,planning,onPlanShots,statsSlot,online}=production;
  const [tab,setTab]=useRemembered<Tab>(project.id+'.stickTab','Plan',oneOf(...tabs));
  const [whole,setWhole]=useState(false);
  const [play,setPlay]=useState<{key:string;data?:Preview;error?:string}>({key:''});
  const [confirmed,setConfirmed]=useState('');
  const shots=sheet?.shots??[];
  const inScene=shots.filter(q=>!scene||scene==='auto'||q.sceneId===scene);
  const current=inScene.find(q=>q.id===shot)??inScene[0];
  const decision=sheet?.approvals.shots.find(row=>row.id===current?.id);
  // The hook's panels act on the selected shot, so one is always selected.
  useEffect(()=>{if(current&&(current.id!==shot||current.sceneId!==scene)){setScene(current.sceneId);setShot(current.id);}},[current?.id,shot,scene]);
  const sceneId=current?.sceneId;
  const key=current?JSON.stringify([whole?sceneId:current.id,fps,whole?inScene.map(q=>[q.id,q.stage]):current.stage,decision?.fingerprint]):'';
  const load=()=>{
    let live=true;
    void runLifecycle({begin:()=>setPlay({key}),fail:message=>{if(live)setPlay({key,error:message});},end:()=>{}},async()=>{
      const data=await request<Preview>(base+'/preview',whole?{sceneId,fps}:{shotId:current!.id,fps,visualOnly:true});
      if(live)setPlay({key,data});
    },'The preview could not be built.');
    return()=>{live=false;};
  };
  useEffect(()=>{if(current&&(tab==='Motion & Animation'||tab==='Approval'))return load();},[key,tab]);
  if(!sheet)return error?<p role="alert" className="error">{error}</p>:<Progress label="Reading approved sequence plan"/>;

  const designs=sheet.stickDesigns;
  const effects=(designs?.effects??[]) as {id:string}[];
  const planShots=onPlanShots&&((id:string)=>{const at=planning?.scenes.findIndex(item=>item.id===id)??-1;onPlanShots(at>=0?at:undefined);});
  const used=current?.stage&&designs?[
    ...designs.characters.filter(d=>current.characterIds?.includes(d.id)),
    ...designs.models.filter(d=>JSON.stringify(current.stage).includes('"'+d.id+'"')),
    ...effects.filter(d=>(current.stage as {effect?:string}).effect===d.id),
  ]:[];
  const kindOf=(id:string)=>designs?.characters.some(d=>d.id===id)?'character':effects.some(d=>d.id===id)?'effect':id.startsWith('place-')?'place':'object';
  const nameOf=(id:string)=>sheet.stickCast?.find(c=>c.id===id)?.name??id;
  const basis=decision?.motionBasis,reviewShown=!whole&&play.key===key&&play.data?.motionReviewVersions?.[current?.id??'']===basis;
  const player=<div className="stick-player">
    <div className="audio-cue-actions" role="group" aria-label="Playback scope">
      <button type="button" aria-pressed={!whole} onClick={()=>setWhole(false)}>This shot</button>
      <button type="button" aria-pressed={whole} onClick={()=>setWhole(true)}>Whole scene</button>
    </div>
    {play.error?<div role="alert"><p className="error">{play.error}</p><button type="button" onClick={()=>void load()}>Retry preview</button></div>
      :play.data&&play.key===key?<SequencePlayer data={play.data} format={project.format} title={whole?'Scene Preview':'Shot Preview'}/>:<Progress label="Loading preview"/>}
  </div>;
  const approval=!decision?'':decision.approved?'Approved':decision.ready?(decision.motionReviewed?'Ready to approve':'Needs motion review'):'Blocked';

  return <div className="scene-production scene-production-v2">
    {(shots.length>0||(planning?.scenes.length??0)>0)&&<SceneNavigator shots={shots.map(q=>({...q,note:((q.stage as {actions?:unknown[]}|undefined)?.actions?.length??0)+' actions',approved:!!sheet.approvals.shots.find(a=>a.id===q.id)?.approved}))} scenes={planning?.scenes} composed={!!sheet.approvals.compose} scene={sceneId??scene} shot={current?.id??''} disabled={!!work}
      onScene={id=>{setScene(id);setShot('');resetScopeFeedback();}} onShot={id=>{setShot(id);resetScopeFeedback();}}/>}
    <section className="panel form seq sequence-production-panel" aria-label="Scene production">
      <header className="seq-head"><span className="shots-head-icon" aria-hidden="true"><Film size={20}/></span>
        <div><h2>Scene Production</h2><p className="muted">Every shot is drawn and animated here from its plan.</p></div>
        <label>Output frame rate<select aria-label="Output frame rate" value={fps} disabled={!!work} onChange={e=>void act('Revalidating shots','/output-rate',{fps:Number(e.target.value)})}><option value={24}>24 fps</option><option value={30}>30 fps</option></select></label>
      </header>
      <div className="seq-views" role="group" aria-label="Production workspaces">{tabs.map(item=><button type="button" key={item} aria-pressed={tab===item} onClick={()=>setTab(item)}>{item}</button>)}</div>
      {statsSlot?createPortal(<ProductionStats production={production}/>,statsSlot):null}
      {work&&<Progress label={work}/>}
      {status&&<p role="status">{status}</p>}
      {sheet.needsRegeneration&&<p role="status" className="message">Some scenes were planned with pictures. Regenerate them in Creative Studio to draw them as stickman. Your files are kept.</p>}
      {error&&<p role="alert" className="error" data-production-error>{error}</p>}
      {!current?<div><p className="muted">This scene has no shots yet.</p>
        {planShots&&<button type="button" className="primary" disabled={!online||!!work} onClick={()=>planShots(scene)}>Generate shots in Creative Studio</button>}</div>:<>
        <h3>{shotLabel(sheet,current.id)} · {current.title}</h3>
        {tab==='Plan'&&<div>
          <p>{current.seconds}s · {(current.stage as {environment?:string}|undefined)?.environment} · {current.cast?.map(c=>c.name).join(', ')}</p>
          <ul>{((current.stage as {actions?:{subject:string;kind:string;start:number;duration:number}[]}|undefined)?.actions??[]).map((a,i)=><li key={i}>{a.start}–{a.start+a.duration}s: {nameOf(a.subject)} {a.kind}</li>)}</ul>
          {planShots&&<button type="button" disabled={!online||!!work} onClick={()=>planShots(current.sceneId)}>Regenerate or refine shots in Creative Studio</button>}
        </div>}
        {tab==='References'&&<div>
          {!used.length&&<p className="muted">This shot uses the built-in drawings only.</p>}
          <div className="vi-grid">{used.map(d=><div className="vi-card" key={d.id}>
            <strong>{nameOf(d.id)}</strong> <span className="badge">{designs!.approved[d.id]===designKey(d)?'Approved':'Draft'}</span>
            <StickPreview kind={kindOf(d.id)} designs={designs!} id={d.id} style={sheet.renderingStyle??'Bold Line Stickman'} label={nameOf(d.id)}/>
          </div>)}</div>
          {onPlanShots&&<p className="muted">Design and approve references in Creative Studio, Visual Identity.</p>}
        </div>}
        {tab==='Motion & Animation'&&<>{player}<StickStageEditor production={production} shot={current}/></>}
        {tab==='Audio & Effects'&&<><AudioEffectsPanel production={production}/><CaptionsPanel production={production}/></>}
        {tab==='Approval'&&<>{player}
          <section aria-label="Shot approval">
            <p role="status"><strong>{approval}</strong>{decision?.reason?' · '+decision.reason:''}</p>
            {decision?.ready&&!decision.motionReviewed&&<>
              <label><input type="checkbox" checked={confirmed===basis} disabled={!reviewShown} onChange={e=>setConfirmed(e.target.checked?basis??'':'')}/> I watched this shot and its motion and continuity are right</label>
              <button type="button" disabled={busy||!reviewShown||confirmed!==basis} onClick={()=>void act('Saving motion review','/confirm-shot-motion',{shotId:current.id,fps,basis,confirmed:true})}>Confirm motion review</button>
            </>}
            <button type="button" className="primary" disabled={busy||!decision?.ready||!decision.motionReviewed||decision.approved} onClick={()=>void act('Approving shot','/approve-shots',{shotId:current.id,fps,expectedVersions:{[current.id]:decision?.fingerprint}})}>Approve shot</button>
          </section>
        </>}
      </>}
    </section>
    <ProductionDialogs production={production}/>
  </div>;
}

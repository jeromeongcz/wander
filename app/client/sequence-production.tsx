import {media} from './scene-production/production-types.ts';
import {useSequenceProduction,type SequenceProductionProps} from './scene-production/use-production.ts';
import {ProductionStats} from './scene-production/production-stats.tsx';
import {SelectionControls} from './scene-production/selection-controls.tsx';
import {SelectionCard} from './scene-production/selection-card.tsx';
import {ArtworkGallery} from './scene-production/artwork-gallery.tsx';
import {SceneReferences} from './scene-production/scene-references.tsx';
import {ArtworkChecks} from './scene-production/artwork-checks.tsx';
import {SceneEditor} from './scene-production/scene-editor.tsx';
import {ScenePreviewPanel} from './scene-production/scene-preview.tsx';
import {ProductionDialogs} from './scene-production/production-dialogs.tsx';
import {SequenceComposition} from './sequence-composition.tsx';
import {MusicPanel} from './music-panel.tsx';
import {SceneNavigator} from './scene-navigator.tsx';
import {createPortal} from 'react-dom';
import {CircleAlert,Clapperboard,Film} from 'lucide-react';
import {SceneLibrary} from './scene-library.tsx';
import {Progress} from './progress.tsx';
import {ExternalPromptWorkspace} from './external-prompt-workspace.tsx';

// Scene Production: the coordinator. State lives in the hook; each workspace is its own component.
export function SequenceProduction(props:SequenceProductionProps){
  const production=useSequenceProduction(props);
  const {project,refresh,online,reviewOnly,statsSlot,actionSlot,onPlanShots,planning,base,setTimelineDirty,sheet,error,setError,status,work,setWork,setTab,setActionId,setActionFrame,setSelectedCandidates,scene,setScene,shot,setShot,setSequence,referenceGate,referenceGateReason,view,tab,setViewing,setAudioFocus,productionRoot,promptDialog,setPromptDialog,setPreview,upload,active,reload,fps,busy,resetScopeFeedback,shotAction,act,cancelProductionJob,workspaceSteps,stepPressed,openStep,workspace,activeWorkspace,activeStep,actions,stageSummary,primaryAction}=production;
  // Scene Production: scene navigator on the left, the workspace on the right. Composition review keeps its single column.
  return <div ref={productionRoot} className={reviewOnly?undefined:'scene-production scene-production-v2'} data-workspace={reviewOnly?undefined:activeWorkspace}>
    {promptDialog&&<ExternalPromptWorkspace contentKey={promptDialog.contentKey} promptTypes={promptDialog.promptTypes} promptType={promptDialog.promptType} onPromptTypeChange={promptDialog.onPromptTypeChange} title={promptDialog.label} kind={promptDialog.kind} profile={promptDialog.profile} positive={promptDialog.positive} negative={promptDialog.negative} seconds={promptDialog.seconds} warnings={promptDialog.warnings} attachments={promptDialog.references} reload={promptDialog.reloadProfile} loadOnOpen={promptDialog.loadOnOpen} onClose={()=>setPromptDialog(null)} media={media}/>}
    {!reviewOnly&&sheet&&(sheet.shots.length>0||(planning?.scenes.length??0)>0)&&<SceneNavigator shots={sheet.shots.map(q=>({...q,approved:!!(sheet.approvals?.shots??[]).find(a=>a.id===q.id)?.approved}))} scenes={planning?.scenes} composed={!!sheet.approvals?.compose} scene={scene} shot={shot} disabled={!!work}
      onScene={id=>{setScene(id);setShot('');setSequence('');setActionId('');setActionFrame('');setSelectedCandidates({});resetScopeFeedback();}}
      onShot={id=>{setShot(id);setSequence('');setActionId('');setActionFrame('');setSelectedCandidates({});resetScopeFeedback();}}/>}
  <section className="panel form seq sequence-production-panel" aria-label={reviewOnly?'Automatic composition':'Automatic sequence production'}>
    <header className="seq-head"><span className="shots-head-icon" aria-hidden="true">{reviewOnly?<Clapperboard size={20}/>:<Film size={20}/>}</span>
      <div><h2>{reviewOnly?'Automatic composition':'Scene Production'}</h2><p className="muted">{reviewOnly?'All approved shots are placed in Creative Studio order with their planned motion and sound.':'Add the frames your shots need, then animate them.'}</p></div>
      <label>Output frame rate<select aria-label="Output frame rate" value={fps} disabled={!!work} onChange={e=>void act('Revalidating action visibility','/output-rate',{fps:Number(e.target.value)})}><option value={24}>24 fps</option><option value={30}>30 fps</option></select></label>
    </header>
    {!reviewOnly&&sheet&&actionSlot&&createPortal(<>{!(activeWorkspace==='Artwork'&&shotAction)&&<button type="button" className="primary v2-primary-action" disabled={primaryAction.disabled} onClick={primaryAction.run}>{primaryAction.label}</button>}{error&&<button type="button" className="v2-feedback-link" aria-label="See production error" title="See production error" onClick={()=>productionRoot.current?.querySelector('[data-production-error]')?.scrollIntoView({block:'center',behavior:'auto'})}><CircleAlert size={16} aria-hidden="true"/><span>See production error</span></button>}</>,actionSlot)}
    {!reviewOnly&&<>
      <div className="seq-tabs">
        <div className="seq-views is-steps" aria-label="Production workspaces">{workspaceSteps.map(({id,label,Icon})=>
          <button type="button" key={id} aria-label={label} title={id!=='References'&&referenceGate?referenceGateReason:label} aria-pressed={stepPressed(id)} disabled={!!work||id!=='References'&&referenceGate} onClick={()=>openStep(id)}><span className="asset-group-icon"><Icon size={17}/></span><span><strong>{label}</strong>{sheet&&<small>{stageSummary[id]}</small>}</span></button>)}</div>
      {sheet&&workspace!=='References'&&(view==='Visuals'?null:<details className="sequence-more-tools"><summary>Advanced animation tools</summary><nav className="sequence-sections" aria-label="Workspace sections">{actions.map(name=><button type="button" key={name} aria-pressed={tab===name} disabled={!!work} onClick={()=>{setAudioFocus(false);setTab(name);setViewing('');setPreview(null);}}>{name}</button>)}</nav></details>)}
      </div>
    </>}
    {/* The counts follow the tabs, so the figures sit beside the work they describe. */}
    {statsSlot?createPortal(<ProductionStats production={production}/>,statsSlot):<ProductionStats production={production}/>}
    {!sheet&&!error&&<Progress label="Reading approved sequence plan"/>}
    {sheet&&<>
      {reviewOnly&&planning&&<SceneLibrary scenes={planning.scenes}/>}
      {reviewOnly&&<MusicPanel projectId={project.id} online={online}/>}
      {reviewOnly&&sheet.approvals.visuals&&<SequenceComposition base={base} fps={fps} disabled={busy} onDirty={setTimelineDirty} onSaved={()=>{setPreview(null);void reload().catch(e=>setError(e.message));refresh();}}/>}
      {!reviewOnly&&planning&&onPlanShots&&<section className="sequence-scope-card" aria-label="Creative plan context">
        <div className="line"><div><strong>{planning.scenes.find(s=>s.id===scene)?.title??'Creative plan'}</strong><p className="muted" role="status">{scene?(planning.scenes.find(s=>s.id===scene)?.approved?'Shot plan approved':planning.scenes.find(s=>s.id===scene)?.planned?(planning.approvable?'Shot plan awaits approval in Creative Studio':'Shot plan available'):'Plan this scene in Creative Studio'):'Select a scene to view its shot plan status.'}</p></div><button type="button" disabled={!!work||!online} onClick={()=>{const index=planning.scenes.findIndex(s=>s.id===scene);onPlanShots(index>=0?index:undefined);}}> {scene?'Edit Shot Plan':'Open Scene & Shot Planning'} </button></div>
      </section>}
      {reviewOnly&&<SelectionControls production={production}/>}

      <SelectionCard production={production}/>
      {work&&<Progress label={work} done={upload?.done} total={upload?.total}/>}
      {active&&<div className="sequence-job-row">
        <Progress label={active.stage} done={active.done} total={active.total}/>
        <button type="button" disabled={!!work} onClick={()=>void cancelProductionJob(active.id)}>Cancel job</button>
      </div>}
      {status&&<p role="status">{status}</p>}
      {error&&<p role="alert" className="error" data-production-error>{error}</p>}
      <ArtworkGallery production={production}/>
      <SceneReferences production={production}/>
      <ArtworkChecks production={production}/>
      <SceneEditor production={production}/>
      <ScenePreviewPanel production={production}/>
    </>}
    {!sheet&&error&&<div className="form"><p role="alert" className="error">{error}</p><button type="button" disabled={!!work||!online} onClick={async()=>{setWork('Refreshing production plan');try{await reload();setError('');}catch(e){setError((e as Error).message);}finally{setWork('');}}}>Reload production plan</button>{work&&<Progress label={work}/>}</div>}
    {!reviewOnly&&sheet&&<nav className="v2-stage-footer" aria-label="Production workspace navigation"><button type="button" disabled={!!work||activeStep<=0} onClick={()=>openStep(workspaceSteps[activeStep-1]!.id)}>Previous workspace</button><span className="muted">{activeStep+1} of {workspaceSteps.length} · {workspaceSteps[activeStep]?.label}</span><button type="button" disabled={!!work||referenceGate||activeStep>=workspaceSteps.length-1} onClick={()=>openStep(workspaceSteps[activeStep+1]!.id)}>Next workspace</button></nav>}
    <ProductionDialogs production={production}/>
  </section></div>;
}

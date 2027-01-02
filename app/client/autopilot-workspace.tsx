import {lazy,Suspense,useEffect,useMemo,useRef,useState} from 'react';
import {Check,Film,MessageCircle,Pause,Play,RefreshCw,Send,Sparkles,Users,X} from 'lucide-react';
import {request} from './api.ts';
import {Progress} from './progress.tsx';
import {AutopilotSteps} from './autopilot-steps.tsx';
import {AutopilotVisualIdentity,ReferencePicker,type ReferenceSelection,type IdentitySelection} from './autopilot-visual-identity.tsx';
import {autopilotSteps,autopilotStepStatuses,type AutopilotStep} from '../shared/autopilot.ts';
import {ProductionReview,type ReviewFinding} from './production-review.tsx';
import {ExportReview} from './export-review.tsx';
import {SequencePlayer} from './scene-production/sequence-player.tsx';
import {useSequenceProduction} from './scene-production/use-production.ts';
import {AudioEffectsPanel} from './scene-production/audio-effects-panel.tsx';
import {SpeechTimingWorkspace} from './speech-timing-workspace.tsx';
import {CaptionsPanel} from './scene-production/captions-panel.tsx';
import {StickPreview} from './stick-references.tsx';
import {peopleOf,castHints} from '../shared/stick/hints.mjs';
import {tablesOf} from '../shared/stick/tables.mjs';
import {exportSizes} from '../shared/export.ts';
import {watermarkOf} from '../shared/publish.ts';
import {type Creative,type Draft} from '../shared/creative.ts';
import type {Project,State} from '../shared/model.ts';
import type {AutoRun} from './create-with-ai.tsx';
import type {Preview} from './scene-production/production-types.ts';

const Publish=lazy(()=>import('./publish-step.tsx').then(m=>({default:m.PublishStep})));
type Tab=AutopilotStep;
import {defaultWorkflow,WorkflowChoice,type Workflow} from './autopilot-options.tsx';
import {genres,languages} from '../shared/creative.ts';
import {renderingStyles,type RenderingStyle} from '../shared/rendering-styles.ts';
import './autopilot-workspace.css';

type Target={id:string;tab:Tab;label:string;value:string;kind?:string;characterId?:string;environmentId?:string;propId?:string;artDirection?:boolean;sceneId?:string;shotId?:string;field?:string;choices?:string[];choiceLabels?:Record<string,string>};
type Impact={id:string;title:string};
type Proposal={version:number;target:Target;affected:Impact[];value:string;summary?:string};
type Plan={problem:string;budget:number;likely:number};
type Props={project:Project;doc:Creative;state:State;run?:AutoRun;autoStart:boolean;onStarted:()=>void;refresh:()=>void|Promise<unknown>;onAdvanced:()=>void};
function savedWorkflow(doc:Creative,run?:AutoRun):Workflow{
  if(run?.workflow)return run.workflow;
  return doc.config.autopilot?.workflow??defaultWorkflow;
}
export function AutopilotWorkspace({project,doc,state,run,autoStart,onStarted,refresh,onAdvanced}:Props){
  const [tab,setTab]=useState<Tab>('Story'),[scene,setScene]=useState(''),[targetId,setTargetId]=useState('');
  const [targets,setTargets]=useState<Target[]>([]),[chat,setChat]=useState(false),[editing,setEditing]=useState(false),[chatShot,setChatShot]=useState('');
  const [references,setReferences]=useState<ReferenceSelection|null>(null);
  const [artEditing,setArtEditing]=useState(false),[identity,setIdentity]=useState<IdentitySelection|null>(null),[addingObject,setAddingObject]=useState(false),[objectName,setObjectName]=useState(''),[objectDescription,setObjectDescription]=useState('');
  const [character,setCharacter]=useState(''),[autoSelect,setAutoSelect]=useState(true),[revision,setRevision]=useState(0);
  const [updatePlan,setUpdatePlan]=useState<Plan|null>(null);
  const [proposal,setProposal]=useState<Proposal|null>(null),[replacement,setReplacement]=useState(''),[instruction,setInstruction]=useState('');
  const [busy,setBusy]=useState(''),[error,setError]=useState(''),[impact,setImpact]=useState<Impact[]|null>(null);
  const [mode,setMode]=useState<Workflow>(()=>savedWorkflow(doc,run)),[showMode,setShowMode]=useState(false);
  const [output,setOutput]=useState<{resolution:'720p'|'1080p';captions:'off'|'embedded'|'srt'}>(doc.config.autopilot?.output??{resolution:'1080p',captions:doc.config.captions?'embedded':'off'});
  const [preview,setPreview]=useState<Preview|null>(null),[seek,setSeek]=useState<{at:number;serial:number}>();
  const [previewVersion,setPreviewVersion]=useState(-1),[previewScene,setPreviewScene]=useState('');
  const initial=useRef(false),base='/projects/'+project.id,draft=doc.draft;
  const running=run?.state==='running';
  const scenes=draft?.scenes??[];
  const selectedScene=scenes.find(s=>s.production?.id===scene)??scenes[0];
  const selectedId=selectedScene?.production?.id??'';
  const style=doc.config.renderingStyle??'Cinematic Cartoon';
  const designs=useMemo(()=>({characters:[],models:[],movements:[],effects:[],approved:{},...draft?.stickDesigns,
    cast:draft?.characters.map(c=>c.identity?.id),hints:castHints(draft?.characters??[]),
    tables:tablesOf(draft?.environments??[]),people:peopleOf(style,draft?.characters??[])}) as NonNullable<Draft['stickDesigns']>,[draft,style]);
  const activeTarget=targets.find(t=>t.id===targetId);
  const act=async(label:string,fn:()=>Promise<void>)=>{
    setBusy(label);setError('');try{await fn();}catch(e){setError(e instanceof Error?e.message:'The action could not be completed.');}finally{setBusy('');}
  };
  const start=async(w:Workflow=mode)=>{
    if(doc.config.autopilot?.artChoice==='AI Decide'&&!doc.config.autopilot.artResolved)
      await request(base+'/director/style',{version:doc.version,brief:project.premise});
    const plan=await request<Plan>(base+'/autopilot');
    if(plan.problem)throw new Error(plan.problem);
    await request(base+'/autopilot',{confirm:true,budget:plan.budget,stopBeforeExport:true,workflow:{mode:w.mode,checkpoints:w.checkpoints},resumeCheckpoint:true});
    setImpact(null);await refresh();
  };
  useEffect(()=>{
    if(!autoStart||initial.current)return;
    initial.current=true;onStarted();
    void act('Choosing production settings',async()=>{
      const w=savedWorkflow(doc,run);
      await start(w);
    });
  },[autoStart]);
  useEffect(()=>{
    let live=true;
    request<{targets:Target[]}>(base+'/director/targets').then(r=>{if(live)setTargets(r.targets);},e=>{if(live)setError(e.message);});
    return()=>{live=false;};
  },[base,doc.version,!!draft,revision]);
  useEffect(()=>{if(doc.config.autopilot?.output)setOutput(doc.config.autopilot.output);},[doc.config.autopilot?.output?.resolution,doc.config.autopilot?.output?.captions]);
  useEffect(()=>{setMode(savedWorkflow(doc,run));},[run?.workflow?.mode,JSON.stringify(run?.workflow?.checkpoints)]);
  const chooseTarget=(t:Target,edit=false)=>{setChatShot('');setTargetId(t.id);setInstruction('');setProposal(null);setReplacement(t.value);setEditing(edit);setAutoSelect(!edit);setChat(true);setError('');};
  const contextual=targets.filter(t=>(t.tab===tab||(tab==='Video'&&!!t.characterId))&&(!selectedId||!t.sceneId||t.sceneId===selectedId));
  const openChat=()=>{const t=contextual.find(t=>t.sceneId===selectedId&&t.tab===tab)??contextual[0]??targets[0];if(t)chooseTarget(t);else{setTargetId('');setEditing(false);setChat(true);}};
  const prepare=()=>{if(!activeTarget)return;void act(editing?'Checking change':'Director is preparing a proposal',async()=>{
    const r=editing?await request<Omit<Proposal,'value'>>(base+'/director/edit',{version:doc.version,targetId:activeTarget.id,value:replacement}):
      await request<Proposal>(base+'/director/propose',{version:doc.version,targetId:activeTarget.id,instruction,autoSelect,tab:chatShot?'Video':tab,sceneId:selectedId,shotId:chatShot||undefined});
    const p={...r,value:editing?replacement:(r as Proposal).value};setTargetId(p.target.id);setProposal(p);setReplacement(p.value);
  });};
  const apply=()=>{if(!proposal)return;void act('Saving change',async()=>{
    const p=await request<Omit<Proposal,'value'>>(base+'/director/edit',{version:proposal.version,targetId:proposal.target.id,value:replacement});
    await request(base+'/director/edit',{version:p.version,targetId:p.target.id,value:replacement,before:p.target.value,apply:true});
    if(p.affected.length)setImpact(p.affected);setProposal(null);setChat(false);setPreview(null);setRevision(n=>n+1);await refresh();
  });};
  const render=(previewOnly:boolean)=>void act(previewOnly?'Rendering low-resolution preview':'Starting full render',async()=>{
    await request(base+'/autopilot',{confirm:true,exportOnly:true,output:previewOnly?{resolution:'360p',captions:output.captions}:output});
    await refresh();
  });
  const playPreview=(id='')=>void act('Preparing video preview',async()=>{
    const data=await request<Preview>(base+'/sequences/preview',{...(id?{sceneId:id}:{all:true}),composition:true});
    setPreview(data);setPreviewScene(id);setPreviewVersion(doc.version);
  });
  const exports=state.exports.filter(e=>e.project_id===project.id&&e.state==='completed'&&e.result).sort((a,b)=>b.updated-a.updated);
  const fullExport=exports.find(e=>parseInt(e.options.resolution)>360&&!e.options.sceneId);
  const currentExport=fullExport&&!fullExport.sequenceStale?fullExport:undefined;
  const latestPreview=exports.find(e=>parseInt(e.options.resolution)<=360);
  const checkpoint=run?.workflow?.pending;
  const pendingWork=!!impact||!!draft&&(!doc.approved||!doc.staging?.complete)&&!running;
  const canEdit=!running&&!busy;
  const showTab=(t:Tab)=>{setTab(t);setError('');};
  const sceneJump=(id:string)=>{setScene(id);setSeek({at:0,serial:Date.now()});};
  const reviewFinding=(f:ReviewFinding)=>{
    if(f.sceneId)setScene(f.sceneId);
    if(f.tab)showTab(f.tab);
    if(f.shotId){
      const target=targets.find(t=>t.shotId===f.shotId&&t.choices)??targets.find(t=>t.shotId===f.shotId);
      if(target){chooseTarget(target);setChatShot(f.shotId);setInstruction(f.text.slice(0,1200));}
    }
  };
  const reviewRenderedShot=(sceneId:string,shotId:string,feedback:string)=>{
    setScene(sceneId);const target=targets.find(t=>t.shotId===shotId&&t.choices)??targets.find(t=>t.shotId===shotId);
    if(target){chooseTarget(target);setChatShot(shotId);setInstruction(feedback);}else showTab('Storyboard');
  };
  const reviewPanel=<ProductionReview projectId={project.id} version={doc.version} runUpdated={run?.updated}
    exportRecord={fullExport} onFinding={reviewFinding}/>;
  const reviewUpdate=()=>void act('Checking production estimate',async()=>{const plan=await request<Plan>(base+'/autopilot');if(plan.problem)throw new Error(plan.problem);setUpdatePlan(plan);});
  return <section className="ap-workspace">
    <header className="project-title ap-heading"><div className="project-info"><h1>{project.title}</h1><small>Saved locally · {project.format}</small></div><button type="button" onClick={onAdvanced}>Open Creative Studio</button></header>
    <div className="ap-progress"><Progress label={running?(run.doing||run.detail||'Production running'):checkpoint?'Waiting for '+checkpoint+' review':run?.detail??'Story draft'} done={running?Math.max(0,['script','characters','shots','references','voices','trim','music','captions','check','look','teaser','video','video-fix','approve','export'].indexOf(run.step)):undefined} total={15}/></div>
    <AutopilotSteps active={tab} onSelect={showTab} statuses={run?autopilotStepStatuses(run,!!currentExport):undefined}/>
    {busy&&<Progress label={busy}/>}
    {error&&<p className="error" role="alert">{error}</p>}
    {pendingWork&&!running&&<div className="message ap-notice"><div><strong>Production needs an update</strong><p>{impact?.length?impact.map(s=>s.title).join(' · '):'Review the saved plan before rendering.'} Existing outputs are kept. Updating may use AI requests.</p></div>
      <button type="button" disabled={!!busy} onClick={reviewUpdate}><RefreshCw size={16}/> Update affected scenes</button></div>}
    <main className="ap-panel" aria-label={tab}>
      {tab==='Story'&&<StoryEditor key={doc.version} project={project} doc={doc} enabled={canEdit} base={base} act={act}
        onSaved={async affected=>{if(affected.length)setImpact(affected);setPreview(null);await refresh();}}/>}
      {tab==='Script'&&<section className="panel form"><h2>Script</h2>{!scenes.length?<p>The script will appear as Wander writes it.</p>:scenes.map((s,i)=><details key={s.production?.id??i} className="ap-card" open={selectedId===s.production?.id} onToggle={e=>{if(e.currentTarget.open&&s.production)setScene(s.production.id);}}>
        <summary>{i+1}. {s.title} · {s.seconds}s</summary><p>{s.beat}</p><h3>Narration</h3><p>{s.narration||'No narration planned.'}</p><h3>Dialogue</h3>{s.dialogue.map((d,j)=><p key={j}><strong>{d.speaker}</strong> {d.line}</p>)}
        {targets.filter(t=>t.sceneId===s.production?.id&&t.tab==='Script').map(t=><button key={t.id} disabled={!canEdit} onClick={()=>chooseTarget(t,true)}>Edit {t.label.split(' · ').at(-1)}</button>)}
      </details>)}</section>}
      {tab==='Storyboard'&&<section className="panel form"><h2>Storyboard</h2>
        <AutopilotVisualIdentity draft={draft} designs={designs} style={style} enabled={canEdit} library={state.library} projectId={project.id} onChanged={()=>void refresh()} onReferences={s=>{setError('');setReferences(s);}}
          onEdit={setIdentity} onAdd={()=>{setObjectName('');setObjectDescription('');setError('');setAddingObject(true);}} onArt={()=>setArtEditing(true)} onStyle={()=>showTab('Story')}/>
        {!scenes.length?<p>Scenes, locations, props and shots will appear here as they are planned.</p>:scenes.map((s,i)=><details className="ap-card" key={s.production?.id??i} open={selectedId===s.production?.id} onToggle={e=>{if(e.currentTarget.open&&s.production)setScene(s.production.id);}}>
          <summary>{i+1}. {s.title} · {s.environment} · {s.seconds}s</summary>
          <div className="ap-scene-overview"><h3>Scene overview</h3><p>{s.beat}</p>
            <p>Location · {s.environment}</p><p>Characters · {s.characters.join(', ')||'None'}</p>
            <button type="button" onClick={()=>showTab('Script')}>Review script and narration</button></div>
          <h3>Shots</h3>
          {(s.production?.shots??[]).map((q,j)=><details className="ap-card ap-shot" key={q.id}>
            <summary>Shot {j+1} · {q.title} · {q.seconds}s</summary>
            <p><strong>Camera</strong> · {q.camera}</p>
            {['Framing','Camera angle','Subject placement','Lighting','Poses','Expressions','Continuity'].map(field=>q.fields?.[field]?<p key={field}><strong>{field}</strong> · {q.fields[field]}</p>:null)}
            {!!q.objectIds.length&&<p>Objects · {q.objectIds.map(id=>draft?.props?.find(p=>p.id===id)?.name??id).join(', ')}</p>}
            <div className="inline">{targets.filter(t=>t.shotId===q.id).map(t=><button key={t.id} disabled={!canEdit} onClick={()=>chooseTarget(t,true)}>Edit {t.field??'camera'}</button>)}
              <button type="button" disabled={!canEdit} onClick={()=>{const t=targets.find(t=>t.shotId===q.id&&t.choices)??targets.find(t=>t.shotId===q.id);if(t){chooseTarget(t);setChatShot(q.id);}}}><MessageCircle size={16}/> Director Chat</button></div>
          </details>)}
        </details>)}</section>}
      {tab==='Audio'&&<Suspense fallback={<Progress label="Loading audio"/>}><AudioWorkspace project={project} state={state} doc={doc} refresh={()=>void refresh()} enabled={canEdit}
        onStoryboard={i=>{setScene(scenes[i]?.production?.id??'');showTab('Storyboard');}}/></Suspense>}
      {tab==='Video'&&<section className="panel form"><h2>Video</h2>
        {preview&&previewVersion===doc.version?<SequencePlayer data={preview} format={project.format} seek={seek} title={previewScene?'Scene Preview':'All Scenes Preview'}
          onPosition={at=>{if(previewScene){setScene(previewScene);return;}let end=0;const s=scenes.find(s=>(end+=s.seconds)>at);if(s?.production)setScene(s.production.id);}}/>:<p>Generate a browser preview to inspect the animation.</p>}
        <div className="inline"><button disabled={!!busy||!doc.approved} onClick={()=>playPreview()}><Play size={16}/> Generate preview</button>
          <button onClick={openChat}><MessageCircle size={16}/> Director Chat</button>
          <button disabled={!!busy||running||!doc.approved} onClick={()=>render(true)}>Render low-resolution preview</button>
          <button className="primary" disabled={!!busy||running||!doc.approved} onClick={()=>render(false)}><Film size={16}/> Generate full video</button></div>
        <div className="ap-scene-list">{scenes.map((s,i)=>{const id=s.production?.id??'',q=s.production?.shots[0];
          return <article key={id} className="ap-card">{q&&<button type="button" className="ap-thumb" onClick={()=>{sceneJump(id);playPreview(id);}}><SceneThumb projectId={project.id} format={project.format} shotId={q.id} version={doc.version}/></button>}
            <strong>{i+1}. {s.title}</strong><button disabled={!canEdit} onClick={()=>{setScene(id);const t=targets.find(t=>t.sceneId===id&&t.choices);if(t)chooseTarget(t);}}>Fix selected scene</button></article>;})}</div>
        <details className="ap-card" open><summary><Users size={16}/> Characters</summary><div className="inline">{draft?.characters.map(c=><button key={c.name} disabled={!canEdit||!c.identity} onClick={()=>setCharacter(c.identity?.id??'')}>{c.name} · Edit</button>)}</div></details>
        {reviewPanel}
        {fullExport&&<ExportReview exportId={fullExport.id} storyboard={scenes.map(s=>({id:s.production?.id??'',title:s.title,shots:(s.production?.shots??[]).map(q=>({id:q.id,title:q.title}))}))}
          online={canEdit} stale={!!fullExport.sequenceStale} onReviewShot={reviewRenderedShot} onReview={()=>showTab('Storyboard')}/>}
        {latestPreview&&<div><h3>Low-resolution render</h3><video controls playsInline src={'/api/exports/'+latestPreview.id+'/mp4'}/></div>}
      </section>}
      {tab==='Export'&&<section className="panel form"><h2>Export</h2>
        <label>Resolution<select value={output.resolution} onChange={e=>setOutput({...output,resolution:e.target.value as typeof output.resolution})}>{exportSizes.filter(s=>parseInt(s)>360).map(s=><option key={s}>{s}</option>)}</select></label>
        <label>Captions<select value={output.captions} onChange={e=>setOutput({...output,captions:e.target.value as typeof output.captions})}><option value="embedded">Embedded</option><option value="srt">SRT file</option><option value="off">Off</option></select></label>
        <p>Aspect ratio · {project.format}</p><button disabled={!!busy||running||!doc.approved} onClick={()=>render(false)}>Render with these settings</button>
        <button disabled={!canEdit} onClick={()=>void act('Saving export settings',async()=>{await request(base+'/director/output',{version:doc.version,output});await refresh();})}>Save export settings</button>
        {currentExport?<><video controls playsInline src={'/api/exports/'+currentExport.id+'/mp4'}/><a className="button primary" href={'/api/exports/'+currentExport.id+'/mp4'} download="WanderHub-export.mp4">Download MP4</a></>:<p>No current full-resolution video is available yet.</p>}
        {reviewPanel}
        <details className="ap-card"><summary>Cover and publishing</summary><Suspense fallback={<Progress label="Loading publishing tools"/>}>
          <Publish facebook={state.facebook} jobs={state.jobs} watermark={watermarkOf(state.publish,project.id)} project={project}
            scenes={state.scenes.filter(s=>s.project_id===project.id)} assets={state.assets} exports={state.exports} saved={state.publish[project.id]} plan={doc}
            online={!running} refresh={()=>void refresh()} timelineVersion={state.timelines[project.id]?.version} onWorkChange={()=>{}} back={()=>showTab('Video')}/>
        </Suspense></details>
      </section>}
    </main>
    <footer className="ap-actions"><button type="button" onClick={openChat}><MessageCircle size={16}/> Director Chat</button>
      {running?<button disabled={!!busy||run.pausing} onClick={()=>void act('Pausing',async()=>{await request(base+'/autopilot/pause',{});await refresh();})}><Pause size={16}/> {run.pausing?'Pausing…':'Pause'}</button>
        :<button className="primary" disabled={!!busy} onClick={()=>pendingWork?reviewUpdate():void act('Starting production',()=>start())}><Sparkles size={16}/> {run&&run.state!=='completed'?'Continue / Resume':draft?'Continue production':'Create with AI'}</button>}
      <button onClick={()=>setShowMode(!showMode)}>Mode</button></footer>
    {showMode&&<section className="panel form"><WorkflowChoice value={mode} onChange={setMode}/><small>Applies to the next production run.</small></section>}
    {updatePlan&&<div className="ap-sheet-back"><section className="ap-sheet" role="dialog" aria-modal="true" aria-label="Review production update">
      <header><h2>Update affected scenes</h2><button onClick={()=>setUpdatePlan(null)} aria-label="Close"><X size={18}/></button></header>
      <p>{impact?.map(s=>s.title).join(' · ')||'Scenes that need updating will be prepared.'}</p>
      <p>Estimated AI requests · {updatePlan.likely} likely, up to {updatePlan.budget}. Rendering remains a separate step.</p>
      <div className="inline"><button className="primary" disabled={!!busy} onClick={()=>{setUpdatePlan(null);void act('Updating affected scenes',()=>start());}}>Confirm update</button>
        <button onClick={()=>setUpdatePlan(null)}>Cancel</button></div></section></div>}
    {references&&<ReferencePicker key={references.kind+references.id} selection={references} library={state.library}
      initial={(references.kind==='character'?draft?.characters.find(c=>c.identity?.id===references.id)?.identity:
        references.kind==='environment'?draft?.environments.find(e=>e.identity?.id===references.id)?.identity:
        references.kind==='prop'?draft?.props?.find(p=>p.id===references.id):draft?.artDirection)?.referenceIds??[]}
      busy={!!busy} error={error} onClose={()=>{setReferences(null);setError('');}} onSave={ids=>void act('Saving reference images',async()=>{
        await request(base+'/director/references',{version:doc.version,kind:references.kind,identityId:references.id,referenceIds:ids});
        setReferences(null);setPreview(null);setRevision(n=>n+1);await refresh();
      })}/>}
    {artEditing&&<IdentityEditor key="art-direction" title="Project art direction" fields={targets.filter(t=>t.artDirection)}
      version={doc.version} base={base} act={act} onClose={()=>setArtEditing(false)}
      onSaved={async affected=>{setArtEditing(false);setImpact(affected);setPreview(null);await refresh();}}/>}
    {identity&&<IdentityEditor key={identity.id} title={identity.name} fields={targets.filter(t=>identity.kind==='character'?t.characterId===identity.id:identity.kind==='environment'?t.environmentId===identity.id:t.propId===identity.id)}
      version={doc.version} base={base} act={act} onClose={()=>setIdentity(null)}
      onSaved={async affected=>{setIdentity(null);setImpact(affected);setPreview(null);await refresh();}}/>}
    {addingObject&&<div className="ap-sheet-back"><section className="ap-sheet" role="dialog" aria-modal="true" aria-label="Add story object">
      <header><h2>Add story object</h2><button aria-label="Close" onClick={()=>setAddingObject(false)}><X size={18}/></button></header>
      <label>Object name<input maxLength={70} value={objectName} onChange={e=>setObjectName(e.target.value)} placeholder="For example, an old cup"/></label>
      <label>Appearance and role<textarea maxLength={1800} value={objectDescription} onChange={e=>setObjectDescription(e.target.value)} placeholder="Describe its shape, materials, colors and role in the story."/></label>
      <small>This saves a visual specification. A drawing and shot placement still need production planning.</small>
      {error&&<p role="alert">{error}</p>}
      <button className="primary" disabled={!!busy||!objectName.trim()||!objectDescription.trim()} onClick={()=>void act('Saving story object',async()=>{
        await request(base+'/director/prop',{version:doc.version,name:objectName,description:objectDescription});
        setAddingObject(false);setPreview(null);setRevision(n=>n+1);await refresh();
      })}>Save object</button>
    </section></div>}
    {character&&<IdentityEditor key={character} title={draft?.characters.find(c=>c.identity?.id===character)?.name??'Character'} fields={targets.filter(t=>t.characterId===character)} version={doc.version} base={base} act={act}
      onClose={()=>setCharacter('')} onSaved={async affected=>{setCharacter('');setImpact(affected);setPreview(null);await refresh();}}/>}
    {chat&&<div className={'ap-sheet-back '+(editing&&activeTarget?.characterId?'ap-character-sheet':'')} onMouseDown={e=>{if(e.target===e.currentTarget)setChat(false);}}>
      <section className="ap-sheet" role="dialog" aria-modal="true" aria-label={editing?'Edit selection':'Director Chat'}>
        <header><h2>{editing?'Edit selection':'Director Chat'}</h2><button aria-label="Close" onClick={()=>setChat(false)}><X size={18}/></button></header>
        {!canEdit&&<p className="message">Pause production before editing or requesting a proposal.</p>}
        {!targets.length?<p>Generate a script to make editing targets available.</p>:<>
          <label>Selection<select value={targetId} onChange={e=>{const t=targets.find(t=>t.id===e.target.value);if(t){chooseTarget(t,editing);setAutoSelect(false);}}}>
            {[...new Set([tab,...autopilotSteps])].map(group=><optgroup key={group} label={group}>{targets.filter(t=>t.tab===group).map(t=><option value={t.id} key={t.id}>{t.label}</option>)}</optgroup>)}
          </select></label>
          {activeTarget&&<><small>Current selection · {activeTarget.label}</small>
            {proposal?<><p>{proposal.summary??'Review this change before applying.'}</p><p><strong>Current</strong> {proposal.target.value||'Empty'}</p>
              <label>Proposed change{activeTarget.choices?<select value={replacement} onChange={e=>setReplacement(e.target.value)}>{activeTarget.choices.map(c=><option key={c} value={c}>{activeTarget.choiceLabels?.[c]??c}</option>)}</select>:<textarea value={replacement} onChange={e=>setReplacement(e.target.value)} maxLength={4000}/>}</label>
              <p>Affected scenes · {proposal.affected.map(s=>s.title).join(', ')||'No scenes'}</p>
              <div className="inline"><button className="primary" disabled={!canEdit} onClick={apply}><Check size={16}/> Apply</button>
                <button onClick={()=>{setProposal(null);setInstruction(instruction||'Revise the proposed change.');}}>Revise</button><button onClick={()=>setProposal(null)}>Cancel</button></div></>
              :<>{editing?<label>Appearance or direction{activeTarget.choices?<select value={replacement} onChange={e=>setReplacement(e.target.value)}>{activeTarget.choices.map(c=><option key={c} value={c}>{activeTarget.choiceLabels?.[c]??c}</option>)}</select>:<textarea value={replacement} maxLength={4000} onChange={e=>setReplacement(e.target.value)}/>}</label>
                :<><p>Describe the change for the selected scene, character or shot.</p><label>Director instruction<textarea value={instruction} maxLength={1200} onChange={e=>setInstruction(e.target.value)} placeholder="Nico looks too old. Make him younger."/></label></>}
                <button className="primary" disabled={!canEdit||(!editing&&!instruction.trim())} onClick={prepare}><Send size={16}/> {editing?'Review change':'Propose with AI'}</button>
                {editing&&<button onClick={()=>{setEditing(false);setInstruction('');}}>Use Director Chat</button>}</>}
          </>}</>}
      </section>
    </div>}
  </section>;
}

function SceneThumb({projectId,format,shotId,version}:{projectId:string;format:string;shotId:string;version:number}){
  const canvas=useRef<HTMLCanvasElement>(null);
  useEffect(()=>{let live=true;void Promise.all([import('../shared/stick/draw.ts'),request<Preview>('/projects/'+projectId+'/sequences/preview',{shotId,visualOnly:true})]).then(([{drawStage},p])=>{
    const q=p.shots[0],ctx=canvas.current?.getContext('2d');if(live&&q&&ctx)drawStage(ctx,canvas.current!.width,canvas.current!.height,q as unknown as Parameters<typeof drawStage>[3],q.seconds/2);
  }).catch(()=>{});return()=>{live=false;};},[projectId,shotId,version]);
  const tall=format==='9:16';return <canvas ref={canvas} width={tall?90:160} height={tall?160:90} aria-hidden="true"/>;
}

function AudioWorkspace({project,state,doc,refresh,enabled,onStoryboard}:{project:Project;state:State;doc:Creative;refresh:()=>void;enabled:boolean;onStoryboard:(i:number)=>void}){
  const p=useSequenceProduction({project,scenes:state.scenes.filter(s=>s.project_id===project.id),assets:state.assets,jobs:state.jobs,planVersion:String(doc.version),refresh,online:enabled,scopeKey:'.autopilotAudio'});
  const [notice,setNotice]=useState('');
  const scenes=doc.draft?.scenes??[];
  return <section className="panel form ap-audio"><h2>Audio</h2><p>Review narration, voices, timing, music and captions.</p>
    {p.error&&<p className="error" role="alert">{p.error}</p>}{p.work&&<Progress label={p.work}/>}
    {notice&&<p role="status">{notice}</p>}
    {p.sheet&&<section className="ap-card ap-audio-scope"><h3>Audio scope</h3>
      <label>Scene<select value={p.scene} onChange={e=>{p.setScene(e.target.value);p.setShot('');p.resetScopeFeedback();}}>
        <option value="">All scenes</option>{scenes.filter(s=>s.production).map((s,i)=><option key={s.production!.id} value={s.production!.id}>{i+1}. {s.title}</option>)}
      </select></label>
      {p.scene&&<label>Shot<select value={p.shot} onChange={e=>{p.setShot(e.target.value);p.resetScopeFeedback();}}>
        <option value="">All shots in scene</option>{p.sheet.shots.filter(q=>q.sceneId===p.scene).map((q,i)=><option key={q.id} value={q.id}>{i+1}. {q.title}</option>)}
      </select></label>}
    </section>}
    <section className="ap-card"><h3>Narration and character voices</h3>
      {p.sheet?<AudioEffectsPanel production={p} section="voices"/>:<p>Voice controls become available after scene planning.</p>}
    </section>
    <section className="ap-card"><h3>Speech and timing</h3><small>Scene and shot lengths are reviewed across the whole project.</small>
      {scenes.length?<SpeechTimingWorkspace key={doc.version} projectId={project.id} scenes={scenes}
        plannedFlags={doc.staging?doc.staging.scenes.map(s=>s.planned):scenes.map(s=>!!s.production?.id)}
        version={doc.version} scriptApproved={!!doc.staging?.scriptApproved} disabled={!enabled}
        onOpenPlanning={onStoryboard} onSaved={message=>{setNotice(message);refresh();}}/>:<p>Timing becomes available after the script is written.</p>}
      {p.sheet&&<AudioEffectsPanel production={p} section="timing"/>}
    </section>
    <section className="ap-card"><h3>Music and sound effects</h3>
      {p.sheet?<AudioEffectsPanel production={p} section="sound"/>:<p>Sound controls become available after scene planning.</p>}
    </section>
    <section className="ap-card"><h3>Captions</h3>
      {p.sheet?<CaptionsPanel production={p}/>:<p>Caption timing becomes available after scene planning.</p>}
    </section>
  </section>;
}

type Action=(label:string,fn:()=>Promise<void>)=>Promise<void>;
function StoryEditor({project,doc,enabled,base,act,onSaved}:{project:Project;doc:Creative;enabled:boolean;base:string;act:Action;onSaved:(a:Impact[])=>Promise<void>}){
  const [story,setStory]=useState(()=>({title:project.title,premise:project.premise,format:project.format,
    genre:doc.config.genre[0]??'AI decides',language:doc.config.language,duration:doc.config.duration,
    autoLength:!!doc.config.autoLength,artChoice:doc.config.autopilot?.artChoice??doc.config.renderingStyle??'AI Decide'}));
  const [review,setReview]=useState<Impact[]|null>(null);
  const change=(patch:Partial<typeof story>)=>{setStory(v=>({...v,...patch}));setReview(null);};
  const check=()=>void act('Reviewing story settings',async()=>{
    const r=await request<{affected:Impact[]}>(base+'/director/story',{version:doc.version,story});setReview(r.affected);
  });
  const save=()=>void act('Saving story settings',async()=>{
    const r=await request<{affected:Impact[]}>(base+'/director/story',{version:doc.version,story});
    await request(base+'/director/story',{version:doc.version,story,apply:true});setReview(null);await onSaved(r.affected);
  });
  return <section className="panel form"><h2>Story</h2>
    <label>Title<input value={story.title} maxLength={100} onChange={e=>change({title:e.target.value})}/></label>
    <label>Story idea<textarea value={story.premise} maxLength={40000} onChange={e=>change({premise:e.target.value})}/></label>
    <div className="ap-fields">
      <label>Genre<select value={story.genre} onChange={e=>change({genre:e.target.value})}>{genres.map(g=><option key={g}>{g}</option>)}</select></label>
      <label>Language<select value={story.language} onChange={e=>change({language:e.target.value})}>{languages.map(g=><option key={g}>{g}</option>)}</select></label>
      <label>Aspect ratio<select value={story.format} onChange={e=>change({format:e.target.value as Project['format']})}>{['9:16','16:9','1:1'].map(g=><option key={g}>{g}</option>)}</select></label>
      <label>Art style<select value={story.artChoice} onChange={e=>change({artChoice:e.target.value as RenderingStyle|'AI Decide'})}><option>AI Decide</option>{renderingStyles.map(g=><option key={g}>{g}</option>)}</select></label>
      <label>Duration<select value={story.autoLength?'auto':'fixed'} onChange={e=>change({autoLength:e.target.value==='auto'})}><option value="auto">AI Decide</option><option value="fixed">Set duration</option></select></label>
      {!story.autoLength&&<label>Seconds<input type="number" min={3} max={600} value={story.duration} onChange={e=>change({duration:Number(e.target.value)})}/></label>}
    </div>
    {review?<div className="message"><p>Existing work is kept. Story changes may require script and scene review.</p>
      <p>Affected scenes · {review.map(s=>s.title).join(', ')||'None yet'}</p>
      <div className="inline"><button className="primary" disabled={!enabled} onClick={save}>Apply</button><button onClick={()=>setReview(null)}>Revise</button><button onClick={()=>setReview(null)}>Cancel</button></div></div>
      :<button disabled={!enabled||!story.title.trim()||!story.premise.trim()} onClick={check}>Review story changes</button>}
  </section>;
}
function IdentityEditor({title,fields,version,base,act,onClose,onSaved}:{title:string;fields:Target[];version:number;base:string;act:Action;onClose:()=>void;onSaved:(a:Impact[])=>Promise<void>}){
  const [values,setValues]=useState<Record<string,string>>(()=>Object.fromEntries(fields.map(t=>[t.id,t.value])));
  const [review,setReview]=useState<Impact[]|null>(null);
  const changes=fields.filter(t=>values[t.id]!==t.value).map(t=>({targetId:t.id,value:values[t.id]??''}));
  const check=()=>void act('Reviewing visual identity',async()=>{
    const r=await request<Proposal>(base+'/director/edit',{version,changes});setReview(r.affected);
  });
  const save=()=>void act('Saving visual identity',async()=>{
    await request(base+'/director/edit',{version,changes,apply:true});await onSaved(review??[]);
  });
  useEffect(()=>{const close=(e:KeyboardEvent)=>{if(e.key==='Escape')onClose();};window.addEventListener('keydown',close);return()=>window.removeEventListener('keydown',close);},[onClose]);
  return <div className="ap-sheet-back ap-character-sheet" onMouseDown={e=>{if(e.target===e.currentTarget)onClose();}}>
    <section className="ap-sheet" role="dialog" aria-modal="true" aria-label="Visual identity editor">
      <header><h2>{title} visual identity</h2><button aria-label="Close" onClick={onClose}><X size={18}/></button></header>
      {fields.map(t=><label key={t.id}>{t.field}<textarea value={values[t.id]??''} maxLength={4000} disabled={!!review} onChange={e=>setValues(v=>({...v,[t.id]:e.target.value}))}/></label>)}
      {review?<><p>Affected scenes · {review.map(s=>s.title).join(', ')||'No scenes'}</p>
        <div className="inline"><button className="primary" onClick={save}>Apply</button><button onClick={()=>setReview(null)}>Revise</button><button onClick={onClose}>Cancel</button></div></>
        :<div className="inline"><button className="primary" disabled={!changes.length||changes.some(c=>!c.value.trim())} onClick={check}>Review changes</button><button onClick={onClose}>Cancel</button></div>}
    </section>
  </div>;
}

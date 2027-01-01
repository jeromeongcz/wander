import {useEffect,useMemo,useRef,useState} from 'react';
import {buildStage,drawsPeople} from '../../shared/stick/build.mjs';
import {placeWorldStages} from '../../shared/worlds/anchors.mjs';
import {ChevronDown,Film} from 'lucide-react';
import {createPortal} from 'react-dom';
import {request} from '../api.ts';
import {runLifecycle} from '../action-lifecycle.ts';
import {Progress} from '../progress.tsx';
import {SceneNavigator} from '../scene-navigator.tsx';
import {ProductionReferences,type ReferenceDesk} from '../production-references.tsx';
import {SequencePlayer} from './sequence-player.tsx';
import {AudioEffectsPanel,VisualEffectsPanel} from './audio-effects-panel.tsx';
import {CaptionsPanel,withCaptions} from './captions-panel.tsx';
import {ProductionStats} from './production-stats.tsx';
import {ProductionDialogs} from './production-dialogs.tsx';
import {renderingStyles} from '../../shared/image-generation-v2.ts';
import {characterStyles} from '../../shared/rendering-styles.ts';
import {ProductionChecklist} from './production-checklist.tsx';
import {ShotApproval} from './shot-approval.tsx';
import {PlanNotesCard} from './plan-notes-card.tsx';
import {StickStageEditor,type Stage} from './stick-stage-editor.tsx';
import type {Drawn} from './match-view.tsx';
import {shotLabel,type Preview} from './production-types.ts';
import {stickTabs,type Production} from './use-production.ts';

/** Scene Production for drawn shots: the pictures are the animation itself, so there is nothing to upload or approve frame by frame. */
export function StickProduction({production,references}:{production:Production;references?:ReferenceDesk}){
  const {project,sheet,base,fps,busy,act,work,error,status,scene,shot,setScene,setShot,resetScopeFeedback,planning,onPlanShots,statsSlot,online,tab,setTab,preview,timelineSeek,setTimelinePosition}=production;
  const [whole,setWhole]=useState(false);
  const [towns,setTowns]=useState<{id:string;world:{name:string}}[]>([]);
  useEffect(()=>{request<{id:string;world:{name:string}}[]>('/worlds').then(setTowns,()=>{});},[]);
  const [play,setPlay]=useState<{key:string;data?:Preview;error?:string}>({key:''});
  const [openKey,setOpenKey]=useState(''),reviewButton=useRef<HTMLButtonElement>(null);
  const [drafts,setDrafts]=useState<Record<string,Stage>>({});
  const preview_=(id:string,stage:Stage|null)=>setDrafts(all=>{const {[id]:_,...rest}=all;return stage?{...rest,[id]:stage}:rest;});
  const shots=sheet?.shots??[];
  const inScene=shots.filter(q=>!scene||scene==='auto'||q.sceneId===scene);
  // With no shot picked, the whole scene (or every scene) is shown; the panels that need one shot use the first.
  const picked=inScene.find(q=>q.id===shot),current=picked??inScene[0];
  const decision=sheet?.approvals.shots.find(row=>row.id===current?.id);
  // Approval is a popup that opens only from its button, for the shot that is ready now.
  const readyKey=current&&decision?.ready&&!decision.approved?current.id:'';
  const reviewing=!!readyKey&&openKey===readyKey;
  useEffect(()=>setOpenKey(''),[readyKey]);
  const closeReview=()=>{setOpenKey('');reviewButton.current?.focus();};
  const showWhole=whole||!picked&&!reviewing;
  // A remembered shot or scene that no longer exists is let go.
  useEffect(()=>{if(!shots.length)return;if(scene&&scene!=='auto'&&!inScene.length)setScene('');else if(shot&&!picked)setShot('');},[shots.length,shot,scene]);
  const sceneId=current?.sceneId;
  const key=current?JSON.stringify([showWhole?sceneId:current.id,fps,showWhole?[scene,inScene.map(q=>[q.id,q.stage])]:current.stage,decision?.fingerprint]):'';
  const load=()=>{
    let live=true;
    void runLifecycle({begin:()=>setPlay({key}),fail:message=>{if(live)setPlay({key,error:message});},end:()=>{}},async()=>{
      const data=await request<Preview>(base+'/preview',showWhole?{...(scene?{sceneId}:{all:true}),fps,visualOnly:!reviewing}:{shotId:current!.id,fps,visualOnly:true});
      if(live)setPlay({key,data});
    },'The preview could not be built.');
    return()=>{live=false;};
  };
  useEffect(()=>{if(current&&(tab==='Motion & Animation'||tab==='Captions'||reviewing))return load();},[key,tab,reviewing]);
  // Unsaved edits are drawn over the loaded preview, so the picture follows every input. A combination that cannot be drawn keeps the saved one.
  const edited=useMemo(()=>{
    const data=play.data;
    if(!data)return {data,failure:''};
    let failure='';
    const next=data.shots.map(q=>{
      const stick=(q as {stick?:{style:string;stage:unknown;designs:{models?:{id:string;name?:string}[]};town?:{at:{key:string;x:number;z:number;y:number;turn?:number};placement?:{resting?:unknown}}}}).stick,draft=drafts[q.id];
      if(!draft||!stick)return q;
      try{for(const at of [0,q.seconds/2])buildStage(draft as never,stick.designs as never,stick.style,at,q.seconds,q.cues as never,768,432);}
      catch(e){failure=e instanceof Error?e.message:'This change cannot be drawn.';return q;}
      const town=stick.town,anchors=town&&sheet?.townAnchors?.[town.at.key];
      const placement=town&&anchors?placeWorldStages([{id:q.id,stage:draft,spot:town.at,anchors}],stick.designs.models??[]).get(q.id):undefined;
      return {...q,stick:{...stick,stage:draft,...(town&&placement?{town:{...town,placement:{...town.placement,...placement,resting:town.placement?.resting??{}}}}:{})}};
    });
    return {failure,data:{...data,shots:next}};
  },[play.data,drafts,sheet]);
  const {captionDraft}=production;
  const shown=useMemo(()=>edited.data&&sheet&&tab==='Captions'?withCaptions(edited.data,sheet,captionDraft):edited.data,[edited.data,sheet,tab,captionDraft]);
  if(!sheet)return error?<p role="alert" className="error">{error}</p>:<Progress label="Reading approved sequence plan"/>;

  const planShots=onPlanShots&&((id:string)=>{const at=planning?.scenes.findIndex(item=>item.id===id)??-1;onPlanShots(at>=0?at:undefined);});
  const basis=decision?.motionBasis,reviewShown=!showWhole&&play.key===key&&play.data?.motionReviewVersions?.[current?.id??'']===basis;
  const player=<div className="stick-player">
    <div className="audio-cue-actions" role="group" aria-label="Playback scope">
      {(picked||reviewing)&&<button type="button" aria-pressed={!showWhole} onClick={()=>setWhole(false)}>This shot</button>}
      <button type="button" aria-pressed={showWhole} onClick={()=>setWhole(true)}>{scene?'Whole scene':'All scenes'}</button>
    </div>
    {edited.failure&&!reviewing&&<p role="alert" className="error">{edited.failure}</p>}
    {play.error?<div role="alert"><p className="error">{play.error}</p><button type="button" onClick={()=>void load()}>Retry preview</button></div>
      :edited.data&&play.key===key?<SequencePlayer data={reviewing?play.data!:shown!} format={project.format} seek={tab==='Captions'?timelineSeek:undefined} title={showWhole?'Scene Preview':'Shot Preview'} download={tab==='Motion & Animation'}/>:<Progress label="Loading preview"/>}
  </div>;
  const drawnOf=(id:string)=>(play.data?.shots.find(q=>q.id===id) as {stick?:Drawn}|undefined)?.stick;
  const actionsIn=(stage:unknown)=>(stage as {actions?:unknown[]}|undefined)?.actions?.length??0;
  const counted=(n:number,word:string)=>n+' '+word+(n===1?'':'s');
  const foldHead=(over:string,title:string,meta:string)=><><span><small>{over}</small><strong>{title}</strong><small>{meta}</small></span><ChevronDown size={24} aria-hidden="true"/></>;
  const shotFold=(q:(typeof inScene)[number])=><details key={q.id} className="stage-fold stage-shot">
    <summary>{foldHead(shotLabel(sheet,q.id),q.title,q.seconds+'s · '+counted(actionsIn(q.stage),'action'))}</summary>
    <StickStageEditor production={production} shot={q} onPreview={preview_} drawn={drawnOf(q.id)}/></details>;
  const undesigned=drawsPeople(sheet.renderingStyle??'')?[]:((current?.stage as {actors?:{id:string}[]}|undefined)?.actors??[]).filter(a=>!sheet.stickDesigns?.characters.some(c=>(c as {id:string}).id===a.id)&&sheet.stickDesigns?.looks?.[a.id]===undefined).map(a=>sheet.stickCast?.find(c=>c.id===a.id)?.name??a.id);

  return <div className="production-main"><ProductionChecklist production={production}/><div className="scene-production scene-production-v2">
    {(shots.length>0||(planning?.scenes.length??0)>0)&&<SceneNavigator shots={shots.map(q=>({...q,note:((q.stage as {actions?:unknown[]}|undefined)?.actions?.length??0)+' actions',approved:!!sheet.approvals.shots.find(a=>a.id===q.id)?.approved}))} scenes={planning?.scenes} composed={!!sheet.approvals.compose} scene={scene} shot={picked?.id??''} disabled={!!work}
      onScene={id=>{setScene(id);setShot('');setWhole(!id);resetScopeFeedback();}} onShot={id=>{setShot(id);setWhole(false);resetScopeFeedback();}}/>}
    <section className="panel form seq sequence-production-panel" aria-label="Scene production">
      <header className="seq-head"><span className="shots-head-icon" aria-hidden="true"><Film size={20}/></span>
        <div><h2>Scene Production</h2><p className="muted">Every shot is drawn and animated here from its plan.</p></div>
        <label>Output frame rate<select aria-label="Output frame rate" value={fps} disabled={!!work} onChange={e=>void act('Revalidating shots','/output-rate',{fps:Number(e.target.value)})}><option value={24}>24 fps</option><option value={30}>30 fps</option></select></label>
      </header>
      <div className="stage-fields" role="group" aria-label="How it is drawn">
        <label>Character art style<select value={sheet.renderingStyle??renderingStyles[0]} disabled={!!work||!online} onChange={e=>void act('Changing the artwork style','/artwork-style',{renderingStyle:e.target.value})}>{renderingStyles.filter(name=>characterStyles.includes(name)||name===(sheet.renderingStyle??renderingStyles[0])).map(name=><option key={name}>{name}</option>)}</select></label>
        <label>3D world<select value={sheet.town??''} disabled={!!work||!online||!sheet.world3d} onChange={e=>void act('Changing the story town','/artwork-style',{town:e.target.value})}><option value="">None: each scene gets its own setting</option>{towns.map(t=><option key={t.id} value={t.id}>{t.world.name}</option>)}</select></label>
      </div>
      {sheet.townProblem&&<p className="message" role="alert">{sheet.townProblem}</p>}
      {!!sheet.town&&<details className="town-places" open><summary>Where each scene happens</summary><div className="stage-fields">{sheet.townScenes?.map(s=><label key={s.id}>{s.title}<select value={s.chosen} disabled={!!work||!online} onChange={e=>void act('Moving the scene','/artwork-style',{spot:{scene:s.id,place:e.target.value}})}><option value="">{'Automatic: '+(sheet.townPlaces?.find(p=>p.key===s.auto)?.label??'keep its own setting')}</option>{sheet.townPlaces?.map(p=><option key={p.key} value={p.key}>{p.label}</option>)}<option value="own">Keep its own setting</option></select></label>)}</div></details>}
      <small className="muted">Changing these redraws every shot. Nothing is planned or recorded again, and your approvals are kept.</small>
      <div className="seq-views" role="group" aria-label="Production workspaces">{stickTabs.map(item=><button type="button" key={item} aria-pressed={tab===item} onClick={()=>setTab(item)}>{item}</button>)}</div>
      {statsSlot?createPortal(<ProductionStats production={production}/>,statsSlot):null}
      {work&&<Progress label={work}/>}
      {status&&<p role="status">{status}</p>}
      {sheet.needsRegeneration&&<p role="status" className="message">Some scenes were planned with pictures. Regenerate them in Creative Studio to draw them as stickman. Your files are kept.</p>}
      {error&&<p role="alert" className="error" data-production-error>{error}</p>}
      {!current?<div><p className="muted">This scene has no shots yet.</p>
        {planShots&&<button type="button" className="primary" disabled={!online||!!work} onClick={()=>planShots(scene)}>Generate shots in Creative Studio</button>}</div>:<>
        <h3>{picked||tab==='References'?shotLabel(sheet,current.id)+' · '+current.title:(scene?current.sceneTitle:'All scenes')+' · '+inScene.length+' shots'}</h3>
        {readyKey&&<button ref={reviewButton} type="button" className="primary" onClick={()=>setOpenKey(readyKey)}>Review and approve {picked?'this shot':shotLabel(sheet,current.id)}</button>}
        {tab==='References'&&(references?<ProductionReferences project={project} desk={references} style={sheet.renderingStyle??renderingStyles[0]!} online={online}/>:<Progress label="Loading references"/>)}
        {tab==='Motion & Animation'&&<>{!reviewing&&player}{!picked&&<PlanNotesCard production={production}/>}{picked?<StickStageEditor key={picked.id} production={production} shot={picked} onPreview={preview_} drawn={drawnOf(picked.id)} openActions/>
            :scene?inScene.map(shotFold)
            :[...new Set(inScene.map(q=>q.sceneId))].map((id,at)=>{const own=inScene.filter(q=>q.sceneId===id);
              return <details key={id} className="stage-fold stage-scene"><summary>{foldHead('Scene '+(at+1),own[0]!.sceneTitle,own.reduce((n,q)=>n+q.seconds,0)+'s · '+counted(own.length,'shot')+' · '+counted(own.reduce((n,q)=>n+actionsIn(q.stage),0),'action'))}</summary>
                <div className="stage-fold-body">{own.map(shotFold)}</div></details>;})}
          {planShots&&(picked||scene)&&<button type="button" disabled={!online||!!work} onClick={()=>planShots(current.sceneId)}>Regenerate or refine shots in Creative Studio</button>}
          <VisualEffectsPanel production={production}/></>}
        {tab==='Audio'&&<>{preview&&<SequencePlayer data={preview} format={project.format} seek={timelineSeek} onPosition={setTimelinePosition}/>}<AudioEffectsPanel production={production}/></>}
        {tab==='Captions'&&<>{!reviewing&&player}<CaptionsPanel production={production}/></>}
        {reviewing&&<div className="approval-backdrop" onKeyDown={e=>{if(e.key==='Escape')closeReview();}}><div className="approval-popup" role="dialog" aria-modal="true" aria-label="Approve this shot">
          <button type="button" className="approval-close" aria-label="Close" autoFocus onClick={closeReview}>×</button>
          <h3>{shotLabel(sheet,current.id)+' · '+current.title+' is ready'}</h3>
          {player}
          <section aria-label="Shot approval">
            {undesigned.length>0&&<p role="status" className="warn-text">{undesigned.join(', ')} {undesigned.length===1?'has':'have'} no design and {undesigned.length===1?'is':'are'} drawn as a stock figure. Design them in References first if they should look like the story.</p>}
            <ShotApproval production={production} shotId={current.id} shown={reviewShown}/>
          </section>
        </div></div>}
      </>}
    </section>
    <ProductionDialogs production={production}/>
  </div></div>;
}

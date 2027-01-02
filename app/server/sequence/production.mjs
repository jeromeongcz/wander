import {furnitureIn} from '../../shared/worlds/furniture.mjs';
import {smartObjects} from '../../shared/worlds/smart-objects.mjs';
import {interactionRoutes} from '../../shared/worlds/interaction-routes.mjs';
import {sceneCollisionWarnings} from '../../shared/worlds/scene-collisions.mjs';
import {worldMotionWarnings} from '../../shared/worlds/collision.mjs';
import {worldCameraWarnings} from '../../shared/worlds/world-camera.mjs';
import {worldById,worldDesigns} from '../worlds/library.mjs';
import {coveredByTown,placesIn,spotFor,homeSpot} from '../../shared/worlds/spots.mjs';
import {builtInWorlds} from '../../shared/worlds/world.mjs';
import {anchorsAt,placeWorldStages,placementModels} from '../../shared/worlds/anchors.mjs';
import {navigationTargets,worldRoutes} from '../../shared/worlds/navigation.mjs';
import {townStand} from '../../shared/worlds/stage-frame.mjs';
import {layout3d} from '../../shared/stick3d/layout.mjs';
import {townShot} from '../../shared/worlds/spots.mjs';
import {soundEvents,soundTracks} from '../../shared/stick/sound-events.mjs';
import {dayTimes} from '../../shared/stick/kinds.mjs';
import {approvedViews,stageFacts} from '../../shared/stick/designs.mjs';
import {followView} from '../../shared/stick/views.mjs';
import {markEdited,keepEditedInserts} from './insert-edits.mjs';
import {validateStage} from '../../shared/stick/stage.mjs';
import {effectKinds} from '../../shared/stick/effects.mjs';
import {isBook} from '../../shared/stick/treatment.mjs';
import {readVersion} from '../creative/saved-versions.mjs';
import {loudness,warmLoudness} from '../audio/envelope.mjs';
import {resolveMaskFrameTimes,visibleMaskRange} from './mask-timing.mjs';
import {motionBudgetFinding} from '../../shared/motion-coverage.ts';
import {needsGeneration} from '../../shared/reference-eligibility.ts';
import {mapSequenceLayerFrames} from '../../shared/sequence-frame.ts';
import {migrateVisualConfig,effectiveGenerationQuality} from '../../shared/image-generation-v2.ts';
import {localLanguageRoute} from '../audio/multilingual.mjs';
import {describeConsistency,trackPoints} from './landmarks.mjs';
import {wantsSequences} from '../../shared/sequences.ts';
import {phoneticTiming} from '../audio/phonetic.mjs';
import {createPlacements} from './placements.mjs';
import {createTeasers} from './teaser.mjs';
import {createNarratorSound} from './narrator-sound.mjs';
import {captionsOfStyle,resolveCaptionLook} from '../../shared/caption-look.ts';
import {attachEngineWords,cueWords,trimCue} from '../../shared/caption-words.ts';
import {cloneVersionOf,bindMouth,mixTracks,voiceOptions,englishVoiceEngine} from './audio.mjs';
import {compileShots} from './assemble.mjs';
import {sisterRoom} from './sister-room.mjs';
import {edgeFits,isEdgeVoice} from '../audio/edge-voice.mjs';
import {join} from 'node:path';
import {defaultSound} from '../../shared/sound.ts';
import {masterAudioPlan} from '../export/master-audio.mjs';
import {CreativeError} from '../creative/providers.mjs';
import {planAssets,historicalPoseVariants,historicalStatePositions} from './assets.mjs';
import {openingApproved,openingGate,openingSequences} from './opening-gate.mjs';
import {activeSourceVideo,sourceVideoScene,hybridScenes} from './source-video.mjs';
import {validateTimeline} from '../../shared/source-timeline.ts';
import {keyframeCovered} from '../../shared/interval-coverage.ts';
import {recoverArtwork} from './artwork-recovery.mjs';
import {createMotionEffects} from './motion-effects.mjs';
import {err,regenerate,isSequencePlan,cloneLanguages,hash} from './common.mjs';
import {createSequenceTables} from './tables.mjs';
import {createShotVideo} from './shot-video.mjs';
import {createPictures} from './pictures.mjs';
import {createSounds} from './sounds.mjs';
import {createCaptions} from './captions.mjs';
import {createVoices} from './voices.mjs';
import {createTakes} from './takes.mjs';
import {createLineTiming} from './line-timing.mjs';
import {createApprovals} from './approvals.mjs';
import {createVideoCharacters} from './video-characters.mjs';
export {isSequencePlan} from './common.mjs';

export function createSequenceProduction({store,creative,imagegen,publish,media,lock,exporter,sources,recognizer,cloneSpeech=null,voices=null,cloneVoices=null,phonetic=phoneticTiming}){
  // Permission and approval of the pinned voice version are checked at the moment audio is made, not when it was chosen.
  const speakClone=cloneSpeech&&(async input=>{voices?.forGeneration(input.versionId);return cloneSpeech(input);});
  const {get,all,run,tx}=store;
  createSequenceTables({store});
  function withNarrationWords(id,shots){
    const rows=new Map(all('SELECT sequence_id,script,words FROM sequence_narration_words WHERE project_id=?',id).map(row=>[row.sequence_id,row]));
    if(!rows.size)return shots;
    return shots.map(shot=>({...shot,sequences:shot.sequences.map(seq=>{
      const row=rows.get(seq.id);
      return row&&seq.method==='audio'&&row.script===seq.description?{...seq,description:row.words}:seq;
    })}));
  }
  const active=new Map(),approvalCache=new Map();
  const invalidate=id=>approvalCache.delete(id);
  function validMaskSource(id,shotId,assetId,videoId=null,loaded=null){
    if(videoId){
      const row=activeVideoRow(id,shotId);
      return !!row&&row.candidate_id===videoId&&clipCurrent(id,row.fingerprint,'shot',row.start_seconds,row.end_seconds);
    }
    const state=loaded??load(id);
    return state.plan.assets.some(a=>{
      if(!a.uses.some(use=>use.shotId===shotId))return false;
      const binding=state.bindings.get(a.fingerprint);
      return !!binding?.approved&&(binding.original_id===assetId||binding.asset_id===assetId);
    });
  }
  function maskFrameTimes(id,shotId,assetIds){
    const loaded=load(id);
    const shot=compile(id,{shotId},loaded,loaded.fps,{allowMissingAudio:true})[0];
    try{return resolveMaskFrameTimes(shot,assetIds,loaded.fps);}
    catch(error){throw err(409,error.message);}
  }
  const motionEffects=createMotionEffects({store,creative,publish,shotsFor:id=>load(id).shots,validMaskSource,subjectMotionRange:(id,shotId,assetId)=>{
    const shot=compile(id,{shotId},load(id),outputRate(id),{allowMissingAudio:true})[0];
    return shot&&!shot.sourceVideo&&!shot.sourceIntervals?.length?visibleMaskRange(shot,assetId,shot.fps??30):null;
  },changed:id=>{invalidate(id);run('UPDATE projects SET updated=? WHERE id=?',Date.now(),id);}});
  const placements=createPlacements({store,err}),teasers=createTeasers({store,err}),narrator=createNarratorSound({store,media,err});
  const rememberJob=(job,id,kind,scope)=>run('INSERT INTO sequence_job_requests VALUES (?,?,?,?,?)',job,id,kind,creative.read(id).version,JSON.stringify(scope??{}));
  const outputRate=id=>get('SELECT fps FROM sequence_output_settings WHERE project_id=?',id)?.fps??30;
  function setOutputRate(id,body){
    if(!get('SELECT id FROM projects WHERE id=?',id))throw err(404,'Project not found.');
    if(![24,30].includes(body?.fps))throw err(400,'Choose an output frame rate of 24 or 30 fps.');
    run('INSERT INTO sequence_output_settings VALUES (?,?) ON CONFLICT(project_id) DO UPDATE SET fps=excluded.fps',id,body.fps);
    invalidate(id);publish();return {fps:body.fps,approvals:approvalStatus(id,body.fps)};
  }
  function retryJob(job,options={}){
    const row=get(`SELECT r.*,j.state,j.detail FROM sequence_job_requests r JOIN jobs j ON j.id=r.job_id WHERE job_id=?`,job);
    if(!row)throw err(404,'This job has no saved sequence operation to retry.');
    if(!['failed','cancelled','interrupted'].includes(row.state)&&!(row.state==='completed'&&row.detail))
      throw err(409,'This job does not need a retry.');
    if(creative.read(row.project_id).version!==row.plan_version)
      throw err(409,'The Creative Plan has changed. Start this operation again from the current project.');
    const scope=JSON.parse(row.scope);
    if(row.kind==='prepare'){
      const failures=all("SELECT fingerprint,candidate_id FROM sequence_job_items WHERE job_id=? AND state='failed' ORDER BY updated",job);
      if(Array.isArray(options.fingerprints)){
        if(options.fingerprints.length>120||options.fingerprints.some(x=>typeof x!=='string'))throw err(400,'Select up to 120 failed artwork fingerprints.');
        const selected=new Set(options.fingerprints),available=new Set(failures.map(x=>x.fingerprint));
        if([...selected].some(x=>!available.has(x)))throw err(400,'A retry can include only failed items from this job.');
        return prepare(row.project_id,{...scope,selections:failures.filter(x=>selected.has(x.fingerprint)).map(x=>({fingerprint:x.fingerprint,candidateId:x.candidate_id}))});
      }
      if(failures.length)return prepare(row.project_id,{...scope,selections:failures.map(x=>({fingerprint:x.fingerprint,candidateId:x.candidate_id}))});
      return prepare(row.project_id,scope);
    }
    if(row.kind==='audio')return scope.fit?fitAudio(row.project_id,scope.fit):scope.words?narrationWords(row.project_id,scope.words):prepareAudio(row.project_id,scope);
    if(row.kind==='landmarks')return analyzeLandmarks(row.project_id,scope);
    throw err(409,'This sequence operation is not supported for retry.');
  }
  // A shot staged by hand stays so until the plan itself changes that shot.
  function stagedByHand(id,draft){
    const staged=handStages(id,draft),designs=staged?.stickDesigns;
    if(!staged?.scenes||!designs?.models?.some(m=>m.views?.length))return staged;
    // Finding a place's views reads every drawing of it, so each place is asked about once and not once for every shot.
    const {format}=get('SELECT format FROM projects WHERE id=?',id),seen=new Map();
    const viewsOf=place=>seen.get(place)??seen.set(place,approvedViews(designs,place,format)).get(place);
    return {...staged,scenes:staged.scenes.map(scene=>scene.production?{...scene,production:{...scene.production,shots:scene.production.shots.map(shot=>shot.stage?{...shot,stage:followView(shot.stage,viewsOf(shot.stage.place))}:shot)}}:scene)};
  }
  function handStages(id,draft){
    const edits=new Map(all('SELECT shot_id,base,stage FROM sequence_stick_stages WHERE project_id=?',id).map(r=>[r.shot_id,r]));
    if(!edits.size||!draft?.scenes)return draft;
    return {...draft,scenes:draft.scenes.map(scene=>scene.production?{...scene,production:{...scene.production,shots:scene.production.shots.map(shot=>{
      const edit=shot.stage&&edits.get(shot.id);
      if(!edit)return shot;
      return edit.base===hash(shot.stage)?{...shot,stage:JSON.parse(edit.stage),stageEdited:true}:keepEditedInserts(shot,JSON.parse(edit.stage));
    })}}:scene)};
  }
  function setStickStage(id,body){
    load(id);
    // One time of day, and an atmosphere if one is given, for a whole scene, on top of whatever was already changed by hand.
    if(body?.sceneId){
      const own=stagedByHand(id,creative.read(id).draft).scenes.find(s=>s.production?.id===body.sceneId)?.production.shots.filter(q=>q.stage)??[];
      // The seats chosen by hand in one shot, for the same people in every shot of the scene seen from the same reference.
      const from=body.seatsFrom&&own.find(q=>q.id===body.seatsFrom)?.stage;
      if(from?.matchView?.sit){
        const same=own.filter(q=>q.id!==body.seatsFrom&&q.stage.matchView&&q.stage.place===from.place&&q.stage.matchView.view===from.matchView.view).flatMap(q=>{
          const sit=Object.fromEntries(Object.entries(from.matchView.sit).filter(([who])=>(q.stage.actions??[]).some(a=>a.subject===who&&a.kind==='sit'))),at=Object.fromEntries(Object.entries(q.stage.matchView.at??{}).filter(([who])=>!sit[who]));
          return Object.keys(sit).length?[{shotId:q.id,stage:{...q.stage,matchView:{...q.stage.matchView,at,sit:{...q.stage.matchView.sit,...sit}}}}]:[];});
        if(!same.length)throw err(409,'No other shot of this scene shows these people sitting in this view.');
        tx(()=>{for(const q of same)setStickStage(id,q);});
        return {message:`Seats used in ${same.length} more ${same.length===1?'shot':'shots'}. Review them again before approval.`};
      }
      if(!own.length||!dayTimes.includes(body.time)||body.effect!==undefined&&!['none',...effectKinds].includes(body.effect))throw err(400,'Choose a drawn scene and a time of day.');
      tx(()=>{for(const q of own)setStickStage(id,{shotId:q.id,stage:{...q.stage,time:body.time,...(body.effect?{effect:body.effect}:{})}});});
      return {message:'Scene saved. Review its shots again before approval.'};
    }
    const draft=creative.read(id).draft,shot=draft.scenes.flatMap(s=>s.production?.shots??[]).find(q=>q.id===body?.shotId&&q.stage);
    if(!shot)throw err(404,'Choose a drawn shot.');
    if(body.stage===null)run('DELETE FROM sequence_stick_stages WHERE project_id=? AND shot_id=?',id,shot.id);
    else{
      const characterIds=shot.characterIds??[];let stage;
      if(Array.isArray(body.stage?.inserts))body={...body,stage:{...body.stage,inserts:markEdited(body.stage.inserts,shot.stage.inserts)}};
      try{stage=validateStage({...body.stage,...(draft.environments.some(e=>'place-'+e.identity?.id===body.stage?.place)?{place:body.stage.place}:shot.stage.place&&body.stage?.environment===shot.stage.environment?{place:shot.stage.place}:{})},{characterIds,...stageFacts(draft.stickDesigns,characterIds),seconds:shot.seconds,title:shot.title});}
      catch(e){throw err(400,e.message);}
      run('INSERT INTO sequence_stick_stages VALUES (?,?,?,?) ON CONFLICT(project_id,shot_id) DO UPDATE SET base=excluded.base,stage=excluded.stage',id,shot.id,hash(shot.stage),JSON.stringify(stage));
    }
    invalidate(id);publish();return {message:'Shot saved. Review its motion again before approval.'};
  }
  function load(id,{candidateId,fps,planningPreview=false}={}){
    fps??=outputRate(id);
    const project=get('SELECT id,format FROM projects WHERE id=?',id);
    if(!project)throw err(404,'Project not found.');
    const {draft:savedDraft,approved,config}=creative.read(id);
    // CR-003: an approved plan with its scene outline opens Scene Production even before any shot is planned.
    if((!approved&&!planningPreview)||!wantsSequences(config.details?.fields)||!(isSequencePlan(savedDraft)||savedDraft?.scenes?.length>0))throw err(409,'Approve a Creative Studio plan first.');
    const {draft,recovered}=recoverArtwork(stagedByHand(id,savedDraft));
    const budgetText=config.details?.fields['Asset generation budget'];
    const budget=budgetText?.trim()?Number(budgetText):Infinity;
    const stored=all('SELECT * FROM sequence_frames WHERE project_id=?',id);
    const configQuality=effectiveGenerationQuality(config.quality);
    const preservedFingerprints=new Set([...stored.map(x=>x.fingerprint),...all("SELECT json_extract(meta,'$.sequenceKey') AS key FROM imagegen_results WHERE project_id=?",id).map(x=>x.key)]);
    const savedAttachmentRows=all('SELECT * FROM sequence_attachments WHERE project_id=?',id),attachmentSettings=new Map();
    for(const scene of draft.scenes)for(const shot of scene.production?.shots??[])for(const seq of shot.sequences??[]){
      const saved=savedAttachmentRows.find(x=>x.sequence_id===seq.id);if(!saved)continue;
      const attachment=JSON.parse(saved.settings),parent=shot.sequences.find(x=>x.id===attachment.parent);
      if(parent&&saved.fingerprint===hash([seq,parent]))attachmentSettings.set(seq.id,attachment);
    }
    const resolveReference=(context,primaryId,visual,guided)=>{
      const resolved=imagegen.resolveFrameReference?.(id,context,primaryId,visual,guided);
      const selected=resolved?.selection.selectedId;
      if(!selected)return null;
      const chosen=resolved.candidates.find(c=>c.id===selected&&c.available);
      if(!chosen)return null;
      const compatibility=imagegen.referenceCompatibility(id,selected,chosen.kind,visual.renderingStyle);
      return compatibility.ok?{id:selected,asset:compatibility.entry.id}:null;
    };
    const savedReferenceEvidence=all(`SELECT f.fingerprint,r.meta FROM sequence_frames f JOIN imagegen_results r ON r.id=f.original_id
      WHERE f.project_id=? AND f.approved IS NOT NULL AND r.state!='discarded'`,id).flatMap(row=>{
        const m=JSON.parse(row.meta),ref=m.reference;
        if(!m.fullFrame||!m.frameBaseKey||!ref?.libraryId||!ref.asset)return [];
        return [{key:row.fingerprint,base:m.frameBaseKey,libraryId:ref.libraryId,asset:ref.asset,style:ref.styleReference?{libraryId:ref.styleReference.libraryId,asset:ref.styleReference.asset}:null}];
    });
    const options={format:project.format,quality:configQuality,config,fps,preservedFingerprints,resolveReference,savedReferenceEvidence,identityDependencies:imagegen.requirements?.dependencyKeys(id,draft),libraryRevisions:libraryRevisionMap(draft),budget,attachments:attachmentSettings,approvedAssets:stored.map(x=>({fingerprint:x.fingerprint,assetId:x.asset_id,approved:x.approved}))};
    let plan=planAssets(draft,options);
    // Avoid reading historical JSON in the common fully matched case. Older
    // approved bindings may have included the literal pose timestamp in their
    // fingerprint; only exact historical recipes are eligible for reuse.
    const currentKeys=new Set(plan.assets.map(a=>a.fingerprint));
    if(plan.assets.some(a=>a.fullFrame&&!a.assetId)&&stored.some(row=>row.approved&&!currentKeys.has(row.fingerprint))){
      const seen=new Map(),snapshots=all('SELECT draft FROM creative_history WHERE project_id=? AND approved IS NOT NULL ORDER BY version DESC LIMIT 30',id).flatMap(row=>{
        try{return [readVersion(store,id,row.draft,seen)];}catch{return [];}
      });
      const historicalPoses=historicalPoseVariants(snapshots),historicalPositions=historicalStatePositions(snapshots);
      if(historicalPoses.size||historicalPositions.size)plan=planAssets(draft,{...options,historicalPoses,historicalPositions});
    }
    const candidates=all(`SELECT r.id,r.meta,r.scene_id,a.mime FROM imagegen_results r JOIN assets a ON a.id=r.id
      WHERE r.project_id=? AND r.state!='discarded' AND json_extract(r.meta,'$.sequenceKey') IS NOT NULL AND json_extract(r.meta,'$.matteOf') IS NULL ORDER BY r.rowid DESC`,id);
    const bindings=new Map(stored.map(x=>[x.fingerprint,x]));
    const byKey=new Map(),candidateCounts=new Map(),lineage=new Map();
    for(const c of candidates){
      const meta=JSON.parse(c.meta);
      const row={id:c.id,mime:c.mime,sceneId:c.scene_id,seconds:meta.seconds,alpha:meta.alpha,model:meta.model,meta};
      lineage.set(c.id,{key:meta.sequenceKey,source:meta.source?.asset??null,reference:meta.reference??null});
      const group=byKey.get(meta.sequenceKey)??[];
      const rank=candidateCounts.get(meta.sequenceKey)??0;candidateCounts.set(meta.sequenceKey,rank+1);
      if(rank<8||bindings.get(meta.sequenceKey)?.original_id===c.id||c.id===candidateId)group.push(row);
      byKey.set(meta.sequenceKey,group);
    }
    // A known replaced or revoked source makes descendants obsolete. Unbound
    // provisional sources remain supported for legacy layered sequences.
    const staleSources=new Set(),children=new Map(),currentPlanKeys=new Set(plan.assets.map(a=>a.fingerprint)),checkedReferences=new Map();
    const actualReferenceCurrent=ref=>{if(!ref?.libraryId)return true;const key=ref.libraryId+':'+ref.asset;if(!checkedReferences.has(key)){const entry=get('SELECT asset_id,approved FROM library_entries WHERE id=?',ref.libraryId);checkedReferences.set(key,!!entry?.approved&&entry.asset_id===ref.asset&&!imagegen.requirements?.staleLibrary(id,ref.libraryId));}return checkedReferences.get(key);};
    for(const [candidate,info] of lineage){
      if(!actualReferenceCurrent(info.reference)||!actualReferenceCurrent(info.reference?.styleReference))staleSources.add(candidate);
      if(!info.source)continue;
      const source=lineage.get(info.source),bound=source&&bindings.get(source.key);
      // Editing a version of the SAME frame is not a dependency on another
      // frame's active binding; still propagate any stale ancestors across this edge.
      if(source?.key!==info.key&&source&&(!currentPlanKeys.has(source.key)||bound&&(!bound.approved||bound.original_id!==info.source)))staleSources.add(candidate);
      const list=children.get(info.source)??[];list.push(candidate);children.set(info.source,list);
    }
    const queue=[...staleSources];
    for(let i=0;i<queue.length;i++)for(const child of children.get(queue[i])??[])if(!staleSources.has(child)){staleSources.add(child);queue.push(child);}
    for(const group of byKey.values())for(const candidate of group)candidate.sourceOutdated=staleSources.has(candidate.id);
    for(const asset of plan.assets){
      const bound=bindings.get(asset.fingerprint);
      if(bound&&(asset.referenceOutdated||staleSources.has(bound.original_id)))bindings.set(asset.fingerprint,{...bound,approved:null});
      if(!bindings.get(asset.fingerprint)?.approved)asset.assetId=null;
    }
    const links=new Map(all("SELECT plan_id,scene_id FROM creative_scene_keys WHERE project_id=? AND present=1",id).map(x=>[x.plan_id,x.scene_id]));
    const shots=draft.scenes.flatMap(s=>s.production.shots.map(q=>({id:q.id,sceneId:s.production.id,localSceneId:links.get(s.production.id)??null,sceneTitle:s.title,title:q.title,seconds:q.seconds,sequences:q.sequences??[],motionIntents:q.motionIntents??[],...(q.stage?{stage:q.stage,characterIds:q.characterIds??[],stageEdited:!!q.stageEdited,...(q.insertReview?{insertReview:q.insertReview}:{})}:{}),
      cast:[...draft.characters.filter(c=>q.characterIds?.includes(c.identity?.id)).map(c=>({kind:'character',name:c.name})),...(draft.props??[]).filter(o=>q.objectIds?.includes(o.id)).map(o=>({kind:'object',name:o.name})),...(s.environment?[{kind:'background',name:s.environment}]:[])]})));
    const versions=all('SELECT * FROM sequence_frame_versions WHERE project_id=? ORDER BY rowid DESC',id);
    const byVersion=new Map(versions.map(v=>[v.fingerprint+':'+v.original_id,{...v,geometry:JSON.parse(v.geometry)}]));
    const allAdjustments=new Map(all('SELECT * FROM sequence_motion_adjustments WHERE project_id=?',id).map(a=>[a.sequence_id+':'+a.fingerprint,a]));
    const savedTiming=new Map(all('SELECT * FROM sequence_timing_overrides WHERE project_id=?',id).map(a=>[a.sequence_id+':'+a.fingerprint,a]));
    const adjustments=new Map(shots.flatMap(q=>q.sequences.flatMap(seq=>{
      const a=allAdjustments.get(seq.id+':'+hash(seq));
      const t=savedTiming.get(seq.id+':'+hash(seq));
      return a||t?[[seq.id,{speed:a?.speed??1,intensity:a?.intensity??1,...(a?.camera?{camera:JSON.parse(a.camera)}:{}),...(t?{start:t.start,end:t.end}:{})}]]:[];
    })));
    const layerKeys=q=>new Map(q.sequences.map(seq=>[seq.id,seq]));
    const savedAttachments=new Map(savedAttachmentRows.map(a=>[a.sequence_id,a]));
    const attachments=new Map(shots.flatMap(q=>{
      const keys=layerKeys(q);
      return q.sequences.flatMap(seq=>{
        const prior=savedAttachments.get(seq.id);
        if(!prior)return [];
        const attachment=JSON.parse(prior.settings);
        const parent=keys.get(attachment.parent);
        return parent&&prior.fingerprint===hash([seq,parent])?[[seq.id,attachment]]:[];
      });
    }));
    const reviewRecords=new Map(all('SELECT fingerprint,candidate_id,basis,review FROM sequence_visual_reviews WHERE project_id=?',id).map(r=>[r.fingerprint+':'+r.candidate_id+':'+r.basis,r.review]));
    const visualRejected=new Map(),visualAccepted=new Set(),visualReviewed=new Set();
    for(const frame of plan.assets){const bound=bindings.get(frame.fingerprint);if(!bound?.approved||!frame.fullFrame)continue;
      const currentReview=candidateVisualReview(id,frame,bound.original_id,reviewRecords),assessment=currentReview.visualReview;
      if(assessment?.status==='accepted'&&currentReview.applicableReview)visualAccepted.add(frame.fingerprint);
      if(currentReview.applicableReview&&(assessment?.status==='accepted'||assessment?.override))visualReviewed.add(frame.fingerprint);
      if(assessment?.status==='needs-correction'&&!assessment.override)visualRejected.set(frame.fingerprint,assessment);
    }
    const loaded={candidateCounts,project,draft,recovered,plan,shots:withNarrationWords(id,shots),byKey,bindings,budget,byVersion,config,adjustments,attachments,fps,staleSources,visualRejected,visualAccepted,visualReviewed};
    const saved=all('SELECT * FROM sequence_landmarks WHERE project_id=?',id);
    loaded.landmarks=new Map(saved.map(row=>{
      const frames=currentFrames(loaded,row.sequence_id);
      const current=frames&&frameSignature(frames)===row.version;
      return [row.sequence_id,{frames:current?JSON.parse(row.result):null,autoMouth:!!row.auto_mouth}];
    }));
    return loaded;
  }
  function libraryRevisionMap(draft){
    const ids=[...new Set([...(draft.artDirection?.referenceIds??[]),...[...(draft.characters??[]),...(draft.environments??[]),...(draft.props??[])].flatMap(x=>(x.identity??x).referenceIds??[])])];
    const values=new Map();for(const id of ids){const row=get('SELECT l.asset_id,l.approved,a.mime FROM library_entries l JOIN assets a ON a.id=l.asset_id WHERE l.id=?',id);values.set(id,row?.approved?'approved:'+row.asset_id:'stale:missing');}return values;
  }
  function currentFrames(loaded,sequenceId){
    const keys=loaded.plan.sequences.find(s=>s.sequenceId===sequenceId)?.assets;
    if(!keys?.length)return null;
    const frames=keys.map(key=>{
      const b=loaded.bindings.get(key);
      return b?.approved?loaded.byVersion.get(key+':'+b.original_id):null;
    });
    return frames.every(Boolean)?frames:null;
  }
  const frameSignature=frames=>hash(frames.map(f=>[f.asset_id,f.geometry,f.digest]));
  /** Active current full-shot media covers every state, including the opening, without approving saved images. */
  function coveredByClip(id,loaded,row){
    if(!row.uses?.length)return false;
    if(row.uses.every(use=>{const source=activeVideoRow(id,use.shotId);return source&&clipCurrent(id,source.fingerprint,'shot',source.start_seconds,source.end_seconds,loaded);}))return true;
    if(openingSequences(loaded.plan).some(seq=>seq.assets[0]===row.fingerprint))return false;
    // Phase 9: a keyframe between two approved interval clips is covered too.
    const shotId=row.uses[0].shotId,rows=intervalRows(id,shotId).filter(r=>clipCurrent(id,r.fingerprint,intervalIsOpening(loaded,r.fingerprint)?'opening':'keyframe',r.start_seconds,r.end_seconds,loaded));
    const seq=openingSequences(loaded.plan).find(s=>s.assets.includes(row.fingerprint));
    if(!rows.length||!seq)return false;
    const active=seq.assets.map(f=>rows.some(r=>r.fingerprint===f));
    return keyframeCovered(active,seq.assets.indexOf(row.fingerprint));
  }
  // Reconcile missing plan-derived rows locally before computing any reference
  // gate or image fingerprint. The additive pass never edits or removes a saved reference.
  function loadWithReferences(id,options={}){
    const loaded=load(id,options);
    const reconciled=imagegen.requirements?.sync(id,{addOnly:true,notify:false});
    return reconciled?.added?load(id,options):loaded;
  }
  // Read-only Creative Studio estimate: reuse the authoritative planner before plan approval.
  // No reference sync, candidate activation, job or generation; execution still uses approval-gated load().
  function planningBudget(id,{shotId,sceneId}={}){
    const loaded=load(id,{planningPreview:true}),{plan}=loaded;
    if(shotId&&!loaded.shots.some(s=>s.id===shotId)||sceneId&&!loaded.shots.some(s=>s.sceneId===sceneId))throw err(400,'Choose a saved scene or shot for the artwork estimate.');
    const scoped=plan.assets.filter(row=>(!shotId||row.uses.some(u=>u.shotId===shotId))&&(!sceneId||row.uses.some(u=>u.sceneId===sceneId)));
    const missing=scoped.filter(row=>lifecycle(loaded,row).needsGeneration&&!coveredByClip(id,loaded,row)).length;
    const references=imagegen.requirements?.list().filter(row=>row.project_id===id)??[];
    const budgetCheck=generationBudget(loaded,scoped.filter(row=>lifecycle(loaded,row).needsGeneration).length),finding=motionBudgetFinding(budgetCheck);
    return {budgetCheck,motionFindings:finding?[finding]:[],assets:scoped.map(row=>({fingerprint:row.fingerprint})),
      referenceReadiness:requiredReferences(id,loaded,scoped,references,imagegen.referenceResults(id),false,true),
      budget:Number.isFinite(loaded.budget)?loaded.budget:null,
      summary:{missing,reusable:scoped.filter(row=>!!row.assetId).length}};
  }
  function inspect(id,{fps}={}){
    fps??=outputRate(id);
    if(![24,30].includes(fps))throw err(400,'Choose an output frame rate of 24 or 30 fps.');
    const loaded=loadWithReferences(id,{fps});
    const {plan,shots,byKey,bindings,budget,byVersion,adjustments,attachments,landmarks}=loaded;
    const characters=shots.flatMap(q=>q.sequences.filter(s=>s.kind==='character'));
    const landmarkReport=Object.fromEntries(characters.flatMap(s=>{
      const row=landmarks.get(s.id);
      if(!row)return [];
      const peers=characters.filter(x=>x.id!==s.id&&x.subjectId===s.subjectId).map(x=>landmarks.get(x.id)?.frames).filter(Boolean);
      return [[s.id,{autoMouth:row.autoMouth,stale:!row.frames,...(row.frames?describeConsistency(row.frames,peers):{})}]];
    }));
    const language=loaded.config.language,engine=localLanguageRoute(language)?.engine??null;
    const audio=audioRows(id,loaded,{}).map(row=>{
      const {seq,shot,saved,voice,voiceFrom,key,waiting,overlong,delivery}=row;
      return {
        id:seq.id,title:seq.name,shotId:shot.id,hasAudio:!!saved,kind:seq.kind,voice,voiceFrom,...baseFacts(id,row.identity,loaded),language,engine:isEdgeVoice(voice)?englishVoiceEngine(voice):cloneVersionOf(voice)?voices?.describe(cloneVersionOf(voice))?.engine??null:language==='English'?englishVoiceEngine(voice):engine,
        delivery,assetId:saved?.asset_id??null,duration:saved?.duration??null,overlong,fit:fitOf(saved),...narrationFacts(id,loaded,row),source:saved?(JSON.parse(saved.metadata).source??null):null,...voiceFacts(voice,saved),mix:cueMix(id,seq,key,saved),versions:audioHistory(id,row),
        pending:waiting?{assetId:waiting.asset_id,duration:waiting.duration,created:waiting.created,source:JSON.parse(waiting.metadata).source??'saved audio',trimmed:trimmedTake(waiting),
          overlong:['narration','dialogue'].includes(seq.kind)&&waiting.duration>row.slot+1/24,slot:row.slot,voiceName:takeVoiceName(waiting)}:null,
      };
    });
    const approvals=approvalStatus(id,fps);
    const missingRows=plan.assets.filter(x=>lifecycle(loaded,x).needsGeneration&&!coveredByClip(id,loaded,x));
    const missing=missingRows.length;
    const references=imagegen.requirements?.list().filter(r=>r.project_id===id)??[];
    const referenceCandidates=imagegen.referenceResults(id);
    const opening=openingGate(loaded,missingRows);
    const openingWaiting=openingGate(loaded,plan.assets).waiting;
    const openings=[...new Set(openingSequences(plan).map(seq=>seq.assets[0]))].map(fingerprint=>({fingerprint,approved:openingApproved(loaded,fingerprint)}));
    const referenceNeeds=requiredReferences(id,loaded,opening.ready,references,referenceCandidates,false,false,true);
    const referenceReadiness=requiredReferences(id,loaded,plan.assets,references,referenceCandidates,false,true);
    const missingReferences=referenceReadiness.filter(r=>needsGeneration(r.stage));
    const visualReviews=new Map(all('SELECT fingerprint,candidate_id,basis,review FROM sequence_visual_reviews WHERE project_id=?',id).map(r=>[r.fingerprint+':'+r.candidate_id+':'+r.basis,r.review]));
    const prepRows=all('SELECT job_id,fingerprint,candidate_id,state,detail FROM sequence_job_items WHERE project_id=? ORDER BY updated DESC LIMIT 120',id);
    const prepJob=prepRows[0]?.job_id;
    const preparationResults=prepJob?{jobId:prepJob,items:prepRows.filter(x=>x.job_id===prepJob).map(x=>({fingerprint:x.fingerprint,candidateId:x.candidate_id,state:x.state,detail:x.detail}))}:null;
    const failedPreparation=preparationResults?{jobId:prepJob,items:preparationResults.items.filter(x=>x.state==='failed')}:null;
    const artworkRows=plan.assets.map(x=>{
      const candidates=artworkCandidates(loaded,x).map(c=>({...c,...candidateVisualReview(id,x,c.id,visualReviews)}));
      return {...x,covered:coveredByClip(id,loaded,x),candidateCount:loaded.candidateCounts.get(x.fingerprint)??0,candidates,binding:bindings.get(x.fingerprint)??null,lifecycle:lifecycle(loaded,x,candidates,(failedPreparation?.items.some(p=>p.fingerprint===x.fingerprint)?'failed':null))};
    });
    const currentSlots=plan.assets.length-missing;
    // Count recorded consumption, not estimates. Include discarded originals
    // because their compute was spent; exclude derived matte copies/imports.
    const imageUsage=get(`SELECT COUNT(*) AS samples,COALESCE(SUM(json_extract(meta,'$.seconds')),0) AS seconds FROM imagegen_results
      WHERE project_id=? AND json_extract(meta,'$.matteOf') IS NULL AND json_extract(meta,'$.model')!='local-import'
      AND json_type(meta,'$.seconds') IN ('integer','real') AND json_extract(meta,'$.seconds')>0`,id);
    const aiUsage=all(`SELECT process,state,json_extract(result_meta,'$.usage.input') AS input,json_extract(result_meta,'$.usage.output') AS output,json_extract(result_meta,'$.usage.reasoning') AS reasoning
      FROM creative_jobs WHERE project_id=? AND result_meta IS NOT NULL`,id);
    const totals={};
    for(const job of aiUsage){
      const row=totals[job.process]??={jobs:0,input:0,output:0,reasoning:0,inputSamples:0,outputSamples:0,reasoningSamples:0};
      row.jobs++;
      for(const key of ['input','output','reasoning'])if(Number.isFinite(job[key])&&job[key]>=0){row[key]+=job[key];row[key+'Samples']++;}
    }
    const generatedStates=new Map();
    for(const result of all(`SELECT id,meta FROM imagegen_results WHERE project_id=? AND json_extract(meta,'$.sequenceKey') IS NOT NULL AND json_extract(meta,'$.matteOf') IS NULL AND json_extract(meta,'$.model')!='local-import'`,id)){
      const meta=JSON.parse(result.meta);const key=meta.sequenceKey;
      if(!generatedStates.has(key))generatedStates.set(key,new Set());generatedStates.get(key).add(result.id);
    }
    const acceptedGeneratedStates=plan.assets.filter(frame=>loaded.visualAccepted.has(frame.fingerprint)&&generatedStates.get(frame.fingerprint)?.has(bindings.get(frame.fingerprint)?.original_id));
    const candidatesForAccepted=acceptedGeneratedStates.reduce((n,frame)=>n+generatedStates.get(frame.fingerprint).size,0);
    const resourceUsage={imageSamples:imageUsage.samples,imageSeconds:imageUsage.seconds,aiByProcess:totals,acceptedGeneratedStates:acceptedGeneratedStates.length,candidatesForAccepted,generatedCandidatesPerAcceptedState:acceptedGeneratedStates.length?candidatesForAccepted/acceptedGeneratedStates.length:null};
    const preflight={policy:loaded.config.generation?.productionMode??'fast',capabilities:'unverified',resourceUsage,summary:{planned:plan.assets.length,currentSlots,missing,readyMissing:opening.ready.length,deferred:new Set(opening.waiting.map(item=>item.fingerprint)).size,referenceBlockers:referenceNeeds.length,budgetRemaining:Number.isFinite(budget)?Math.max(0,budget-currentSlots):null},findings:artworkRows.filter(a=>!a.covered).flatMap(a=>[
      ...(a.compiler?.conflicts??[]).map(f=>({...f,fingerprint:a.fingerprint})),
      ...(missingRows.some(m=>m.fingerprint===a.fingerprint)&&a.referenceOutdated?[{fingerprint:a.fingerprint,severity:'blocking',code:'stale-reference',detail:'A relevant approved reference is outdated; review the dependency before replacing artwork.'}]:[]),
      ...(a.compiler?.requiredOmissions?.length?[{fingerprint:a.fingerprint,severity:'blocking',code:'prompt-budget',detail:'Essential prompt fields omitted: '+a.compiler.requiredOmissions.join(', ')}]:[]),
      
      ...(loaded.visualRejected.has(a.fingerprint)?[{fingerprint:a.fingerprint,severity:'blocking',code:'visual-rejected',detail:'Active artwork needs visual correction.'}]:[]),
      ...(a.fullFrame&&bindings.get(a.fingerprint)?.approved&&!loaded.visualReviewed.has(a.fingerprint)?[{fingerprint:a.fingerprint,severity:loaded.config.generation?.productionMode==='guided'?'blocking':'warning',code:'visual-unreviewed',detail:'Active artwork has no current visual assessment.'}]:[])
    ])};
    const continuityReviews=new Set(all('SELECT fingerprint FROM sequence_continuity_reviews WHERE project_id=?',id).map(row=>row.fingerprint));
    const artworkCounts={missing:0,pendingReview:0,approved:0,outdated:0,covered:0,inactiveHistorical:0};
    for(const row of artworkRows){
      if(row.covered){artworkCounts.covered++;if(row.candidateCount>0)artworkCounts.inactiveHistorical++;continue;}
      if(row.lifecycle.approved)artworkCounts.approved++;
      else if(row.lifecycle.outdated)artworkCounts.outdated++;
      else if(row.lifecycle.needsGeneration)artworkCounts.missing++;
      else artworkCounts.pendingReview++;
    }
    const clipRows=[...all('SELECT shot_id AS shotId,candidate_id AS candidateId,fingerprint,start_seconds AS s,end_seconds AS e FROM shot_video_sources WHERE project_id=?',id).map(r=>({...r,kind:'full-shot',coverage:'shot'})),
      ...all('SELECT shot_id AS shotId,candidate_id AS candidateId,fingerprint,start_seconds AS s,end_seconds AS e FROM shot_interval_sources WHERE project_id=?',id).map(r=>({...r,kind:'interval',coverage:intervalIsOpening(loaded,r.fingerprint)?'opening':'keyframe'}))];
    const staleClips=clipRows.filter(r=>!clipCurrent(id,r.fingerprint,r.coverage,r.s,r.e)).map(r=>({candidateId:r.candidateId,shotId:r.shotId,kind:r.kind}));
    const visualEffects=motionEffects.rows(id);
    const compiledFingerprints=new Map(approvals.shots.map(q=>[q.id,q.fingerprint]));
    const shotsWithEffects=shots.map(q=>({...q,renderDependencies:compiledFingerprints.get(q.id)??null,visualEffects:visualEffects.filter(effect=>effect.shotId===q.id)}));
    const masterMusic=get('SELECT id,duration,gain,loop,duck,fade_in,fade_out,trim_start,trim_end FROM project_music WHERE project_id=? ORDER BY created LIMIT 1',id)??null;
    return {...plan,masterMusic,videoCharacterSignature:videoCharacters.signature(id),format:loaded.project.format,townRevision:townOf(loaded)?.revision,compositionEdits:compositionRow(id)?.edits??null,placements:placements.list(id,planShots(loaded)),intro:placements.intro(id),usualIntro:placements.usual(),levels:levelsOf(id),stickSounds:stickSoundSheet(id,loaded.draft),...inTown(loaded,stickSheet(loaded.draft)),...(loaded.draft.stagedPlanning?.storyPlan?{storyPlan:loaded.draft.stagedPlanning.storyPlan}:{}),...voiceAdvice(id,loaded,audioRows(id,loaded,{})),audioPlan:audioPlan(id,loaded),syncReport:syncReport(id,loaded),sources:sources?sources.list(id):[],captions:{enabled:loaded.config.captions!==false,styles:captionStyles(id),cues:captionRows(id,loaded)},preflight,artworkCounts,staleClips,openingFrameApproval:{enabled:openings.length>0,openings,waiting:openingWaiting,readyMissing:opening.ready.length},nativeCutout:process.platform==='darwin',selectedFps:fps,world3d:loaded.config.world3d??null,...townSheet(loaded),renderingStyle:migrateVisualConfig(loaded.config,loaded.draft.artDirection?.fields).renderingStyle,preparationResults,failedPreparation,artisticDirection:[migrateVisualConfig(loaded.config,loaded.draft.artDirection?.fields).visualTheme,...Object.entries(loaded.draft.artDirection?.fields??{}).filter(([label,value])=>label!=='Art style'&&typeof value==='string'&&value.trim()).map(([label,value])=>label+': '+value.trim().replace(/[.;]+$/,''))].filter(Boolean).join('; '),referenceReadiness,missingReferences,voiceUpgrades:voiceUpgrades(id),voiceOptions:[...(cloneLanguages[language]?(voices?.offered?.(cloneLanguages[language])??[]).map(v=>({id:'clone:'+v.id,label:v.name,profileId:v.profileId,quality:'clone',engine:v.engine,modelId:v.modelId,...(language==='English'?{}:{experimental:true})})):[]),...voiceOptions().filter(v=>v.engine==='edge'?edgeFits(v.id,language):language==='English')],recoveredShots:loaded.recovered,referenceCandidates,references:references.map(r=>r.chosen_asset_id?{...r,chosenMime:get('SELECT mime FROM assets WHERE id=?',r.chosen_asset_id)?.mime??null}:r),referenceNeeds,summary:{...plan.summary,missing},shots:shotsWithEffects,audio,approvals,sceneVersions:sceneVersionSummaries(id,loaded,approvals),landmarks:landmarkReport,attachments:Object.fromEntries(attachments),adjustments:Object.fromEntries(adjustments),budget:Number.isFinite(budget)?budget:null,assets:artworkRows.map(row=>({...row,continuityReview:continuityReviews.has(row.fingerprint)}))};
  }
  /** A room the town already has is never drawn, so it is not something the story is missing. */
  function inTown(loaded,sheet){
    const town=townOf(loaded);if(!town)return sheet;
    const covered=coveredByTown(loaded.draft,loaded.config,town.places);
    return {...sheet,stickThings:sheet.stickThings.filter(t=>!covered.has(t.id))};
  }
  /** The project's rendering style. A plan without its own copy used to fall back to 'Illustrated' for every prompt. */
  const renderingStyleOf=loaded=>migrateVisualConfig(loaded.config,loaded.draft.artDirection?.fields).renderingStyle;
  /** The story's town with its places, or null for a story that has none. */
  const townOf=loaded=>{
    if(Object.hasOwn(loaded,'resolvedTown'))return loaded.resolvedTown;
    const id=loaded.config.town,projectTown=id==='built-in-isidro'?loaded.draft.projectTown:null,world=projectTown||(id&&worldById(store,id));
    if(!world)return loaded.resolvedTown=null;
    const custom=!!projectTown||!builtInWorlds.some(b=>b.id===id),designs=worldDesigns(store,world),places=placesIn(world),households=loaded.draft.households??[];
    const automatic=Object.fromEntries(loaded.draft.scenes.flatMap(s=>{const h=households.find(h=>h.name===s.home?.family),key=h?.houseId&&h.houseId+'-'+s.home.room;return key&&places.some(p=>p.key===key)?[[s.production?.id,key]]:[];}));
    return loaded.resolvedTown={id,name:world.name,places,households,spots:{...automatic,...loaded.config.townSpots},revision:hash([world,designs]),designs,...(custom?{world}:{})};
  };
  /** For the page: where each scene is played, chosen or taken from its setting. */
  const townSheet=loaded=>{
    const town=townOf(loaded);if(!town)return {town:loaded.config.town??'',...(loaded.config.town?{townProblem:'The story’s saved town is missing. Choose another world before previewing or exporting.'}:{}),townScenes:[],townPlaces:[]};
    const world=town.world??builtInWorlds.find(w=>w.id===town.id)?.world;
    const scenes=loaded.draft.scenes,sceneOf=new Map(scenes.flatMap(s=>(s.production?.shots??[]).map(q=>[q.id,s]))),
      shots=scenes.flatMap(s=>s.production?.shots??[]);
    const entries=shots.map((q,i)=>({id:q.id,seconds:q.seconds,stage:q.stage,world,spot:townShot(shots,i,sceneOf,town)?.at}));
    const placements=addMovementContinuity(entries,placeWorldStages(entries,placementModels(loaded.draft.stickDesigns?.models??[],loaded.draft.props??[])));
    const townAnchors=Object.fromEntries(entries.filter(e=>e.spot).map(e=>[e.spot.key,anchorsAt(world,e.spot)]));
    const townSmartTargets=Object.fromEntries(entries.filter(e=>e.spot).map(e=>[e.spot.key,
      smartObjects(world,e.spot,placements.get(e.id)?.furniture?.initial).map(({id,label,actions})=>({id,label,actions}))]));
    const townPlacementWarnings=Object.fromEntries(entries.filter(e=>e.spot&&e.stage).map(e=>{
      const placement=placements.get(e.id),here={at:e.spot,placement},layout=layout3d(e.stage),
        plan=interactionRoutes(world,here,e.stage,layout,townStand),
        nav=worldRoutes(world,here,e.stage,layout,townStand);
      return [e.id,[...(placement?.warnings??[]),...plan.warnings,...nav.warnings,...worldMotionWarnings(world,here,e.stage,layout,townStand,nav,plan),...sceneCollisionWarnings(world,here,e.stage,layout,townStand,nav,plan,loaded.draft.stickDesigns?.models??[],e.seconds)]];
    }).filter(([,warnings])=>warnings.length));
    const townTargets=navigationTargets(world,town.places).map(({id,label,kind})=>({id,label,kind}));
    const navigationWarnings=Object.fromEntries(entries.filter(e=>e.spot&&e.stage).map(e=>{
      const here={at:e.spot,places:town.places,placement:placements.get(e.id)},layout=layout3d(e.stage),
        nav=worldRoutes(world,here,e.stage,layout,townStand),
        movement=e.stage.worldCamera?interactionRoutes(world,here,e.stage,layout,townStand):{};
      return [e.id,[...nav.warnings,...worldCameraWarnings(world,here,e.stage,layout,townStand,nav,movement,e.seconds)]];
    }));
    return {town:town.id,townTargets,townSmartTargets,townFurniture:furnitureIn(world).map(({id,label,houseId,room})=>({id,label,houseId,room})),navigationWarnings,townAnchors,townPlacementWarnings,townObjectNames:Object.fromEntries((loaded.draft.props??[]).map(p=>[p.id,p.name])),townPlaces:town.places.map(p=>({key:p.key,label:p.label})),townScenes:loaded.draft.scenes.filter(s=>s.production).map((s,i)=>({id:s.production.id,title:s.title||'Scene '+(i+1),environment:s.environment??'',auto:homeSpot(s,town.households,town.places)??spotFor(s.environment,town.places),chosen:loaded.config.townSpots?.[s.production.id]??''}))};
  };
  const alphaVersions=r=>new Map([...r.bindings].flatMap(([key,v])=>{
    const version=r.byVersion.get(key+':'+v.original_id);
    return version&&v.approved?[[key,{assetId:v.asset_id,...version}]]:[];
  }));
  function compile(id,scope={},loaded=load(id),fps=loaded.fps??30,{allowMissingAudio=false}={}){
    const attachments=new Map(loaded.attachments);
    const selected=loaded.shots.filter(q=>(!scope.shotId||q.id===scope.shotId)&&(!scope.sceneId||q.sceneId===scope.sceneId));
    for(const q of selected)for(const s of q.sequences){
      const attachment=attachments.get(s.id);
      if(!attachment?.track)continue;
      const frames=loaded.landmarks.get(attachment.parent)?.frames;
      const poses=frames&&trackPoints(frames,attachment.track);
      if(!poses?.some(Boolean))throw err(409,'Reanalyze the approved parent frames for '+s.name+' or switch to manual anchors.');
      attachments.set(s.id,{...attachment,poses});
    }
    const clipShotIds=new Set(all('SELECT shot_id,fingerprint,start_seconds,end_seconds FROM shot_video_sources WHERE project_id=?',id)
      .filter(row=>clipCurrent(id,row.fingerprint,'shot',row.start_seconds,row.end_seconds)).map(row=>row.shot_id));
    // Shots planned as pictures cannot be drawn; their files and records are left alone.
    if(loaded.draft.scenes.some(s=>(s.production?.shots??[]).some(q=>!q.stage&&(!scope.shotId||q.id===scope.shotId)&&(!scope.sceneId||s.production.id===scope.sceneId))))throw new CreativeError(409,regenerate);
    if(loaded.config.town&&!townOf(loaded))throw err(409,'The project’s world is missing. Choose another world in Scene Production.');
    const shots=compileShots(loaded.draft,loaded.plan,alphaVersions(loaded),{...scope,allowAudio:true,adjustments:loaded.adjustments,attachments,fps,clipShotIds,visualEffects:motionEffects.rows(id),style:migrateVisualConfig(loaded.config,loaded.draft.artDirection?.fields).renderingStyle,world3d:loaded.config.world3d??null,town:townOf(loaded),
      // How each person looks is the same for every shot of one loaded plan.
      castNotes:loaded.castNotes??={},roomOf:saved=>{const rooms=loaded.rooms??=new Map();if(!rooms.has(saved))rooms.set(saved,sisterRoom(store,saved));return rooms.get(saved);}});
    const audio=audioRows(id,loaded,scope);
    const styles=captionStyles(id),kindLevels=levelsOf(id),sounds=stickChoices(id);
    const built=shots.map(shot=>{
      const rows=audio.filter(a=>a.shot.id===shot.id);
      const settings=new Map();
      // Only scoped visual preview opts in; approval, composition and export retain strict audio readiness.
      const raw=rows.filter(({saved,overlong})=>!allowMissingAudio||!!saved&&!overlong).map(({seq,saved,key,overlong})=>{
        if(!saved)throw err(409,'Prepare timed audio for '+seq.name+' before preview or approval.');
        if(overlong)throw err(409,'The recording for '+seq.name+' is longer than its speaking time. Shorten the line, extend the sequence or choose another recording.');
        const {phones,visemes,captions,words}=JSON.parse(saved.metadata),mix=cueMix(id,seq,key,saved);
        settings.set(seq.id,{...mix,sourceEnd:mix.trimEnd??saved.duration});
        return {id:seq.id,kind:seq.kind,subjectId:seq.subjectId,src:saved.asset_id,start:seq.start,duration:(mix.trimEnd??saved.duration)-mix.trimStart,phones,visemes,captions:captionEdit(id,seq,key,saved)?.cues??captions,engineWords:words};
      });
      const levels=[...captionsOfStyle(renderingStyleOf(loaded)),...captionLevels(styles,shot)],look=levels.length?resolveCaptionLook(levels):null;
      const cues=loaded.config.captions===false||look?.enabled===false?[]:raw.flatMap(a=>
        attachEngineWords(a.captions??[],a.engineWords,0).flatMap(c=>{
          const cue=trimCue(c,settings.get(a.id).trimStart,a.duration,a.start);
          return cue?[cue]:[];
        }));
      const tracked={...shot,layers:shot.layers.map(l=>{
        const result=loaded.landmarks.get(l.id);
        if(l.kind!=='character'||!result?.autoMouth)return l;
        if(!result.frames)throw err(409,'Reanalyze the approved character frames or disable automatic mouth artwork for '+shot.title+'.');
        const existing=shot.layers.filter(x=>x.kind==='mouth'&&x.subjectId===l.subjectId);
        return {...l,autoMouthFrames:result.frames.map(r=>r.face),autoMouthExcluded:existing.map(x=>[x.start,x.end])};
      })};
      // Mouths follow the recordings themselves, so they move whether or not captions are shown.
      const heard=a=>{
        try{return loudness(join(media,a.src),{trimStart:settings.get(a.id).trimStart,duration:a.duration});}
        catch{if(allowMissingAudio)return [];throw err(409,'The recording for '+rows.find(r=>r.seq.id===a.id).seq.name+' could not be read. Record this line again.');}
      };
      // Storybook people, and those of Cinematic Cartoon 3D, shape their mouths after the words; the other styles only open and close them.
      const shaped=isBook(renderingStyleOf(loaded)),spokenWords=a=>{
        const from=a.start-settings.get(a.id).trimStart,words=a.engineWords?.length?a.engineWords.map(w=>({text:w.word,start:w.start,end:w.end})):(a.captions??[]).flatMap(c=>cueWords(c).words);
        return shaped&&words.length?{words:words.map(w=>({text:w.text,start:from+w.start,end:from+w.end}))}:{};
      };
      const speech=shot.stick&&raw.filter(a=>a.subjectId).map(a=>({speakerId:a.subjectId,start:a.start,duration:a.duration,envelope:heard(a),...spokenWords(a)}));
      // A line still without its recording is spoken for its planned time, so a preview never looks mute.
      if(speech&&allowMissingAudio)speech.push(...rows.filter(({seq,saved,overlong})=>seq.subjectId&&(!saved||overlong)).map(({seq})=>({speakerId:seq.subjectId,start:seq.start,duration:seq.end-seq.start,...(shaped&&seq.description?{words:cueWords({start:seq.start,end:seq.end,text:seq.description}).words}:{})})));
      const here=loaded.shots.findIndex(q=>q.id===shot.id),before=loaded.shots.slice(0,here).filter(q=>q.sceneId===loaded.shots[here]?.sceneId).reduce((n,q)=>n+q.seconds,0);
      const effects=shot.stick?soundTracks(soundEvents(shot.stick.stage,shot.stick.designs,shot.seconds,renderingStyleOf(loaded)),sounds,kindLevels.sound,shot.id,before):[];
      const mixed={...bindMouth(tracked,raw),...(shot.stick?{stick:{...shot.stick,speech}}:{}),audio:mixTracks(raw).map(({phones:_p,visemes:_v,captions:_c,engineWords:_w,...x})=>{const mix=settings.get(x.id),level=kindLevels[x.kind]??1;return mix&&(mix.gain!==1||mix.trimStart!==0||mix.fadeIn||mix.fadeOut)?{...x,gain:x.gain*mix.gain*level,offset:x.offset+mix.trimStart,...(mix.fadeIn||mix.fadeOut?{fade:{start:mix.trimStart,end:mix.sourceEnd,fadeIn:mix.fadeIn,fadeOut:mix.fadeOut}}:{})}:level!==1?{...x,gain:x.gain*level}:x;}),cues,...(look?{captionLook:look}:{})};
      return effects.length?{...mixed,audio:[...mixed.audio,...effects]}:mixed;
    });
    // A shot with an activated full-shot video carries it; otherwise the shot is exactly as before.
    return built.map(q=>{
      const row=activeVideoRow(id,q.id);
      const video=row?activeSourceVideo(row):null;
      const videoStale=!!row&&!clipCurrent(id,row.fingerprint,'shot',row.start_seconds,row.end_seconds);
      const rows=row?[]:intervalRows(id,q.id);
      const staleRows=rows.filter(r=>!clipCurrent(id,r.fingerprint,intervalIsOpening(loaded,r.fingerprint)?'opening':'keyframe',r.start_seconds,r.end_seconds));
      const staleIds=new Set(staleRows.map(r=>r.candidate_id));
      const intervals=intervalsOf(id,q.id).filter(v=>!staleIds.has(v.candidateId));
      const staleSources=[...(videoStale?[{candidateId:row.candidate_id,kind:'full-shot'}]:[]),...staleRows.map(r=>({candidateId:r.candidate_id,kind:'interval'}))];
      return {...q,...(video&&!videoStale?{sourceVideo:video}:{}),...(intervals.length?{sourceIntervals:intervals}:{}),...(staleSources.length?{staleSources}:{})};
    });
  }
  const has=(id,{config}=creative.plan(id))=>wantsSequences(config.details?.fields);
  function adjustMotion(id,body){
    const {shots,adjustments,attachments}=load(id), shot=shots.find(q=>q.sequences.some(s=>s.id===body?.sequenceId)), seq=shot?.sequences.find(q=>q.id===body?.sequenceId);
    if(!seq||!['frames','procedural'].includes(seq.method))throw err(400,'Choose an animation or camera sequence.');
    if(lock.holder())throw err(409,'Wait for the active media job before changing motion.');
    const {speed,intensity}=body;
    let camera=adjustments.get(seq.id)?.camera??null;
    if(Object.hasOwn(body,'camera')){
      if(seq.kind!=='camera'||seq.method!=='procedural'){
        if(body.camera!==null)throw err(400,'Manual camera controls require a procedural camera sequence.');
      }else if(body.camera===null)camera=null;
      else{
        const c=body.camera,within=(v,min,max)=>typeof v==='number'&&Number.isFinite(v)&&v>=min&&v<=max;
        if(!c||typeof c!=='object'||Array.isArray(c)||!within(c.pan,-.18,.18)||!within(c.tilt,-.13,.13)||
          !within(c.zoom,-.16,.24)||!within(c.shake,0,.01)||!['smooth','linear','ease-in','ease-out','ease-in-out'].includes(c.easing))
          throw err(400,'Choose supported camera amounts and easing.');
        camera={pan:c.pan,tilt:c.tilt,zoom:c.zoom,shake:c.shake,easing:c.easing};
      }
    }
    if(typeof speed!=='number'||!Number.isFinite(speed)||speed<.5||speed>2||typeof intensity!=='number'||!Number.isFinite(intensity)||intensity<0||intensity>2)
      throw err(400,'Use speed 0.5–2 and intensity 0–2.');
    const {start=seq.start,end=seq.end}=body,timingChanged=start!==seq.start||end!==seq.end;
    if(typeof start!=='number'||!Number.isFinite(start)||typeof end!=='number'||!Number.isFinite(end)||start<0||end>shot.seconds||end<=start)
      throw err(400,'Timing must stay within the shot and have positive duration.');
    if(timingChanged){
      if(seq.kind==='background')throw err(400,'Keep the base background in place for the entire shot.');
      if(shot.sequences.some(x=>x.id!==seq.id&&x.track===seq.track&&
        start<(adjustments.get(x.id)?.end??x.end)&&end>(adjustments.get(x.id)?.start??x.start)))throw err(400,'Timing would overlap another clip on the same track.');
    }
    const parent=attachments.get(seq.id);
    const startOf=s=>adjustments.get(s.id)?.start??s.start,endOf=s=>adjustments.get(s.id)?.end??s.end;
    if(parent){
      const root=shot.sequences.find(s=>s.id===parent.parent);
      if(root&&(start<startOf(root)||end>endOf(root)))throw err(400,'Keep the attached layer within its parent timing.');
    }
    if(shot.sequences.some(s=>attachments.get(s.id)?.parent===seq.id&&(start>startOf(s)||end<endOf(s))))
      throw err(400,'Keep the parent active for the full length of its attached layers.');
    tx(()=>{
      if(!timingChanged)run('DELETE FROM sequence_timing_overrides WHERE project_id=? AND sequence_id=? AND fingerprint=?',id,seq.id,hash(seq));
      else run(`INSERT INTO sequence_timing_overrides VALUES (?,?,?,?,?) ON CONFLICT(project_id,sequence_id,fingerprint) DO UPDATE SET start=excluded.start,end=excluded.end`,id,seq.id,hash(seq),start,end);
      if(speed===1&&intensity===1&&!camera)run('DELETE FROM sequence_motion_adjustments WHERE project_id=? AND sequence_id=? AND fingerprint=?',id,seq.id,hash(seq));
      else run(`INSERT INTO sequence_motion_adjustments(project_id,sequence_id,fingerprint,speed,intensity,camera) VALUES (?,?,?,?,?,?) ON CONFLICT(project_id,sequence_id,fingerprint) DO UPDATE SET speed=excluded.speed,intensity=excluded.intensity,camera=excluded.camera`,id,seq.id,hash(seq),speed,intensity,camera?JSON.stringify(camera):null);
    });
    invalidate(id);publish();return {sequenceId:seq.id,speed,intensity};
  }
  function attachLayer(id,body){
    const {shots,adjustments,landmarks}=load(id),shot=shots.find(q=>q.sequences.some(s=>s.id===body?.sequenceId));
    const seq=shot?.sequences.find(s=>s.id===body.sequenceId);
    if(!seq||!['object','face','expression','mouth'].includes(seq.kind)||!['static','frames'].includes(seq.method))throw err(400,'Select a prepared expression, mouth, face or prop layer.');
    if(body.parent==='')run('DELETE FROM sequence_attachments WHERE project_id=? AND sequence_id=?',id,seq.id);
    else{
      const parent=shot.sequences.find(s=>s.id===body.parent&&s.kind==='character'&&['static','frames'].includes(s.method));
      const coord=v=>typeof v==='number'&&Number.isFinite(v)&&v>=0&&v<=1;
      const {x,y,scale,poses=[],track=''}=body;
      const allowed=seq.kind==='object'?['','left-hand','right-hand']:seq.kind==='mouth'?['','mouth']:['','face'];
      if(!allowed.includes(track)||track&&!(landmarks.get(parent?.id)?.frames&&trackPoints(landmarks.get(parent.id).frames,track).some(Boolean)))
        throw err(409,'Analyze approved parent frames with the required face or hand model before choosing automatic tracking.');
      if(!parent||seq.kind!=='object'&&seq.subjectId!==parent.subjectId||(adjustments.get(seq.id)?.start??seq.start)<(adjustments.get(parent.id)?.start??parent.start)||(adjustments.get(seq.id)?.end??seq.end)>(adjustments.get(parent.id)?.end??parent.end)||
        !coord(x)||!coord(y)||typeof scale!=='number'||!Number.isFinite(scale)||scale<.01||scale>1||
        !Array.isArray(poses)||poses.length>24||poses.some(p=>p!==null&&(!p||!coord(p.x)||!coord(p.y))))
        throw err(400,'Use a compatible parent covering the overlay playback time, normalized anchors from 0 to 1, and a scale from .01 to 1.');
      tx(()=>{run('DELETE FROM sequence_attachments WHERE project_id=? AND sequence_id=?',id,seq.id);
      run(`INSERT INTO sequence_attachments VALUES (?,?,?,?) ON CONFLICT(project_id,sequence_id,fingerprint) DO UPDATE SET settings=excluded.settings`,
        id,seq.id,hash([seq,parent]),JSON.stringify({parent:parent.id,x,y,scale,poses,...(track?{track}:{})}));});
    }
    invalidate(id);publish();return {sequenceId:seq.id};
  }
  // A title card in the preview: the same limits as the export (up to 120 characters, 1 to 6 seconds). Empty text means no card.
  function previewTitle(raw,name){
    if(raw===undefined||raw===null)return {text:'',seconds:2.5};
    const text=typeof raw.text==='string'?raw.text.trim():null;
    if(text===null||text.length>120||typeof raw.seconds!=='number'||!Number.isFinite(raw.seconds)||raw.seconds<1||raw.seconds>6)throw err(400,`Use an ${name} title of up to 120 characters and 1 to 6 seconds.`);
    return {text,seconds:raw.seconds};
  }
  function preview(id,body){
    if(!body?.shotId&&!body?.sceneId&&body?.all!==true&&body?.first!==true)throw err(400,'Select a shot, scene or the whole project for preview.');
    const fps=body.fps??outputRate(id);
    const visualOnly=body.visualOnly===true;
    if(visualOnly&&body.composition===true)throw err(400,'Visual-only preview cannot be composed.');
    if(![24,30].includes(fps))throw err(400,'Choose an output frame rate of 24 or 30 fps.');
    const loaded=load(id,{fps});
    // A project's cover is its first shot; whoever asks for it does not know the plan.
    const {shotId=body.first===true?loaded.shots[0]?.id??'none':undefined,sceneId}=body;
    const working=()=>compile(id,{shotId,sceneId},loaded,fps,{allowMissingAudio:visualOnly});
    const shots=body.composition===true?narrator.apply(id,composed(id,loaded,fps)).filter(q=>(!shotId||q.id===shotId)&&(!sceneId||loaded.shots.find(s=>s.id===q.id)?.sceneId===sceneId)):
      visualOnly&&body.videoLooks===true?videoCharacters.apply(id,working()):
      working();
    if(!shots.length)throw err(404,'Select a valid shot or scene.');
    // Video Production plays the whole video as it will be exported, so a teaser comes first.
    const teaser=body.composition===true&&body.all===true?teasers.first(id,shots):null,opening=teaser?.seconds??0;
    let seconds=opening;
    const sceneTimeline=shots.map(s=>{const playStart=seconds;seconds+=s.seconds;return {...s,playStart,playEnd:seconds};});
    // Title cards run on the same clock as the export: the scenes start after the intro, and the outro follows them.
    const titles={intro:previewTitle(body.titles?.intro,'intro'),outro:previewTitle(body.titles?.outro,'outro')};
    const lead=titles.intro.text?titles.intro.seconds:0,tail=titles.outro.text?titles.outro.seconds:0;
    const sceneEnd=seconds+lead;
    const timeline=[...(teaser?[{...teaser,playStart:0,playEnd:opening}]:[]),...sceneTimeline.map(s=>({...s,playStart:s.playStart+lead,playEnd:s.playEnd+lead}))];
    seconds=sceneEnd+tail;
    const missingAudio=visualOnly?audioRows(id,loaded,{shotId,sceneId}).filter(row=>!row.saved||row.overlong).map(({seq})=>({id:seq.id,title:seq.name})):[];
    const reviewVersions=body.composition===true||missingAudio.length?null:Object.fromEntries(shots.map(q=>[q.id,shotSignature(q)]));
    // Master audio for the preview: the same plan as the export, so the browser hears what the export will mix. Shot-level previews have none.
    let master=null;
    if(body.all===true||sceneId||shotId){
      const entries=timeline.map(s=>({start:s.playStart,seconds:s.seconds,sceneId:s.sceneId,shotId:s.id,teaser:s.teaser,sequence:{audio:s.audio.map(t=>({kind:t.kind,start:t.start,duration:t.duration}))}}));
      const assetOf=x=>{const a=get('SELECT id,mime FROM assets WHERE id=?',x);if(!a)throw err(409,'A sequence asset is missing. Review the affected shot.');return a;};
      const whole=body.all===true,masterSound=masterSoundFor(id,shotId?[]:entries,assetOf,{music:whole,mix:{shots:loaded.shots,whole}});
      const plan=masterAudioPlan({timeline:entries,masterSound,videoSeconds:seconds,leadSeconds:lead});
      master={
        sceneCues:plan.sceneCues.map(c=>({src:`/api/assets/${encodeURIComponent(c.asset.id)}`,start:c.start,duration:c.duration,mediaStart:c.mediaStart,volume:c.volume})),
        music:plan.musicAsset?plan.music.map(m=>({src:`/api/projects/${encodeURIComponent(id)}/music/file`,start:m.start,duration:m.duration,mediaStart:m.mediaStart,volume:m.volume})):[],
        intro:plan.intro.map(({src:_,...s})=>({...s,src:`/api/assets/${encodeURIComponent(plan.introAsset.id)}`})),
        mix:plan.mix.map(({asset:a,assetId:_,...cue})=>({...cue,src:`/api/assets/${encodeURIComponent(a.id)}`})),
      };
    }
    const motionReviewVersions=shotId&&reviewVersions?Object.fromEntries(approvalStatus(id,fps).shots
      .filter(row=>row.id===shotId&&row.fingerprint===reviewVersions[shotId]&&row.motionBasis).map(row=>[row.id,row.motionBasis])):undefined;
    // A shot with an active clip previews the clip: its file address is given here, the same clip export uses.
    const previewShots=timeline.map(s=>s.sourceIntervals?{...s,sourceIntervals:s.sourceIntervals.map(v=>({...v,src:`/api/projects/${encodeURIComponent(id)}/media-candidates/${encodeURIComponent(v.candidateId)}/file`}))}:s.sourceVideo?{...s,sourceVideo:{candidateId:s.sourceVideo.candidateId,mime:s.sourceVideo.mime,trimStartSeconds:s.sourceVideo.trimStartSeconds,audio:s.sourceVideo.audio,
      src:`/api/projects/${encodeURIComponent(id)}/media-candidates/${encodeURIComponent(s.sourceVideo.candidateId)}/file`}}:s);
    return {seconds,fps,shots:previewShots,reviewVersions,motionReviewVersions,...(missingAudio.length?{missingAudio}:{}),actionWarnings:shots.flatMap(q=>q.actionWarnings??[]),...(master?{master}:{}),
      ...(lead||tail?{titles:{intro:{text:titles.intro.text,seconds:lead},outro:{text:titles.outro.text,seconds:tail},start:opening,leadSeconds:lead,sceneEnd}}:{})};
  }
  /** A preview, with the narrator's sound made first where Video Production plays it. */
  async function play(id,body){
    if(body?.composition===true&&narrator.chosen(id))await narrator.prepare(master(id),narrator.chosen(id));
    return preview(id,body);
  }
  const master=id=>{const loaded=load(id);return composed(id,loaded);};
  const narratorSound=id=>narrator.view(id,master(id));
  async function setNarratorSound(id,body){await narrator.choose(id,master(id),body?.sound??null);publish();return narratorSound(id);}
  const narratorSample=(id,body)=>narrator.sample(master(id),body?.sound??null);
  /** The narrator's sound for everything an export will use. What may not be exported is refused by the snapshot. */
  async function prepareExport(id,opts){
    const sound=narrator.chosen(id);if(!sound)return;
    const fps=opts?.fps??outputRate(id),scene=opts?.sceneId&&get('SELECT plan_id FROM creative_scene_keys WHERE project_id=? AND scene_id=? AND present=1',id,opts.sceneId)?.plan_id;
    if(opts?.sceneId?!scene:!approvalStatus(id,fps).visuals)return;
    await narrator.prepare(compile(id,scene?{sceneId:scene}:{},load(id,{fps}),fps),sound);
  }
  // Master audio (Phase 3): scene sound (beds and effects) and the project's background music, for full-project exports only.
  function masterSoundFor(projectId,scenes,asset,{music:withMusic=true,mix:mixing=null}={}){
    const planIds=[...new Set(scenes.map(s=>s.sceneId).filter(Boolean))];
    const links=new Map(all('SELECT plan_id,scene_id FROM creative_scene_keys WHERE project_id=? AND present=1',projectId).map(r=>[r.plan_id,r.scene_id]));
    const sceneSound={};
    for(const planId of planIds){
      const recordId=links.get(planId);
      if(!recordId)continue;
      const cfg=get('SELECT spec FROM scene_sound WHERE scene_id=?',recordId);
      const spec=cfg?JSON.parse(cfg.spec):{...defaultSound};
      const tracks=all('SELECT slot,asset_id,duration FROM sound_tracks WHERE scene_id=?',recordId).map(t=>({slot:t.slot,duration:t.duration,asset:asset(t.asset_id)}));
      if(tracks.length)sceneSound[planId]={spec,tracks};
    }
    const row=withMusic?get('SELECT * FROM project_music WHERE project_id=? ORDER BY created LIMIT 1',projectId):null;
    const music=row?{asset:{id:row.id,mime:row.mime},duration:row.duration,settings:{gain:row.gain,loop:!!row.loop,duck:!!row.duck,fadeIn:row.fade_in,fadeOut:row.fade_out,trimStart:row.trim_start??0,trimEnd:row.trim_end??null}}:null;
    // Audio Mixing placements, with the plan they are timed against. `whole` is the complete video rather than one scene or shot.
    const placed=mixing?placements.rows(projectId):[];
    const mix=placed.length?{placements:placed,shots:mixing.shots.map(q=>({id:q.id,sceneId:q.sceneId,seconds:q.seconds})),whole:mixing.whole,
      assets:Object.fromEntries([...new Set(placed.map(p=>p.assetId))].map(x=>[x,placements.assetOf(x)]).filter(([,a])=>a))}:null;
    // The intro belongs to the complete video, not to one scene or shot of it.
    const opening=mixing?.whole?placements.intro(projectId):null,intro=opening?.seconds?{asset:{id:opening.assetId,mime:opening.mime},duration:opening.seconds,gain:opening.gain}:null;
    return {sceneSound,music,...(mix?{mix}:{}),...(intro?{intro}:{})};
  }
  const assetOf=id=>{
    const a=get('SELECT id,mime FROM assets WHERE id=?',id);
    if(!a)throw err(409,'A sequence asset is missing. Review the affected shot.');
    return a;
  };
  /** Whether a finished export still has the sound over the video and the teaser of today. Its shots and their lengths are compared by exportVersion. */
  function sameMaster(id,scene,made){
    const plain=sound=>JSON.stringify(sound.mix?{...sound,mix:{...sound.mix,shots:[]}}:sound);
    const now=masterSoundFor(id,made.sceneIds.map(sceneId=>({sceneId})),assetOf,{music:!scene,mix:{shots:[],whole:!scene}}),teaser=scene?null:teasers.chosen(id);
    return plain(now)===plain(made.sound??{sceneSound:{},music:null})&&(made.teaser===true?!!teaser:made.teaser===teaser)&&(made.narrator??null)===narrator.chosen(id);
  }
  const planShots=loaded=>loaded.shots.map(q=>({id:q.id,sceneId:q.sceneId,seconds:q.seconds}));
  const teaser=id=>teasers.view(id,planShots(load(id)));
  function setTeaser(id,choice){teasers.save(id,planShots(load(id)),choice);publish();return teaser(id);}
  function savePlacement(id,body){const out=placements.save(id,planShots(load(id)),body);publish();return out;}
  function saveIntro(id,body){load(id);const out=placements.saveIntro(id,body);publish();return out;}
  function removePlacement(id,body){load(id);const out=placements.remove(id,body);publish();return out;}
  function exportSnapshot(id,opts){
    const fps=opts?.fps??outputRate(id),loaded=load(id,{fps}),status=approvalStatus(id,fps);
    let sceneId;
    if(opts.sceneId){
      sceneId=get('SELECT plan_id FROM creative_scene_keys WHERE project_id=? AND scene_id=? AND present=1',id,opts.sceneId)?.plan_id;
      if(!sceneId||status.shots.filter(s=>s.sceneId===sceneId).some(s=>!s.approved))throw err(409,'Approve this scene’s shots before rendering.');
      if(status.shots.some(s=>s.sceneId===sceneId&&s.timingBlocked))throw err(409,'Fix the speech timing of this scene’s shots before rendering.');
    }else if(!status.compose)throw err(409,'Approve the automatic composition before exporting the complete project.');
    const asset=assetOf;
    const plainScene=(q,seconds)=>({
      id:q.id,sceneId:q.sceneId,seconds,layers:[],asset:null,fixedLength:true,motion:{seconds:q.seconds},sound:null,
      sequence:{...q,layers:q.layers.map(l=>mapSequenceLayerFrames(l,f=>({...f,asset:asset(f.src)}))),
        audio:q.audio.map(t=>({...t,asset:asset(t.src)}))}
    });
    const story=narrator.apply(id,sceneId?compile(id,{sceneId},loaded,fps):composed(id,loaded,fps)),teaser=sceneId?null:teasers.first(id,story);
    const sceneOf=q=>{
      if(q.staleSources?.length)throw err(409,`A clip of ${q.name??'this shot'} no longer matches the plan’s timing. Remove it or upload it again for the current plan.`);
      if(q.sourceVideo)return [sourceVideoScene(q,q.sourceVideo,asset)];
      if(!q.sourceIntervals)return [plainScene(q,q.seconds)];
      const problems=validateTimeline({seconds:q.seconds,fps,segments:q.sourceIntervals.map(v=>({candidateId:v.candidateId,start:v.startSeconds,end:v.endSeconds,trimStart:v.trimStartSeconds}))});
      if(problems.length)throw err(409,problems[0]+' Adjust the interval clips of this shot.');
      return hybridScenes(q,q.sourceIntervals,{plainScene,assetFor:asset});
    };
    const scenes=[...(teaser?sceneOf(teaser).map(s=>({...s,teaser:true,shotId:teasers.chosen(id)})):[]),...story.flatMap(sceneOf)];
    // Scene sound is carried by every export; background music only by the complete project (it is project-level).
    const masterSound=masterSoundFor(id,scenes,asset,{music:!sceneId,mix:{shots:loaded.shots,whole:!sceneId}});
    return {format:loaded.project.format,options:opts,scenes,...(masterSound?{masterSound}:{}),...(narrator.chosen(id)?{narrator:narrator.chosen(id)}:{}),sequenceVersion:exportVersion(id,opts.sceneId,status,fps)};
  }
  function cancel(id){const job=active.get(id);if(!job)return false;job.controller.abort();return true;}
  /** Before the first page opens: without this, that page waits while every saved recording is measured one after another. */
  const warm=file=>warmLoudness(all(`SELECT a.asset_id,a.duration,m.trim_start,m.trim_end FROM sequence_audio a LEFT JOIN sequence_audio_mix m
    ON m.project_id=a.project_id AND m.sequence_id=a.sequence_id AND m.key=a.key AND m.asset_id=a.asset_id`)
    .map(r=>({path:join(media,r.asset_id),trimStart:r.trim_start??0,duration:(r.trim_end??r.duration)-(r.trim_start??0)})),file,AbortSignal.timeout(20_000));
  async function close(){const tasks=[...active.values()];for(const x of tasks)x.controller.abort();await Promise.allSettled(tasks.map(x=>x.promise));}
  /** What in this project is currently approved and would need another look if the style changed. Read-only. */
  function approvedPictureImpact(id){
    let loaded;try{loaded=load(id);}catch{return null;}
    const openings=new Set(loaded.plan.sequences.map(s=>s.assets[0]));
    const approved=all('SELECT fingerprint FROM sequence_frames WHERE project_id=? AND approved IS NOT NULL',id).map(x=>x.fingerprint);
    const status=approvalStatus(id,outputRate(id)),shots=status.shots.filter(s=>s.approved).length;
    return {openingFrames:approved.filter(x=>openings.has(x)).length,keyframes:approved.filter(x=>!openings.has(x)).length,shotApprovals:shots,
      finalComposition:!!status.compose};
  }
  // Each file below holds one job. They are made last, because they use what is defined above.
  const {activeVideoRow,intervalRows,intervalsOf,openingCoverage,keyframeCoverage,videoCoverageTarget,videoPrompt,activateShotVideo,activateShotInterval,deactivateShotInterval,
    shotIntervals,clipCurrent,intervalIsOpening,continuityNotes,deactivateShotVideo,shotVideo}=createShotVideo({store,load,renderingStyleOf,pictureReferenceManifest:(...a)=>pictureReferenceManifest(...a),imagegen});
  const {analyzeLandmarks,disableMouth,candidateVisualReview,saveVisualReview,artworkCandidates,lifecycle,candidateHistory,frameDestination,externalFramePrompt,pictureReferences,
    pictureReferenceManifest,isFullFrame,requiredReferences,generationBudget,requiredReferenceList,prepare,approveFrames}=createPictures({store,load,currentFrames,lock,invalidate,publish,frameSignature,rememberJob,active,media,exporter,renderingStyleOf,imagegen,loadWithReferences});
  const {levelsOf,stickChoices,stickSoundSheet,stickSheet,soundsUsed,startAudio,setStickSound,setLevel}=createSounds({store,media,load,placements,invalidate,publish});
  const {captionStyles,captionLevels,captionEdit,captionRows,saveCaptionStyle,fitCaptions,saveCaptionCues}=createCaptions({store,audioRows:(...a)=>audioRows(...a),cueMix:(...a)=>cueMix(...a),load,invalidate,publish,renderingStyleOf});
  const {audioPlan,setProfile,setDirection,setDelivery,audition,voiceAdvice,audioRows,setVoice,setVoiceOverride,voiceUpgrades,upgradeVoice,baseFacts,takeVoiceName,voiceFacts,
    spokenBy}=createVoices({store,compositionRow:(...a)=>compositionRow(...a),load,publish,lock,invalidate,voices,holdTake:(...a)=>holdTake(...a)});
  const {cueMix,saveAudioMix,audioHistory,holdTake,offerTake,storeAudio,restoreAudio,acceptAudio,discardAudio,prepareAudio}=createTakes({store,lock,audioRows,load,invalidate,publish,keepLook:(...a)=>keepLook(...a),again:(...a)=>again(...a),spokenBy,cloneSpeech,cloneVoices,voices,rememberJob,active,media,
    speakClone,exporter});
  const {sourceCoverage,saveWindows,clearWindows,syncReport,fixTiming,fitOf,trimmedTake,fitAudio,narrationFacts,narrationWords,alignSource,applyWindows}=createLineTiming({store,audioPlan,load,sources,audioRows,lock,rememberJob,active,publish,media,invalidate,exporter,cueMix,captionEdit,storeAudio,offerTake,cloneSpeech,cloneVoices,voices,
    speakClone,phonetic,recognizer});
  const videoCharacters=createVideoCharacters({store,load,invalidate,publish,locked:()=>!!lock.holder()});
  const {shotSignature,approvalStatus,sceneVersionSummaries,confirmShotMotion,approveAllShots,approveShots,compositionRow,composition,saveComposition,composed,approveComposition,
    keepApproved,keepLook,again,restyle,recaption,revokeComposition,exportVersion}=createApprovals({store,outputRate,creative,has,imagegen,townRevision:state=>townOf({...state})?.revision,libraryRevisionMap,motionEffects,approvalCache,load,compile,coveredByClip,publish,invalidate,masterSoundFor,lock,videoCharacters});
  return {videoCharacters,warm,play,saveIntro,startAudio,soundsUsed,narratorSound,setNarratorSound,narratorSample,prepareExport,restyle,keepApproved,fitCaptions:recaption(fitCaptions),sameMaster,validMaskSource,maskChanged:invalidate,maskFrameTimes,setVoiceOverride,upgradeVoice,setProfile,setDirection,sourceCoverage,alignSource,fitAudio,narrationWords,fixTiming,saveWindows,applyWindows,clearWindows,setLevel,savePlacement,removePlacement,teaser,setTeaser,setStickSound,setStickStage,setDelivery,audition,acceptAudio,discardAudio,videoCoverageTarget,activateShotVideo,deactivateShotVideo,shotVideo,activateShotInterval,deactivateShotInterval,shotIntervals,continuityNotes,pictureReferences,openingCoverage,keyframeCoverage,externalFramePrompt,videoPrompt,approvedPictureImpact,planningBudget,load,isFullFrame,inspect,setOutputRate,retryJob,requiredReferenceList,candidateHistory,saveVisualReview,frameDestination,prepare,approveFrames,prepareAudio,restoreAudio,saveAudioMix,saveCaptionStyle:recaption(saveCaptionStyle),saveCaptionCues:recaption(saveCaptionCues),setVoice,compile,has,approvalStatus,confirmShotMotion,approveShots,approveAllShots,preview,adjustMotion,attachLayer,analyzeLandmarks,disableMouth,approveComposition,revokeComposition,composition,saveComposition,exportSnapshot,exportVersion,applyEffectProposal:motionEffects.applyProposal,applyLibraryEffect:motionEffects.applyLibrary,removeEffect:motionEffects.remove,cancel,close,isSequencePlan};
}
import {addMovementContinuity} from '../../shared/worlds/movement-stages.mjs';

import {soundEvents,soundKinds,soundTracks} from '../../shared/stick/sound-events.mjs';
import {designTargets} from '../creative/stick-design.mjs';
import {builtInSound} from '../audio/built-in-sounds.mjs';
import {dayTimes,floors} from '../../shared/stick/kinds.mjs';
import {designNames} from '../creative/stick-design.mjs';
import {approvedViews,unapprovedDesigns,stageFacts} from '../../shared/stick/designs.mjs';
import {followView} from '../../shared/stick/views.mjs';
import {markEdited,keepEditedInserts} from './insert-edits.mjs';
import {validateStage} from '../../shared/stick/stage.mjs';
import {effectKinds} from '../../shared/stick/effects.mjs';
import {isBook} from '../../shared/stick/treatment.mjs';
import {readVersion} from '../creative/saved-versions.mjs';
import {loudness,warmLoudness} from '../audio/envelope.mjs';
import {resolveMaskFrameTimes,visibleMaskRange} from './mask-timing.mjs';
import {motionStepStates} from '../../shared/motion-intent.ts';
import {nothingToPrepare} from '../../shared/approve-uploaded.ts';
import {motionBudgetFinding} from '../../shared/motion-coverage.ts';
import {shotReferences,unlistedCast} from '../../shared/shot-references.ts';
import {needsGeneration} from '../../shared/reference-eligibility.ts';
import {anonymousImportance} from '../../shared/sequences.ts';
import {mapSequenceLayerFrames} from '../../shared/sequence-frame.ts';
import {applyComposition,normalizeComposition} from './composition.mjs';
import {migrateVisualConfig,effectiveGenerationQuality} from '../../shared/image-generation-v2.ts';
import {localLanguageRoute} from '../audio/multilingual.mjs';
import {describeConsistency,detectLandmarks,trackPoints} from './landmarks.mjs';
import {wantsSequences} from '../../shared/sequences.ts';
import {captionCues} from '../audio/engine.mjs';
import {cutWindow} from '../audio/source-analysis.mjs';
import {windowProblems,windowState,MIN_WINDOW} from '../../shared/source-windows.ts';
import {alignScript,cutInGap,cutBetween,scriptWordTimes,retimeCues,collapseLoops} from '../../shared/word-align.ts';
import {phoneticTiming} from '../audio/phonetic.mjs';
import {syncRow,summarise} from '../../shared/sync-report.ts';
import {createPlacements} from './placements.mjs';
import {createTeasers} from './teaser.mjs';
import {createNarratorSound} from './narrator-sound.mjs';
import {captionPresets,captionsOfStyle,resolveCaptionLook,cueProblems} from '../../shared/caption-look.ts';
import {attachEngineWords,captionModes,cueWords,fitCues} from '../../shared/caption-words.ts';
import {buildAudioPlan,narratorKey,normalizeDirection,normalizeProfile} from './audio-plan.mjs';
import {captionSizes} from '../../shared/export-look.ts';
import {normalizeDelivery,defaultDelivery} from '../audio/delivery.mjs';
import {audioKey,wordsKey,cloneVersionOf,legacyAudioKey,takeSpec,compareTake,buildAudio,auditionSpeech,bindMouth,mixTracks,localVoices,narrationVoiceKey,voiceOptions,englishVoiceEngine} from './audio.mjs';
import {compileShots} from './assemble.mjs';
import {narratorOf} from '../creative/staged.mjs';
import {storyteller} from '../../shared/storyteller.mjs';
import {rankNarrators,systemVoiceGender,characterGender} from './narrator-pick.mjs';
import {defaultEdgeVoice,distinctEdgeVoice,edgeVoice,edgeFits,isEdgeVoice,onlineVoicesEnabled} from '../audio/edge-voice.mjs';
import {measureSpeech,withoutDeadAir,planFit,renderFit,retime,MIN_SPEED,MAX_SPEED,MIN_SECONDS} from './narration-fit.mjs';
import {createHash,randomUUID} from 'node:crypto';
import {writeFileSync} from 'node:fs';
import {readFile,writeFile,rename,rm,stat} from 'node:fs/promises';
import {probe} from '../export/native.mjs';
import {join} from 'node:path';
import {describeFrame} from './prepare.mjs';
import {defaultSound} from '../../shared/sound.ts';
import {masterAudioPlan,speechIntervals} from '../export/master-audio.mjs';
import {CreativeError} from '../creative/providers.mjs';
import {scenePlanApproved} from '../creative/staged.mjs';
import {generationScope,planAssets,historicalPoseVariants,historicalStatePositions} from './assets.mjs';
import {buildExternalAttachmentManifest} from './attachment-manifest.mjs';
import {compileExternalVideo} from '../../shared/external-prompts/video.ts';
import {profileExternalPrompt,isExternalProfileForMedia} from '../../shared/external-prompts/profiles.ts';
import {validateExternalPrompt} from '../../shared/external-prompts/validation.ts';
import {openingApproved,openingGate,openingSequences} from './opening-gate.mjs';
import {keyframeSeconds} from '../../shared/keyframe-time.ts';
import {activeSourceVideo,sourceVideoScene,hybridScenes} from './source-video.mjs';
import {validateTimeline,boundaries} from '../../shared/source-timeline.ts';
import {pictureChanges,boundaryLabel,continuityGuidance,clipMovementNote} from '../../shared/continuity.ts';
import {keyframeCovered} from '../../shared/interval-coverage.ts';
import {validateVisualReview,visualReviewCriteria} from '../../shared/visual-review.ts';
import {resolveArtworkLifecycle,currentCandidate} from '../../shared/artwork-lifecycle.ts';
import {recoverArtwork} from './artwork-recovery.mjs';
import {timingBlockedShotIds} from '../../shared/creative-readiness.ts';
import {createMotionEffects} from './motion-effects.mjs';

const err=(code,text)=>new CreativeError(code,text);
const regenerate='Regenerate this scene to draw it as stickman.';
export const isSequencePlan=draft=>!!draft?.scenes?.some(s=>s.production?.shots?.some(q=>q.sequences?.length||q.stage));

/** The languages a cloned voice can narrate in, with the code the voice engine uses. Anything but English is an experiment. */
const cloneLanguages={English:'en',Filipino:'tl'};
export function createSequenceProduction({store,creative,imagegen,publish,media,lock,exporter,sources,recognizer,cloneSpeech=null,voices=null,cloneVoices=null,phonetic=phoneticTiming}){
  // Permission and approval of the pinned voice version are checked at the moment audio is made, not when it was chosen.
  const speakClone=cloneSpeech&&(async input=>{voices?.forGeneration(input.versionId);return cloneSpeech(input);});
  const {get,all,run,tx}=store;
  // Phase 3C: the approved full-shot video a shot uses in export. One row per shot; absent means the native picture is used.
  store.exec(`CREATE TABLE IF NOT EXISTS shot_video_sources(project_id TEXT NOT NULL REFERENCES projects(id), shot_id TEXT NOT NULL,
    candidate_id TEXT NOT NULL, fingerprint TEXT NOT NULL, sha256 TEXT NOT NULL, mime TEXT NOT NULL,
    start_seconds REAL NOT NULL, end_seconds REAL NOT NULL, required_seconds REAL NOT NULL, receipt TEXT NOT NULL, activated INTEGER NOT NULL,
    PRIMARY KEY(project_id,shot_id))`);
  // Phase 6, additive: the seconds of the clip where the shot's picture starts (0 for a clip of the exact length).
  if(!all('PRAGMA table_info(shot_video_sources)').some(c=>c.name==='trim_start'))store.exec('ALTER TABLE shot_video_sources ADD COLUMN trim_start REAL NOT NULL DEFAULT 0');
  // Words changed for one spoken line from the audio screen. They replace the script's words for that line's voice and captions only,
  // and only while the script still says what it said when they were changed. A draft is a new take waiting to be used or rejected.
  store.exec(`CREATE TABLE IF NOT EXISTS sequence_narration_words(project_id TEXT NOT NULL REFERENCES projects(id), sequence_id TEXT NOT NULL,
      script TEXT NOT NULL, words TEXT NOT NULL, PRIMARY KEY(project_id,sequence_id));
    CREATE TABLE IF NOT EXISTS sequence_narration_drafts(project_id TEXT NOT NULL REFERENCES projects(id), sequence_id TEXT NOT NULL,
      script TEXT NOT NULL, words TEXT NOT NULL, asset_id TEXT NOT NULL REFERENCES assets(id), duration REAL NOT NULL, metadata TEXT NOT NULL,
      created INTEGER NOT NULL, PRIMARY KEY(project_id,sequence_id))`);
  function withNarrationWords(id,shots){
    const rows=new Map(all('SELECT sequence_id,script,words FROM sequence_narration_words WHERE project_id=?',id).map(row=>[row.sequence_id,row]));
    if(!rows.size)return shots;
    return shots.map(shot=>({...shot,sequences:shot.sequences.map(seq=>{
      const row=rows.get(seq.id);
      return row&&seq.method==='audio'&&row.script===seq.description?{...seq,description:row.words}:seq;
    })}));
  }
  const activeVideoRow=(id,shotId)=>get('SELECT * FROM shot_video_sources WHERE project_id=? AND shot_id=?',id,shotId);
  // Phase 8 intervals: approved clips that own part of a shot (a keyframe interval, or the opening interval).
  store.exec(`CREATE TABLE IF NOT EXISTS shot_interval_sources(project_id TEXT NOT NULL REFERENCES projects(id), shot_id TEXT NOT NULL,
    candidate_id TEXT NOT NULL, fingerprint TEXT NOT NULL, sha256 TEXT NOT NULL, mime TEXT NOT NULL, start_seconds REAL NOT NULL,
    end_seconds REAL NOT NULL, trim_start REAL NOT NULL, required_seconds REAL NOT NULL, receipt TEXT NOT NULL,
    PRIMARY KEY(project_id,shot_id,candidate_id))`);
  const intervalRows=(id,shotId)=>all('SELECT * FROM shot_interval_sources WHERE project_id=? AND shot_id=? ORDER BY start_seconds',id,shotId);
  const intervalsOf=(id,shotId)=>intervalRows(id,shotId).map(r=>({candidateId:r.candidate_id,fingerprint:r.fingerprint,sha256:r.sha256,mime:r.mime,
    startSeconds:r.start_seconds,endSeconds:r.end_seconds,trimStartSeconds:r.trim_start,requiredSeconds:r.required_seconds,
    audio:(r.receipt?JSON.parse(r.receipt).audio:null)??'muted'}));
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
  store.exec(`
    CREATE TABLE IF NOT EXISTS sequence_job_requests(
      job_id TEXT PRIMARY KEY REFERENCES jobs(id), project_id TEXT NOT NULL REFERENCES projects(id),
      kind TEXT NOT NULL, plan_version INTEGER NOT NULL, scope TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS sequence_job_items(
      job_id TEXT NOT NULL REFERENCES jobs(id), project_id TEXT NOT NULL REFERENCES projects(id), fingerprint TEXT NOT NULL,
      candidate_id TEXT NOT NULL, state TEXT NOT NULL, detail TEXT, updated INTEGER NOT NULL,
      PRIMARY KEY(job_id,fingerprint,candidate_id)
    );
    CREATE TABLE IF NOT EXISTS sequence_frames(
      project_id TEXT NOT NULL REFERENCES projects(id), fingerprint TEXT NOT NULL,
      original_id TEXT NOT NULL REFERENCES assets(id), asset_id TEXT NOT NULL REFERENCES assets(id),
      updated INTEGER NOT NULL, approved INTEGER, PRIMARY KEY(project_id,fingerprint)
    );
    CREATE TABLE IF NOT EXISTS sequence_visual_reviews(
      project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE, fingerprint TEXT NOT NULL,
      candidate_id TEXT NOT NULL REFERENCES assets(id) ON DELETE CASCADE, basis TEXT NOT NULL, review TEXT NOT NULL,
      PRIMARY KEY(project_id,fingerprint,candidate_id,basis)
    );
    CREATE TABLE IF NOT EXISTS sequence_frame_versions(
      project_id TEXT NOT NULL REFERENCES projects(id), fingerprint TEXT NOT NULL,
      original_id TEXT NOT NULL REFERENCES assets(id), asset_id TEXT NOT NULL REFERENCES assets(id),
      geometry TEXT NOT NULL, digest TEXT NOT NULL, created INTEGER NOT NULL,
      PRIMARY KEY(project_id,fingerprint,original_id)
    );
    CREATE TABLE IF NOT EXISTS caption_styles(
      project_id TEXT NOT NULL REFERENCES projects(id), scope TEXT NOT NULL, target_id TEXT NOT NULL,
      revision INTEGER NOT NULL, style TEXT NOT NULL, PRIMARY KEY(project_id,scope,target_id)
    );
    CREATE TABLE IF NOT EXISTS caption_edits(
      project_id TEXT NOT NULL REFERENCES projects(id), sequence_id TEXT NOT NULL, key TEXT NOT NULL, asset_id TEXT NOT NULL,
      revision INTEGER NOT NULL, cues TEXT NOT NULL, PRIMARY KEY(project_id,sequence_id,key,asset_id)
    );
    CREATE TABLE IF NOT EXISTS sequence_default_engine(project_id TEXT PRIMARY KEY REFERENCES projects(id) ON DELETE CASCADE, kind TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS sequence_voices(
      project_id TEXT NOT NULL REFERENCES projects(id), identity TEXT NOT NULL, voice TEXT NOT NULL, PRIMARY KEY(project_id,identity)
    );
    CREATE TABLE IF NOT EXISTS sequence_audio_levels(
      project_id TEXT NOT NULL REFERENCES projects(id), kind TEXT NOT NULL, gain REAL NOT NULL, PRIMARY KEY(project_id,kind)
    );
    CREATE TABLE IF NOT EXISTS sequence_stick_sounds(
      project_id TEXT NOT NULL REFERENCES projects(id), kind TEXT NOT NULL, asset_id TEXT NOT NULL, gain REAL NOT NULL, PRIMARY KEY(project_id,kind)
    );
    CREATE TABLE IF NOT EXISTS sequence_stick_stages(
      project_id TEXT NOT NULL REFERENCES projects(id), shot_id TEXT NOT NULL, base TEXT NOT NULL, stage TEXT NOT NULL, PRIMARY KEY(project_id,shot_id)
    );
    CREATE TABLE IF NOT EXISTS sequence_voice_overrides(
      project_id TEXT NOT NULL REFERENCES projects(id), scope TEXT NOT NULL CHECK(scope IN ('project','scene','shot','cue')), target TEXT NOT NULL, voice TEXT NOT NULL,
      PRIMARY KEY(project_id,scope,target)
    );
    CREATE TABLE IF NOT EXISTS sequence_voice_delivery(
      project_id TEXT NOT NULL REFERENCES projects(id), identity TEXT NOT NULL, pace REAL NOT NULL, pause INTEGER NOT NULL, PRIMARY KEY(project_id,identity)
    );
    CREATE TABLE IF NOT EXISTS sequence_cue_direction(
      project_id TEXT NOT NULL REFERENCES projects(id), sequence_id TEXT NOT NULL, emotion TEXT NOT NULL DEFAULT '', emphasis TEXT NOT NULL DEFAULT '',
      delivery TEXT NOT NULL DEFAULT '', PRIMARY KEY(project_id,sequence_id)
    );
    CREATE TABLE IF NOT EXISTS sequence_audio(
      project_id TEXT NOT NULL REFERENCES projects(id), sequence_id TEXT NOT NULL, key TEXT NOT NULL,
      asset_id TEXT NOT NULL REFERENCES assets(id), duration REAL NOT NULL, metadata TEXT NOT NULL,
      created INTEGER NOT NULL, PRIMARY KEY(project_id,sequence_id,key)
    );
    CREATE TABLE IF NOT EXISTS sequence_audio_held(
      project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE, sequence_id TEXT NOT NULL, words TEXT NOT NULL, key TEXT NOT NULL,
      PRIMARY KEY(project_id,sequence_id,words)
    );
    CREATE TABLE IF NOT EXISTS sequence_audio_history(
      id TEXT PRIMARY KEY, project_id TEXT NOT NULL REFERENCES projects(id), sequence_id TEXT NOT NULL, key TEXT NOT NULL,
      asset_id TEXT NOT NULL REFERENCES assets(id), duration REAL NOT NULL, metadata TEXT NOT NULL, created INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS sequence_audio_pending(
      project_id TEXT NOT NULL REFERENCES projects(id), sequence_id TEXT NOT NULL, key TEXT NOT NULL,
      asset_id TEXT NOT NULL REFERENCES assets(id), duration REAL NOT NULL, metadata TEXT NOT NULL,
      created INTEGER NOT NULL, PRIMARY KEY(project_id,sequence_id)
    );
    CREATE INDEX IF NOT EXISTS sequence_audio_history_cue ON sequence_audio_history(project_id,sequence_id,created DESC);
    CREATE TABLE IF NOT EXISTS sequence_audio_mix(
      project_id TEXT NOT NULL REFERENCES projects(id), sequence_id TEXT NOT NULL, key TEXT NOT NULL,
      asset_id TEXT NOT NULL REFERENCES assets(id), revision INTEGER NOT NULL, gain REAL NOT NULL,
      trim_start REAL NOT NULL, trim_end REAL, PRIMARY KEY(project_id,sequence_id,key,asset_id)
    );
    CREATE TABLE IF NOT EXISTS sequence_shot_approvals(
      project_id TEXT NOT NULL REFERENCES projects(id), shot_id TEXT NOT NULL, fingerprint TEXT NOT NULL, approved INTEGER NOT NULL,
      PRIMARY KEY(project_id,shot_id)
    );
    CREATE TABLE IF NOT EXISTS sequence_motion_reviews(
      project_id TEXT NOT NULL REFERENCES projects(id), shot_id TEXT NOT NULL, basis TEXT NOT NULL, reviewed INTEGER NOT NULL,
      PRIMARY KEY(project_id,shot_id)
    );
    CREATE TABLE IF NOT EXISTS sequence_continuity_reviews(
      project_id TEXT NOT NULL REFERENCES projects(id), fingerprint TEXT NOT NULL,
      PRIMARY KEY(project_id,fingerprint)
    );
    CREATE TABLE IF NOT EXISTS sequence_scene_versions(
      project_id TEXT NOT NULL REFERENCES projects(id), scene_id TEXT NOT NULL, fps INTEGER NOT NULL,
      format TEXT NOT NULL, fingerprint TEXT NOT NULL, snapshot TEXT NOT NULL, created INTEGER NOT NULL,
      PRIMARY KEY(project_id,scene_id,fps,format,fingerprint)
    );
    CREATE TABLE IF NOT EXISTS sequence_scene_heads(
      project_id TEXT NOT NULL REFERENCES projects(id), scene_id TEXT NOT NULL, fps INTEGER NOT NULL,
      format TEXT NOT NULL, fingerprint TEXT NOT NULL, approved INTEGER NOT NULL,
      PRIMARY KEY(project_id,scene_id,fps,format)
    );
    CREATE TABLE IF NOT EXISTS sequence_composition_edits(
      project_id TEXT PRIMARY KEY REFERENCES projects(id), version INTEGER NOT NULL, basis TEXT, edits TEXT
    );
    CREATE TABLE IF NOT EXISTS sequence_compose_approvals(
      project_id TEXT PRIMARY KEY REFERENCES projects(id), fingerprint TEXT NOT NULL, approved INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS sequence_timing_overrides(
      project_id TEXT NOT NULL REFERENCES projects(id), sequence_id TEXT NOT NULL, fingerprint TEXT NOT NULL,
      start REAL NOT NULL, end REAL NOT NULL, PRIMARY KEY(project_id,sequence_id,fingerprint)
    );
    CREATE TABLE IF NOT EXISTS sequence_landmarks(
      project_id TEXT NOT NULL REFERENCES projects(id), sequence_id TEXT NOT NULL, version TEXT NOT NULL,
      result TEXT NOT NULL, auto_mouth INTEGER NOT NULL, PRIMARY KEY(project_id,sequence_id)
    );
    CREATE TABLE IF NOT EXISTS sequence_attachments(
      project_id TEXT NOT NULL REFERENCES projects(id), sequence_id TEXT NOT NULL, fingerprint TEXT NOT NULL,
      settings TEXT NOT NULL, PRIMARY KEY(project_id,sequence_id,fingerprint)
    );
    CREATE TABLE IF NOT EXISTS sequence_motion_adjustments(
      project_id TEXT NOT NULL REFERENCES projects(id), sequence_id TEXT NOT NULL, fingerprint TEXT NOT NULL,
      speed REAL NOT NULL, intensity REAL NOT NULL, PRIMARY KEY(project_id,sequence_id,fingerprint)
    );
    CREATE TABLE IF NOT EXISTS sequence_output_settings(
      project_id TEXT PRIMARY KEY REFERENCES projects(id),fps INTEGER NOT NULL CHECK(fps IN (24,30))
    );
    CREATE INDEX IF NOT EXISTS seq_image_candidates ON imagegen_results(project_id,json_extract(meta,'$.sequenceKey')) WHERE state!='discarded';
  `);
  // What nobody has recorded for yet gets the present default narrator, a man.
  run(`UPDATE sequence_default_engine SET kind='edge-cast-man' WHERE kind='edge-cast' AND project_id NOT IN (SELECT project_id FROM sequence_audio UNION SELECT project_id FROM sequence_audio_pending)`);
  // Additive: the approved composition keeps a snapshot of its shots. Approvals made before this column exist fall back to the current shots.
  if(!all('PRAGMA table_info(sequence_compose_approvals)').some(column=>column.name==='snapshot'))store.exec('ALTER TABLE sequence_compose_approvals ADD COLUMN snapshot TEXT');
  // Additive and idempotent for databases created before cue fades.
  // Voice profile text beside pace and pauses (prompt-only: it never changes a recording's key).
  for(const [name,type] of [['description',"TEXT NOT NULL DEFAULT ''"],['style',"TEXT NOT NULL DEFAULT ''"],['emotion',"TEXT NOT NULL DEFAULT ''"],['pronunciations',"TEXT NOT NULL DEFAULT '[]'"]])if(!all('PRAGMA table_info(sequence_voice_delivery)').some(c=>c.name===name))store.exec('ALTER TABLE sequence_voice_delivery ADD COLUMN '+name+' '+type);
  for(const name of ['fade_in','fade_out'])if(!all('PRAGMA table_info(sequence_audio_mix)').some(c=>c.name===name))store.exec('ALTER TABLE sequence_audio_mix ADD COLUMN '+name+' REAL NOT NULL DEFAULT 0');
  if(!all('PRAGMA table_info(sequence_motion_adjustments)').some(c=>c.name==='camera'))store.exec('ALTER TABLE sequence_motion_adjustments ADD COLUMN camera TEXT');
  if(!all('PRAGMA table_info(sequence_shot_approvals)').some(c=>c.name==='motion_basis'))store.exec('ALTER TABLE sequence_shot_approvals ADD COLUMN motion_basis TEXT');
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
  function analyzeLandmarks(id,body){
    const loaded=load(id);
    const shot=loaded.shots.find(q=>q.sequences.some(s=>s.id===body?.sequenceId&&s.kind==='character'));
    if(!shot?.localSceneId)throw err(400,'Select one character sequence.');
    if(body.enableMouth===true&&!shot.sequences.some(s=>s.kind==='dialogue'&&s.subjectId===shot.sequences.find(x=>x.id===body.sequenceId).subjectId))
      throw err(400,'Add a timed dialogue sequence for this character first.');
    const frames=currentFrames(loaded,body.sequenceId);
    if(!frames)throw err(409,'Prepare and approve each frame of the selected character sequence first.');
    const cached=loaded.landmarks.get(body.sequenceId);
    if(body.enableMouth===true&&cached?.frames?.some(r=>r.face)){
      if(lock.holder()?.kind==='sequence-landmarks')throw err(409,'Wait for landmark analysis to finish.');
      run('UPDATE sequence_landmarks SET auto_mouth=1 WHERE project_id=? AND sequence_id=?',id,body.sequenceId);
      invalidate(id);publish();return {ready:true};
    }
    const job=randomUUID(),version=frameSignature(frames),sceneId=shot.localSceneId;
    if(!lock.acquire('sequence-landmarks',job))throw err(409,'Wait for the active media job to finish.');
    try{tx(()=>{
      run('INSERT INTO jobs(id,scene_id,name,state,stage,done,total,created,updated,detail) VALUES (?,?,?,?,?,?,?,?,?,?)',job,sceneId,'Analyze sequence landmarks','running','Analyzing approved artwork locally',null,null,Date.now(),Date.now(),null);
      rememberJob(job,id,'landmarks',body);
    });}
    catch(e){lock.release(job);throw e;}
    const controller=new AbortController(),task={controller,promise:null};
    active.set(job,task);publish();
    const beat=setInterval(()=>lock.beat(job),10_000);beat.unref?.();
    task.promise=(async()=>{
      try{
        const result=await detectLandmarks(frames.map(f=>({path:join(media,f.asset_id),crop:f.geometry})),controller.signal);
        const found=result.some(r=>r.face||r.hands.left||r.hands.right||Object.keys(r.pose).length);
        if(!found||body.enableMouth===true&&!result.some(r=>r.face))throw err(422,'No usable landmarks were found. Try a larger, clearer character view or keep the manual anchors.');
        const latest=currentFrames(load(id),body.sequenceId);
        if(!latest||frameSignature(latest)!==version)throw err(409,'Approved frames changed during analysis. The new result was not saved.');
        const keep=loaded.landmarks.get(body.sequenceId)?.autoMouth&&result.some(r=>r.face);
        tx(()=>{
          run(`INSERT INTO sequence_landmarks VALUES (?,?,?,?,?) ON CONFLICT(project_id,sequence_id) DO UPDATE SET
            version=excluded.version,result=excluded.result,auto_mouth=excluded.auto_mouth`,id,body.sequenceId,version,JSON.stringify(result),body.enableMouth===true||keep?1:0);
          run("UPDATE jobs SET state='completed',stage='Landmarks ready',updated=? WHERE id=?",Date.now(),job);
          run('INSERT INTO notices VALUES (?,?,?,?,?,0)',randomUUID(),job,'Sequence landmarks ready','Inspect the results before approving animation.',Date.now());
        });
        invalidate(id);
      }catch(e){
        const cancelled=controller.signal.aborted,detail=cancelled?'Cancelled. Previous analysis was kept.':e instanceof CreativeError?e.message:'Local landmark analysis did not finish.';
        run('UPDATE jobs SET state=?,stage=?,detail=?,updated=? WHERE id=?',cancelled?'cancelled':'failed',cancelled?'Cancelled':'Landmarks unavailable',detail,Date.now(),job);
      }finally{clearInterval(beat);lock.release(job);active.delete(job);publish();exporter?.kick?.();}
    })();
    return {id:job};
  }
  function disableMouth(id,body){
    const loaded=load(id);
    if(!loaded.landmarks.has(body?.sequenceId))throw err(404,'No automatic mouth artwork is active for that sequence.');
    if(lock.holder()?.kind==='sequence-landmarks')throw err(409,'Wait for landmark analysis to finish.');
    run('UPDATE sequence_landmarks SET auto_mouth=0 WHERE project_id=? AND sequence_id=?',id,body.sequenceId);
    invalidate(id);publish();return {sequenceId:body.sequenceId};
  }
  const visualReviewBasis=(frame,candidateId)=>hash(['visual-review-v1',frame.fingerprint,candidateId,frame.prompt,frame.negative,frame.visualContext??null,frame.uses]);
  function candidateVisualReview(id,frame,candidateId,records){
    if(!frame.fullFrame)return {};
    const basis=visualReviewBasis(frame,candidateId);
    const saved=records?records.get(frame.fingerprint+':'+candidateId+':'+basis):get('SELECT review FROM sequence_visual_reviews WHERE project_id=? AND fingerprint=? AND candidate_id=? AND basis=?',id,frame.fingerprint,candidateId,basis)?.review;
    const requiredCriteria=[];
    if(frame.guidedReview){
      const context=frame.visualContext,identities=context?.identities??[];
      if(identities.some(i=>i.kind==='character'))requiredCriteria.push('identity');
      if(identities.some(i=>i.kind==='background'||i.kind==='object'))requiredCriteria.push('environment');
      if(context?.stateIndex>0&&context.state!==context.previousState)requiredCriteria.push('progression');
      if(frame.compiler?.visibleText)requiredCriteria.push('text');
      const candidate=get('SELECT meta FROM imagegen_results WHERE project_id=? AND id=?',id,candidateId);
      if(candidate&&JSON.parse(candidate.meta).reference)requiredCriteria.push('reference');
    }
    const review=saved?JSON.parse(saved):null;
    const applicableReview=!!review&&requiredCriteria.every(key=>review.checks?.[key]==='pass'||review.checks?.[key]==='issue');
    return {visualReviewBasis:basis,visualReview:review?.status==='accepted'&&!applicableReview?null:review,requiredVisualCriteria:requiredCriteria,applicableReview};
  }
  function saveVisualReview(id,body){
    if(typeof body?.candidateId!=='string'||typeof body.fingerprint!=='string'||typeof body.basis!=='string'||body.confirm!==true)throw err(400,'Select the exact saved artwork and explicitly confirm its visual review.');
    if(body.acknowledge!==true&&(typeof body.notes!=='string'||body.notes.length>1500))throw err(400,'Review notes must be text up to 1500 characters.');
    const {plan,byKey,bindings}=load(id,{candidateId:body.candidateId});
    const frame=plan.assets.find(a=>a.fingerprint===body.fingerprint&&a.fullFrame);
    if(!frame||!(byKey.get(frame.fingerprint)??[]).some(c=>c.id===body.candidateId))throw err(404,'Choose a current complete-shot candidate in this project.');
    const basis=visualReviewBasis(frame,body.candidateId);
    if(body.basis!==basis)throw err(409,'The artwork directions changed. Reload and review the current version.');
    let review;
    if(body.acknowledge===true){
      const prior=candidateVisualReview(id,frame,body.candidateId).visualReview;
      if(prior?.status!=='needs-correction'||prior.override||prior.reviewedAt!==body.reviewedAt)throw err(409,'The failed visual assessment changed. Review this exact version again.');
      if(typeof body.overrideReason!=='string'||!body.overrideReason.trim()||body.overrideReason.length>500)throw err(400,'Explain why this visual issue is acceptable before acknowledging it.');
      review={...prior,override:{reason:body.overrideReason.trim(),acknowledgedAt:Date.now()}};
    }else{
      let outcome;try{outcome=validateVisualReview(body.checks,candidateVisualReview(id,frame,body.candidateId).requiredVisualCriteria);}catch(e){throw err(400,e.message);}
      review={...outcome,basis,notes:body.notes.trim(),reviewedAt:Date.now()};
    }
    tx(()=>{
      run('INSERT INTO sequence_visual_reviews VALUES (?,?,?,?,?) ON CONFLICT(project_id,fingerprint,candidate_id,basis) DO UPDATE SET review=excluded.review',id,frame.fingerprint,body.candidateId,basis,JSON.stringify(review));
      if(bindings.get(frame.fingerprint)?.original_id===body.candidateId&&review.status==='needs-correction'&&!review.override){
        for(const shotId of new Set(frame.uses.map(u=>u.shotId)))run('DELETE FROM sequence_shot_approvals WHERE project_id=? AND shot_id=?',id,shotId);
        run('DELETE FROM sequence_compose_approvals WHERE project_id=?',id);
        // A rejected active image cannot remain the selected scene version. Preserve its historical snapshot.
        const rejected=JSON.stringify(bindings.get(frame.fingerprint).asset_id);
        run(`DELETE FROM sequence_scene_heads AS h WHERE project_id=? AND EXISTS (
          SELECT 1 FROM sequence_scene_versions v WHERE v.project_id=h.project_id AND v.scene_id=h.scene_id
          AND v.fps=h.fps AND v.format=h.format AND v.fingerprint=h.fingerprint AND instr(v.snapshot,?)>0)`,id,rejected);
      }
    });
    invalidate(id);publish();return {visualReview:review,message:review.override?'Visual issue acknowledged for this exact version. Review and approve the shot separately.':review.status==='needs-correction'?'Visual assessment saved. An unresolved visual issue blocks approval of shots using this image; preview remains available.':'Visual assessment saved. Technical artwork and shot approval remain separate.'};
  }
  function artworkCandidates(loaded,frame){
    return (loaded.byKey.get(frame.fingerprint)??[]).map(c=>({...c,prepared:loaded.byVersion.get(frame.fingerprint+':'+c.id)??null}));
  }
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
  function lifecycle(loaded,frame,candidates=artworkCandidates(loaded,frame),operation=null){
    return resolveArtworkLifecycle({binding:loaded.bindings.get(frame.fingerprint),candidates,referenceOutdated:frame.referenceOutdated,operation,visualRequired:frame.fullFrame===true});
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
    const visualEffects=motionEffects.rows(id),shotsWithEffects=shots.map(q=>({...q,visualEffects:visualEffects.filter(effect=>effect.shotId===q.id)}));
    return {...plan,format:loaded.project.format,placements:placements.list(id,planShots(loaded)),intro:placements.intro(id),usualIntro:placements.usual(),levels:levelsOf(id),stickSounds:stickSoundSheet(id,loaded.draft),...stickSheet(loaded.draft),...voiceAdvice(id,loaded,audioRows(id,loaded,{})),audioPlan:audioPlan(id,loaded),syncReport:syncReport(id,loaded),sources:sources?sources.list(id):[],captions:{enabled:loaded.config.captions!==false,styles:captionStyles(id),cues:captionRows(id,loaded)},preflight,artworkCounts,staleClips,openingFrameApproval:{enabled:openings.length>0,openings,waiting:openingWaiting,readyMissing:opening.ready.length},nativeCutout:process.platform==='darwin',selectedFps:fps,world3d:loaded.config.world3d??null,renderingStyle:migrateVisualConfig(loaded.config,loaded.draft.artDirection?.fields).renderingStyle,preparationResults,failedPreparation,artisticDirection:[migrateVisualConfig(loaded.config,loaded.draft.artDirection?.fields).visualTheme,...Object.entries(loaded.draft.artDirection?.fields??{}).filter(([label,value])=>label!=='Art style'&&typeof value==='string'&&value.trim()).map(([label,value])=>label+': '+value.trim().replace(/[.;]+$/,''))].filter(Boolean).join('; '),referenceReadiness,missingReferences,voiceUpgrades:voiceUpgrades(id),voiceOptions:[...(cloneLanguages[language]?(voices?.offered?.(cloneLanguages[language])??[]).map(v=>({id:'clone:'+v.id,label:v.name,profileId:v.profileId,quality:'clone',engine:v.engine,modelId:v.modelId,...(language==='English'?{}:{experimental:true})})):[]),...voiceOptions().filter(v=>v.engine==='edge'?edgeFits(v.id,language):language==='English')],recoveredShots:loaded.recovered,referenceCandidates,references:references.map(r=>r.chosen_asset_id?{...r,chosenMime:get('SELECT mime FROM assets WHERE id=?',r.chosen_asset_id)?.mime??null}:r),referenceNeeds,summary:{...plan.summary,missing},shots:shotsWithEffects,audio,approvals,sceneVersions:sceneVersionSummaries(id,loaded,approvals),landmarks:landmarkReport,attachments:Object.fromEntries(attachments),adjustments:Object.fromEntries(adjustments),budget:Number.isFinite(budget)?budget:null,assets:artworkRows.map(row=>({...row,continuityReview:continuityReviews.has(row.fingerprint)}))};
  }
  function candidateHistory(id,fingerprint,before,skip=[]){
    const {plan,byVersion,staleSources}=load(id);
    const frame=plan.assets.find(a=>a.fingerprint===fingerprint);
    if(!frame)throw err(404,'This frame is not part of the approved plan.');
    const cursor=before==null?Number.MAX_SAFE_INTEGER:Number(before);
    if(!Number.isSafeInteger(cursor)||cursor<1)throw err(400,'Invalid version history cursor.');
    if(skip.length>12||skip.some(x=>!/^[-0-9a-f]{36}$/.test(x)))throw err(400,'Invalid saved version selection.');
    const omit=skip.length?' AND r.id NOT IN ('+skip.map(()=>'?').join(',')+')':'';

    const rows=all(`SELECT r.rowid AS cursor,r.id,r.meta,r.scene_id,a.mime FROM imagegen_results r JOIN assets a ON a.id=r.id
      WHERE r.project_id=? AND (json_extract(r.meta,'$.sequenceKey') IN (?,?) OR json_extract(r.meta,'$.frameBaseKey')=?) AND r.state!='discarded'
      AND json_extract(r.meta,'$.matteOf') IS NULL AND r.rowid<?${omit} ORDER BY r.rowid DESC LIMIT 9`,id,fingerprint,frame.baseFingerprint,frame.baseFingerprint,cursor,...skip);
    const page=rows.slice(0,8);
    return {items:page.map(r=>{const meta=JSON.parse(r.meta);return {id:r.id,mime:r.mime,sceneId:r.scene_id,alpha:meta.alpha,model:meta.model,meta,outdated:meta.sequenceKey!==fingerprint,sourceOutdated:staleSources.has(r.id),...(meta.sequenceKey===fingerprint?candidateVisualReview(id,frame,r.id):{}),prepared:byVersion.get(meta.sequenceKey+':'+r.id)??null};}),
      next:rows.length>8?page.at(-1).cursor:null};
  }
  function frameDestination(id,fingerprint){
    const {plan,shots}=load(id);
    const asset=plan.assets.find(x=>x.fingerprint===fingerprint);
    if(!asset)throw err(404,'This image requirement is no longer part of the approved plan.');
    const scene=shots.find(q=>q.id===asset.uses[0].shotId)?.localSceneId;
    if(!scene)throw err(409,'The linked production scene no longer exists.');
    return scene;
  }
  /** Phase 3A: the authored prompt of one planned picture, copied unchanged. No AI request, no word budget. */
  /** Phase 5: the complete external prompt of a picture: the same identity, style and composition as generation, with no word budget.
   * A picture without the compiled record (not a full-frame picture) falls back to the authored prompt, copied unchanged. */
  function externalFramePrompt(id,fingerprint,profile='universal'){
    if(!isExternalProfileForMedia(profile,'image'))throw err(400,'Choose an image prompt profile.');
    const loaded=load(id),{plan}=loaded;
    const asset=plan.assets.find(x=>x.fingerprint===fingerprint);
    if(!asset)throw err(404,'This picture is no longer part of the approved plan.');
    const external=plan.externalPrompts?.get(fingerprint);
    if(external){
      const manifest=pictureReferenceManifest(id,plan,asset);
      const attachmentText=manifest.attachments.length?'\n\nRecommended reference attachments\nAttach these approved images separately. They are listed here by filename; copying this text does not attach image files.\n'+manifest.attachments.map((item,index)=>`Reference ${index+1} — ${item.label} (${item.filename}): ${item.purpose}`).join('\n'):'';
      const positive=String(external.positive??'').trim()+attachmentText;
      if(!positive)throw err(409,'This picture has no written prompt yet.');
      const negative=String(external.negative??'').trim();
      const result={assetType:external.assetType??'keyframe',positive,negative,attachments:manifest.attachments,warnings:[...(external.warnings??[]),...manifest.warnings],manualOverride:external.manualOverride===true};
      result.warnings.push(...validateExternalPrompt(result));
      const formatted=profileExternalPrompt(result,profile);
      return {fingerprint,name:asset.name,...formatted,profile:'external',compilerVersion:external.compilerVersion,renderingStyle:renderingStyleOf(loaded),omitted:external.omissions.map(o=>o.field),
        words:positive.split(/\s+/).filter(Boolean).length,
        aspectRatio:external.aspectRatio,stateAt:external.stateAt,compilerVersion:external.compilerVersion,
        note:'A structured external prompt built from the approved shot and visual state. Download the listed references separately; copying the prompt does not attach files.'};
    }
    const positive=String(asset.prompt??'').trim();
    if(!positive)throw err(409,'This picture has no written prompt yet.');
    const negative=String(asset.negative??'').trim();
    return {fingerprint,name:asset.name,profile:'authored',positive,negative,omitted:[],
      words:positive.split(/\s+/).filter(Boolean).length,
      note:'The authored prompt for this picture, copied unchanged.'};
  }
  /** Phase 7: the approved reference images used to generate this picture, for the prompt dialog. View only; not an editing surface. */
  function pictureReferences(id,fingerprint){
    const {plan}=load(id);
    const asset=plan.assets.find(x=>x.fingerprint===fingerprint);
    if(!asset)throw err(404,'This picture is no longer part of the approved plan.');
    const manifest=pictureReferenceManifest(id,plan,asset);
    return {fingerprint,...manifest,references:manifest.attachments.map(({entryId,assetId,title})=>({id:entryId,assetId,title}))};
  }
  function pictureReferenceManifest(projectId,plan,asset){
    const keys=[...new Set(asset.libraryReferenceIds??[])];
    if(!keys.length)return {attachments:[],warnings:[]};
    const placeholders=keys.map(()=>'?').join(',');
    const rows=all(`SELECT l.id,l.asset_id,l.title,l.role,l.approved,l.parent_id,l.digest,a.mime FROM library_entries l LEFT JOIN assets a ON a.id=l.asset_id WHERE l.id IN (${placeholders}) ORDER BY l.id`,...keys);
    return buildExternalAttachmentManifest({keys,rows,identities:asset.visualContext?.identities??[],isStale:libraryId=>imagegen.requirements?.staleLibrary(projectId,libraryId)??false});
  }
  /** Phase 3B: where a video for an opening frame must play. 'opening' ends at the next state boundary from the schedule;
   * 'shot' covers the whole shot. An opening interval that the schedule cannot define is refused rather than guessed. */
  function openingCoverage(id,fingerprint,coverage,loaded=load(id)){
    const {plan,shots}=loaded;
    const sequence=openingSequences(plan).find(s=>s.assets[0]===fingerprint);
    const asset=plan.assets.find(x=>x.fingerprint===fingerprint);
    if(!sequence||!asset)throw err(404,'This picture is not an opening frame in the approved plan.');
    const shot=shots.find(q=>q.id===asset.uses[0]?.shotId);
    if(!(shot?.seconds>0))throw err(409,'The shot length is not available for this opening frame.');
    const shotSeconds=shot.seconds,start=0;
    if(coverage==='shot')return {coverage:'shot',startSeconds:start,endSeconds:shotSeconds,requiredSeconds:shotSeconds,shotSeconds};
    if(coverage!=='opening')throw err(400,'Choose the opening interval or the entire shot.');
    // The states come from the shot's own sequence (the plan entry does not carry them).
    const draft=shot.sequences?.find(x=>x.id===sequence.sequenceId);
    const poses=draft?.poses??[],timing={start:draft?.start??0,end:draft?.end??shotSeconds};
    // Same frame count as the keyframe times the production screen shows (the planned pictures of this sequence).
    const count=sequence.assets.length;
    const boundary=poses.length>1&&count>1?keyframeSeconds({...timing,poses,fullFrame:true},count,1,30,false):null;
    if(!(boundary>timing.start)||boundary>=shotSeconds)throw err(409,'The opening interval cannot be read from the schedule. Upload the video for the entire shot instead.','coverage_unresolved');
    return {coverage:'opening',startSeconds:timing.start,endSeconds:boundary,requiredSeconds:boundary-timing.start,shotSeconds};
  }
  /** Phase 4: where a keyframe video must play. A keyframe runs from its own time to the next keyframe, or to the end of its sequence. */
  function keyframeCoverage(id,fingerprint,coverage,loaded=load(id)){
    if(coverage!=='keyframe')throw err(400,'Keyframe video uses keyframe coverage.');
    const {plan,shots}=loaded;
    const sequence=openingSequences(plan).find(s=>s.assets.includes(fingerprint));
    const asset=plan.assets.find(x=>x.fingerprint===fingerprint);
    if(!sequence||!asset||sequence.assets[0]===fingerprint)throw err(404,'This picture is not a keyframe of an animated shot in the approved plan.');
    const shot=shots.find(q=>q.id===asset.uses[0]?.shotId);
    if(!(shot?.seconds>0))throw err(409,'The shot length is not available for this keyframe.');
    const draft=shot.sequences?.find(x=>x.id===sequence.sequenceId);
    const poses=draft?.poses??[],timing={start:draft?.start??0,end:draft?.end??shot.seconds};
    const count=sequence.assets.length,index=sequence.assets.indexOf(fingerprint);
    if(poses.length<2||count<2)throw err(409,'The schedule cannot define this keyframe interval. Upload its picture instead.','coverage_unresolved');
    const at=i=>keyframeSeconds({...timing,poses,fullFrame:true},count,i,30,false);
    const start=at(index),end=index+1<count?at(index+1):timing.end;
    if(!(start>=timing.start)||!(end>start)||end>shot.seconds+1e-9)throw err(409,'The schedule cannot define this keyframe interval. Upload its picture instead.','coverage_unresolved');
    return {coverage:'keyframe',startSeconds:start,endSeconds:end,requiredSeconds:end-start,shotSeconds:shot.seconds};
  }
  /** Resolve alternate saved-video coverage using the approved sequence and existing coverage resolver. */
  function videoCoverageTarget(id,fingerprint,mode){
    if(!['frame','shot'].includes(mode))throw err(400,'Choose this frame only or the entire shot.');
    const loaded=load(id),sequence=openingSequences(loaded.plan).find(seq=>seq.assets.includes(fingerprint));
    if(!sequence)throw err(409,'The saved video no longer belongs to a current animated shot.');
    const key=mode==='shot'?sequence.assets[0]:fingerprint;
    const kind=key===sequence.assets[0]?'opening':'keyframe';
    const coverage=mode==='shot'?'shot':kind==='opening'?'opening':'keyframe';
    return {targetKind:kind,targetKey:key,...(coverage==='keyframe'?keyframeCoverage(id,key,coverage,loaded):openingCoverage(id,key,coverage,loaded))};
  }
  /** Phase 5 video profile: the text for an opening or keyframe video. It starts from this picture's external prompt, moves from its
   * state to the state of the next picture (or the shot's last picture for the entire shot), keeps what the plan says to keep, and
   * uses the same interval as the upload check, so the copied length matches what the upload needs. */
  function videoPrompt(id,fingerprint,coverage,profile='universal-video'){
    if(!isExternalProfileForMedia(profile,'video'))throw err(400,'Choose a video prompt profile.');
    const loaded=load(id),{plan,shots}=loaded;
    const sequence=openingSequences(plan).find(s=>s.assets.includes(fingerprint));
    const asset=plan.assets.find(x=>x.fingerprint===fingerprint);
    if(!sequence||!asset)throw err(404,'This picture is not an opening frame or a keyframe in the approved plan.');
    const opening=sequence.assets[0]===fingerprint;
    if(opening&&coverage!=='opening'&&coverage!=='shot')throw err(400,'Choose the opening interval or the entire shot.');
    if(!opening&&coverage!=='keyframe')throw err(400,'Keyframe video uses keyframe coverage.');
    const interval=opening?openingCoverage(id,fingerprint,coverage,loaded):keyframeCoverage(id,fingerprint,coverage,loaded);
    const project=get('SELECT format FROM projects WHERE id=?',id);
    const startPrompt=plan.externalPrompts?.get(fingerprint);
    if(!startPrompt?.positive)throw err(409,'This picture has no resolved external visual state.');
    const index=sequence.assets.indexOf(fingerprint);
    const endFingerprint=coverage==='shot'?sequence.assets[sequence.assets.length-1]:(sequence.assets[index+1]??fingerprint);
    const endAsset=plan.assets.find(x=>x.fingerprint===endFingerprint),from=asset.visualContext?.state?.trim()??'',to=endAsset?.visualContext?.state?.trim()??'';
    const shot=shots.find(q=>q.id===asset.uses[0]?.shotId),frameSequence=shot?.sequences.find(item=>item.id===sequence.sequenceId);
    const lastIndex=coverage==='shot'?sequence.assets.length-1:Math.min(index+1,sequence.assets.length-1);
    const selectedFrames=sequence.assets.slice(index,lastIndex+1).map(key=>plan.assets.find(item=>item.fingerprint===key)).filter(Boolean);
    const subjectMovements=[];
    for(const frame of selectedFrames){
      const subjectStates=frame.visualContext?.subjectStates??[];
      for(const state of subjectStates){
        const subject=frame.visualContext?.identities?.find(item=>item.id===state.identityId)?.name??state.identityId;
        const detail=[state.action&&`action: ${state.action}`,state.pose&&`pose: ${state.pose}`,state.expression&&`expression: ${state.expression}`,state.placement&&`placement: ${state.placement}`].filter(Boolean).join('; ');
        if(detail)subjectMovements.push(`${subject}: ${detail}`);
      }
    }
    // Movement steps are text-only progression, timed from the start of the interval. They add no picture requirement.
    const stepStates=motionStepStates(shot?.motionIntents??[],interval.startSeconds,interval.endSeconds);
    // The planned movements that overlap this interval, with their timing from the start of the interval. They were planned but never reached the prompt.
    for(const intent of shot?.motionIntents??[]){
      if(!(intent.start<interval.endSeconds&&intent.end>interval.startSeconds)||!intent.visible?.trim())continue;
      const startAt=Math.max(0,intent.start-interval.startSeconds),endAt=Math.min(intent.end,interval.endSeconds)-interval.startSeconds;
      subjectMovements.push(`${intent.visible.trim()} (from ${startAt.toFixed(1)}s to ${endAt.toFixed(1)}s)`);
    }
    if(from&&to&&from!==to)subjectMovements.unshift(`Progress from the approved starting state “${from}” to the approved ending state “${to}”.`);
    const environmentMovements=(shot?.sequences??[]).filter(item=>item.id!==sequence.sequenceId&&['environment','object','lighting','background','midground','foreground'].includes(item.kind)&&item.action?.trim()).map(item=>`${item.kind}: ${item.action.trim()}`);
    const cameraDirection=[...(shot?.camera?.trim()?[`Approved shot camera direction: ${shot.camera.trim()}`]:[]),...(shot?.sequences??[]).filter(item=>item.kind==='camera'&&item.action?.trim()).map(item=>item.action.trim())];
    const dialogueDirection=(shot?.sequences??[]).filter(item=>['dialogue','narration'].includes(item.kind)).flatMap(item=>[item.description,item.action].filter(value=>value?.trim()).map(value=>`${item.kind}: ${value.trim()}`));
    const continuity=[asset.visualContext?.preserve,frameSequence?.continuity,shot?.fields?.Continuity].filter(value=>value?.trim()).map(value=>value.trim());
    const still=typeof shot?.intentionalStill?.reason==='string'&&!!shot.intentionalStill.reason.trim();
    // The intermediate states, timed from the start of this interval. The first and last states are already given as the starting and ending states.
    const frameStates=selectedFrames.map(item=>({at:plan.externalPrompts?.get(item.fingerprint)?.stateAt,text:String(item.visualContext?.state??'').trim()}))
      .filter(item=>Number.isFinite(item.at)&&item.text&&item.text!==from&&item.text!==to);
    const timedStates=[...frameStates,...stepStates];
    const compile=compileExternalVideo({coverage:interval.coverage,renderingStyle:renderingStyleOf(loaded),aspectRatio:project?.format??null,timedStates,
      subjectHasPeople:asset.visualContext?.identities?.some(item=>item.kind==='character')??false,
      durationSeconds:interval.requiredSeconds,startSeconds:interval.startSeconds,endSeconds:interval.endSeconds,startState:from,endingState:to,
      subjectMovements:[...new Set(subjectMovements)],environmentMovements:[...new Set(environmentMovements)],cameraDirection:[...new Set(cameraDirection)],continuity:[...new Set(continuity)],dialogueDirection,still,
      negativeInstructions:startPrompt.negative,generatorProfile:profile});
    compile.warnings.push(...validateExternalPrompt({assetType:'video',positive:compile.positive,negative:compile.negative,attachments:compile.attachments,
      durationSeconds:compile.durationSeconds,requiredDurationSeconds:interval.requiredSeconds}));
    const formatted=profileExternalPrompt(compile,profile);
    // Everything the clip needs, not just what its first picture needs: the identities and pictures of every state it covers.
    const identities=selectedFrames.flatMap(frame=>frame.visualContext?.identities??[]);
    const libraryReferenceIds=[...new Set(selectedFrames.flatMap(frame=>frame.libraryReferenceIds??[]))];
    const seconds=interval.requiredSeconds,manifest=pictureReferenceManifest(id,plan,{libraryReferenceIds,visualContext:{identities}});
    const frameName=item=>{const at=sequence.assets.indexOf(item.fingerprint);return at?'Keyframe '+at:'Opening Frame';};
    const frameAttachments=[],notReady=[];
    for(const item of selectedFrames){
      const media=item.assetId&&get('SELECT mime FROM assets WHERE id=?',item.assetId);
      if(!media){notReady.push(frameName(item));continue;}
      if(frameAttachments.some(other=>other.assetId===item.assetId))continue;
      const role=item.fingerprint===fingerprint?'approved starting frame':item.fingerprint===endFingerprint?'approved ending frame':'approved keyframe '+sequence.assets.indexOf(item.fingerprint);
      const filename=`wanderhub-${role.replaceAll(' ','-')}-${item.assetId.slice(0,8)}.${({ 'image/png':'png','image/jpeg':'jpg','image/webp':'webp' })[media.mime]??'img'}`;
      frameAttachments.push({assetId:item.assetId,versionId:item.assetId,filename,label:role,subject:item.name,role,approvalStatus:'approved',purpose:'Use this exact approved frame as a visual state reference.',entryId:item.assetId,available:true,title:role});
    }
    // The shot's characters, objects and place, as the image prompt lists them. An approved picture is attached even when no
    // single state names it; the rest are named, so nothing the clip needs is left out silently.
    const cast=shot?.cast??[],saved=imagegen.requirements?.list().filter(row=>row.project_id===id)??[];
    const castAttachments=[],waiting=[];
    for(const item of shotReferences(cast,saved)){
      const kind=item.kind==='background'?'environment':item.kind;
      if(item.need!=='attach'){waiting.push(`${item.name} (${kind})`);continue;}
      if(manifest.attachments.some(other=>other.assetId===item.assetId))continue;
      const role={character:'character identity',object:'object appearance',background:'environment design'}[item.kind];
      castAttachments.push({assetId:item.assetId,versionId:item.assetId,filename:item.file,label:item.name,subject:item.name,role,approvalStatus:'approved',purpose:`Preserve the approved ${kind}’s appearance.`,entryId:item.id,available:true,title:item.name});
    }
    for(const name of unlistedCast(cast,saved))waiting.push(name);
    const attachments=[...manifest.attachments,...castAttachments,...frameAttachments],warnings=[...formatted.warnings,...manifest.warnings];
    const missingLines=[...new Set([...waiting,...notReady])].map(name=>`- ${name} — no approved picture yet`);
    const attachmentText=attachments.length||missingLines.length?'\n\nRequired references for this '+(coverage==='shot'?'shot':'interval')
      +(attachments.length?'\nAttach these approved images separately; copying the prompt does not attach files.\n'+attachments.map((item,i)=>`Reference ${i+1} — ${item.label} (${item.filename}): ${item.purpose}`).join('\n'):'')
      +(missingLines.length?'\n'+(attachments.length?'\nAlso required, but not ready to attach\n':'')+missingLines.join('\n'):''):'';
    const positive=formatted.positive+attachmentText;
    return {fingerprint,name:asset.name,profile:'video',generatorProfile:profile,assetType:'video',compilerVersion:formatted.compilerVersion,renderingStyle:formatted.renderingStyle,coverage:interval.coverage,startSeconds:interval.startSeconds,endSeconds:interval.endSeconds,requiredSeconds:seconds,
      durationSeconds:seconds,aspectRatio:project?.format??null,positive,negative:formatted.negative,prompt:positive,attachments,warnings,omitted:[],words:positive.split(/\s+/).filter(Boolean).length,
      note:'This deterministic prompt uses the approved movement and exact resolved coverage duration. Attach listed images separately; copying does not attach files.'};
  }
  /** The project's rendering style. A plan without its own copy used to fall back to 'Illustrated' for every prompt. */
  const renderingStyleOf=loaded=>migrateVisualConfig(loaded.config,loaded.draft.artDirection?.fields).renderingStyle;
  const isFullFrame=(id,fingerprint)=>load(id).plan.assets.find(x=>x.fingerprint===fingerprint)?.fullFrame===true;
  const requirementKind=role=>['character','expression','face','mouth'].includes(role)?'character':role==='object'?'object':'background';
  function requiredReferences(id,loaded,frames,references,candidates,missingOnly=false,includeApproved=false,conditioningOnly=false){
    const prefs=migrateVisualConfig(loaded.config).generation, rows=new Map(references.map(r=>[r.key,r])), owners=new Map(references.map(r=>[r.id,r]));
    const result=new Map();
    for(const frame of frames){
      const primaryRequired=frame.fullFrame&&frame.visualContext?.primaryConditioningId;
      const conditioningGate=conditioningOnly&&frame.fullFrame&&(frame.guidedReview||primaryRequired);
      const dependencies=conditioningGate?(frame.conditioningIdentity?[frame.conditioningIdentity]:[]):frame.fullFrame&&frame.visualContext?.explicitVisibility?frame.visualContext.identities.filter(i=>!anonymousImportance.includes(i.importance)):frame.fullFrame?loaded.draft.scenes.flatMap(scene=>scene.production.shots.filter(shot=>frame.uses.some(use=>use.shotId===shot.id)).flatMap(shot=>[
        ...(prefs.characterConsistency?loaded.draft.characters.filter(c=>shot.characterIds?.includes(c.identity?.id)).map(c=>({kind:'character',name:c.name})):[]),
        ...(prefs.environmentConsistency?[{kind:'background',name:scene.environment}]:[]),
        ...(loaded.draft.props??[]).filter(p=>shot.objectIds?.includes(p.id)).map(p=>({kind:'object',name:p.name,shotRequired:true}))
      ])):[{kind:requirementKind(frame.role),name:frame.subjectName}];
      // Broad generation/readiness scope includes every normal dependency plus
      // the same explicit conditioning identity that can block the narrow gate.
      const scopedDependencies=[...dependencies,...(!conditioningGate&&primaryRequired&&frame.conditioningIdentity?[frame.conditioningIdentity]:[])];
      for(const dependency of scopedDependencies){
      if(!dependency.name)continue;
      const kind=dependency.kind,key=kind+':'+dependency.name.trim().toLowerCase(),row=rows.get(key);
      const explicitlyRequired=!!primaryRequired&&frame.visualContext.primaryConditioningId===dependency.id;
      // An object a shot uses is required for its references; an object only visible in a shot stays optional.
      if(!explicitlyRequired&&(kind==='character'?!prefs.characterConsistency:kind==='background'?!prefs.environmentConsistency:!row?.required&&!dependency.shotRequired))continue;
      const owner=owners.get(row?.identity_source)??row;
      const roster=kind==='character'?loaded.draft.characters:kind==='background'?loaded.draft.environments:loaded.draft.props;
      const identity=roster?.find(x=>x.name===dependency.name),spec=identity?.identity??identity;
      const current=imagegen.requirements?.referenceFor(id,kind,dependency.name);
      const referenceIds=[...new Set([...(spec?.referenceIds??[]),...(current?.library_id?[current.library_id]:[])])];
      const renderingStyle=migrateVisualConfig(loaded.config,loaded.draft.artDirection?.fields).renderingStyle;
      const approved=referenceIds.some(ref=>imagegen.referenceCompatibility?.(id,ref,kind,renderingStyle).ok);
      if(approved&&!includeApproved)continue;
      if(missingOnly&&owner&&!needsGeneration(owner.referenceStatus))continue;
      const ownerKey=owner?.key??key;
      let need=result.get(ownerKey);
      if(!need){
        const matching=owner&&candidates.some(x=>x.requirement_id===owner.id&&!x.meta.inspection?.blocking?.length
          &&(x.meta.identityRevision?x.meta.identityRevision===owner.identityRevision:!owner.referenceStale));
        need={key:ownerKey,id:owner?.id??null,name:owner?.name??dependency.name,kind,stage:approved?'approved':owner?.referenceStatus==='approved'?'outdated':owner?.referenceStatus??(matching?'review':'missing'),frames:[]};
        result.set(ownerKey,need);
      }
      if(!need.frames.includes(frame.fingerprint))need.frames.push(frame.fingerprint);
      }
    }
    return [...result.values()];
  }
  function checkScope({shots},{sceneId,shotId,subjectId,sequenceId,actionId,requirementId,actionFrame,frame}){
    if(frame!==undefined&&(!sequenceId||!Number.isSafeInteger(frame)||frame<0))throw err(400,'Select one sequence and a valid frame.');
    if(actionFrame!==undefined&&(!sequenceId||!actionId||!Number.isSafeInteger(actionFrame)||actionFrame<0))throw err(400,'Select one action and a valid action frame.');
    if(requirementId!==undefined&&(typeof requirementId!=='string'||requirementId.length>128))throw err(400,'Invalid action requirement ID.');
    if(sceneId&&!shots.some(q=>q.sceneId===sceneId)||shotId&&!shots.some(q=>q.id===shotId)||sequenceId&&!shots.some(q=>q.sequences.some(s=>s.id===sequenceId)))throw err(404,'Production scope not found.');
    const selected=shots.filter(q=>(!sceneId||q.sceneId===sceneId)&&(!shotId||q.id===shotId)).flatMap(q=>q.sequences).filter(s=>!sequenceId||s.id===sequenceId);
    if(subjectId&&!selected.some(s=>s.subjectId===subjectId||s.actions?.some(a=>a.subjectId===subjectId)))throw err(404,'Subject scope not found.');
    if(actionId&&!selected.some(s=>s.actions?.some(a=>a.id===actionId)))throw err(404,'Action scope not found.');
    if(requirementId&&!selected.some(s=>s.actions?.length))throw err(404,'Action requirement scope not found.');
  }
  function generationBudget(loaded,count){
    const {plan,budget}=loaded;
    const occupied=plan.assets.filter(x=>!lifecycle(loaded,x).needsGeneration).length;
    return {requested:count,remaining:Number.isFinite(budget)?Math.max(0,budget-occupied):null,exceeds:count+occupied>budget,occupied,limit:Number.isFinite(budget)?budget:null};
  }
  /** The required references of a selection, for listing only. */
  function requiredReferenceList(id,body={}){
    const loaded=loadWithReferences(id);
    checkScope(loaded,body);
    const {sceneId,shotId,subjectId,sequenceId,actionId,requirementId,actionFrame,frame}=body;
    const scoped=generationScope(loaded.plan,{sceneId,shotId,subjectId,sequenceId,actionId,requirementId,actionFrame,frame,missingOnly:false});
    const references=imagegen.requirements?.list().filter(r=>r.project_id===id)??[];
    return {references:requiredReferences(id,loaded,scoped,references,imagegen.referenceResults(id),false,true).map(r=>({id:r.id,key:r.key,name:r.name,stage:r.stage}))};
  }
  async function processFrame(asset,candidate){
    const original=await readFile(join(media,candidate.id));
    // New artwork is opaque even where an older plan asks for transparency. Saved transparent images keep their crop.
    let geometry=describeFrame(original,asset.alpha&&!!candidate.alpha);
    if(['background','midground','foreground'].includes(asset.role))geometry={...geometry,x:0,y:0,width:geometry.w,height:geometry.h};
    return {geometry,assetId:candidate.id,digest:createHash('sha256').update(original).digest('hex')};
  }
  function scopedAssets(plan,scope){
    const {sceneId,shotId,sequenceId,fingerprint}=scope??{};
    return plan.assets.filter(a=>(!fingerprint||a.fingerprint===fingerprint)&&a.uses.some(u=>
      (!sceneId||u.sceneId===sceneId)&&(!shotId||u.shotId===shotId)&&(!sequenceId||u.sequenceId===sequenceId)));
  }
  function prepare(id,scope){
    const {plan,byKey,byVersion}=load(id,{candidateId:scope?.candidateId});
    if(scope?.candidateId&&!scope.fingerprint)throw err(400,'Select the artwork frame that matches this candidate.');
    if(scope?.refineCutout===true||scope?.segment===true)throw err(410,'WanderHub no longer makes cutouts. Saved artwork is unchanged.');
    let selections=null;
    if(scope?.selections!==undefined){
      if(!Array.isArray(scope.selections)||!scope.selections.length||scope.selections.length>120||scope.selections.some(x=>!x||typeof x.fingerprint!=='string'||typeof x.candidateId!=='string'))throw err(400,'Choose up to 120 exact prepared artwork candidates.');
      selections=new Map(scope.selections.map(x=>[x.fingerprint,x.candidateId]));
      if(selections.size!==scope.selections.length)throw err(400,'Each artwork can appear once in a preparation batch.');
    }
    const items=scopedAssets(plan,scope).filter(asset=>!selections||selections.has(asset.fingerprint)).flatMap(asset=>{
      const candidates=byKey.get(asset.fingerprint)??[];
      const candidateId=selections?.get(asset.fingerprint)??scope?.candidateId;
      const candidate=candidateId?candidates.find(c=>c.id===candidateId):candidates.find(currentCandidate);
      if(candidate&&(asset.referenceOutdated||!currentCandidate(candidate))){if(candidateId)throw err(409,'This artwork has an outdated source or reference. Upload a current picture instead.');return [];}
      return candidate&&!byVersion.has(asset.fingerprint+':'+candidate.id)?[{asset,candidate}]:[];
    });
    if(!items.length)throw err(409,nothingToPrepare);
    if(items.length>120)throw err(409,'Prepare up to 120 frames at a time. Choose a smaller scope.');
    const job=randomUUID(),sceneId=items[0].candidate.sceneId;
    // Preparing waits for a video render, another preparation, and any other job in this scene.
    if(lock.holder()?.kind==='export'||get("SELECT r.job_id FROM sequence_job_requests r JOIN jobs j ON j.id=r.job_id WHERE r.kind='prepare' AND j.state='running'")||get("SELECT id FROM jobs j WHERE j.scene_id=? AND j.state='running'",sceneId))
      throw err(409,'Wait for the current media job to finish.');
    try{
      tx(()=>{run('INSERT INTO jobs(id,scene_id,name,state,stage,done,total,created,updated,detail) VALUES (?,?,?,?,?,?,?,?,?,?)',job,sceneId,'Prepare sequence artwork','running','Checking images',0,items.length,Date.now(),Date.now(),null);
        rememberJob(job,id,'prepare',scope);for(const {asset,candidate} of items)run('INSERT INTO sequence_job_items VALUES (?,?,?,?,?,?,?)',job,id,asset.fingerprint,candidate.id,'pending',null,Date.now());});
    }catch(e){lock.release(job);throw e;}
    const controller=new AbortController();
    // A large selection can outlast the lock's 60 s staleness window.
    const heartbeat=setInterval(()=>lock.beat(job),10_000);heartbeat.unref();
    const task={controller,promise:null};
    active.set(job,task);publish();
    task.promise=(async()=>{
      let count=0,done=0;const failures=[];
      try{
        for(const {asset,candidate} of items){
          controller.signal.throwIfAborted();lock.beat(job);
          const label=asset.uses[0].sequenceId+' · frame '+(asset.uses[0].frame+1);
          run('UPDATE jobs SET stage=?,updated=? WHERE id=?','Preparing '+label,Date.now(),job);publish();
          try{
            const result=await processFrame(asset,candidate);
            controller.signal.throwIfAborted();
            run('INSERT OR IGNORE INTO sequence_frame_versions VALUES (?,?,?,?,?,?,?)',id,asset.fingerprint,candidate.id,result.assetId,JSON.stringify(result.geometry),result.digest,Date.now());
            run("UPDATE sequence_job_items SET state='completed',detail=NULL,updated=? WHERE job_id=? AND fingerprint=? AND candidate_id=?",Date.now(),job,asset.fingerprint,candidate.id);
            count++;
          }catch(e){
            if(controller.signal.aborted)throw e;
            const detail=String(e.message??'Unable to prepare frame.').slice(0,240);
            failures.push(label+': '+detail);
            run("UPDATE sequence_job_items SET state='failed',detail=?,updated=? WHERE job_id=? AND fingerprint=? AND candidate_id=?",detail,Date.now(),job,asset.fingerprint,candidate.id);
          }
          run('UPDATE jobs SET done=?,updated=? WHERE id=?',++done,Date.now(),job);publish();
        }
        const state=count?'completed':'failed',detail=failures.length?count+' prepared, '+failures.length+' failed. '+failures.slice(0,2).join('; '):null;
        tx(()=>{
          run('UPDATE jobs SET state=?,stage=?,detail=?,updated=? WHERE id=?',state,count?'Frames prepared':'No usable frames',detail,Date.now(),job);
          run('INSERT INTO notices VALUES (?,?,?,?,?,0)',randomUUID(),job,count?'Sequence images prepared':'Artwork preparation failed',detail??count+' images are ready for visual review.',Date.now());
        });
      }catch(e){
        run('UPDATE jobs SET state=?,stage=?,detail=?,updated=? WHERE id=?',controller.signal.aborted?'cancelled':'failed',controller.signal.aborted?'Cancelled':'Preparation stopped','Completed frame versions were preserved.',Date.now(),job);
      }finally{clearInterval(heartbeat);lock.release(job);active.delete(job);publish();exporter?.kick?.();}
    })();
    return {id:job};
  }
  function approveFrames(id,scope){
    const loaded=load(id,{candidateId:scope?.candidateId});
    const {plan,byKey,byVersion,bindings}=loaded;
    if(scope?.candidateId&&!scope.fingerprint)throw err(400,'Select the exact frame to replace.');
    // A recorded visual rejection is never approved over. Bulk approval skips it and says so; a single approval refuses it.
    const rejected=[];
    const rows=scopedAssets(plan,scope).flatMap(a=>{
      const binding=bindings.get(a.fingerprint);
      if(binding?.approved&&!scope?.candidateId)return [];
      const candidates=byKey.get(a.fingerprint)??[];
      if(scope?.candidateId){const exact=candidates.find(c=>c.id===scope.candidateId);if(exact&&(a.referenceOutdated||!currentCandidate(exact)))throw err(409,'This artwork has an outdated source or reference. Upload a current picture instead.');}
      if(a.referenceOutdated)return [];
      const selected=candidates.find(c=>currentCandidate(c)&&(scope?.candidateId?scope.candidateId===c.id:c.id!==binding?.original_id)&&byVersion.has(a.fingerprint+':'+c.id));
      const v=selected?byVersion.get(a.fingerprint+':'+selected.id):null;
      const recorded=v?candidateVisualReview(id,a,v.original_id).visualReview:null;
      if(recorded?.status==='needs-correction'&&!recorded.override){
        if(scope?.candidateId)throw err(409,'This artwork failed its visual review. Acknowledge the issue with a reason, then approve it.','needs_acknowledgement');
        rejected.push(a.fingerprint);return [];
      }
      return v?[v]:[];
    });
    if(!rows.length&&rejected.length)throw err(409,`${rejected.length} prepared picture${rejected.length===1?' needs':'s need'} correction. Acknowledge each visual issue with a reason, then approve it.`,'needs_acknowledgement');
    if(!rows.length)throw err(409,'No new prepared artwork in this scope. Prepare it before approving.');
    let dependentFrames=0;
    tx(()=>{
      const replaced=new Set();
      for(const v of rows){
        const prior=bindings.get(v.fingerprint);
        if(prior&&prior.original_id!==v.original_id)replaced.add(prior.original_id);
        run('DELETE FROM sequence_continuity_reviews WHERE project_id=? AND fingerprint=?',id,v.fingerprint);
        run(`INSERT INTO sequence_frames VALUES (?,?,?,?,?,?) ON CONFLICT(project_id,fingerprint) DO UPDATE SET
          original_id=excluded.original_id,asset_id=excluded.asset_id,updated=excluded.updated,approved=excluded.approved`,id,v.fingerprint,v.original_id,v.asset_id,Date.now(),Date.now());
        // Approving is your acceptance of this exact picture: the visual record says every required check passed.
        const frame=plan.assets.find(a=>a.fingerprint===v.fingerprint&&a.fullFrame);
        if(frame){
          const current=candidateVisualReview(id,frame,v.original_id),required=current.requiredVisualCriteria,prior=current.visualReview;
          const checks=Object.fromEntries(visualReviewCriteria.map(c=>[c.id,c.optional&&!required.includes(c.id)?'not-applicable':'pass']));
          // An acknowledged rejection keeps its original findings and reason beside the acceptance.
          const acknowledgedIssue=prior?.status==='needs-correction'?{status:prior.status,checks:prior.checks,notes:prior.notes,reviewedAt:prior.reviewedAt,override:prior.override??null}:undefined;
          const review={checks,status:'accepted',basis:visualReviewBasis(frame,v.original_id),notes:'Accepted when approved.',reviewedAt:Date.now(),...(acknowledgedIssue?{acknowledgedIssue}:{})};
          run('INSERT OR REPLACE INTO sequence_visual_reviews (project_id,fingerprint,candidate_id,basis,review) VALUES (?,?,?,?,?)',id,frame.fingerprint,v.original_id,review.basis,JSON.stringify(review));
        }
      }
      for(const seq of openingSequences(plan)){
        const opening=rows.find(row=>row.fingerprint===seq.assets[0]);
        const prior=opening&&bindings.get(opening.fingerprint);
        if(!prior?.approved||prior.original_id===opening.original_id)continue;
        for(const key of new Set(seq.assets.slice(1))){
          if(key===opening.fingerprint||!lifecycle(loaded,plan.assets.find(a=>a.fingerprint===key)).hasArtwork)continue;
          run('INSERT OR IGNORE INTO sequence_continuity_reviews VALUES (?,?)',id,key);
          const child=bindings.get(key);
          if(child?.approved){replaced.add(child.original_id);dependentFrames++;}
          run('UPDATE sequence_frames SET approved=NULL WHERE project_id=? AND fingerprint=?',id,key);
        }
      }
      // Approved descendants conditioned on an earlier frame are stale after
      // that frame is replaced. Keep their versions for inspection and restore.
      while(replaced.size){
        const old=[...replaced];replaced.clear();
        for(const originalId of old)for(const child of all(`SELECT f.fingerprint,f.original_id FROM sequence_frames f
          JOIN imagegen_results r ON r.id=f.original_id WHERE f.project_id=? AND f.approved IS NOT NULL
          AND json_extract(r.meta,'$.source.asset')=?
          AND f.fingerprint<>COALESCE((SELECT json_extract(parent.meta,'$.sequenceKey') FROM imagegen_results parent WHERE parent.id=?),'')`,id,originalId,originalId)){
          run('INSERT OR IGNORE INTO sequence_continuity_reviews VALUES (?,?)',id,child.fingerprint);
          run('UPDATE sequence_frames SET approved=NULL WHERE project_id=? AND fingerprint=?',id,child.fingerprint);
          replaced.add(child.original_id);dependentFrames++;
        }
      }
    });
    const approved=rows.filter(v=>get('SELECT approved FROM sequence_frames WHERE project_id=? AND fingerprint=?',id,v.fingerprint)?.approved).length;
    invalidate(id);publish();return {approved,dependentFrames,needsAcknowledgement:rejected.length};
  }
  const alphaVersions=r=>new Map([...r.bindings].flatMap(([key,v])=>{
    const version=r.byVersion.get(key+':'+v.original_id);
    return version&&v.approved?[[key,{assetId:v.asset_id,...version}]]:[];
  }));
  // Recordings saved under the earlier key format are carried over once, with the words they were made for recorded beside them.
  function carryOver(id,seq,language,voice,key,spec,delivery){
    const legacy=legacyAudioKey(seq,language,voice);
    if(delivery.pace!==1||delivery.pause||legacy===key||!get('SELECT 1 FROM sequence_audio WHERE project_id=? AND sequence_id=? AND key=?',id,seq.id,legacy)||get('SELECT 1 FROM sequence_audio WHERE project_id=? AND sequence_id=? AND key=?',id,seq.id,key))return;
    const withSpec=metadata=>JSON.stringify({...JSON.parse(metadata),spec});
    tx(()=>{
      for(const row of all('SELECT id,metadata FROM sequence_audio_history WHERE project_id=? AND sequence_id=? AND key=?',id,seq.id,legacy))
        run('UPDATE sequence_audio_history SET key=?,metadata=? WHERE id=?',key,withSpec(row.metadata),row.id);
      run('UPDATE sequence_audio_mix SET key=? WHERE project_id=? AND sequence_id=? AND key=?',key,id,seq.id,legacy);
      run('UPDATE caption_edits SET key=? WHERE project_id=? AND sequence_id=? AND key=?',key,id,seq.id,legacy);
      const row=get('SELECT metadata FROM sequence_audio WHERE project_id=? AND sequence_id=? AND key=?',id,seq.id,legacy);
      run('UPDATE sequence_audio SET key=?,metadata=? WHERE project_id=? AND sequence_id=? AND key=?',key,withSpec(row.metadata),id,seq.id,legacy);
    });
  }
  const deliveryOf=(id,identity)=>{
    const row=get('SELECT pace,pause FROM sequence_voice_delivery WHERE project_id=? AND identity=?',id,identity);
    return row?{pace:row.pace,pause:row.pause}:{...defaultDelivery};
  };
  // One level for each kind of sound. Speech stays audible and below clipping; a bed or effect may be muted.
  const levelKinds={narration:[.05,1.2],dialogue:[.05,1.2],ambience:[0,2],sound:[0,2]};
  function levelsOf(id){
    const levels=Object.fromEntries(Object.keys(levelKinds).map(kind=>[kind,1]));
    for(const row of all('SELECT kind,gain FROM sequence_audio_levels WHERE project_id=?',id))if(row.kind in levels)levels[row.kind]=row.gain;
    return levels;
  }
  // The audio library is created by its own module, so it is joined at request time; a deleted recording drops out.
  const stickChoices=id=>Object.fromEntries(all('SELECT s.kind,s.asset_id,s.gain,l.duration FROM sequence_stick_sounds s JOIN audio_library l ON l.id=s.asset_id WHERE s.project_id=?',id).map(r=>[r.kind,{assetId:r.asset_id,gain:r.gain,seconds:r.duration}]));
  const stickSoundSheet=(id,draft)=>draft.scenes?.some(s=>s.production?.shots.some(q=>q.stage))?{choices:Object.fromEntries(Object.entries(stickChoices(id)).filter(([kind])=>soundKinds.includes(kind))),kinds:soundKinds,music:!!get('SELECT 1 FROM project_music WHERE project_id=?',id),
    library:all("SELECT l.id,a.name FROM audio_library l JOIN assets a ON a.id=l.id WHERE a.mime LIKE 'audio/%' ORDER BY l.created DESC")}:undefined;
  const stickSheet=draft=>({stickDesigns:draft.stickDesigns??{characters:[],models:[],movements:[],effects:[],approved:{}},
    stickCast:draft.characters.map(c=>({id:c.identity?.id,name:c.name})),stickThings:designTargets(draft).models.map(({id,name,use})=>({id,name,use})),needsRegeneration:!!draft.scenes?.some(s=>s.production?.shots.some(q=>!q.stage))});
  /** The app's own sound for a kind, as a file in Assets. It is made once and shared by all projects. */
  function builtInAsset(kind){
    const sound=builtInSound(kind),sha=createHash('sha256').update(sound.bytes).digest('hex'),known=get('SELECT id FROM audio_library WHERE sha256=? AND source_id IS NULL',sha)?.id;
    if(known)return known;
    const asset=randomUUID();writeFileSync(join(media,asset),sound.bytes,{mode:0o600,flag:'wx'});
    run("INSERT INTO assets(id,scene_id,project_id,name,mime,bytes,created,owner) VALUES (?,NULL,NULL,?,?,?,?,'global')",asset,sound.name,sound.mime,sound.bytes.length,Date.now());
    run("INSERT INTO audio_library(id,kind,source_id,sha256,duration,sample_rate,channels,status,created,role,category) VALUES (?,'audio',NULL,?,?,?,1,'ready',?,'original','effect')",asset,sha,sound.seconds,sound.rate,Date.now());
    for(const credit of sound.credits)run('INSERT OR IGNORE INTO audio_credits VALUES (?,?,1)',asset,credit);
    return asset;
  }
  // The app's own footsteps bring the steps for every floor with them.
  const builtInChoice=(id,kind)=>{for(const k of kind==='footstep'?[kind,...floors.map(floor=>'footstep-'+floor)]:[kind])run('INSERT INTO sequence_stick_sounds VALUES (?,?,?,1) ON CONFLICT(project_id,kind) DO NOTHING',id,k,builtInAsset(k));};
  /** The files the automatic sounds of a video really use, for naming their makers. */
  const soundsUsed=id=>{const loaded=load(id),chosen=stickChoices(id),level=levelsOf(id).sound;return [...new Set(loaded.shots.filter(q=>q.stage).flatMap(q=>soundTracks(soundEvents(q.stage,loaded.draft.stickDesigns,q.seconds),chosen,level,q.id).map(t=>t.src)))];};
  /** What every new video starts with: the usual intro, footsteps, and the sound of rain for when it rains. Called inside the transaction that makes the project. */
  const startAudio=id=>{placements.startIntro(id);for(const kind of ['footstep','rain'])builtInChoice(id,kind);};
  /** Gives every kind that has no sound yet the app's own one. */
  function useBuiltInSounds(id){
    load(id);
    const chosen=stickChoices(id);
    tx(()=>{for(const kind of soundKinds.filter(k=>!chosen[k]))builtInChoice(id,kind);});
    invalidate(id);publish();return {message:'Built-in sounds added. Review the affected shots again before approval.'};
  }
  function setStickSound(id,body){
    if(body?.builtIn===true)return useBuiltInSounds(id);
    load(id);
    const {kind,assetId,gain=1}=body??{};
    if(!soundKinds.includes(kind))throw err(400,'Choose one of the automatic sounds.');
    const floorsToo=()=>{if(kind==='footstep')run("DELETE FROM sequence_stick_sounds WHERE project_id=? AND kind LIKE 'footstep-%'",id);};
    if(assetId===null)tx(()=>{run('DELETE FROM sequence_stick_sounds WHERE project_id=? AND kind=?',id,kind);floorsToo();});
    else{
      if(typeof gain!=='number'||!Number.isFinite(gain)||gain<0||gain>2)throw err(400,'Choose a volume from 0% to 200%.');
      if(!get("SELECT 1 FROM audio_library l JOIN assets a ON a.id=l.id WHERE l.id=? AND a.mime LIKE 'audio/%'",assetId))throw err(404,'Choose a sound from the audio library.');
      tx(()=>{
        run('INSERT INTO sequence_stick_sounds VALUES (?,?,?,?) ON CONFLICT(project_id,kind) DO UPDATE SET asset_id=excluded.asset_id,gain=excluded.gain',id,kind,assetId,gain);
        floorsToo();if(kind==='footstep'&&assetId===builtInAsset(kind))builtInChoice(id,kind);
      });
    }
    invalidate(id);publish();return {message:'Sound choice saved. Review the affected shots again before approval.'};
  }
  function setLevel(id,body){
    load(id);
    const range=levelKinds[body?.kind],gain=body?.gain;
    if(!range)throw err(400,'Choose narration, dialogue, ambience or sound effects.');
    if(typeof gain!=='number'||!Number.isFinite(gain)||gain<range[0]||gain>range[1])throw err(400,'Choose a level from '+Math.round(range[0]*100)+'% to '+Math.round(range[1]*100)+'% for '+body.kind+'.');
    if(gain===1)run('DELETE FROM sequence_audio_levels WHERE project_id=? AND kind=?',id,body.kind);
    else run('INSERT INTO sequence_audio_levels VALUES (?,?,?) ON CONFLICT(project_id,kind) DO UPDATE SET gain=excluded.gain',id,body.kind,Math.round(gain*100)/100);
    invalidate(id);publish();return {levels:levelsOf(id),message:'Level saved. Review the affected shots again before approval.'};
  }
  // The voice profile text and per-cue direction are advice for an outside audio tool. They change no recording, key or approval.
  function profileRows(id){return new Map(all('SELECT identity,pace,pause,description,style,emotion,pronunciations FROM sequence_voice_delivery WHERE project_id=?',id).map(row=>[row.identity,row]));}
  function audioPlan(id,loaded){
    const {draft,config,shots}=loaded;
    const directions=new Map(all('SELECT sequence_id,emotion,emphasis,delivery FROM sequence_cue_direction WHERE project_id=?',id).map(row=>[row.sequence_id,row]));
    const characters=draft.characters??[],characterId=c=>c.identity?.id??c.id;
    const speakerOf=identity=>characters.find(c=>characterId(c)===identity)?.name??null;
    const composition=compositionRow(id);
    const plan=buildAudioPlan({shots,edits:composition?.edits?JSON.parse(composition.edits):null,speakerOf,directions});
    const saved=profileRows(id),cues=plan.scenes.flatMap(scene=>scene.shots.flatMap(shot=>shot.cues));
    const identities=[...new Set(cues.map(cue=>cue.identity).filter(Boolean))];
    const profiles=identities.map(identity=>{
      const row=saved.get(identity),index=characters.findIndex(c=>characterId(c)===identity);
      return {id:identity===narratorKey?'N01':'C'+String(index+1).padStart(2,'0'),identity,name:identity===narratorKey?'Narrator':speakerOf(identity)??identity,role:identity===narratorKey?'Narrator':'Character',
        description:row?.description??'',style:row?.style??'',emotion:row?.emotion??'',pace:row?.pace??1,pause:row?.pause??0,pronunciations:row?JSON.parse(row.pronunciations):[]};
    }).sort((a,b)=>a.id.localeCompare(b.id));
    return {project:{title:get('SELECT title FROM projects WHERE id=?',id)?.title??'Untitled',language:config.language,genre:config.genre??[]},...plan,profiles};
  }
  function setProfile(id,body){
    const loaded=load(id);
    if(typeof body?.sequenceId!=='string'||!body.sequenceId)throw err(400,'Select a narration or dialogue cue.');
    const seq=loaded.shots.flatMap(q=>q.sequences).find(s=>s.id===body.sequenceId&&s.method==='audio'&&['narration','dialogue'].includes(s.kind));
    const identity=seq?.kind==='narration'?narratorKey:seq?.subjectId;
    if(!identity)throw err(400,'This cue has no identified speaker. Resolve it in Creative Studio first.');
    const profile=normalizeProfile(body);
    run(`INSERT INTO sequence_voice_delivery (project_id,identity,pace,pause,description,style,emotion,pronunciations) VALUES (?,?,1,0,?,?,?,?)
      ON CONFLICT(project_id,identity) DO UPDATE SET description=excluded.description,style=excluded.style,emotion=excluded.emotion,pronunciations=excluded.pronunciations`,
      id,identity,profile.description,profile.style,profile.emotion,JSON.stringify(profile.pronunciations));
    publish();return {profile};
  }
  // ---- Project recordings (external audio Phase 2): windows of one uploaded recording become the cues' pending takes. ----
  const spokenCues=id=>audioPlan(id,load(id)).scenes.flatMap(scene=>scene.shots.flatMap(shot=>shot.cues.map(cue=>({...cue,sceneId:scene.id}))));
  const cueHash=cue=>createHash('sha256').update(JSON.stringify([cue.kind,cue.identity,cue.text])).digest('hex').slice(0,16);
  /** Which scenes an upload covers and where file time 0 falls on the project timeline. */
  function sourceCoverage(id,scope,sceneIds){
    const plan=audioPlan(id,load(id));
    if(scope==='project')return {sceneIds:[],fileStart:0};
    const chosen=Array.isArray(sceneIds)?[...new Set(sceneIds.filter(x=>typeof x==='string'))]:[];
    if(!chosen.length||chosen.length>200)throw err(400,'Choose the scenes this recording covers.');
    const scenes=plan.scenes.filter(scene=>chosen.includes(scene.id));
    if(scenes.length!==chosen.length)throw err(400,'A chosen scene is not in the current plan.');
    return {sceneIds:chosen,fileStart:Math.min(...scenes.map(scene=>scene.start))};
  }
  const sourceCues=(id,source)=>spokenCues(id).filter(cue=>!source.scene_ids||JSON.parse(source.scene_ids).length===0||JSON.parse(source.scene_ids).includes(cue.sceneId));
  const toSpan=cue=>({id:cue.id,number:cue.number,start:cue.start,end:cue.end,continuesFromPrevious:cue.continuesFromPrevious,continuesNext:cue.continuesNext});
  function sourceRowOf(id,sourceId){
    const source=typeof sourceId==='string'?sources.row(id,sourceId):null;
    if(!source)throw err(404,'Recording not found.');
    return source;
  }
  function saveWindows(id,body){
    const source=sourceRowOf(id,body?.sourceId);
    const cues=sourceCues(id,source),byId=new Map(cues.map(cue=>[cue.id,cue]));
    const rows=Array.isArray(body?.windows)?body.windows.map(w=>({sequenceId:String(w?.sequenceId??''),start:Number(w?.start),end:Number(w?.end),confirmed:w?.confirmed===true})):null;
    if(!rows||rows.length>500)throw err(400,'Send the windows to save.');
    if(new Set(rows.map(w=>w.sequenceId)).size!==rows.length)throw err(400,'A cue can have only one window in a recording.');
    const problems=windowProblems(rows,cues.map(toSpan),source.duration);
    if(problems.length)throw err(422,problems.slice(0,3).join(' '));
    const before=new Map(sources.get(id,source.id).windows.map(w=>[w.sequenceId,w]));
    return sources.putWindows(id,source.id,rows.map(w=>({...w,method:before.get(w.sequenceId)?.method,confidence:before.get(w.sequenceId)?.confidence,start:Math.round(w.start*1000)/1000,end:Math.round(w.end*1000)/1000})),sequenceId=>cueHash(byId.get(sequenceId)));
  }
  function clearWindows(id,body){
    const ids=Array.isArray(body?.sequenceIds)?body.sequenceIds.filter(x=>typeof x==='string'):[];
    if(!ids.length)throw err(400,'Choose the cues to stop using the recording.');
    sources.clearApplied(id,ids);return {cleared:ids.length};
  }
  /** One row per spoken cue: the take (or the new take waiting) against its slot, with a safe fix where silence alone can cover an overrun. */
  function syncReport(id,loaded){
    if(!sources)return {rows:[],summary:summarise([])};
    const cues=new Map(spokenCues(id).map(cue=>[cue.id,cue]));
    const rows=audioRows(id,loaded,{}).filter(row=>['narration','dialogue'].includes(row.seq.kind)&&cues.has(row.seq.id)).map(row=>{
      const cue=cues.get(row.seq.id),meta=row.saved?JSON.parse(row.saved.metadata):null;
      let window=null,silences=[],confidence=null;
      if(meta?.source==='recording window'&&meta.window){
        const source=sources.row(id,meta.recordingId);
        if(source?.analysis){
          silences=JSON.parse(source.analysis).silences??[];
          window={start:meta.window.start,end:meta.window.end,state:windowState({sequenceId:cue.id,start:meta.window.start,end:meta.window.end,confirmed:!!meta.window.confirmed},silences,source.duration)};
          const current=sources.get(id,source.id).windows.find(w=>w.sequenceId===cue.id);
          if(current&&Math.abs(current.start-meta.window.start)<1e-6&&Math.abs(current.end-meta.window.end)<1e-6)confidence=current.confidence??null;
        }
      }
      const origin=!meta?null:meta.source==='recording window'?'recording window':meta.source==='imported recording'?'uploaded':'local voice';
      return syncRow({cueId:cue.id,number:cue.number,speaker:cue.speaker,text:cue.text,sceneId:cue.sceneId,start:cue.start,end:cue.end,slot:row.slot,
        takeSeconds:row.saved?.duration??null,waitingSeconds:row.waiting?.duration??null,origin,confidence,window,silences});
    }).sort((a,b)=>a.number-b.number);
    return {rows,summary:summarise(rows)};
  }
  /**
   * Shorten takes that run past their slot using silence only. All cuts are made first; if any fails nothing is stored. The new takes wait to be used:
   * nothing is approved or replaced here, and the report is measured again afterwards.
   */
  async function fixTiming(id,body){
    const loaded=load(id),report=syncReport(id,loaded);
    const wanted=Array.isArray(body?.sequenceIds)?new Set(body.sequenceIds.filter(x=>typeof x==='string')):null;
    const fixes=report.rows.filter(row=>row.status==='trimmable'&&row.fix&&(!wanted||wanted.has(row.cueId)));
    if(!fixes.length)throw err(409,'No timing can be fixed safely. Only recordings whose extra length is measured silence can be shortened.');
    if(fixes.length>100)throw err(409,'Fix up to 100 cues at a time.');
    const audio=new Map(audioRows(id,loaded,{}).map(row=>[row.seq.id,row]));
    const owner=get('SELECT scene_id FROM creative_scene_keys WHERE project_id=? AND plan_id=? AND present=1',id,audio.get(fixes[0].cueId).shot.sceneId);
    if(!owner)throw err(409,'The audio scene no longer exists.');
    const job=randomUUID();
    if(!lock.acquire('sequence-audio',job))throw err(409,'Wait for the current media job to finish.');
    try{tx(()=>{
      run('INSERT INTO jobs(id,scene_id,name,state,stage,done,total,created,updated,detail) VALUES (?,?,?,?,?,?,?,?,?,?)',job,owner.scene_id,'Fix safe timing','running','Shortening silence',0,fixes.length,Date.now(),Date.now(),null);
      rememberJob(job,id,'audio',{fixTiming:true});
    });}
    catch(e){lock.release(job);throw e;}
    const controller=new AbortController(),signal=controller.signal;
    const task={controller,promise:null};active.set(job,task);publish();
    const heartbeat=setInterval(()=>lock.beat(job),10_000);heartbeat.unref();
    task.promise=(async()=>{
      const staged=[],finals=[];let noMouth=0;
      try{
        for(const fix of fixes){
          signal.throwIfAborted();
          const row=audio.get(fix.cueId),meta=JSON.parse(row.saved.metadata),assetId=randomUUID(),part=join(media,assetId+'.part');
          staged.push(part);
          run('UPDATE jobs SET stage=?,updated=? WHERE id=?','Cue '+String(fix.number).padStart(2,'0'),Date.now(),job);lock.beat(job);publish();
          await cutWindow(join(media,meta.recordingId),part,{start:fix.fix.start,end:fix.fix.end,signal});
          const info=await probe(part,signal),duration=Number(info.format?.duration);
          if(!Number.isFinite(duration)||duration<=0||duration>row.slot+1/24)throw err(422,'The shortened cue '+String(fix.number).padStart(2,'0')+' is still too long, so nothing was changed.');
          const mouth=await mouthTiming(row.seq.kind,part,duration,signal);if(mouth.skipped)noMouth++;
          finals.push({assetId,part,fix,row,meta,duration,mouth});
          run('UPDATE jobs SET done=?,updated=? WHERE id=?',finals.length,Date.now(),job);publish();
        }
        signal.throwIfAborted();
        for(const item of finals)await rename(item.part,join(media,item.assetId));
        try{
          const sizes=await Promise.all(finals.map(item=>stat(join(media,item.assetId)).then(info=>info.size)));
          tx(()=>finals.forEach((item,index)=>{
            const {row,fix,meta,assetId,duration}=item,sceneId=get('SELECT scene_id FROM creative_scene_keys WHERE project_id=? AND plan_id=? AND present=1',id,row.shot.sceneId)?.scene_id;
            run('INSERT INTO assets (id,scene_id,name,mime,bytes,created) VALUES (?,?,?,?,?,?)',assetId,sceneId,row.seq.name+'.wav','audio/wav',sizes[index],Date.now());
            const words=windowWords(id,meta.recordingId,row.seq.description,fix.fix.start,fix.fix.end);
            const next=JSON.stringify({...meta,window:{...meta.window,start:fix.fix.start,end:fix.fix.end},trimmedSilence:{from:meta.window.end-meta.window.start,to:fix.fix.end-fix.fix.start},captions:windowCaptions(row.seq.description,duration,words),words,visemes:item.mouth.visemes});
            run(`INSERT INTO sequence_audio_pending VALUES (?,?,?,?,?,?,?) ON CONFLICT(project_id,sequence_id) DO UPDATE SET key=excluded.key,asset_id=excluded.asset_id,duration=excluded.duration,metadata=excluded.metadata,created=excluded.created`,
              id,row.seq.id,row.key,assetId,duration,next,Date.now());
            sources.setWindowBounds(meta.recordingId,row.seq.id,fix.fix.start,fix.fix.end);
          }));
        }catch(e){for(const item of finals)await rm(join(media,item.assetId),{force:true});throw e;}
        invalidate(id);
        const after=syncReport(id,load(id)).summary;
        const detail=finals.length+' cue'+(finals.length===1?'':'s')+' shortened. They wait for you to use them. Still too long: '+after['too-long']+'.'+(noMouth?' Mouth timing could not be made for '+noMouth+' dialogue cue'+(noMouth===1?'':'s')+'.':'');
        tx(()=>{
          run('UPDATE jobs SET state=?,stage=?,detail=?,updated=? WHERE id=?','completed','Timing fixed',detail,Date.now(),job);
          run('INSERT INTO notices VALUES (?,?,?,?,?,0)',randomUUID(),job,'Safe timing fixed',detail,Date.now());
        });
      }catch(e){
        for(const part of staged)await rm(part,{force:true}).catch(()=>{});
        run('UPDATE jobs SET state=?,stage=?,detail=?,updated=? WHERE id=?',signal.aborted?'cancelled':'failed',signal.aborted?'Cancelled':'Timing not fixed',signal.aborted?'Nothing was changed.':String(e.message??'Timing could not be fixed.').slice(0,200)+' Nothing was changed.',Date.now(),job);
      }finally{clearInterval(heartbeat);lock.release(job);active.delete(job);publish();exporter?.kick?.();}
    })();
    return {id:job,total:fixes.length};
  }
  const fitOf=saved=>{const fit=saved?JSON.parse(saved.metadata).fit:null;return fit?{trimStart:fit.trimStart,trimEnd:fit.trimEnd,speed:fit.speed,original:fit.original,originalDuration:fit.originalDuration}:null;};
  /** The recording a line's trim and speed are measured from: the take as it was before any adjustment. */
  function fitBase(id,row){
    const fit=fitOf(row.saved);
    const first=fit&&get(`SELECT asset_id,duration,metadata FROM (SELECT asset_id,duration,metadata,sequence_id,project_id,created FROM sequence_audio_history UNION ALL
      SELECT asset_id,duration,metadata,sequence_id,project_id,created FROM sequence_audio) WHERE project_id=? AND sequence_id=? AND asset_id=? ORDER BY created LIMIT 1`,id,row.seq.id,fit.original);
    return first??row.saved;
  }
  const speechRow=row=>['narration','dialogue'].includes(row.seq.kind);
  /** A waiting take whose silence was already cut, or that was found to have none. */
  const trimmedTake=take=>{const meta=JSON.parse(take.metadata);return !!meta.fit||meta.noSilence===true;};
  /** Keep what was chosen for the line (volume, corrected captions) when its take is replaced by an adjusted copy of itself. */
  function carryLineSettings(id,row,assetId,from,to,duration){
    const mix=cueMix(id,row.seq,row.key,row.saved);
    if(mix.gain!==1)run('INSERT OR REPLACE INTO sequence_audio_mix(project_id,sequence_id,key,asset_id,revision,gain,trim_start,trim_end,fade_in,fade_out) VALUES (?,?,?,?,1,?,0,NULL,0,0)',id,row.seq.id,row.key,assetId,mix.gain);
    const edited=captionEdit(id,row.seq,row.key,row.saved);
    if(!edited)return;
    const cues=edited.cues.map(c=>{const at=t=>Math.round(Math.min(duration,Math.max(0,(from.trimStart+t*from.speed-to.trimStart)/to.speed))*1000)/1000;return {...c,start:at(c.start),end:at(c.end)};});
    run('INSERT OR REPLACE INTO caption_edits(project_id,sequence_id,key,asset_id,revision,cues) VALUES (?,?,?,?,1,?)',id,row.seq.id,row.key,assetId,JSON.stringify(cues));
  }
  /**
   * Trim and speed for spoken lines: by hand for one line, for a whole scene, or worked out for every line that is too long.
   * `waiting` cuts the silence at the start and end of every take waiting for review; the trimmed take waits in its place.
   * Every new file is rendered first; if one fails nothing is stored. The take that was in use stays in the line's history.
   */
  async function fitAudio(id,body){
    const loaded=load(id),all_=audioRows(id,loaded,{sequenceIds:body?.sequenceIds}).filter(speechRow);
    const one=typeof body?.sequenceId==='string'?all_.find(row=>row.seq.id===body.sequenceId):null;
    if(body?.sequenceId!==undefined&&!one?.saved)throw err(404,'That line has no recording yet.');
    if(one&&body.measure===true){
      const base=fitBase(id,one);
      return {duration:base.duration,slot:one.slot,...await measureSpeech(join(media,base.asset_id),base.duration)};
    }
    if(lock.holder())throw err(409,'Wait for the current media job to finish.');
    if(one&&body.reset===true){
      const base=fitBase(id,one);
      if(base.asset_id===one.saved.asset_id)return {sequenceId:one.seq.id,assetId:base.asset_id};
      tx(()=>storeAudio(id,one.seq.id,one.key,base.asset_id,base.duration,base.metadata,one.words));invalidate(id);publish();
      return {sequenceId:one.seq.id,assetId:base.asset_id};
    }
    let targets,choose;const review=!one&&body?.waiting===true;
    const speedOk=v=>typeof v==='number'&&Number.isFinite(v)&&v>=MIN_SPEED&&v<=MAX_SPEED;
    if(one){
      const {trimStart,trimEnd,speed}=body,base=fitBase(id,one);
      if(!speedOk(speed))throw err(400,'Choose a speed from 0.9x to 1.3x.');
      if(!Number.isFinite(trimStart)||!Number.isFinite(trimEnd)||trimStart<0||trimEnd>base.duration+.02||trimEnd-trimStart<MIN_SECONDS)throw err(400,'Choose a start and an end inside the recording.');
      targets=[one];choose=()=>({trimStart,trimEnd:Math.min(trimEnd,base.duration),speed});
    }else if(typeof body?.sceneId==='string'){
      if(body.speed!==undefined&&!speedOk(body.speed))throw err(400,'Choose a speed from 0.9x to 1.3x.');
      if(body.speed===undefined&&body.silence!==true)throw err(400,'Choose what to change in this scene.');
      targets=all_.filter(row=>row.shot.sceneId===body.sceneId&&row.saved);
      if(!targets.length)throw err(404,'That scene has no narration recordings yet.');
      choose=async(row,base,signal)=>{
        const now=fitOf(row.saved)??{trimStart:0,trimEnd:base.duration,speed:1};
        const cut=body.silence===true?withoutDeadAir(await measureSpeech(join(media,base.asset_id),base.duration,signal),base.duration):{trimStart:now.trimStart,trimEnd:now.trimEnd};
        return {...cut,speed:body.speed??now.speed};
      };
    }else if(review){
      targets=all_.filter(row=>row.waiting&&!trimmedTake(row.waiting));
      if(!targets.length)throw err(409,'No line waiting for review has silence left to trim.');
      choose=async(row,base,signal)=>{
        const cut=withoutDeadAir(await measureSpeech(join(media,base.asset_id),base.duration,signal),base.duration);
        return cut.trimStart+base.duration-cut.trimEnd<.03?null:{...cut,speed:1};
      };
    }else if(body?.auto===true){
      targets=all_.filter(row=>row.overlong&&!row.waiting);
      if(!targets.length)throw err(409,'No line here is too long for its shot.');
      choose=async(row,base,signal)=>planFit(await measureSpeech(join(media,base.asset_id),base.duration,signal),base.duration,row.slot);
    }else throw err(400,'Choose a line, a scene or all the lines that are too long.');
    if(targets.length>100)throw err(409,'Adjust up to 100 lines at a time.');
    const owner=get('SELECT scene_id FROM creative_scene_keys WHERE project_id=? AND plan_id=? AND present=1',id,targets[0].shot.sceneId);
    if(!owner)throw err(409,'The audio scene no longer exists.');
    const numbers=new Map(spokenCues(id).map(cue=>[cue.id,'Cue '+String(cue.number).padStart(2,'0')]));
    const job=randomUUID();
    if(!lock.acquire('sequence-audio',job))throw err(409,'Wait for the current media job to finish.');
    try{tx(()=>{
      run('INSERT INTO jobs(id,scene_id,name,state,stage,done,total,created,updated,detail) VALUES (?,?,?,?,?,?,?,?,?,?)',job,owner.scene_id,review?'Trim silence':'Fit narration','running','Listening to the recordings',0,targets.length,Date.now(),Date.now(),null);
      rememberJob(job,id,'audio',{fit:body});
    });}
    catch(e){lock.release(job);throw e;}
    const controller=new AbortController(),signal=controller.signal;
    const task={controller,promise:null};active.set(job,task);publish();
    const heartbeat=setInterval(()=>lock.beat(job),10_000);heartbeat.unref();
    task.promise=(async()=>{
      const staged=[],finals=[],left=[];let done=0;
      try{
        for(const row of targets){
          signal.throwIfAborted();
          const label=numbers.get(row.seq.id)??row.seq.name,base=review?row.waiting:fitBase(id,row);
          run('UPDATE jobs SET stage=?,updated=? WHERE id=?',label,Date.now(),job);lock.beat(job);publish();
          const change=await choose(row,base,signal);
          if(!change)left.push({label,row});
          else{
            const assetId=randomUUID(),part=join(media,assetId+'.part');staged.push(part);
            await renderFit(join(media,base.asset_id),part,change,signal);
            const duration=Number((await probe(part,signal)).format?.duration);
            if(!Number.isFinite(duration)||duration<=0)throw err(422,label+' could not be adjusted.');
            finals.push({assetId,part,row,base,change,duration});
          }
          run('UPDATE jobs SET done=?,updated=? WHERE id=?',++done,Date.now(),job);publish();
        }
        signal.throwIfAborted();
        for(const item of finals)await rename(item.part,join(media,item.assetId));
        try{
          const sizes=await Promise.all(finals.map(item=>stat(join(media,item.assetId)).then(info=>info.size)));
          // A take rejected while this ran stays rejected.
          const still=row=>!review||get('SELECT 1 FROM sequence_audio_pending WHERE project_id=? AND sequence_id=? AND asset_id=?',id,row.seq.id,row.waiting.asset_id);
          for(let i=finals.length-1;i>=0;i--)if(!still(finals[i].row)){await rm(join(media,finals[i].assetId),{force:true});finals.splice(i,1);sizes.splice(i,1);}
          tx(()=>{
            if(review)for(const {row} of left)run('UPDATE sequence_audio_pending SET metadata=? WHERE project_id=? AND sequence_id=? AND asset_id=?',JSON.stringify({...JSON.parse(row.waiting.metadata),noSilence:true}),id,row.seq.id,row.waiting.asset_id);
            finals.forEach(({row,base,change,assetId,duration},index)=>{
            const sceneId=get('SELECT scene_id FROM creative_scene_keys WHERE project_id=? AND plan_id=? AND present=1',id,row.shot.sceneId)?.scene_id;
            run('INSERT INTO assets (id,scene_id,name,mime,bytes,created) VALUES (?,?,?,?,?,?)',assetId,sceneId,row.seq.name+'.wav','audio/wav',sizes[index],Date.now());
            const {fit:_earlier,...meta}=JSON.parse(base.metadata);
            const next={...retime(meta,change,duration),overlong:duration>row.slot+1/24,fit:{...change,original:base.asset_id,originalDuration:base.duration}};
            if(review){offerTake(id,row.seq.id,row.waiting.key,assetId,duration,JSON.stringify(next));return;}
            carryLineSettings(id,row,assetId,fitOf(row.saved)??{trimStart:0,speed:1},change,duration);
            storeAudio(id,row.seq.id,row.key,assetId,duration,JSON.stringify(next),row.words);
          });});
        }catch(e){for(const item of finals)await rm(join(media,item.assetId),{force:true});throw e;}
        invalidate(id);
        const lines=n=>n+(n===1?' line':' lines');
        const detail=review?[lines(finals.length)+' trimmed.',left.length?lines(left.length)+' had no silence to cut.':''].filter(Boolean).join(' '):[finals.length?lines(finals.length)+' adjusted.':'No line was changed.',
          left.length?left.map(x=>x.label).join(', ')+(left.length===1?' is':' are')+' too long to speed up without sounding rushed. '+(left.length===1?'It needs':'They need')+' shorter words or a longer shot.':''].filter(Boolean).join(' ');
        tx(()=>{
          run('UPDATE jobs SET state=?,stage=?,detail=?,updated=? WHERE id=?','completed',review?'Silence trimmed':'Narration fitted',detail,Date.now(),job);
          run('INSERT INTO notices VALUES (?,?,?,?,?,0)',randomUUID(),job,review?'Silence trimmed':'Narration fitted',detail,Date.now());
        });
      }catch(e){
        for(const part of staged)await rm(part,{force:true}).catch(()=>{});
        run('UPDATE jobs SET state=?,stage=?,detail=?,updated=? WHERE id=?',signal.aborted?'cancelled':'failed',signal.aborted?'Cancelled':'Narration not changed',signal.aborted?'Nothing was changed.':String(e.message??'The narration could not be adjusted.').slice(0,200)+' Nothing was changed.',Date.now(),job);
      }finally{clearInterval(heartbeat);lock.release(job);active.delete(job);publish();exporter?.kick?.();}
    })();
    return {id:job,total:targets.length};
  }
  const scriptOf=(loaded,sequenceId)=>loaded.draft.scenes.flatMap(s=>s.production?.shots??[]).flatMap(q=>q.sequences??[]).find(s=>s.id===sequenceId)?.description;
  function narrationFacts(id,loaded,row){
    if(!speechRow(row))return {};
    const script=scriptOf(loaded,row.seq.id),draft=get('SELECT * FROM sequence_narration_drafts WHERE project_id=? AND sequence_id=? AND script=?',id,row.seq.id,script);
    return {scriptWords:script!==row.seq.description?script:null,
      draft:draft?{words:draft.words,assetId:draft.asset_id,duration:draft.duration,overlong:draft.duration>row.slot+1/24}:null};
  }
  /**
   * Change what one spoken line says: speak the new words as a draft, then use or reject it, or go back to the script's words.
   * The approved plan is never written to, so the script, the artwork and the other lines stay as they are.
   */
  async function narrationWords(id,body){
    const loaded=load(id),row=typeof body?.sequenceId==='string'?audioRows(id,loaded,{sequenceId:body.sequenceId}).find(speechRow):null;
    if(!row)throw err(404,'That narration line is not part of this video.');
    const sequenceId=row.seq.id,script=scriptOf(loaded,sequenceId);
    if(lock.holder())throw err(409,'Wait for the current media job to finish.');
    if(body.reject===true){run('DELETE FROM sequence_narration_drafts WHERE project_id=? AND sequence_id=?',id,sequenceId);publish();return {sequenceId};}
    if(body.script===true){run('DELETE FROM sequence_narration_words WHERE project_id=? AND sequence_id=?',id,sequenceId);invalidate(id);publish();return {sequenceId};}
    if(body.accept===true){
      const draft=get('SELECT * FROM sequence_narration_drafts WHERE project_id=? AND sequence_id=? AND script=?',id,sequenceId,script);
      if(!draft||draft.asset_id!==body.assetId)throw err(409,'That recording is no longer waiting. Reload the line.');
      tx(()=>{
        if(draft.words===script)run('DELETE FROM sequence_narration_words WHERE project_id=? AND sequence_id=?',id,sequenceId);
        else run('INSERT INTO sequence_narration_words VALUES (?,?,?,?) ON CONFLICT(project_id,sequence_id) DO UPDATE SET script=excluded.script,words=excluded.words',id,sequenceId,script,draft.words);
        const next=audioRows(id,load(id),{sequenceId})[0],meta=JSON.parse(draft.metadata);
        storeAudio(id,sequenceId,next.key,draft.asset_id,draft.duration,JSON.stringify({...meta,spec:next.spec}),next.words);
        run('DELETE FROM sequence_narration_drafts WHERE project_id=? AND sequence_id=?',id,sequenceId);
      });
      invalidate(id);publish();return {sequenceId,assetId:draft.asset_id};
    }
    const words=typeof body.words==='string'?body.words.replace(/\s+/g,' ').trim():'';
    if(!words||words.length>500||/[\u0000-\u001f]/.test(words))throw err(400,'Write what this line should say, in up to 500 characters.');
    const clone=cloneVersionOf(row.voice),language=loaded.config.language;
    if(clone&&!cloneSpeech){
      if(!cloneLanguages[language])throw err(409,'Cloned voices speak English, and Filipino as an experiment. This video is in '+language+'.');
      await cloneVoices.validate(clone);
    }
    if(clone)try{voices?.forGeneration(clone);}catch(e){throw err(e.status??409,e.message);}
    const sceneId=get('SELECT scene_id FROM creative_scene_keys WHERE project_id=? AND plan_id=? AND present=1',id,row.shot.sceneId)?.scene_id;
    if(!sceneId)throw err(409,'The audio scene no longer exists.');
    const job=randomUUID();
    if(!lock.acquire('sequence-audio',job))throw err(409,'Wait for the current media job to finish.');
    try{tx(()=>{
      run('INSERT INTO jobs(id,scene_id,name,state,stage,done,total,created,updated,detail) VALUES (?,?,?,?,?,?,?,?,?,?)',job,sceneId,'Speak new narration','running',clone?'Loading your voice':'Speaking the line',0,1,Date.now(),Date.now(),null);
      rememberJob(job,id,'audio',{words:{sequenceId,words}});
    });}
    catch(e){lock.release(job);throw e;}
    const controller=new AbortController(),signal=controller.signal;
    const task={controller,promise:null};active.set(job,task);publish();
    const heartbeat=setInterval(()=>lock.beat(job),10_000);heartbeat.unref();
    task.promise=(async()=>{
      const assetId=randomUUID();let written=false;
      try{
        const seq={...row.seq,description:words};
        let result;
        if(clone&&!cloneSpeech)await cloneVoices.speakLines({lines:[{versionId:clone,text:words,language:cloneLanguages[language]}],signal,onLine:async(_index,spoken)=>{result=spoken;}});
        else result=await buildAudio(seq,language,{voice:row.voice,delivery:row.delivery,cloneSpeech:speakClone,signal});
        signal.throwIfAborted();
        if(!result?.bytes)throw err(422,'The voice returned no audio.');
        await writeFile(join(media,assetId),result.bytes,{mode:0o600,flag:'wx'});written=true;
        const meta=JSON.stringify({source:result.engine??'local synthesis',transcript:null,phones:result.phones??[],visemes:result.visemes??[],captions:captionCues(words,result.duration,[],result.words),words:result.words??[],
          spec:{...row.spec,text:words},...(result.provenance?{provenance:result.provenance}:{})});
        tx(()=>{
          run('INSERT INTO assets (id,scene_id,name,mime,bytes,created) VALUES (?,?,?,?,?,?)',assetId,sceneId,row.seq.name+'.wav','audio/wav',result.bytes.length,Date.now());
          run(`INSERT INTO sequence_narration_drafts VALUES (?,?,?,?,?,?,?,?) ON CONFLICT(project_id,sequence_id) DO UPDATE SET script=excluded.script,words=excluded.words,asset_id=excluded.asset_id,duration=excluded.duration,metadata=excluded.metadata,created=excluded.created`,
            id,sequenceId,script,words,assetId,result.duration,meta,Date.now());
          run('UPDATE jobs SET state=?,stage=?,done=1,updated=? WHERE id=?','completed','Ready to listen',Date.now(),job);
          run('INSERT INTO notices VALUES (?,?,?,?,?,0)',randomUUID(),job,'New narration ready','Listen to it, then use it or reject it.',Date.now());
        });
      }catch(e){
        if(written)await rm(join(media,assetId),{force:true}).catch(()=>{});
        run('UPDATE jobs SET state=?,stage=?,detail=?,updated=? WHERE id=?',signal.aborted||e.cancelled?'cancelled':'failed',signal.aborted||e.cancelled?'Cancelled':'Line not spoken',signal.aborted||e.cancelled?'Nothing was changed.':String(e.message??'The line could not be spoken.').slice(0,200)+' Nothing was changed.',Date.now(),job);
      }finally{clearInterval(heartbeat);lock.release(job);active.delete(job);publish();exporter?.kick?.();}
    })();
    return {id:job,total:1};
  }
  /** Caption word times for a cut take: the script's own words with the times the recogniser heard, only when every word was heard exactly (otherwise the estimate stays). */
  function windowWords(id,source,text,start,end){
    const heard=sources.heard(id,source);
    if(!heard)return [];
    const inside=heard.words.filter(w=>w.start>=start-.05&&w.end<=end+.05).map(w=>({text:w.text,start:Math.max(0,w.start-start),end:Math.max(0,w.end-start)}));
    return (scriptWordTimes(text,inside)??[]).map(w=>({word:w.text,start:Math.round(w.start*1000)/1000,end:Math.round(w.end*1000)/1000}));
  }
  /** Caption lines for a cut take: the estimate, moved onto the spoken word times when those are known. */
  const windowCaptions=(text,duration,words)=>captionCues(text,duration,[],words);
  /** Mouth timing for a dialogue take, from its own audio. A failure leaves the cue without it (reported), never blocks the take. */
  async function mouthTiming(kind,path,duration,signal){
    if(kind!=='dialogue')return {visemes:[],skipped:false};
    try{return {visemes:await phonetic(path,'audio/wav',duration,signal),skipped:false};}
    catch(e){if(signal?.aborted)throw e;return {visemes:[],skipped:true};}
  }
  const ALIGN_PAD=0.4;
  /** Windows from where each scripted cue was heard. Recognition only finds the words; whether a cut is trusted is decided by measured silence, as for a hand-made window. */
  async function alignSource(id,body){
    const source=sourceRowOf(id,body?.sourceId);
    if(source.status!=='ready'||!source.analysis)throw err(409,'Wait for the analysis of this recording to finish.');
    if(!recognizer)throw err(409,'Speech recognition is not available.');
    const state=await recognizer.status();
    if(!state.engine.found)throw err(409,'Speech recognition is not installed. '+(state.engine.hint??''));
    if(!state.model.installed)throw err(409,'Download the speech model first.');
    const loaded=load(id),language=loaded.config.language;
    if(!state.languages.includes(language))throw err(422,'Local recognition supports English and Filipino. This project is in '+language+'.');
    const silences=JSON.parse(source.analysis).silences??[];
    const cues=sourceCues(id,source);if(!cues.length)throw err(409,'This recording has no spoken cues to place.');
    const owner=get('SELECT scene_id FROM creative_scene_keys WHERE project_id=? AND plan_id=? AND present=1',id,cues[0].sceneId);
    if(!owner)throw err(409,'The audio scene no longer exists.');
    const job=randomUUID();
    if(!lock.acquire('sequence-audio',job))throw err(409,'Wait for the current media job to finish.');
    try{tx(()=>{
      run('INSERT INTO jobs(id,scene_id,name,state,stage,done,total,created,updated,detail) VALUES (?,?,?,?,?,?,?,?,?,?)',job,owner.scene_id,'Align recording to the script','running','Listening to the recording',0,100,Date.now(),Date.now(),null);
      rememberJob(job,id,'audio',{sourceId:source.id,align:true});
    });}
    catch(e){lock.release(job);throw e;}
    const controller=new AbortController(),signal=controller.signal;
    const task={controller,promise:null};active.set(job,task);publish();
    const heartbeat=setInterval(()=>lock.beat(job),10_000);heartbeat.unref();
    const step=(done,stage)=>{run('UPDATE jobs SET done=?,stage=?,updated=? WHERE id=?',done,stage,Date.now(),job);lock.beat(job);publish();};
    let lastPercent=-1;
    const listening=fraction=>{const percent=Math.round(fraction*90);if(percent!==lastPercent){lastPercent=percent;step(percent,'Listening to the recording ('+Math.round(fraction*100)+'%)');}};
    task.promise=(async()=>{
      try{
        let heard=body?.again===true?null:sources.heard(id,source.id);
        if(!heard||heard.language!==language){
          heard=await recognizer.recognize(join(media,source.id),{language,signal,onProgress:listening});
          signal.throwIfAborted();
          sources.saveHeard(source.id,heard);
        }
        step(92,'Fitting the script');
        const {words:heardWords,loops}=collapseLoops(heard.correctedWords??heard.words,cues.map(cue=>cue.text));
        const placed=alignScript(cues.map(cue=>({id:cue.id,text:cue.text})),heardWords);
        signal.throwIfAborted();
        const order=[...placed.cues].sort((a,b)=>a.start-b.start),byId=new Map(cues.map(cue=>[cue.id,cue]));
        const keep=sources.get(id,source.id).windows.filter(w=>w.applied);
        const keepIds=new Set(keep.map(w=>w.sequenceId));
        const rows=[];
        order.forEach((cue,index)=>{
          if(keepIds.has(cue.sequenceId))return;
          const before=order[index-1],after=order[index+1];
          const a=before?cutBetween(before,cue,silences):cutInGap({from:Math.max(0,cue.start-1),to:cue.firstEnd},silences);
          const b=after?cutBetween(cue,after,silences):cutInGap({from:cue.lastStart,to:Math.min(source.duration,cue.end+1)},silences);
          // Never more than a short pad from this cue's own words; with no measured silence the cut sits just outside them.
          let start=a?Math.max(a.at,cue.start-ALIGN_PAD):Math.max(0,cue.start-.05);
          let end=b?Math.min(b.at,cue.end+ALIGN_PAD):Math.min(source.duration,cue.end+.05);
          if(!before&&cue.start<=ALIGN_PAD)start=0;
          if(!after&&source.duration-cue.end<=ALIGN_PAD)end=source.duration;
          rows.push({sequenceId:cue.sequenceId,start:Math.round(Math.max(0,start)*1000)/1000,end:Math.round(Math.min(source.duration,end)*1000)/1000,confirmed:false,method:'auto',
            // A recogniser stuck on one phrase makes the words around it unreliable, however well they seem to match.
            confidence:loops.some(l=>l.start<=cue.end+1&&l.end>=cue.start-1)?Math.min(cue.confidence,.5):cue.confidence,fresh:true});
        });
        const usable=rows.filter(row=>row.end-row.start>=MIN_WINDOW);
        const all=[...keep.map(w=>({...w})),...usable];
        const problems=windowProblems(all,cues.map(toSpan),source.duration);
        if(problems.length)throw err(422,problems.slice(0,2).join(' '));
        step(97,'Saving windows');
        sources.putWindows(id,source.id,all,sequenceId=>cueHash(byId.get(sequenceId)));
        const check=usable.filter(row=>windowState(row,silences,source.duration)==='needs-check').length;
        const missing=placed.unmatched.map(cueId=>'Cue '+String(byId.get(cueId)?.number??'?').padStart(2,'0'));
        const low=usable.filter(row=>row.confidence<.7).length;
        const detail=usable.length+' of '+cues.length+' cues placed. '+check+' cut'+(check===1?'':'s')+' fall in speech and need a listen'+(low?'; '+low+' matched the script poorly':'')+(missing.length?'. Not found: '+missing.slice(0,5).join(', '):'')+'.';
        tx(()=>{
          run('UPDATE jobs SET state=?,stage=?,detail=?,done=100,updated=? WHERE id=?',usable.length?'completed':'failed',usable.length?'Recording aligned':'Nothing could be placed',detail,Date.now(),job);
          run('INSERT INTO notices VALUES (?,?,?,?,?,0)',randomUUID(),job,usable.length?'Recording aligned to the script':'Recording not aligned',detail,Date.now());
        });
      }catch(e){
        const text=signal.aborted?'Completed work was preserved.':String(e.message??'Alignment failed.').slice(0,200);
        run('UPDATE jobs SET state=?,stage=?,detail=?,updated=? WHERE id=?',signal.aborted?'cancelled':'failed',signal.aborted?'Cancelled':'Alignment stopped',text,Date.now(),job);
      }finally{clearInterval(heartbeat);lock.release(job);active.delete(job);publish();}
    })();
    return {id:job,total:100};
  }
  /** Cut each chosen window into a new take. First takes are accepted at once; later ones wait to replace an approved one, like any other new recording. */
  async function applyWindows(id,body){
    const source=sourceRowOf(id,body?.sourceId);
    if(source.status!=='ready'||!source.analysis)throw err(409,'Wait for the analysis of this recording to finish.');
    const silences=JSON.parse(source.analysis).silences??[];
    const ids=Array.isArray(body?.sequenceIds)?[...new Set(body.sequenceIds.filter(x=>typeof x==='string'))]:[];
    if(!ids.length||ids.length>100)throw err(400,'Choose 1 to 100 cues that have a window.');
    const loaded=load(id),cues=new Map(sourceCues(id,source).map(cue=>[cue.id,cue]));
    const saved=new Map(sources.get(id,source.id).windows.map(w=>[w.sequenceId,w]));
    const rows=audioRows(id,loaded,{}).filter(row=>ids.includes(row.seq.id));
    if(rows.length!==ids.length)throw err(409,'A chosen cue is no longer a spoken cue of this project.');
    for(const row of rows){
      const w=saved.get(row.seq.id),label='Cue '+String(cues.get(row.seq.id)?.number??'?').padStart(2,'0');
      if(!w||!cues.has(row.seq.id))throw err(409,label+' has no saved window in this recording.');
      if(windowState(w,silences,source.duration)==='needs-check')throw err(409,label+' cuts through speech. Listen to it and confirm the window first.');
      if(row.saved&&row.waiting)throw err(409,label+' already has a new recording waiting. Accept or discard it first.');
    }
    const owner=get('SELECT scene_id FROM creative_scene_keys WHERE project_id=? AND plan_id=? AND present=1',id,rows[0].shot.sceneId);
    if(!owner)throw err(409,'The audio scene no longer exists.');
    const job=randomUUID();
    if(!lock.acquire('sequence-audio',job))throw err(409,'Wait for the current media job to finish.');
    try{tx(()=>{
      run('INSERT INTO jobs(id,scene_id,name,state,stage,done,total,created,updated,detail) VALUES (?,?,?,?,?,?,?,?,?,?)',job,owner.scene_id,'Cut recording windows','running','Cutting windows',0,rows.length,Date.now(),Date.now(),null);
      rememberJob(job,id,'audio',{sourceId:source.id,sequenceIds:ids});
    });}
    catch(e){lock.release(job);throw e;}
    const controller=new AbortController(),signal=controller.signal;
    const task={controller,promise:null};active.set(job,task);publish();
    const heartbeat=setInterval(()=>lock.beat(job),10_000);heartbeat.unref();
    task.promise=(async()=>{
      const failures=[];let done=0,made=0,noMouth=0;
      try{
        for(const {seq,shot,key,words:cueWordsKey,spec} of rows){
          signal.throwIfAborted();
          run('UPDATE jobs SET stage=?,updated=? WHERE id=?','Window · '+seq.name,Date.now(),job);lock.beat(job);publish();
          const w=saved.get(seq.id),assetId=randomUUID(),staged=join(media,assetId+'.part');
          try{
            await cutWindow(join(media,source.id),staged,{start:w.start,end:w.end,signal});
            const info=await probe(staged,signal),duration=Number(info.format?.duration);
            if(!Number.isFinite(duration)||duration<=0)throw err(422,'The cut window has no audio.');
            const mouth=await mouthTiming(seq.kind,staged,duration,signal);if(mouth.skipped)noMouth++;
            await rename(staged,join(media,assetId));
            const sceneId=get('SELECT scene_id FROM creative_scene_keys WHERE project_id=? AND plan_id=? AND present=1',id,shot.sceneId)?.scene_id;
            try{
              const bytes=(await stat(join(media,assetId))).size;
              tx(()=>{
                run('INSERT INTO assets (id,scene_id,name,mime,bytes,created) VALUES (?,?,?,?,?,?)',assetId,sceneId,seq.name+'.wav','audio/wav',bytes,Date.now());
                const words=windowWords(id,source.id,seq.description,w.start,w.end);
                const meta=JSON.stringify({source:'recording window',recordingId:source.id,recordingName:source.name,window:{start:w.start,end:w.end,confirmed:w.confirmed},
                  transcript:seq.description,phones:[],visemes:mouth.visemes,captions:windowCaptions(seq.description,duration,words),words,spec});
                if(get('SELECT 1 FROM sequence_audio WHERE project_id=? AND sequence_id=? AND key=?',id,seq.id,key))offerTake(id,seq.id,key,assetId,duration,meta);
                else storeAudio(id,seq.id,key,assetId,duration,meta,cueWordsKey);
                sources.setApplied(id,source.id,[seq.id],()=>cueHash(cues.get(seq.id)));
              });
            }catch(e){await rm(join(media,assetId),{force:true});throw e;}
            invalidate(id);made++;
          }catch(e){
            if(signal.aborted)throw e;
            failures.push(String(e.message??'Unable to cut this window.').slice(0,175));
          }finally{await rm(staged,{force:true}).catch(()=>{});}
          run('UPDATE jobs SET done=?,updated=? WHERE id=?',++done,Date.now(),job);publish();
        }
        const detail=failures.length?made+' ready, '+failures.length+' need attention. '+failures.slice(0,2).join('; '):noMouth?made+' ready. Mouth timing could not be made for '+noMouth+' dialogue cue'+(noMouth===1?'':'s')+'.':null;
        tx(()=>{
          run('UPDATE jobs SET state=?,stage=?,detail=?,updated=? WHERE id=?',made?'completed':'failed',made?'Windows cut':'Windows not cut',detail,Date.now(),job);
          run('INSERT INTO notices VALUES (?,?,?,?,?,0)',randomUUID(),job,made?'Recording windows ready':'Recording windows failed',detail??made+' cues now use this recording.',Date.now());
        });
      }catch(e){
        run('UPDATE jobs SET state=?,stage=?,detail=?,updated=? WHERE id=?',signal.aborted?'cancelled':'failed',signal.aborted?'Cancelled':'Cutting stopped','Completed cuts were preserved.',Date.now(),job);
      }finally{clearInterval(heartbeat);lock.release(job);active.delete(job);publish();exporter?.kick?.();}
    })();
    return {id:job,total:rows.length};
  }
  function setDirection(id,body){
    const loaded=load(id);
    const seq=loaded.shots.flatMap(q=>q.sequences).find(s=>s.id===body?.sequenceId&&s.method==='audio'&&['narration','dialogue'].includes(s.kind));
    if(!seq)throw err(400,'Select a narration or dialogue cue.');
    const direction=normalizeDirection(body);
    if(!direction.emotion&&!direction.emphasis&&!direction.delivery)run('DELETE FROM sequence_cue_direction WHERE project_id=? AND sequence_id=?',id,seq.id);
    else run(`INSERT INTO sequence_cue_direction VALUES (?,?,?,?,?) ON CONFLICT(project_id,sequence_id) DO UPDATE SET emotion=excluded.emotion,emphasis=excluded.emphasis,delivery=excluded.delivery`,id,seq.id,direction.emotion,direction.emphasis,direction.delivery);
    publish();return {direction};
  }
  function setDelivery(id,body){
    const loaded=load(id);
    if(typeof body?.sequenceId!=='string'||!body.sequenceId)throw err(400,'Select a narration or dialogue sequence.');
    const delivery=normalizeDelivery({pace:body.pace,pause:body.pause});
    // Read every cue first, so recordings approved under the current settings are remembered before those settings change.
    const item=audioRows(id,loaded,{}).find(x=>x.identity&&x.seq.id===body.sequenceId);
    if(!item)throw err(400,'Select a narration or dialogue sequence.');
    if(lock.holder())throw err(409,'Wait for the active media job to finish before changing the delivery.');
    run('INSERT INTO sequence_voice_delivery (project_id,identity,pace,pause) VALUES (?,?,?,?) ON CONFLICT(project_id,identity) DO UPDATE SET pace=excluded.pace,pause=excluded.pause',id,item.identity,delivery.pace,delivery.pause);
    invalidate(id);publish();return {delivery};
  }
  async function audition(id,body){
    load(id);
    const delivery=normalizeDelivery({pace:body?.pace,pause:body?.pause});
    const text=typeof body?.text==='string'&&body.text.trim()?body.text.trim().slice(0,240):'The lantern glowed softly as the traveler walked into the quiet village.';
    if(typeof body?.voice!=='string')throw err(400,'Choose a voice.');
    return auditionSpeech(body.voice,text,delivery,AbortSignal.timeout(30_000));
  }
  const overrideTargets=(q,seq)=>[['cue',seq.id],['shot',q.id],['scene',q.sceneId],['project','*']];
  /** The voice of one line: its own, then its shot's, its scene's, its character's or the narrator's, then the video's default. */
  /** Edge online voices are the default for a project that has no recordings yet; a project that already has some keeps the voice they were made with. Decided once and remembered. */
  function defaultEngine(id){
    let kind=get('SELECT kind FROM sequence_default_engine WHERE project_id=?',id)?.kind;
    if(!kind){kind=get('SELECT 1 AS found FROM sequence_audio WHERE project_id=?',id)?'local':'edge-cast-man';run('INSERT INTO sequence_default_engine VALUES (?,?) ON CONFLICT(project_id) DO NOTHING',id,kind);}
    return kind;
  }
  const usesEdge=id=>defaultEngine(id).startsWith('edge');
  /** The default voice: an Edge voice of the speaker's gender in the project's language, or the local voice. */
  function defaultVoice(id,loaded,identity){
    if(!loaded||!onlineVoicesEnabled()||!usesEdge(id))return localVoices[0];
    // Projects started since voices were told apart: everyone sounds different, and a story told by one of its characters is told in that voice.
    if(defaultEngine(id).startsWith('edge-cast')){
      const cast=castVoices(id,loaded),teller=identity===narrationVoiceKey&&storyteller(loaded.draft);
      const voice=cast.get(teller?teller.identity.id:identity);if(voice)return voice;
    }
    // A narrator the story does not describe is a man; projects with older recordings keep the woman they started with.
    const told=narratorOf(loaded.draft),man=defaultEngine(id)==='edge-cast-man'&&told.ageGroup!=='child'?'male':null;
    const gender=identity===narrationVoiceKey?told.gender??man:characterGender(loaded.draft.characters?.find(c=>c.identity?.id===identity||c.id===identity));
    return defaultEdgeVoice(loaded.config.language,gender)??localVoices[0];
  }
  /** One voice per character: the chosen one, else the next of their gender in cast order. Choosing a voice for one person never moves another's. */
  function castVoices(id,loaded){
    const chosen=new Map(all('SELECT identity,voice FROM sequence_voices WHERE project_id=?',id).map(r=>[r.identity,r.voice])),out=new Map(),taken=[];
    for(const c of loaded.draft.characters??[]){
      const key=c.identity?.id??c.id,gender=characterGender(c),older=/[5-9]0s|sixty|seventy|eighty|elder|\b[5-9]\d\b|\bold\b|lola|lolo|aunt|uncle|tita|tito/i.test([c.name,c.description,c.identity?.fields?.Age].join(' '));
      const own=distinctEdgeVoice(loaded.config.language,gender,taken,older),voice=chosen.get(key)??own;
      if(own)taken.push(own);
      if(voice)out.set(key,voice);
    }
    return out;
  }
  /** What the voice screen suggests: the storyteller's own voice for an "I" story, and a voice of their own for two people who share one. */
  function voiceAdvice(id,loaded,rows){
    const spoken=rows.filter(r=>r.identity),voiceOf=key=>spoken.find(r=>r.identity===key)?.voice,characters=loaded.draft.characters??[],label=v=>voiceOptions().find(o=>o.id===v)?.label??v;
    const teller=storyteller(loaded.draft),own=teller&&voiceOf(teller.identity.id),narrator=voiceOf(narrationVoiceKey);
    const seen=new Map(),shared=[],taken=characters.map(c=>voiceOf(c.identity?.id)).filter(Boolean);
    for(const c of characters){
      const key=c.identity?.id,voice=voiceOf(key);if(!voice)continue;
      if(!seen.has(voice)){seen.set(voice,c.name);continue;}
      const better=isEdgeVoice(voice)&&distinctEdgeVoice(loaded.config.language,edgeVoice(voice).gender,taken,true);
      if(better&&better!==voice){shared.push({name:c.name,with:seen.get(voice),sequenceId:spoken.find(r=>r.identity===key).seq.id,voice:better,label:label(better)});taken.push(better);}
    }
    return {teller:teller&&own&&narrator&&own!==narrator?{name:teller.name,voice:own,label:label(own),now:label(narrator)}:null,sharedVoices:shared};
  }
  function voiceFor(id,q,seq,identity,loaded){
    const overrides=new Map(all('SELECT scope,target,voice FROM sequence_voice_overrides WHERE project_id=?',id).map(r=>[r.scope+'\n'+r.target,r.voice]));
    for(const [scope,target] of overrideTargets(q,seq)){
      if(scope==='project'){
        const own=get('SELECT voice FROM sequence_voices WHERE project_id=? AND identity=?',id,identity)?.voice;
        if(own){const auto=identity===narrationVoiceKey&&get('SELECT voice FROM sequence_voices WHERE project_id=? AND identity=?',id,autoNarratorKey)?.voice===own;
          return {voice:own,from:auto?'automatic':identity===narrationVoiceKey?'narrator':'character'};}
      }
      const found=overrides.get(scope+'\n'+target);
      if(found)return {voice:found,from:scope};
    }
    return {voice:defaultVoice(id,loaded,identity),from:'default'};
  }
  const autoNarratorKey='@narrator-auto';
  /**
   * Once, when the story names its narrator and nobody has chosen a narrator voice or recorded anything yet, picks the best approved voice
   * and saves it as the narrator's, with a second row that remembers it was picked automatically (the label goes when the voice is changed).
   */
  function autoNarrator(id,loaded){
    if(!voices?.offered||get('SELECT 1 AS found FROM sequence_voices WHERE project_id=? AND identity=?',id,narrationVoiceKey))return;
    if(defaultEngine(id).startsWith('edge-cast')&&storyteller(loaded.draft))return;
    const narrator=narratorOf(loaded.draft);
    if(!narrator.gender&&!narrator.ageGroup)return;
    if(!loaded.shots.some(q=>q.sequences.some(s=>s.method==='audio'&&s.kind==='narration'))||get('SELECT 1 AS found FROM sequence_audio WHERE project_id=?',id))return;
    const cloned=voices.offered().map(v=>({id:'clone:'+v.id,gender:v.gender,ageGroup:v.ageGroup,updated:v.updated}));
    // When Edge voices are the project's default, they are the system voices considered; otherwise only the local ones are.
    const edgeFirst=onlineVoicesEnabled()&&usesEdge(id);
    const system=voiceOptions().filter(v=>(v.engine==='edge')===edgeFirst).map(v=>({id:v.id,gender:systemVoiceGender(v.id)})).filter(v=>v.gender);
    for(const voice of rankNarrators(narrator,{cloned,system})){
      try{checkChoice(loaded,voice,null);}catch{continue;}
      tx(()=>{for(const identity of [narrationVoiceKey,autoNarratorKey])run('INSERT INTO sequence_voices VALUES (?,?,?) ON CONFLICT(project_id,identity) DO NOTHING',id,identity,voice);});
      return;
    }
  }
  function audioRows(id,loaded,scope){
    autoNarrator(id,loaded);
    const {shots,config}=loaded;
    return shots.filter(q=>(!scope.sceneId||q.sceneId===scope.sceneId)&&(!scope.shotId||q.id===scope.shotId)).flatMap(q=>q.sequences.filter(s=>s.method==='audio'&&(!scope.sequenceId||s.id===scope.sequenceId)&&(!Array.isArray(scope.sequenceIds)||scope.sequenceIds.includes(s.id))).map(seq=>{
      const identity=seq.kind==='narration'?narrationVoiceKey:seq.kind==='dialogue'?seq.subjectId:null;
      const {voice,from:voiceFrom}=identity?voiceFor(id,q,seq,identity,loaded):{voice:localVoices[0],from:null};
      const route=localLanguageRoute(config.language),delivery=identity?deliveryOf(id,identity):defaultDelivery,settingsKey=audioKey(seq,config.language,voice,route,delivery);
      const spec=takeSpec(seq,config.language,voice,route,delivery);
      carryOver(id,seq,config.language,voice,settingsKey,spec,delivery);
      // Speech that was approved for these words stays the cue's recording when the voice, pace or pauses change.
      const words=identity?wordsKey(seq,config.language):null;
      const held=words?get(`SELECT h.key FROM sequence_audio_held h JOIN sequence_audio a ON a.project_id=h.project_id AND a.sequence_id=h.sequence_id AND a.key=h.key
        WHERE h.project_id=? AND h.sequence_id=? AND h.words=?`,id,seq.id,words):null;
      const key=held?.key??settingsKey;
      const saved=get('SELECT * FROM sequence_audio WHERE project_id=? AND sequence_id=? AND key=?',id,seq.id,key);
      const waiting=get('SELECT * FROM sequence_audio_pending WHERE project_id=? AND sequence_id=? AND key=?',id,seq.id,key);
      const slot=seq.end-seq.start,spoken=['narration','dialogue'].includes(seq.kind);
      const overlong=!!saved&&spoken&&saved.duration>slot+1/24;
      // Recordings from before this was tracked: what the cue plays today is what was approved.
      if(words&&saved&&!held)holdTake(id,seq.id,words,key);
      return {seq,shot:q,key,words,saved,voice,voiceFrom,identity,spec,waiting,slot,overlong,delivery};
    }));
  }
  // Non-destructive cue mix. Settings belong to this exact compatible recording, not a future replacement.
  function cueMix(id,seq,key,saved){
    const row=saved?get('SELECT revision,gain,trim_start,trim_end,fade_in,fade_out FROM sequence_audio_mix WHERE project_id=? AND sequence_id=? AND key=? AND asset_id=?',id,seq.id,key,saved.asset_id):null;
    return {revision:row?.revision??0,gain:row?.gain??1,trimStart:row?.trim_start??0,trimEnd:row?.trim_end??null,fadeIn:row?.fade_in??0,fadeOut:row?.fade_out??0};
  }
  function saveAudioMix(id,body){
    if(lock.holder())throw err(409,'Wait for the current media job before changing the cue mix.');
    const {sequenceId,assetId,revision,gain,trimStart=0,trimEnd=null,fadeIn=0,fadeOut=0}=body??{};
    if(typeof sequenceId!=='string'||!sequenceId||typeof assetId!=='string')throw err(400,'Select the exact saved audio cue.');
    const row=audioRows(id,load(id),{sequenceId})[0];
    if(!row?.saved||row.saved.asset_id!==assetId)throw err(409,'The recording changed. Reload the cue before adjusting it.');
    const current=cueMix(id,row.seq,row.key,row.saved);
    if(!Number.isSafeInteger(revision)||revision!==current.revision)throw err(409,'The cue mix changed. Reload before saving.');
    const speech=['narration','dialogue'].includes(row.seq.kind),duration=row.saved.duration;
    if(typeof gain!=='number'||!Number.isFinite(gain)||gain<(speech ? .05 : 0)||gain>1)throw err(400,speech?'Speech volume must be between 5% and 100%.':'Choose a volume from 0% to 100%.');
    if(typeof trimStart!=='number'||!Number.isFinite(trimStart)||trimStart<0||trimStart>=duration||
      (trimEnd!==null&&(typeof trimEnd!=='number'||!Number.isFinite(trimEnd)||trimEnd>duration||trimEnd<=trimStart)))throw err(400,'Choose a valid source trim inside the saved recording.');
    if(speech&&(trimStart!==0||trimEnd!==null))throw err(409,'Speech must preserve its approved words. Change speech timing in Creative Studio instead of trimming the recording.');
    if((trimEnd??duration)-trimStart<Math.min(.05,duration))throw err(400,'Keep at least 50 milliseconds of audio.');
    if(![fadeIn,fadeOut].every(v=>typeof v==='number'&&Number.isFinite(v)&&v>=0)||fadeIn+fadeOut>(trimEnd??duration)-trimStart+1e-8)throw err(400,'Fades must fit inside the selected source range.');
    if(speech&&(fadeIn||fadeOut))throw err(409,'Fades on approved speech are disabled to preserve intelligibility.');
    if(gain===current.gain&&trimStart===current.trimStart&&trimEnd===current.trimEnd&&fadeIn===current.fadeIn&&fadeOut===current.fadeOut)return current;
    run(`INSERT INTO sequence_audio_mix(project_id,sequence_id,key,asset_id,revision,gain,trim_start,trim_end,fade_in,fade_out) VALUES (?,?,?,?,?,?,?,?,?,?) ON CONFLICT(project_id,sequence_id,key,asset_id) DO UPDATE SET
      revision=excluded.revision,gain=excluded.gain,trim_start=excluded.trim_start,trim_end=excluded.trim_end,fade_in=excluded.fade_in,fade_out=excluded.fade_out`,id,sequenceId,row.key,assetId,revision+1,gain,trimStart,trimEnd,fadeIn,fadeOut);
    invalidate(id);publish();return {revision:revision+1,gain,trimStart,trimEnd,fadeIn,fadeOut,message:'Cue mix saved. Review the affected shot again before approval.'};
  }
  // Caption appearance is inherited project → scene → shot. Untouched shots compile exactly as before.
  const captionStyles=id=>all('SELECT scope,target_id,revision,style FROM caption_styles WHERE project_id=?',id)
    .map(row=>({scope:row.scope,targetId:row.target_id,revision:row.revision,style:JSON.parse(row.style)}));
  function captionLevels(styles,shot){
    return [['project',''],['scene',shot.sceneId],['shot',shot.id]].map(([scope,target])=>styles.find(x=>x.scope===scope&&x.targetId===target)?.style).filter(Boolean);
  }
  // Corrections belong to one exact recording, as the cue mix does. The approved script is never rewritten.
  function captionEdit(id,seq,key,saved){
    const row=saved?get('SELECT revision,cues FROM caption_edits WHERE project_id=? AND sequence_id=? AND key=? AND asset_id=?',id,seq.id,key,saved.asset_id):null;
    return row?{revision:row.revision,cues:JSON.parse(row.cues)}:null;
  }
  /** The captions of a recording where its words are really said. Recordings made before that was known keep a guess, which can be seconds off. */
  const spokenCaptions=saved=>{const {captions=[],words}=JSON.parse(saved.metadata),cues=retimeCues(captions,words??[]);return {captions,words,cues,late:cues.some((c,i)=>Math.abs(c.start-captions[i].start)>.3)};};
  function captionRows(id,loaded){
    return audioRows(id,loaded,{}).filter(({seq})=>seq.kind==='narration'||seq.kind==='dialogue').map(({seq,shot,key,saved})=>{
      const edit=captionEdit(id,seq,key,saved),mix=cueMix(id,seq,key,saved);
      const seconds=saved?(mix.trimEnd??saved.duration)-mix.trimStart:seq.end-seq.start;
      return {sequenceId:seq.id,shotId:shot.id,assetId:saved?.asset_id??null,revision:edit?.revision??0,edited:!!edit,estimated:!saved,...(saved&&!edit&&spokenCaptions(saved).late?{late:true}:{}),offset:seq.start,seconds,
        cues:edit?.cues??(saved?JSON.parse(saved.metadata).captions??[]:captionCues(seq.description||seq.name,seconds,[]))};
    });
  }
  const validCaptionStyle=style=>{
    const checks={enabled:v=>typeof v==='boolean',preset:v=>captionPresets.some(p=>p.id===v),size:v=>Object.hasOwn(captionSizes,v),mode:v=>captionModes.some(m=>m.id===v),highlight:v=>v===null||/^#[0-9a-f]{6}$/i.test(v),position:v=>v==='bottom'||v==='top'||(typeof v==='number'&&v>=0&&v<=1),
      color:v=>v===null||/^#[0-9a-f]{6}$/i.test(v),background:v=>v===null||(typeof v==='number'&&v>=0&&v<=1),outline:v=>v===null||typeof v==='boolean',shadow:v=>v===null||typeof v==='boolean'};
    return !!style&&typeof style==='object'&&!Array.isArray(style)&&Object.keys(style).length>0&&Object.entries(style).every(([k,v])=>Object.hasOwn(checks,k)&&checks[k](v));
  };
  function saveCaptionStyle(id,body){
    const {scope,targetId='',revision,style}=body??{};
    if(!['project','scene','shot'].includes(scope))throw err(400,'Apply captions to a shot, a scene or the project.');
    if(style!==null&&!validCaptionStyle(style))throw err(400,'Choose supported caption settings.');
    const {shots}=load(id);
    if(scope==='project'?targetId!=='':!shots.some(q=>(scope==='scene'?q.sceneId:q.id)===targetId))throw err(404,'That '+scope+' is not part of this project.');
    tx(()=>{
      const current=get('SELECT revision FROM caption_styles WHERE project_id=? AND scope=? AND target_id=?',id,scope,targetId)?.revision??0;
      if(revision!==current)throw err(409,'The caption style changed. Reload before saving.');
      if(style===null)run('DELETE FROM caption_styles WHERE project_id=? AND scope=? AND target_id=?',id,scope,targetId);
      else run('INSERT INTO caption_styles VALUES (?,?,?,?,?) ON CONFLICT(project_id,scope,target_id) DO UPDATE SET revision=excluded.revision,style=excluded.style',id,scope,targetId,current+1,JSON.stringify(style));
    });
    invalidate(id);publish();return {message:style===null?'Caption style reset to inherited.':'Caption style saved.'};
  }
  /** Puts captions where the voice says them, and gives every caption that flashes by enough time to be read. Saved as a correction, so each one can still be reset to its recording. */
  function fitCaptions(id){
    const loaded=load(id),styles=captionStyles(id),changed=[];let fixed=0,left=0,matched=0;
    if(loaded.config.captions!==false)for(const {seq,shot,key,saved} of audioRows(id,loaded,{})){
      if(!saved||!['narration','dialogue'].includes(seq.kind))continue;
      const look=resolveCaptionLook([...captionsOfStyle(renderingStyleOf(loaded)),...captionLevels(styles,shot)]);if(look.enabled===false)continue;
      const {cues,words,late}=spokenCaptions(saved),edit=captionEdit(id,seq,key,saved),mix=cueMix(id,seq,key,saved),seconds=(mix.trimEnd??saved.duration)-mix.trimStart;
      const fit=fitCues((edit?.cues??cues).filter(c=>c.start<seconds),seconds,look.mode??'sentence',words);left+=fit.left;
      const moved=late&&!edit;if(!fit.fixed&&!moved)continue;
      if(cueProblems(fit.cues,seconds).errors.length){left+=fit.fixed;continue;}
      fixed+=fit.fixed;if(moved)matched++;changed.push({seq,key,saved,revision:edit?.revision??0,cues:fit.cues});
    }
    if(!fixed&&!matched)throw err(409,left?'These captions have no time to spare around them. Open each one and shorten or join its text.':'No caption is too quick any more. Check again.');
    tx(()=>{for(const {seq,key,saved,revision,cues} of changed)storeCaptions(id,seq,key,saved,revision,cues);});
    invalidate(id);publish();return {fixed,left,matched,message:`${[matched&&`${matched} ${matched===1?'line’s captions follow':'lines’ captions follow'} the voice now.`,fixed&&`${fixed} ${fixed===1?'caption stays':'captions stay'} longer now.`].filter(Boolean).join(' ')}${left?` ${left} still ${left===1?'needs':'need'} a change by hand.`:''}`};
  }
  const storeCaptions=(id,seq,key,saved,revision,cues)=>run('INSERT INTO caption_edits VALUES (?,?,?,?,?,?) ON CONFLICT(project_id,sequence_id,key,asset_id) DO UPDATE SET revision=excluded.revision,cues=excluded.cues',
    id,seq.id,key,saved.asset_id,revision+1,JSON.stringify(cues.map(c=>({start:c.start,end:c.end,text:c.text.trim()}))));
  function saveCaptionCues(id,body){
    const {sequenceId,assetId,revision,cues}=body??{};
    if(typeof sequenceId!=='string'||!sequenceId||typeof assetId!=='string')throw err(400,'Choose the recording whose captions you are correcting.');
    const row=audioRows(id,load(id),{sequenceId})[0];
    if(!row||!['narration','dialogue'].includes(row.seq.kind)||row.saved?.asset_id!==assetId)throw err(409,'The recording changed. Reload before correcting its captions.');
    if(cues!==null){
      if(!Array.isArray(cues)||!cues.length||cues.length>40||!cues.every(c=>c&&typeof c.text==='string'&&!c.text.includes('\0')&&Number.isFinite(c.start)&&Number.isFinite(c.end)))throw err(400,'Supply 1 to 40 captions with a start, an end and text.');
      const mix=cueMix(id,row.seq,row.key,row.saved);
      const problem=cueProblems(cues,(mix.trimEnd??row.saved.duration)-mix.trimStart).errors[0];
      if(problem)throw err(400,problem);
    }
    tx(()=>{
      const current=captionEdit(id,row.seq,row.key,row.saved)?.revision??0;
      if(revision!==current)throw err(409,'These captions changed. Reload before saving.');
      if(cues===null)run('DELETE FROM caption_edits WHERE project_id=? AND sequence_id=? AND key=? AND asset_id=?',id,sequenceId,row.key,assetId);
      else storeCaptions(id,row.seq,row.key,row.saved,current,cues);
    });
    invalidate(id);publish();return {message:cues===null?'Captions reset to the recording.':'Captions saved.'};
  }
  function setVoice(id,body){
    const loaded=load(id);
    if(typeof body?.sequenceId!=='string'||!body.sequenceId)throw err(400,'Select a narration or dialogue sequence.');
    // Read every cue first, so recordings approved under the current settings are remembered before those settings change.
    const item=audioRows(id,loaded,{}).find(x=>x.identity&&x.seq.id===body.sequenceId);
    if(!item)throw err(400,'Choose a supported and available local voice.');
    checkChoice(loaded,body.voice,get('SELECT voice FROM sequence_voices WHERE project_id=? AND identity=?',id,item.identity)?.voice);
    if(lock.holder())throw err(409,'Wait for the active media job to finish before changing the voice.');
    run('INSERT INTO sequence_voices VALUES (?,?,?) ON CONFLICT(project_id,identity) DO UPDATE SET voice=excluded.voice',id,item.identity,body.voice);
    if(item.identity===narrationVoiceKey)run('DELETE FROM sequence_voices WHERE project_id=? AND identity=?',id,autoNarratorKey);
    invalidate(id);publish();return {voice:body.voice};
  }
  /** A voice for the whole video, a scene, a shot or one line. null removes it, so the line falls back to the next one. */
  function setVoiceOverride(id,body){
    const loaded=load(id),scope=body?.scope,voice=body?.voice;
    if(!['project','scene','shot','cue'].includes(scope))throw err(400,'Choose whether this voice is for the video, a scene, a shot or one line.');
    // Reading every line first records what each one plays today as approved, before its voice changes.
    const item=audioRows(id,loaded,{}).find(x=>x.identity&&x.seq.id===body.sequenceId);
    if(!item)throw err(400,'Select a narration or dialogue sequence.');
    const target=overrideTargets(item.shot,item.seq).find(([s])=>s===scope)[1];
    const current=get('SELECT voice FROM sequence_voice_overrides WHERE project_id=? AND scope=? AND target=?',id,scope,target)?.voice;
    if(voice!==null){
      if(typeof voice!=='string'||!voice)throw err(400,'Choose a voice.');
      checkChoice(loaded,voice,current);
    }
    if(lock.holder())throw err(409,'Wait for the active media job to finish before changing the voice.');
    if(voice===null)run('DELETE FROM sequence_voice_overrides WHERE project_id=? AND scope=? AND target=?',id,scope,target);
    else run('INSERT INTO sequence_voice_overrides VALUES (?,?,?,?) ON CONFLICT(project_id,scope,target) DO UPDATE SET voice=excluded.voice',id,scope,target,voice);
    invalidate(id);publish();return {scope,voice};
  }
  function checkChoice(loaded,voice,current){
    const clone=cloneVersionOf(voice),language=loaded.config.language;
    if(isEdgeVoice(voice)?!edgeFits(voice,language)||!voiceOptions().some(v=>v.id===voice):clone?!cloneLanguages[language]:language!=='English'||!voiceOptions().some(v=>v.id===voice))throw err(400,'Choose a supported and available local voice.');
    // A cloned voice can be newly chosen only in its approved version. The version a video already uses stays valid.
    if(clone&&voice!==current){
      if(!voices)throw err(409,'Narration in a cloned voice is not available here.');
      try{voices.forNarration(clone);}catch(e){throw err(e.status??409,e.message);}
    }
  }
  /** Older voice versions this video is pinned to for which a newer approved version exists. */
  function voiceUpgrades(id){
    if(!voices?.newerThan)return [];
    const used=all(`SELECT voice FROM sequence_voices WHERE project_id=? UNION SELECT voice FROM sequence_voice_overrides WHERE project_id=?`,id,id).map(r=>cloneVersionOf(r.voice)).filter(Boolean);
    return used.flatMap(from=>{
      const to=voices.newerThan(from);if(!to)return [];
      return [{from,to,name:voices.describe(from).name,fromSampleId:voices.describe(from).sampleId,toSampleId:voices.describe(to).sampleId}];
    });
  }
  /** Move this video from one version of a voice to the newer approved one. Only what future lines are made with changes. */
  function upgradeVoice(id,body){
    const loaded=load(id),offer=voiceUpgrades(id).find(o=>o.from===body?.from);
    if(!offer)throw err(409,'This video has no newer version of that voice to move to.');
    const before='clone:'+offer.from,after='clone:'+offer.to;
    const waiting=audioRows(id,loaded,{}).filter(x=>x.waiting&&x.voice===before).length;
    if(waiting)throw err(409,`${waiting} ${waiting===1?'line is':'lines are'} waiting for review in the current version. Approve or reject ${waiting===1?'it':'them'} first.`);
    if(lock.holder())throw err(409,'Wait for the active media job to finish before changing the voice.');
    store.tx(()=>{
      run('UPDATE sequence_voices SET voice=? WHERE project_id=? AND voice=?',after,id,before);
      run('UPDATE sequence_voice_overrides SET voice=? WHERE project_id=? AND voice=?',after,id,before);
    });
    invalidate(id);publish();return {voice:after};
  }
  /** The narrator's or character's own voice, whatever a scene, shot or line says instead. */
  function baseFacts(id,identity,loaded){
    const baseVoice=identity?(get('SELECT voice FROM sequence_voices WHERE project_id=? AND identity=?',id,identity)?.voice??defaultVoice(id,loaded,identity)):localVoices[0],version=cloneVersionOf(baseVoice);
    return {baseVoice,baseClone:version?voices?.describe(version)??{name:'Deleted voice',version:0,state:'missing',sampleId:null}:null};
  }
  function takeVoiceName(take){
    let meta;try{meta=JSON.parse(take.metadata);}catch{return null;}
    if(meta.source==='imported recording')return 'Uploaded recording';
    const voice=meta.spec?.voice,version=cloneVersionOf(voice);
    if(version)return meta.provenance?.voiceName??voices?.describe(version)?.name??'Cloned voice';
    return voiceOptions().find(v=>v.id===voice)?.label??meta.source??null;
  }
  function voiceFacts(voice,saved){
    const version=cloneVersionOf(voice);
    const made=saved?cloneVersionOf(spokenBy(saved.metadata)):null;
    const spoken=saved?spokenBy(saved.metadata):null;
    return {voiceName:saved?takeVoiceName(saved):null,otherVoice:!!spoken&&spoken!==voice,consentRevoked:!!made&&voices?.describe(made)?.state==='revoked',
      clone:version?voices?.describe(version)??{name:'Deleted voice',version:0,state:'missing',sampleId:null}:null};
  }
  /** The voice that generated a take. An uploaded recording was made by no voice here, whatever was selected when it arrived. */
  const spokenBy=metadata=>{try{const meta=JSON.parse(metadata);return meta.source==='imported recording'?null:meta.spec?.voice??null;}catch{return null;}};
  const takeSpecOf=metadata=>{try{return JSON.parse(metadata).spec??null;}catch{return null;}};
  /** Every take saved for this cue, and, while the cue has none, matching takes saved under another cue id after a replan. Each says why it could not be used as it is. */
  function audioHistory(id,row){
    const {seq,key,saved,spec,slot}=row,sequenceId=seq.id;
    const own=all(`SELECT id,key,asset_id,duration,metadata,created,sequence_id FROM sequence_audio_history WHERE project_id=? AND sequence_id=?
      UNION ALL SELECT NULL,key,asset_id,duration,metadata,created,sequence_id FROM sequence_audio WHERE project_id=? AND sequence_id=? AND key!=?`,id,sequenceId,id,sequenceId,key);
    const moved=saved?[]:all(`SELECT id,key,asset_id,duration,metadata,created,sequence_id FROM sequence_audio_history WHERE project_id=? AND sequence_id!=?
      UNION ALL SELECT NULL,key,asset_id,duration,metadata,created,sequence_id FROM sequence_audio WHERE project_id=? AND sequence_id!=? LIMIT 400`,id,sequenceId,id,sequenceId);
    const seen=new Set(saved?[saved.asset_id]:[]);
    return [...own,...moved].sort((a,b)=>b.created-a.created).flatMap(v=>{
      if(seen.has(v.asset_id))return [];
      const elsewhere=v.sequence_id!==sequenceId,check=v.key===key?{differences:[],blocked:null}:compareTake(takeSpecOf(v.metadata),spec,v.duration,slot);
      if(elsewhere&&(check.blocked||v.key!==key&&!takeSpecOf(v.metadata)))return [];
      seen.add(v.asset_id);
      return [{id:v.id,assetId:v.asset_id,duration:v.duration,created:v.created,compatible:v.key===key&&!elsewhere,source:JSON.parse(v.metadata).source??'saved audio',
        differences:check.differences,blocked:check.blocked,moved:elsewhere,rejected:JSON.parse(v.metadata).rejected===true}];
    }).slice(0,500);
  }
  function holdTake(id,sequenceId,words,key){
    run('INSERT INTO sequence_audio_held VALUES (?,?,?,?) ON CONFLICT(project_id,sequence_id,words) DO UPDATE SET key=excluded.key',id,sequenceId,words,key);
  }
  function retireTake(id,sequenceId,take,extra={}){
    run('INSERT INTO sequence_audio_history VALUES (?,?,?,?,?,?,?,?)',randomUUID(),id,sequenceId,take.key,take.asset_id,take.duration,JSON.stringify({...JSON.parse(take.metadata),...extra}),Date.now());
  }
  /** Put a new take beside the cue's recording to be approved or rejected. A take already waiting is kept in history. */
  function offerTake(id,sequenceId,key,assetId,duration,meta){
    const earlier=get('SELECT * FROM sequence_audio_pending WHERE project_id=? AND sequence_id=?',id,sequenceId);
    if(earlier&&earlier.asset_id!==assetId)retireTake(id,sequenceId,earlier);
    run(`INSERT INTO sequence_audio_pending VALUES (?,?,?,?,?,?,?) ON CONFLICT(project_id,sequence_id) DO UPDATE SET key=excluded.key,asset_id=excluded.asset_id,duration=excluded.duration,metadata=excluded.metadata,created=excluded.created`,
      id,sequenceId,key,assetId,duration,meta,Date.now());
  }
  function storeAudio(id,sequenceId,key,assetId,duration,meta,words=null){
    if(words)holdTake(id,sequenceId,words,key);
    const previous=get('SELECT * FROM sequence_audio WHERE project_id=? AND sequence_id=? AND key=?',id,sequenceId,key);
    if(previous)run('INSERT INTO sequence_audio_history VALUES (?,?,?,?,?,?,?,?)',randomUUID(),id,sequenceId,key,
      previous.asset_id,previous.duration,previous.metadata,previous.created);
    run(`INSERT INTO sequence_audio VALUES (?,?,?,?,?,?,?) ON CONFLICT(project_id,sequence_id,key) DO UPDATE SET
      asset_id=excluded.asset_id,duration=excluded.duration,metadata=excluded.metadata,created=excluded.created`,id,sequenceId,key,assetId,duration,meta,Date.now());
  }
  function restoreAudio(id,body){
    if(lock.holder())throw err(409,'Wait for the current media job before changing audio versions.');
    const {sequenceId,versionId,assetId,acceptDifferences}=body??{};
    if(typeof sequenceId!=='string'||(typeof versionId!=='string'&&typeof assetId!=='string'))throw err(400,'Choose a cue and a saved version.');
    const row=audioRows(id,load(id),{sequenceId})[0];
    const take=typeof versionId==='string'
      ?get('SELECT * FROM sequence_audio_history WHERE id=? AND project_id=? AND sequence_id=?',versionId,id,sequenceId)
      :get(`SELECT * FROM (SELECT key,asset_id,duration,metadata,created,sequence_id FROM sequence_audio_history WHERE project_id=? UNION ALL
        SELECT key,asset_id,duration,metadata,created,sequence_id FROM sequence_audio WHERE project_id=?) WHERE asset_id=? ORDER BY (sequence_id=?) DESC,created DESC LIMIT 1`,id,id,assetId,sequenceId);
    if(!row||!take)throw err(404,'Saved cue version not found.');
    const same=take.key===row.key&&take.sequence_id===sequenceId;
    const check=same?{differences:[],blocked:null}:compareTake(takeSpecOf(take.metadata),row.spec,take.duration,row.slot);
    if(check.blocked)throw err(409,'This recording cannot be used for this cue. '+check.blocked);
    if(check.differences.length&&acceptDifferences!==true)throw err(409,'This recording was made with a different '+check.differences.join(' and ')+'. Confirm to keep it for this cue.');
    if(row.saved?.asset_id===take.asset_id&&row.saved?.metadata===take.metadata)return {sequenceId,assetId:take.asset_id};
    const metadata=JSON.stringify({...JSON.parse(take.metadata),spec:takeSpecOf(take.metadata)??row.spec});
    tx(()=>storeAudio(id,sequenceId,row.key,take.asset_id,take.duration,metadata,row.words));invalidate(id);publish();
    return {sequenceId,assetId:take.asset_id};
  }
  /** A recording made while the cue already had one waits here until it is accepted. `all` accepts every one that waits. */
  /** In Video Production a recording is approved with the whole video at hand, so there `keepShots` leaves the shots it plays in approved. */
  function acceptAudio(id,body){
    if(lock.holder())throw err(409,'Wait for the current media job before changing audio versions.');
    if(body?.keepShots===true){
      const {result,lost}=keepLook(id,()=>acceptAudio(id,{...body,keepShots:false}));
      return lost.length?{...result,message:(result.message??'Recording approved.')+' '+again(lost)}:result;
    }
    if(body?.all===true){
      const rows=audioRows(id,load(id),{}).filter(row=>row.waiting&&(body.fitting!==true||row.waiting.duration<=row.slot+1/24));
      if(!rows.length)throw err(409,'No recording is waiting for approval.');
      tx(()=>{for(const row of rows){storeAudio(id,row.seq.id,row.key,row.waiting.asset_id,row.waiting.duration,row.waiting.metadata,row.words);
        run('DELETE FROM sequence_audio_pending WHERE project_id=? AND sequence_id=?',id,row.seq.id);}});
      invalidate(id);publish();return {message:rows.length+(rows.length===1?' recording':' recordings')+' approved.'};
    }
    const row=audioRows(id,load(id),{sequenceId:body?.sequenceId})[0];
    if(!row?.waiting||row.waiting.asset_id!==body.assetId)throw err(409,'That recording is no longer waiting. Reload the cue.');
    tx(()=>{storeAudio(id,row.seq.id,row.key,row.waiting.asset_id,row.waiting.duration,row.waiting.metadata,row.words);
      run('DELETE FROM sequence_audio_pending WHERE project_id=? AND sequence_id=?',id,row.seq.id);});
    invalidate(id);publish();return {sequenceId:row.seq.id,assetId:row.waiting.asset_id};
  }
  function discardAudio(id,body){
    const row=audioRows(id,load(id),{sequenceId:body?.sequenceId})[0];
    if(!row?.waiting||row.waiting.asset_id!==body.assetId)throw err(409,'That recording is no longer waiting. Reload the cue.');
    tx(()=>{retireTake(id,row.seq.id,row.waiting,{rejected:true});
      run('DELETE FROM sequence_audio_pending WHERE project_id=? AND sequence_id=?',id,row.seq.id);});
    publish();return {sequenceId:row.seq.id};
  }
  async function prepareAudio(id,scope){
    let rows=audioRows(id,load(id),scope??{});
    const loaded=load(id);
    if(scope?.speechOnly===true)rows=rows.filter(x=>['narration','dialogue'].includes(x.seq.kind));
    if(scope?.kind==='narration'||scope?.kind==='dialogue')rows=rows.filter(x=>x.seq.kind===scope.kind);
    // Only the lines whose recording was made in an earlier voice than the one chosen now.
    if(scope?.otherVoice===true){
      rows=rows.filter(x=>{const spoken=x.saved&&!x.waiting?spokenBy(x.saved.metadata):null;return spoken&&spoken!==x.voice;});
      if(!rows.length)throw err(409,'Every recording already uses its chosen voice.');
    }
    if(scope?.cloned===true){
      rows=rows.filter(x=>x.identity&&cloneVersionOf(x.voice));
      if(!rows.length)throw err(409,'No line here uses a cloned voice. Choose your cloned voice as the narrator first.');
    }
    const source=scope?.sourceId?get(`SELECT a.* FROM assets a JOIN scenes s ON s.id=a.scene_id WHERE a.id=? AND s.project_id=? AND a.mime IN ('audio/wav','audio/mpeg')`,scope.sourceId,id):null;
    if(scope?.sourceId&&(!source||!scope.sequenceId||rows.length!==1))throw err(400,'Choose one audio sequence and a WAV or MP3 from this project.');
    const transcript=scope?.transcript;
    if(transcript!==undefined&&(!source||!['dialogue','narration'].includes(rows[0]?.seq.kind)||typeof transcript!=='string'||!transcript.trim()||transcript.length>500||transcript.includes('\0')))
      throw err(400,'Supply a spoken transcript of up to 500 characters for one imported dialogue or narration cue.');
    if(scope?.analyse===true&&(!source||rows[0]?.seq.kind!=='dialogue'))throw err(400,'Select one dialogue recording for phonetic analysis.');
    if(scope?.replaceSpeech===true&&(!scope.sequenceId||rows.length!==1||!['dialogue','narration'].includes(rows[0].seq.kind)))
      throw err(400,'Select one speech sequence to replace.');
    // Regenerating may include lines still waiting for review: the new take waits in their place and the earlier one stays in the line's history.
    const again=scope?.regenerate===true&&scope?.includeWaiting===true;
    // Generating in the cloned voice skips lines that wait for review and, unless asked to regenerate, lines that already play this exact voice.
    const todo=rows.filter(x=>scope?.cloned===true?!x.waiting&&(scope.missingOnly===true?!x.saved:scope.regenerate===true||!(x.saved&&spokenBy(x.saved.metadata)===x.voice))
      :source||(!x.waiting||again)&&(scope?.replaceSpeech===true||scope?.regenerate===true||!x.saved));
    if(!again&&todo.some(x=>x.saved&&x.waiting))throw err(409,'A new recording is already waiting for this cue. Accept or discard it first.');
    if(!todo.length)throw err(409,'No new timed audio needs preparation.');
    if(todo.length>100)throw err(409,'Prepare audio for up to 100 cues at a time.');
    // Lines in a cloned voice are spoken together, so the engine loads once for the whole job.
    const spokenByClone=x=>!source&&!cloneSpeech&&cloneVoices&&!!x.identity&&!!cloneVersionOf(x.voice);
    const cloneLines=todo.filter(spokenByClone);
    if(cloneLines.length){
      if(!cloneLanguages[loaded.config.language])throw err(409,'Cloned voices speak English, and Filipino as an experiment. This video is in '+loaded.config.language+'.');
      for(const x of cloneLines)await cloneVoices.validate(cloneVersionOf(x.voice));
      try{for(const x of cloneLines)voices.forGeneration(cloneVersionOf(x.voice));}catch(e){throw err(e.status??409,e.message);}
    }
    const owner=get('SELECT scene_id FROM creative_scene_keys WHERE project_id=? AND plan_id=? AND present=1',id,todo[0].shot.sceneId);
    if(!owner)throw err(409,'The audio scene no longer exists.');
    const job=randomUUID();
    if(!lock.acquire('sequence-audio',job))throw err(409,'Wait for the current media job to finish.');
    try{tx(()=>{
      run('INSERT INTO jobs(id,scene_id,name,state,stage,done,total,created,updated,detail) VALUES (?,?,?,?,?,?,?,?,?,?)',job,owner.scene_id,'Prepare sequence audio','running','Preparing timed audio',0,todo.length,Date.now(),Date.now(),null);
      rememberJob(job,id,'audio',scope);
    });}
    catch(e){lock.release(job);throw e;}
    const controller=new AbortController(),signal=controller.signal;
    const task={controller,promise:null};active.set(job,task);publish();
    const heartbeat=setInterval(()=>lock.beat(job),10_000);heartbeat.unref();
    task.promise=(async()=>{
      const failures=[];let done=0,saved=0,pending=0,ready=0;
      async function keep({seq,shot,key,words,voice,spec},result){
          let assetId=source?.id, staged=null;
          try{
            if(result.bytes){
              assetId=randomUUID();staged=join(media,assetId+'.part');
              await writeFile(staged,result.bytes,{mode:0o600,flag:'wx'});
              await rename(staged,join(media,assetId));
            }
            const sceneId=get('SELECT scene_id FROM creative_scene_keys WHERE project_id=? AND plan_id=? AND present=1',id,shot.sceneId)?.scene_id;
            try{
              tx(()=>{
                if(result.bytes)run('INSERT INTO assets (id,scene_id,name,mime,bytes,created) VALUES (?,?,?,?,?,?)',assetId,sceneId,seq.name+'.wav','audio/wav',result.bytes.length,Date.now());
                const meta=JSON.stringify({
                  source:source?'imported recording':result.engine??'local synthesis',transcript:transcript?.trim()??null,phones:result.phones??[],visemes:result.visemes??[],captions:result.captions??[],words:result.words??[],spec,...(result.provenance?{provenance:result.provenance}:{}),
                });
                // Generated takes always wait for review. Imported recordings retain their existing first-use behavior.
                if(source&&!get('SELECT 1 FROM sequence_audio WHERE project_id=? AND sequence_id=? AND key=?',id,seq.id,key))
                  storeAudio(id,seq.id,key,assetId,result.duration,meta,words);
                else offerTake(id,seq.id,key,assetId,result.duration,meta);
              });
            }catch(e){if(result.bytes)await rm(join(media,assetId),{force:true});throw e;}
            // A take that waits for review changes no shot, and working out every shot again after each line froze the whole app.
            if(source)invalidate(id);
            saved++;if(source&&!get('SELECT 1 FROM sequence_audio_pending WHERE project_id=? AND sequence_id=? AND key=?',id,seq.id,key))ready++;else pending++;
          }finally{if(staged)await rm(staged,{force:true}).catch(()=>{});}
      }
      const step=()=>{run('UPDATE jobs SET done=?,updated=? WHERE id=?',++done,Date.now(),job);publish();};
      try{
        for(const item of todo.filter(x=>!spokenByClone(x))){
          signal.throwIfAborted();
          const {seq,voice,delivery}=item;
          run('UPDATE jobs SET stage=?,updated=? WHERE id=?','Audio · '+seq.name,Date.now(),job);lock.beat(job);publish();
          try{
            const result=await buildAudio(seq,loaded.config.language,{input:source?join(media,source.id):null,mime:source?.mime,analyse:scope?.analyse===true,transcript:transcript?.trim(),voice,delivery,cloneSpeech:speakClone,signal});
            signal.throwIfAborted();
            await keep(item,result);
          }catch(e){
            if(signal.aborted)throw e;
            failures.push(String(e.message??'Unable to create local audio.').slice(0,175));
          }
          step();
        }
        if(cloneLines.length){
          run('UPDATE jobs SET stage=?,updated=? WHERE id=?','Loading your voice',Date.now(),job);lock.beat(job);publish();
          let spoken=0;
          try{
            await cloneVoices.speakLines({lines:cloneLines.map(x=>({versionId:cloneVersionOf(x.voice),text:x.seq.description,language:cloneLanguages[loaded.config.language]})),signal,onProgress:({stage})=>{
              run('UPDATE jobs SET stage=?,updated=? WHERE id=?',stage,Date.now(),job);lock.beat(job);publish();
            },onLine:async(index,result)=>{
              const item=cloneLines[index];
              await keep(item,{...result,captions:captionCues(item.seq.description,result.duration,[],result.words),overlong:result.duration>item.slot+1/24});
              spoken++;
              run('UPDATE jobs SET stage=?,updated=? WHERE id=?',spoken<cloneLines.length?'Speaking line '+(spoken+1)+' of '+cloneLines.length:'Saving lines',Date.now(),job);lock.beat(job);step();
            }});
          }catch(e){
            if(signal.aborted||e.cancelled)throw e;
            failures.push(String(e.message??'The voice engine stopped.').slice(0,175));
          }
        }
        const remaining=todo.length-saved;
        const summary=ready+' ready, '+pending+' awaiting review, '+remaining+' need attention.';
        const detail=remaining?summary+' '+[...new Set(failures)].slice(0,2).join('; '):null;
        tx(()=>{
          run('UPDATE jobs SET state=?,stage=?,detail=?,updated=? WHERE id=?',remaining?'failed':'completed',remaining?'Audio preparation needs attention':pending?'Audio awaiting take review':'Audio prepared',detail,Date.now(),job);
          run('INSERT INTO notices VALUES (?,?,?,?,?,0)',randomUUID(),job,remaining?'Audio preparation needs attention':pending?'Audio takes awaiting review':'Sequence audio prepared',detail??summary,Date.now());
        });
      }catch(e){
        run('UPDATE jobs SET state=?,stage=?,detail=?,updated=? WHERE id=?',signal.aborted||e.cancelled?'cancelled':'failed',signal.aborted||e.cancelled?'Cancelled':'Audio stopped','Completed audio was preserved.',Date.now(),job);
      }finally{clearInterval(heartbeat);lock.release(job);active.delete(job);publish();exporter?.kick?.();}
    })();
    return {id:job};
  }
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
    const shots=compileShots(loaded.draft,loaded.plan,alphaVersions(loaded),{...scope,allowAudio:true,adjustments:loaded.adjustments,attachments,fps,clipShotIds,visualEffects:motionEffects.rows(id),style:migrateVisualConfig(loaded.config,loaded.draft.artDirection?.fields).renderingStyle,world3d:loaded.config.world3d??null,
      // How each person looks is the same for every shot of one loaded plan.
      castNotes:loaded.castNotes??={}});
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
      const cues=loaded.config.captions===false||look?.enabled===false?[]:raw.flatMap(a=>attachEngineWords(a.captions,a.engineWords,0).map(c=>({start:Math.min(a.start+a.duration,a.start+c.start),end:Math.min(a.start+a.duration,a.start+c.end),text:c.text,...(c.words?{words:c.words.map(x=>({text:x.text,start:a.start+x.start,end:a.start+x.end}))}:{})}))).filter(c=>c.end>c.start);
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
  const hash=value=>createHash('sha256').update(JSON.stringify(value)).digest('hex');
  const has=(id,{config}=creative.plan(id))=>wantsSequences(config.details?.fields);
  // Which table the app draws is its own drawing, so shots approved before places had their own stay approved.
  const noTable=stick=>stick?.designs?.table?{...stick,designs:{...stick.designs,table:undefined},...(stick.previous?{previous:noTable(stick.previous)}:{})}:stick;
  const shotSignature=q=>hash(['sequence-shot-v2',q.fps??30,q.stick?{...q,stick:noTable(q.stick)}:q]);
  function approvalStatus(id,fps=outputRate(id),creativeState=creative.plan(id)){
    if(![24,30].includes(fps))throw err(400,'Choose an output frame rate of 24 or 30 fps.');
    if(!creativeState.approved||!has(id,creativeState)||!isSequencePlan(creativeState.draft))return {visuals:false,compose:false,shots:[]};
    const timingBlocked=timingBlockedShotIds(creativeState.draft.scenes??[]);
    const refs=hash([[...(imagegen.requirements?.dependencyKeys(id,creativeState.draft)??[])].sort(),[...libraryRevisionMap(creativeState.draft)].sort(),all("SELECT l.id,l.asset_id,l.approved FROM library_entries l WHERE l.id IN (SELECT json_extract(meta,'$.reference.libraryId') FROM imagegen_results WHERE project_id=? UNION SELECT json_extract(meta,'$.reference.styleReference.libraryId') FROM imagegen_results WHERE project_id=?) ORDER BY l.id",id,id),all('SELECT shot_id,candidate_id,sha256 FROM shot_video_sources WHERE project_id=? ORDER BY shot_id',id),all('SELECT shot_id,candidate_id,sha256,start_seconds,end_seconds,trim_start FROM shot_interval_sources WHERE project_id=? ORDER BY shot_id,start_seconds',id),motionEffects.rows(id)]);
    const cached=approvalCache.get(id);
    if(cached?.version===creativeState.version&&cached.refs===refs&&cached.fps===fps)return cached.value;
    const loaded=load(id,{fps}),prior=new Map(all('SELECT * FROM sequence_shot_approvals WHERE project_id=?',id).map(x=>[x.shot_id,x]));
    const reviews=new Map(all('SELECT shot_id,basis FROM sequence_motion_reviews WHERE project_id=?',id).map(row=>[row.shot_id,row.basis]));
    const status=loaded.shots.map(q=>{
      try{
        const compiled=compile(id,{shotId:q.id},loaded,fps)[0];
        const fingerprint=shotSignature(compiled);
        const pending=unapprovedDesigns(creativeState.draft.stickDesigns,[compiled.stick]);
        if(pending.length)throw new CreativeError(409,'Approve these references before approving the shot: '+designNames(creativeState.draft,pending)+'.');
        // Phase 4 (D2): a shot whose speech overflows its duration cannot be newly approved. Its historical approval is kept as recorded.
        if(timingBlocked.has(q.id))return {id:q.id,sceneId:q.sceneId,approved:prior.get(q.id)?.fingerprint===fingerprint,ready:false,timingBlocked:true,fingerprint,
          reason:'Speech overflows this shot’s duration. Fix the shot timing in Speech & Timing before approving it.',scenePlanApproved:scenePlanApproved(creativeState.draft,q.sceneId)};
        const activeArtwork=loaded.plan.assets.filter(a=>a.uses.some(u=>u.shotId===q.id)&&!coveredByClip(id,loaded,a));
        if(activeArtwork.some(a=>loaded.visualRejected.has(a.fingerprint)))throw err(409,'This shot has artwork marked Needs correction. Resolve or explicitly acknowledge the visual issue before approving the shot.');
        if(loaded.config.generation?.productionMode==='guided'&&activeArtwork.some(a=>a.fullFrame&&!loaded.visualReviewed.has(a.fingerprint)))throw err(409,'Guided production requires a visual assessment for each active complete-shot artwork. Review or explicitly acknowledge the outstanding visual issue before approving the shot.');
        if(compiled.actionWarnings?.length)throw new CreativeError(409,compiled.actionWarnings[0].detail+' Adjust the action timing or select a frame rate where every state is visible.');
        const boundArtwork=activeArtwork
          .map(row=>[row.fingerprint,loaded.bindings.get(row.fingerprint)?.original_id??null]);
        const motionBasis=compiled.stick||q.sequences.some(seq=>seq.fullFrame)?hash(['shot-motion-review-v1',loaded.project.format,compiled.fps,compiled.seconds,
          boundArtwork,compiled.layers,compiled.camera,compiled.effects,q.motionIntents??[],q.sequences.filter(seq=>seq.method!=='audio').map(seq=>[seq.id,seq.start,seq.end,seq.poses]),...(compiled.sourceVideo||compiled.sourceIntervals?.length?[{sourceVideo:compiled.sourceVideo,sourceIntervals:compiled.sourceIntervals}]:[]),...(compiled.stick?[noTable(compiled.stick)]:[])]):null;
        const saved=prior.get(q.id);
        return {id:q.id,sceneId:q.sceneId,approved:saved?.fingerprint===fingerprint&&(saved.motion_basis==null||saved.motion_basis===motionBasis),ready:true,fingerprint,motionBasis,
          motionReviewed:!!motionBasis&&reviews.get(q.id)===motionBasis,scenePlanApproved:scenePlanApproved(creativeState.draft,q.sceneId)};
      }catch(e){
        if(!(e instanceof CreativeError))throw e;
        return {id:q.id,sceneId:q.sceneId,approved:false,ready:false,reason:e.message,scenePlanApproved:scenePlanApproved(creativeState.draft,q.sceneId)};
      }
    });
    // A timing-blocked shot keeps its historical approval but keeps the composition and export from including it.
    const visuals=!!status.length&&status.every(s=>s.approved&&!s.timingBlocked);
    const composedVersion=visuals?compositionSignature(id,status):null;
    const compose=!!composedVersion&&get('SELECT fingerprint FROM sequence_compose_approvals WHERE project_id=?',id)?.fingerprint===composedVersion;
    const value={visuals,compose:!!compose,shots:status};
    if(approvalCache.size>=100)approvalCache.delete(approvalCache.keys().next().value);
    approvalCache.set(id,{version:creativeState.version,refs,fps,value});
    return value;
  }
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
    const shots=body.composition===true?narrator.apply(id,composed(id,loaded,fps)).filter(q=>(!shotId||q.id===shotId)&&(!sceneId||loaded.shots.find(s=>s.id===q.id)?.sceneId===sceneId)):
      compile(id,{shotId,sceneId},loaded,fps,{allowMissingAudio:visualOnly});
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
  // Snapshot only fully approved, ready scenes after an explicit shot/scene approval. Store exact compiled shots;
  // an accepted revision never mutates an earlier version. Existing projects are not auto-approved or backfilled.
  function sceneVersionBasis(shots,fps,format){return hash(['scene-version-v1',fps,format,shots.map(shotSignature)]);}
  function sceneHeads(id,loaded,fps){
    return all(`SELECT h.scene_id,h.fingerprint,h.approved,v.snapshot,v.created FROM sequence_scene_heads h
      JOIN sequence_scene_versions v ON v.project_id=h.project_id AND v.scene_id=h.scene_id AND v.fps=h.fps
      AND v.format=h.format AND v.fingerprint=h.fingerprint WHERE h.project_id=? AND h.fps=? AND h.format=?`,id,fps,loaded.project.format);
  }
  function sceneVersionSummaries(id,loaded,status){
    const fps=loaded.fps??30,format=loaded.project.format;
    // Only metadata is needed for frequently refreshed production screens; do not load every compiled snapshot.
    const heads=new Map(all('SELECT scene_id,fingerprint,approved FROM sequence_scene_heads WHERE project_id=? AND fps=? AND format=?',id,fps,format).map(x=>[x.scene_id,x]));
    const counts=new Map(all('SELECT scene_id,COUNT(*) AS count FROM sequence_scene_versions WHERE project_id=? AND fps=? AND format=? GROUP BY scene_id',id,fps,format).map(x=>[x.scene_id,x.count]));
    return [...new Set([...counts.keys(),...loaded.shots.map(q=>q.sceneId)])].map(sceneId=>{
      const head=heads.get(sceneId),rows=status.shots.filter(q=>q.sceneId===sceneId);
      const current=!!head&&rows.length>0&&rows.every(q=>q.ready&&q.approved&&q.scenePlanApproved)&&head.fingerprint===hash(['scene-version-v1',fps,format,rows.map(q=>q.fingerprint)]);
      return {sceneId,fingerprint:head?.fingerprint??null,approvedAt:head?.approved??null,versions:counts.get(sceneId)??0,current};
    });
  }
  function confirmShotMotion(id,body){
    const shot=approvalStatus(id,body?.fps).shots.find(row=>row.id===body?.shotId);
    if(body?.confirmed!==true||!shot?.ready||!shot.motionBasis||shot.motionBasis!==body.basis)
      throw err(409,'Review the current native preview and confirm motion and continuity before saving.');
    run('INSERT OR REPLACE INTO sequence_motion_reviews VALUES (?,?,?,?)',id,shot.id,shot.motionBasis,Date.now());
    approvalCache.delete(id);publish();
    return {message:'Motion and continuity review saved.'};
  }
  /** Every ready shot at once, without looking at each: the person asked for exactly these versions. */
  function approveAllShots(id,body){
    const fps=body?.fps??outputRate(id),ready=approvalStatus(id,fps).shots.filter(s=>s.ready),versions=body?.expectedVersions,open=ready.filter(s=>!s.approved);
    if(!open.length)throw err(409,'No shots are ready for approval.');
    if(!versions||typeof versions!=='object'||Object.keys(versions).length!==ready.length||ready.some(s=>versions[s.id]!==s.fingerprint))throw err(409,'Some shots changed. Look at the list again before approving.');
    tx(()=>{for(const s of open)if(s.motionBasis&&!s.motionReviewed)run('INSERT OR REPLACE INTO sequence_motion_reviews VALUES (?,?,?,?)',id,s.id,s.motionBasis,Date.now());});
    approvalCache.delete(id);approveShots(id,{fps,expectedVersions:versions});
    return {message:open.length+(open.length===1?' shot':' shots')+' approved.'};
  }
  /** `only`: just these shots, out of everything the request covers. */
  function approveShots(id,body,only=null){
    if(load(id).draft.scenes.some(s=>(s.production?.shots??[]).some(q=>!q.stage&&(!body?.shotId||q.id===body.shotId)&&(!body?.sceneId||s.production.id===body.sceneId))))throw err(409,regenerate);
    const fps=body?.fps??outputRate(id),status=approvalStatus(id,fps),rows=status.shots.filter(s=>(!body?.sceneId||body.sceneId===s.sceneId)&&(!body?.shotId||body.shotId===s.id)&&(!only||only.has(s.id)));
    if(!rows.length)throw err(404,'Choose a saved scene or shot.');
    const hasScope=body?.shotId||body?.sceneId;
    // CR-SP-003: a new approval needs the scene's own shot plan approval (staged plans). Shots already approved keep their approval.
    const awaiting=rows.filter(s=>!s.approved&&!s.scenePlanApproved);
    if(awaiting.length)throw err(409,`Approve this scene's shot plan in Creative Studio before approving its shots. ${new Set(awaiting.map(s=>s.sceneId)).size} scene(s) are not approved yet.`);
    if(hasScope&&rows.some(s=>!s.ready))throw err(409,rows.find(s=>!s.ready).reason);
    const approved=rows.filter(s=>s.ready);
    if(!approved.length)throw err(409,'No shots are ready for approval.');
    if(approved.some(row=>!row.approved&&row.motionBasis&&!row.motionReviewed))throw err(409,'Confirm motion and continuity in Shot Selection before approving these shots.');
    // CR-010: approval applies only to versions the user reviewed. A request without review versions is refused.
    if(body?.expectedVersions===undefined)throw err(400,'Review these shots before approving them. Open a preview first.');
    {
      const versions=body.expectedVersions;
      if(!versions||typeof versions!=='object'||Array.isArray(versions)||Object.keys(versions).length>576||
        Object.values(versions).some(v=>typeof v!=='string'||!/^[a-f0-9]{64}$/.test(v)))throw err(400,'Invalid shot review versions.');
      if(approved.length!==Object.keys(versions).length||approved.some(s=>!Object.hasOwn(versions,s.id)||versions[s.id]!==s.fingerprint))
        throw err(409,'Shot versions changed since you reviewed them. Open a new preview before approving.');
    }
    const loaded=load(id,{fps}),format=loaded.project.format,acceptedIds=new Set(approved.map(s=>s.id));
    const sceneSnapshots=[...new Set(approved.map(s=>s.sceneId))].flatMap(sceneId=>{
      const sceneRows=status.shots.filter(s=>s.sceneId===sceneId);
      if(!sceneRows.length||!sceneRows.every(s=>s.ready&&s.scenePlanApproved&&(s.approved||acceptedIds.has(s.id))))return [];
      const shots=compile(id,{sceneId},loaded,fps);
      if(shots.length!==sceneRows.length||shots.some((q,i)=>q.id!==sceneRows[i].id||shotSignature(q)!==sceneRows[i].fingerprint))
        throw err(409,'The scene changed while it was being approved. Review its current version again.');
      return [{sceneId,fingerprint:sceneVersionBasis(shots,fps,format),snapshot:JSON.stringify({signatures:Object.fromEntries(shots.map(q=>[q.id,shotSignature(q)])),shots})}];
    });
    tx(()=>{
      const now=Date.now();
      for(const s of approved)run(`INSERT INTO sequence_shot_approvals (project_id,shot_id,fingerprint,approved,motion_basis) VALUES (?,?,?,?,?)
        ON CONFLICT(project_id,shot_id) DO UPDATE SET fingerprint=excluded.fingerprint,approved=excluded.approved,motion_basis=excluded.motion_basis`,
        id,s.id,s.fingerprint,now,s.motionReviewed?s.motionBasis:null);
      for(const v of sceneSnapshots){
        run('INSERT OR IGNORE INTO sequence_scene_versions VALUES (?,?,?,?,?,?,?)',id,v.sceneId,fps,format,v.fingerprint,v.snapshot,now);
        run(`INSERT INTO sequence_scene_heads VALUES (?,?,?,?,?,?) ON CONFLICT(project_id,scene_id,fps,format) DO UPDATE SET
          fingerprint=excluded.fingerprint,approved=excluded.approved`,id,v.sceneId,fps,format,v.fingerprint,now);
      }
    });
    invalidate(id);publish();return approvalStatus(id,fps);
  }
  const compositionRow=id=>get('SELECT version,basis,edits FROM sequence_composition_edits WHERE project_id=?',id);
  const basisOf=shots=>hash(shots.map(shotSignature));
  // CR-008: the master is the approved composition whenever one exists. Working revisions do not change it, and a working shot
  // that cannot compile is reported as pending instead of failing the master. Editing, basis, preview and export all follow this.
  // Once every shot is approved, those are the video to look at and approve; export still waits for that approval.
  function masterShots(id,loaded,fps){
    if(approvalStatus(id,fps).visuals)return {shots:compile(id,{},loaded,fps),pending:[]};
    const approval=get('SELECT snapshot FROM sequence_compose_approvals WHERE project_id=?',id);
    if(!approval?.snapshot){
      const heads=new Map(sceneHeads(id,loaded,fps).map(h=>[h.scene_id,JSON.parse(h.snapshot)]));
      // Legacy projects with no scene snapshots retain their existing behavior.
      if(!heads.size)return {shots:compile(id,{},loaded,fps),pending:[]};
      const shots=[],pending=new Set();
      for(const scene of loaded.draft.scenes){
        const sceneId=scene.production?.id;if(!sceneId)continue;
        const saved=heads.get(sceneId);
        if(!saved){shots.push(...compile(id,{sceneId},loaded,fps));continue;}
        shots.push(...saved.shots);
        const ids=new Set([...Object.keys(saved.signatures),...loaded.shots.filter(q=>q.sceneId===sceneId).map(q=>q.id)]);
        for(const sid of ids){
          try{const current=compile(id,{sceneId,shotId:sid},loaded,fps)[0];if(!current||saved.signatures[sid]!==shotSignature(current))pending.add(sid);}
          catch(error){if(!(error instanceof CreativeError))throw error;pending.add(sid);}
        }
      }
      return {shots,pending:[...pending]};
    }
    const pinned=JSON.parse(approval.snapshot);
    const ids=[...new Set([...Object.keys(pinned.signatures),...loaded.shots.map(q=>q.id)])];
    const pending=ids.filter(sid=>{
      try{const current=compile(id,{shotId:sid},loaded,fps)[0];return !current||pinned.signatures[sid]!==shotSignature(current);}
      catch(error){if(!(error instanceof CreativeError))throw error;return true;}
    });
    return {shots:pinned.shots,pending};
  }
  // The audio of the master video as the composition editor shows it (approved master): lanes for speech, sound effects,
  // scene sound and music. The rules are the export's rules, so what the editor shows is what the export plays.
  function masterAudioView(projectId,shots){
    const entries=[];let at=0;
    for(const q of shots){
      entries.push({start:at,seconds:q.seconds,sceneId:q.sceneId,sequence:{audio:q.audio.map(t=>({kind:t.kind,start:t.start,duration:t.duration}))}});
      at+=q.seconds;
    }
    const seconds=at;
    const assetOf=x=>get('SELECT id,mime FROM assets WHERE id=?',x)??{id:x,mime:'audio/wav'};
    const {sceneSound,music}=masterSoundFor(projectId,entries,assetOf);
    const cues=entries.flatMap(e=>e.sequence.audio.map(t=>({kind:t.kind,start:e.start+t.start,duration:t.duration})));
    const plan=masterAudioPlan({timeline:entries,masterSound:{sceneSound,music},videoSeconds:seconds});
    return {seconds,cues,sceneCues:plan.sceneCues.map(c=>({slot:c.slot,start:c.start,duration:c.duration})),music:plan.music.map(s=>({start:s.start,duration:s.duration,volume:s.volume})),hasMusic:!!music,speech:speechIntervals(entries)};
  }
  function composition(id,{fps=outputRate(id)}={}){
    const row=compositionRow(id),master=masterShots(id,load(id,{fps}),fps),shots=master.shots;
    return {version:row?.version??0,stale:!!row?.edits&&row.basis!==basisOf(shots),pending:master.pending,edits:row?.edits?JSON.parse(row.edits):null,audio:masterAudioView(id,shots),
      shots:shots.map(q=>({id:q.id,title:q.title,seconds:q.seconds,layers:q.layers.map(l=>({id:l.id,kind:l.kind,start:l.start,end:l.end})),
        audio:q.audio.map(t=>({id:t.id,kind:t.kind,start:t.start,end:t.start+t.duration}))}))};
  }
  function saveComposition(id,body){
    if(!get('SELECT id FROM projects WHERE id=?',id)||!has(id))throw err(404,'Sequence project not found.');
    const row=compositionRow(id),fps=body?.fps??outputRate(id);
    if(!Number.isSafeInteger(body?.version)||body.version!==(row?.version??0))throw err(409,'Another editor changed the composition. Reload it before saving.');
    const shots=body.edits===null?null:masterShots(id,load(id,{fps}),fps).shots,edits=shots?normalizeComposition(shots,body.edits):null;
    run(`INSERT INTO sequence_composition_edits VALUES (?,?,?,?) ON CONFLICT(project_id) DO UPDATE SET
      version=excluded.version,basis=excluded.basis,edits=excluded.edits`,id,body.version+1,edits?basisOf(shots):null,edits?JSON.stringify(edits):null);
    invalidate(id);publish();return {version:body.version+1,edits};
  }
  // Shot-level previews still show the working revision, so it can be reviewed before it is accepted.
  function composed(id,loaded,fps=loaded.fps??30){
    const shots=masterShots(id,loaded,fps).shots,row=compositionRow(id);
    if(!row?.edits)return shots;
    if(row.basis!==basisOf(shots))throw err(409,'The source shots changed. Review and save the timeline again, or reset to automatic composition.');
    return applyComposition(shots,JSON.parse(row.edits));
  }
  function compositionSignature(id,status){
    const raw=hash(status.map(s=>s.fingerprint)),row=compositionRow(id);
    if(!row?.edits)return raw;
    return row.basis===raw?hash([raw,row.edits]):null;
  }
  function approveComposition(id,fps=outputRate(id)){
    const a=approvalStatus(id,fps);
    if(!a.visuals)throw err(409,'Approve all sequence shots before approving the composition.');
    const version=compositionSignature(id,a.shots);
    if(!version)throw err(409,'The source shots changed. Review and save the timeline again before approving.');
    // The approved version is pinned: a later revision replaces it in the master only after this approval is repeated.
    const compiled=compile(id,{},load(id,{fps}),fps);
    const snapshot=JSON.stringify({signatures:Object.fromEntries(compiled.map(q=>[q.id,shotSignature(q)])),shots:compiled});
    run(`INSERT INTO sequence_compose_approvals(project_id,fingerprint,approved,snapshot) VALUES (?,?,?,?) ON CONFLICT(project_id) DO UPDATE SET
      fingerprint=excluded.fingerprint,approved=excluded.approved,snapshot=excluded.snapshot`,id,version,Date.now(),snapshot);
    invalidate(id);publish();return approvalStatus(id,fps);
  }
  /** Runs a change of lengths. A shot that afterwards only begins at another second looks and sounds the same, so it stays approved. Returns how many lost it. */
  function keepApproved(id,change){
    if(lock.holder())throw err(409,'Wait for the current media job before changing lengths.');
    const fps=outputRate(id),before=approvalStatus(id,fps),had=before.shots.filter(s=>s.approved).map(s=>s.id);
    const content=()=>{const loaded=had.length?load(id,{fps}):null;return new Map(had.map(shotId=>{
      try{const {start:_s,end:_e,playStart:_ps,playEnd:_pe,...q}=compile(id,{shotId},loaded,fps)[0];
        // The shot before is seen only while this one blends in from it.
        return [shotId,hash(q.stick&&(q.stick.stage.transition??'Cut')==='Cut'?{...q,stick:{...q.stick,previous:null}}:q)];}
      catch(e){if(!(e instanceof CreativeError))throw e;return [shotId,null];}
    }));};
    const was=content();
    change();invalidate(id);
    const now=content(),same=approvalStatus(id,fps).shots.filter(s=>was.get(s.id)&&was.get(s.id)===now.get(s.id)&&s.ready&&s.scenePlanApproved&&!s.approved);
    for(const s of same)if(s.motionBasis&&!s.motionReviewed)run('INSERT OR REPLACE INTO sequence_motion_reviews VALUES (?,?,?,?)',id,s.id,s.motionBasis,Date.now());
    invalidate(id);
    if(same.length)approveShots(id,{fps,expectedVersions:Object.fromEntries(same.map(s=>[s.id,s.fingerprint]))},new Set(same.map(s=>s.id)));
    return approvalStatus(id,fps).shots.filter(s=>was.has(s.id)&&!s.approved).length;
  }
  /** Runs a change of only the look, such as the artwork or the captions. Whatever was approved stays approved in the new look; the rest still waits. */
  function keepLook(id,change){
    const fps=outputRate(id),before=approvalStatus(id,fps),row=compositionRow(id),basis=()=>basisOf(masterShots(id,load(id,{fps}),fps).shots),edited=!!before.shots.length&&!!row?.edits&&row.basis===basis();
    const result=change();
    invalidate(id);
    const had=new Map(before.shots.filter(s=>s.approved).map(s=>[s.id,s])),after=approvalStatus(id,fps).shots;
    const keep=after.filter(s=>had.has(s.id)&&s.ready&&s.scenePlanApproved&&!s.approved);
    // A movement review was about the movement, which is the same.
    for(const s of after)if(s.motionBasis&&!s.motionReviewed&&(had.has(s.id)||before.shots.some(b=>b.id===s.id&&b.motionReviewed)))run('INSERT OR REPLACE INTO sequence_motion_reviews VALUES (?,?,?,?)',id,s.id,s.motionBasis,Date.now());
    // A shot whose speech is too long cannot be approved now, but an earlier approval stays on record.
    for(const s of after)if(s.timingBlocked&&had.has(s.id))run('UPDATE sequence_shot_approvals SET fingerprint=?,motion_basis=NULL WHERE project_id=? AND shot_id=?',s.fingerprint,id,s.id);
    invalidate(id);
    if(keep.length)approveShots(id,{fps,expectedVersions:Object.fromEntries(keep.map(s=>[s.id,s.fingerprint]))},new Set(keep.map(s=>s.id)));
    const now=approvalStatus(id,fps),lost=now.shots.filter(s=>had.has(s.id)&&!s.approved);
    if(edited){
      // The saved timeline cuts belong to these same shots.
      if(before.compose&&now.visuals)run('UPDATE sequence_composition_edits SET basis=? WHERE project_id=?',hash(now.shots.map(s=>s.fingerprint)),id);
      else run('UPDATE sequence_composition_edits SET basis=? WHERE project_id=?',basis(),id);
      invalidate(id);
    }
    if(before.compose&&now.visuals)approveComposition(id,fps);
    return {result,lost};
  }
  const again=lost=>`${lost.length} shot${lost.length===1?' needs':'s need'} approval again: ${lost[0].reason??'the new look needs a review.'}`;
  function restyle(id,body){const {result,lost}=keepLook(id,()=>creative.setArtwork(id,body));return {message:lost.length?'Artwork changed. '+again(lost):result.message};}
  /** The words are corrected or drawn in another way; the picture and the sound are the same. */
  const recaption=change=>(id,body)=>{
    if(lock.holder())throw err(409,'Wait for the current media job before changing captions.');
    const {result,lost}=keepLook(id,()=>change(id,body));return lost.length?{...result,message:result.message+' '+again(lost)}:result;
  };
  function revokeComposition(id){run('DELETE FROM sequence_compose_approvals WHERE project_id=?',id);invalidate(id);publish();}
  function exportVersion(id,scene=null,known=null,fps=outputRate(id)){
    const status=known??approvalStatus(id,fps);
    const planId=scene?get('SELECT plan_id FROM creative_scene_keys WHERE project_id=? AND scene_id=? AND present=1',id,scene)?.plan_id:null;
    const shots=scene?status.shots.filter(s=>s.sceneId===planId):status.shots;
    return shots.length&&shots.every(s=>s.approved)&& (scene||status.compose)?(scene?hash(shots.map(x=>x.fingerprint)):compositionSignature(id,shots)):null;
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
  /** Phase 3C: use an approved full-shot video as a shot's picture. Refused unless it is approved, fits the shot and is current. */
  function activateShotVideo(id,shotId,candidateId,{replaceCoverage=false}={}){
    const loaded=load(id);
    if(!loaded.shots.some(q=>q.id===shotId))throw err(404,'Shot not found.');
    if(!replaceCoverage&&intervalRows(id,shotId).length)throw err(409,'This shot already plays approved interval clips. Remove them before using a full-shot video.');
    const row=get('SELECT * FROM media_candidates WHERE project_id=? AND id=?',id,candidateId);
    if(!row)throw err(404,'Video not found.');
    const coverage=row.coverage?JSON.parse(row.coverage):null,receipt=row.receipt?JSON.parse(row.receipt):null;
    if(row.target_kind!=='opening'||!coverage||coverage.coverage!=='shot'||!row.approved||row.state!=='candidate'||!receipt)
      throw err(409,'Only an approved entire-shot video for an opening frame can be used.');
    // A clip of the exact length, or a longer clip whose chosen start was recorded at approval.
    const trimStart=receipt.trimStartSeconds;
    if(!(coverage.fit==='fits'||(coverage.fit==='long'&&Number.isFinite(trimStart))))throw err(409,'This video does not match the shot length. Upload a clip of the right length.');
    const asset=loaded.plan.assets.find(x=>x.fingerprint===row.target_key);
    if(!asset||asset.uses[0]?.shotId!==shotId)throw err(409,'This video belongs to another shot.');
    let live;
    try{live=openingCoverage(id,row.target_key,'shot');}catch{throw err(409,'The shot changed after this video was uploaded. Upload it again.','outdated');}
    if(live.startSeconds!==coverage.startSeconds||live.endSeconds!==coverage.endSeconds)
      throw err(409,'The shot changed after this video was uploaded. Upload it again.','outdated');
    tx(()=>{if(replaceCoverage)run('DELETE FROM shot_interval_sources WHERE project_id=? AND shot_id=?',id,shotId);run(`INSERT INTO shot_video_sources (project_id,shot_id,candidate_id,fingerprint,sha256,mime,start_seconds,end_seconds,required_seconds,receipt,activated,trim_start)
      VALUES (?,?,?,?,?,?,?,?,?,?,1,?) ON CONFLICT(project_id,shot_id) DO UPDATE SET candidate_id=excluded.candidate_id,fingerprint=excluded.fingerprint,
      sha256=excluded.sha256,mime=excluded.mime,start_seconds=excluded.start_seconds,end_seconds=excluded.end_seconds,required_seconds=excluded.required_seconds,
      receipt=excluded.receipt,activated=1,trim_start=excluded.trim_start`,id,shotId,row.id,row.target_key,row.sha256,row.mime,coverage.startSeconds,coverage.endSeconds,coverage.requiredSeconds,
      JSON.stringify({...receipt,activated:true}),Number.isFinite(trimStart)?trimStart:0);});
    return {shotId,...activeSourceVideo(activeVideoRow(id,shotId))};
  }
  /** Phase 8 intervals: an approved clip for a keyframe, or the opening, plays its interval of the shot. Native animation keeps the rest. */
  function activateShotInterval(id,shotId,candidateId,{replaceCoverage=false}={}){
    const loaded=load(id);
    if(!loaded.shots.some(q=>q.id===shotId))throw err(404,'Shot not found.');
    const row=get('SELECT * FROM media_candidates WHERE project_id=? AND id=?',id,candidateId);
    if(!row)throw err(404,'Video not found.');
    const coverage=row.coverage?JSON.parse(row.coverage):null,receipt=row.receipt?JSON.parse(row.receipt):null;
    const intervalTarget=(row.target_kind==='keyframe'&&coverage?.coverage==='keyframe')||(row.target_kind==='opening'&&coverage?.coverage==='opening');
    if(!intervalTarget||!row.approved||row.state!=='candidate'||!receipt)
      throw err(409,'Only an approved interval video (a keyframe, or the opening interval) can be used for its interval.');
    if(!(coverage.fit==='fits'||(coverage.fit==='long'&&Number.isFinite(receipt.trimStartSeconds))))
      throw err(409,'This video does not match its interval length.');
    const asset=loaded.plan.assets.find(x=>x.fingerprint===row.target_key);
    if(!asset||asset.uses[0]?.shotId!==shotId)throw err(409,'This video belongs to another shot.');
    if(!replaceCoverage&&activeVideoRow(id,shotId))throw err(409,'This shot plays its full-shot video. Switch the production source first.');
    let live;
    try{live=row.target_kind==='keyframe'?keyframeCoverage(id,row.target_key,'keyframe'):openingCoverage(id,row.target_key,'opening');}
    catch{throw err(409,'The shot changed after this video was uploaded. Upload it again.','outdated');}
    if(live.startSeconds!==coverage.startSeconds||live.endSeconds!==coverage.endSeconds)
      throw err(409,'The shot changed after this video was uploaded. Upload it again.','outdated');
    if(intervalRows(id,shotId).some(r=>r.candidate_id!==candidateId&&!(replaceCoverage&&r.fingerprint===row.target_key)&&coverage.startSeconds<r.end_seconds-1e-9&&r.start_seconds<coverage.endSeconds-1e-9))
      throw err(409,'This interval overlaps a video already in use. Remove that one first.');
    tx(()=>{if(replaceCoverage){run('DELETE FROM shot_video_sources WHERE project_id=? AND shot_id=?',id,shotId);run('DELETE FROM shot_interval_sources WHERE project_id=? AND shot_id=? AND fingerprint=?',id,shotId,row.target_key);}run(`INSERT INTO shot_interval_sources (project_id,shot_id,candidate_id,fingerprint,sha256,mime,start_seconds,end_seconds,trim_start,required_seconds,receipt)
      VALUES (?,?,?,?,?,?,?,?,?,?,?) ON CONFLICT(project_id,shot_id,candidate_id) DO UPDATE SET fingerprint=excluded.fingerprint,sha256=excluded.sha256,mime=excluded.mime,
      start_seconds=excluded.start_seconds,end_seconds=excluded.end_seconds,trim_start=excluded.trim_start,required_seconds=excluded.required_seconds,receipt=excluded.receipt`,
      id,shotId,row.id,row.target_key,row.sha256,row.mime,coverage.startSeconds,coverage.endSeconds,Number.isFinite(receipt.trimStartSeconds)?receipt.trimStartSeconds:0,
      coverage.requiredSeconds,JSON.stringify({...receipt,activated:true}));});
    return {shotId,candidateId,intervals:intervalsOf(id,shotId)};
  }
  function deactivateShotInterval(id,shotId,candidateId){
    load(id);
    run('DELETE FROM shot_interval_sources WHERE project_id=? AND shot_id=? AND candidate_id=?',id,shotId,candidateId);
    return {shotId,candidateId,intervals:intervalsOf(id,shotId)};
  }
  function shotIntervals(id,shotId){return intervalsOf(id,shotId);}
  /** Phase 9: a clip still matches the plan when its interval is the one the plan gives today. A clip that no longer matches is
   * stale: it is not used in preview or export until it is replaced. Nothing is regenerated. */
  function clipCurrent(id,fingerprint,coverage,start,end,loaded){
    try{
      const live=coverage==='keyframe'?keyframeCoverage(id,fingerprint,'keyframe',loaded):openingCoverage(id,fingerprint,coverage,loaded);
      return Math.abs(live.startSeconds-start)<1e-9&&Math.abs(live.endSeconds-end)<1e-9;
    }catch{return false;}
  }
  function intervalIsOpening(loaded,fingerprint){return openingSequences(loaded.plan).some(seq=>seq.assets[0]===fingerprint);}
  /** Phase 8 continuity review: where the shot's media changes, and what the plan says changes across each interval clip.
   * These notes come from the plan. They do not compare images, and they never say that two sides match. */
  function continuityNotes(id,shotId){
    const {plan,shots}=load(id);
    const shot=shots.find(q=>q.id===shotId);
    if(!shot)throw err(404,'Shot not found.');
    const side=asset=>({identities:(asset?.visualContext?.identities??[]).map(x=>x.name),framing:asset?.visualContext?.framing??''});
    const shotPictures=plan.assets.filter(a=>a.uses.some(u=>u.shotId===shotId));
    const full=activeVideoRow(id,shotId);
    if(full){
      const opening=openingSequences(plan).find(s=>s.assets.some(f=>shotPictures.some(a=>a.fingerprint===f)))?.assets[0];
      const last=shotPictures[shotPictures.length-1];
      return {shotId,boundaries:[{at:0,label:boundaryLabel('native','clip',true,true),guidance:continuityGuidance}],
        intervals:[{candidateId:full.candidate_id,startSeconds:0,endSeconds:shot.seconds,changes:pictureChanges(side(plan.assets.find(a=>a.fingerprint===opening)),side(last))}],
        guidance:continuityGuidance,movement:clipMovementNote};
    }
    const rows=intervalRows(id,shotId);
    const intervals=rows.map(r=>{
      const seq=openingSequences(plan).find(s=>s.assets.includes(r.fingerprint));
      const index=seq?seq.assets.indexOf(r.fingerprint):-1;
      const next=seq&&index+1<seq.assets.length?plan.assets.find(a=>a.fingerprint===seq.assets[index+1]):undefined;
      return {candidateId:r.candidate_id,startSeconds:r.start_seconds,endSeconds:r.end_seconds,opening:r.start_seconds===0,
        changes:pictureChanges(side(plan.assets.find(a=>a.fingerprint===r.fingerprint)),side(next))};
    });
    const timeline={seconds:shot.seconds,fps:30,segments:rows.map(r=>({candidateId:r.candidate_id,start:r.start_seconds,end:r.end_seconds,trimStart:r.trim_start}))};
    // A clip that starts the shot replaces the opening image; the timeline model calls that boundary a clip-to-clip change.
    const found=boundaries(timeline).map(b=>({at:b.at,from:b.from,to:b.to,label:b.at<=1e-6?'Opening image to video':boundaryLabel(b.from,b.to,false,false),guidance:continuityGuidance}));
    return {shotId,boundaries:found,intervals,guidance:continuityGuidance,movement:rows.length?clipMovementNote:null};
  }
  function deactivateShotVideo(id,shotId){
    load(id);
    run('DELETE FROM shot_video_sources WHERE project_id=? AND shot_id=?',id,shotId);
    return {shotId,active:false};
  }
  function shotVideo(id,shotId){
    const row=activeVideoRow(id,shotId);
    return {shotId,active:!!row,...(row?{...activeSourceVideo(row),receipt:JSON.parse(row.receipt)}:{})};
  }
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
  return {warm,play,saveIntro,startAudio,soundsUsed,narratorSound,setNarratorSound,narratorSample,prepareExport,restyle,keepApproved,fitCaptions:recaption(fitCaptions),sameMaster,validMaskSource,maskChanged:invalidate,maskFrameTimes,setVoiceOverride,upgradeVoice,setProfile,setDirection,sourceCoverage,alignSource,fitAudio,narrationWords,fixTiming,saveWindows,applyWindows,clearWindows,setLevel,savePlacement,removePlacement,teaser,setTeaser,setStickSound,setStickStage,setDelivery,audition,acceptAudio,discardAudio,videoCoverageTarget,activateShotVideo,deactivateShotVideo,shotVideo,activateShotInterval,deactivateShotInterval,shotIntervals,continuityNotes,pictureReferences,openingCoverage,keyframeCoverage,externalFramePrompt,videoPrompt,approvedPictureImpact,planningBudget,load,isFullFrame,inspect,setOutputRate,retryJob,requiredReferenceList,candidateHistory,saveVisualReview,frameDestination,prepare,approveFrames,prepareAudio,restoreAudio,saveAudioMix,saveCaptionStyle:recaption(saveCaptionStyle),saveCaptionCues:recaption(saveCaptionCues),setVoice,compile,has,approvalStatus,confirmShotMotion,approveShots,approveAllShots,preview,adjustMotion,attachLayer,analyzeLandmarks,disableMouth,approveComposition,revokeComposition,composition,saveComposition,exportSnapshot,exportVersion,applyEffectProposal:motionEffects.applyProposal,applyLibraryEffect:motionEffects.applyLibrary,removeEffect:motionEffects.remove,cancel,close,isSequencePlan};
}

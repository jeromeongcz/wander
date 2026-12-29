import {motionStepStates} from '../../shared/motion-intent.ts';
import {shotReferences,unlistedCast} from '../../shared/shot-references.ts';
import {compileExternalVideo} from '../../shared/external-prompts/video.ts';
import {profileExternalPrompt,isExternalProfileForMedia} from '../../shared/external-prompts/profiles.ts';
import {validateExternalPrompt} from '../../shared/external-prompts/validation.ts';
import {openingSequences} from './opening-gate.mjs';
import {keyframeSeconds} from '../../shared/keyframe-time.ts';
import {activeSourceVideo} from './source-video.mjs';
import {boundaries} from '../../shared/source-timeline.ts';
import {pictureChanges,boundaryLabel,continuityGuidance,clipMovementNote} from '../../shared/continuity.ts';
import {err} from './common.mjs';

/** The approved clips a shot uses instead of its drawn picture: for the whole shot, or for part of it. */
export function createShotVideo({store,load,renderingStyleOf,pictureReferenceManifest,imagegen}){
  const {get,all,run,tx}=store;
  const activeVideoRow=(id,shotId)=>get('SELECT * FROM shot_video_sources WHERE project_id=? AND shot_id=?',id,shotId);
  const intervalRows=(id,shotId)=>all('SELECT * FROM shot_interval_sources WHERE project_id=? AND shot_id=? ORDER BY start_seconds',id,shotId);
  const intervalsOf=(id,shotId)=>intervalRows(id,shotId).map(r=>({candidateId:r.candidate_id,fingerprint:r.fingerprint,sha256:r.sha256,mime:r.mime,
    startSeconds:r.start_seconds,endSeconds:r.end_seconds,trimStartSeconds:r.trim_start,requiredSeconds:r.required_seconds,
    audio:(r.receipt?JSON.parse(r.receipt).audio:null)??'muted'}));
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
  return {activeVideoRow,intervalRows,intervalsOf,openingCoverage,keyframeCoverage,videoCoverageTarget,videoPrompt,activateShotVideo,activateShotInterval,deactivateShotInterval,
    shotIntervals,clipCurrent,intervalIsOpening,continuityNotes,deactivateShotVideo,shotVideo};
}

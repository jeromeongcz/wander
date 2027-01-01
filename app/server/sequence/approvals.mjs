import {designNames} from '../creative/stick-design.mjs';
import {unapprovedDesigns} from '../../shared/stick/designs.mjs';
import {applyComposition,normalizeComposition} from './composition.mjs';
import {masterAudioPlan,speechIntervals} from '../export/master-audio.mjs';
import {CreativeError} from '../creative/providers.mjs';
import {scenePlanApproved} from '../creative/staged.mjs';
import {timingBlockedShotIds} from '../../shared/creative-readiness.ts';
import {err,regenerate,isSequencePlan,hash} from './common.mjs';

/** What is approved, what must be approved again, and the composition that is exported. */
export function createApprovals({store,outputRate,creative,has,imagegen,townRevision,libraryRevisionMap,motionEffects,approvalCache,load,compile,coveredByClip,publish,invalidate,masterSoundFor,lock,videoCharacters}){
  const {get,all,run,tx}=store;
  // Which table the app draws is its own drawing, so shots approved before places had their own stay approved.
  const noTable=stick=>stick?.designs?.table?{...stick,designs:{...stick.designs,table:undefined},...(stick.previous?{previous:noTable(stick.previous)}:{})}:stick;
  const shotSignature=q=>hash(['sequence-shot-v2',q.fps??30,q.stick?{...q,stick:noTable(q.stick)}:q]);
  function approvalStatus(id,fps=outputRate(id),creativeState=creative.plan(id)){
    if(![24,30].includes(fps))throw err(400,'Choose an output frame rate of 24 or 30 fps.');
    if(!creativeState.approved||!has(id,creativeState)||!isSequencePlan(creativeState.draft))return {visuals:false,compose:false,shots:[]};
    const timingBlocked=timingBlockedShotIds(creativeState.draft.scenes??[]);
    const refs=hash([townRevision(creativeState),[...(imagegen.requirements?.dependencyKeys(id,creativeState.draft)??[])].sort(),[...libraryRevisionMap(creativeState.draft)].sort(),all("SELECT l.id,l.asset_id,l.approved FROM library_entries l WHERE l.id IN (SELECT json_extract(meta,'$.reference.libraryId') FROM imagegen_results WHERE project_id=? UNION SELECT json_extract(meta,'$.reference.styleReference.libraryId') FROM imagegen_results WHERE project_id=?) ORDER BY l.id",id,id),all('SELECT shot_id,candidate_id,sha256 FROM shot_video_sources WHERE project_id=? ORDER BY shot_id',id),all('SELECT shot_id,candidate_id,sha256,start_seconds,end_seconds,trim_start FROM shot_interval_sources WHERE project_id=? ORDER BY shot_id,start_seconds',id),motionEffects.rows(id)]);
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
    if(!row?.edits)return videoCharacters?videoCharacters.apply(id,shots):shots;
    if(row.basis!==basisOf(shots))throw err(409,'The source shots changed. Review and save the timeline again, or reset to automatic composition.');
    const edited=applyComposition(shots,JSON.parse(row.edits));
    return videoCharacters?videoCharacters.apply(id,edited):edited;
  }
  function compositionSignature(id,status){
    const raw=hash(status.map(s=>s.fingerprint)),row=compositionRow(id);
    const base=!row?.edits?raw:row.basis===raw?hash([raw,row.edits]):null;
    const looks=videoCharacters?.signature(id);
    return base&&looks?hash([base,'video-characters',looks]):base;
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
        const cut=q.stick&&(q.stick.stage.transition??'Cut')==='Cut'&&
          (q.stick.stage.memory??'')===(q.stick.previous?.stage.memory??'');
        return [shotId,hash(cut?{...q,stick:{...q.stick,previous:null}}:q)];}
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
  function restyle(id,body){
    if(body?.town!==undefined||body?.spot||body?.world3d!==undefined){
      let result;
      const lost=keepApproved(id,()=>{result=creative.setArtwork(id,body);});
      return {message:lost?'World staging changed. Review the affected shots and composition again.':result.message};
    }
    const {result,lost}=keepLook(id,()=>creative.setArtwork(id,body));
    return {message:lost.length?'Artwork changed. '+again(lost):result.message};
  }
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
  return {shotSignature,approvalStatus,sceneVersionSummaries,confirmShotMotion,approveAllShots,approveShots,compositionRow,composition,saveComposition,composed,approveComposition,
    keepApproved,keepLook,again,restyle,recaption,revokeComposition,exportVersion};
}

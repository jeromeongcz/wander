import {canConfirmStill,stillDecisionBasis,missingMotionDirection} from '../../shared/motion-coverage.ts';
import {stagedStatus} from './staged.mjs';
import {repairCandidates,scopedRepair,reviewRepairResults} from './scoped-repair.mjs';
import {proposalBasis} from '../../shared/motion-review.ts';
import {proposeSafeBackgrounds} from '../../shared/scene-plan-repair.ts';
import {proposeLocalRepairs,proposeMotionLinkRepairs} from '../../shared/local-plan-repair.ts';
import {planSpeechRebalance,planLengthen,planTrim,manualRetime,planShotRebalance,planShotRebalanceAll,manualShotRetime,shotSpeechSeconds} from './speech-rebalance.mjs';
import {renewPlanningReceipts,onlyTimingChanged} from './staged.mjs';
import {wantsSequences} from '../../shared/sequences.ts';
import {inspectProduction} from '../../shared/creative-review.ts';
import {randomUUID} from 'node:crypto';
import {CreativeError} from './providers.mjs';
import {readVersion} from './saved-versions.mjs';
import {validatePlan} from './schema.mjs';
import {error,repairPromptLimit,parse,stringify,hash,now,routeFor} from './common.mjs';

/** Repairs a plan: speech that does not fit its shots, links between motions, and problems found before production. */
export function createPlanRepairs({store,validation,projectBy,read,requireVersion,conflict,persist,publish,backupRepair,saveDraft,routes,asking,generate}){
  const {get,all,run,tx}=store;
  /**
   * Preview, then apply, a rebalance of scene lengths so speech fits its scene. The total length is unchanged.
   * Applying is refused while the script is approved: scene lengths are part of the approved script.
   */
  /**
   * A timing change is held to the full approval rules, not the lenient draft rules: it may not add any problem the saved
   * plan does not already have.
   */
  function timingCheck(id,p,c,nextConfig=c.config){
    const problems=(draft,config)=>{
      try{validatePlan(structuredClone(draft),config,p.kind,false,validation(id));return [];}
      catch(e){if(!(e instanceof CreativeError))throw e;return e.issues??[e.message];}
    };
    let known;
    return draft=>{
      known??=new Set(problems(c.draft,c.config));
      const added=problems(draft,nextConfig).filter(issue=>!known.has(issue));
      if(added.length)throw error(409,'This timing change would break the plan, so nothing was changed. '+added[0]);
    };
  }
  // Timing changes are calculations, not jobs, so each one leaves its own notice saying what changed.
  function timingNotice(project,title,detail){
    run('INSERT INTO timing_notices VALUES (?,?,?,?,?,0)',randomUUID(),project.id,title,
      `${project.title}: ${detail} Calculated on this computer; no AI was used.`,now());
    run('DELETE FROM timing_notices WHERE id NOT IN (SELECT id FROM timing_notices ORDER BY created DESC,rowid DESC LIMIT 100)');
  }
  function speechRebalance(id,body){
    const p=projectBy(id),c=read(id);requireVersion(body,c);
    // What a trim would do can be asked while the plan is approved; doing it needs the plan open, like every other change.
    if(!c.draft||c.approved&&!(body.scope==='trim'&&body.confirm!==true))throw error(409,'Unlock the approved plan before rebalancing scene lengths.');
    if(!c.draft.scenes?.length)throw error(400,'Add scenes before rebalancing.');
    const validate=timingCheck(id,p,c);
    // Scopes: scene (default), shot inside one scene, all (scenes then shots). Manual lengths replace the automatic plan.
    const scope=body.scope??'scene';
    let result,config=c.config;
    const longer=planLengthen(c.draft);
    if(scope==='lengthen'){
      if(longer.duration>600)throw error(409,'The speech would need more than 600 seconds. Shorten the script instead.');
      result=longer;config={...c.config,duration:Math.max(c.config.duration,longer.duration)};
      if(result.changes.length)timingCheck(id,p,c,config)(result.draft);
    }
    else if(scope==='trim'){
      if(!body.shots||typeof body.shots!=='object'||Array.isArray(body.shots))throw error(400,'Choose the shots to shorten.');
      result=planTrim(c.draft,body.shots,(draft,duration)=>timingCheck(id,p,c,{...c.config,duration})(draft));config={...c.config,duration:result.duration};
    }
    else if(body.shotTargets!==undefined)result=manualShotRetime(c.draft,body.sceneIndex,body.shotTargets,validate);
    else if(body.targets!==undefined&&body.lengthen===true){
      // Recordings that need more than the whole video has: these scene lengths set the new one.
      const total=Array.isArray(body.targets)?body.targets.reduce((n,v)=>n+v,0):0;
      if(!(total>c.config.duration&&total<=600))throw error(409,'The longer video must be more than '+c.config.duration+' and at most 600 seconds.');
      config={...c.config,duration:total};result=manualRetime(c.draft,body.targets,timingCheck(id,p,c,config),total);
    }
    else if(body.targets!==undefined)result=manualRetime(c.draft,body.targets,validate,c.config.duration);
    else if(scope==='shot'){if(!Number.isSafeInteger(body.sceneIndex))throw error(400,'Choose a scene for shot rebalancing.');result=planShotRebalance(c.draft,body.sceneIndex,validate);}
    else if(scope==='all'){const scenes=planSpeechRebalance(c.draft,validate),shots=planShotRebalanceAll(scenes.draft,validate);result={draft:shots.draft,changes:[...scenes.changes,...shots.changes],unresolved:[...scenes.unresolved,...shots.unresolved],transfers:[...scenes.transfers,...shots.transfers]};}
    else if(scope==='scene')result=planSpeechRebalance(c.draft,validate);
    else throw error(400,'Choose scene, shot, all or longer timing.');
    const sceneLengthsChanged=result.draft.scenes.some((s,i)=>s.seconds!==c.draft.scenes[i]?.seconds);
    // Receipts for the retimed scenes are renewed deterministically; scenes that cannot be renewed need replanning.
    const renewal=renewPlanningReceipts(c.draft,result.draft,p,config,{sourceRevision:c.version,validation:'retimed and validated'});
    const next=renewal.stagedPlanning?{...result.draft,stagedPlanning:renewal.stagedPlanning}:result.draft;
    const proposal=hash([id,c.version,c.draft,next,config]);
    const scriptApproved=!!c.staging?.scriptApproved&&sceneLengthsChanged;
    if(body.confirm!==true){
      const sceneName=(i)=>c.draft.scenes[i]?.title??'Scene';
      return {version:c.version,proposal,changes:result.changes,duration:c.config.duration,lengthenTo:longer.duration,lengthen:scope==='lengthen',
        unresolved:result.unresolved.map(x=>x.index!==undefined?{scene:sceneName(x.index),missing:x.missing}:{scene:sceneName(x.sceneIndex)+' · '+x.shot,missing:x.missing}),
        transfers:result.transfers.map(t=>t.sceneIndex!==undefined?{from:t.from,to:t.to,seconds:t.seconds,scene:sceneName(t.sceneIndex)}:{from:sceneName(t.from),to:sceneName(t.to),seconds:t.seconds}),
        renewedReceipts:renewal.renewals.map(r=>({scene:r.title,from:r.previousSeconds,to:r.revisedSeconds,reason:r.reason})),
        replanScenes:renewal.replanScenes,modelRequestsIfAuthorized:renewal.replanScenes.length,
        requiresScriptReapproval:scriptApproved,changed:result.changes.length>0};
    }
    if(body.proposal!==proposal)throw conflict();
    if(!result.changes.length)throw error(409,'Nothing to rebalance: the selected timing already fits its speech.');
    if(scriptApproved)throw error(409,'Unlock the approved script before rebalancing. Scene lengths are part of the approved script; approve it again afterwards.');
    tx(()=>{
      const latest=read(id);requireVersion(body,latest);
      if(latest.approved||hash([latest.config,latest.draft])!==hash([c.config,c.draft]))throw conflict();
      persist(id,{...c,config,draft:next,version:c.version+1});
      const over=next.scenes.flatMap(s=>s.production?.shots??[]).filter(q=>shotSpeechSeconds(q)>q.seconds).length;
      const count=result.changes.length,what=count+(count===1?' length changed':' lengths changed');
      timingNotice(p,config.duration>c.config.duration?'Video lengthened':config.duration<c.config.duration?'Video shortened':'Timing updated',
        (config!==c.config?`the video is now ${config.duration}s (was ${c.config.duration}s); ${what}.`:`${what}; the video stays ${config.duration}s.`)+
        (over?` ${over} ${over===1?'shot still has':'shots still have'} more speech than time.`:' Every shot has room for its speech.')+
        (sceneLengthsChanged&&c.staging?' Approve the script again.':''));
    });
    publish();
    return read(id);
  }
  /**
   * Restore scene plans that went stale only because their timing changed. Needs an approved script (so the new lengths were
   * accepted), a saved version where every plan was current, and no other change since. No model is called.
   */
  function restoreReceipts(id,body){
    const p=projectBy(id),c=read(id);requireVersion(body,c);
    const stale=c.staging?.scenes.filter(s=>!s.planned)??[];
    if(c.approved||!c.draft||!stale.length)return {available:false,reason:'Every scene plan is current.'};
    if(!c.staging.scriptApproved)return {available:false,reason:'Approve the script first, so the new scene lengths are accepted.'};
    const seen=new Map(),earlier=all('SELECT version,draft FROM creative_history WHERE project_id=? ORDER BY version DESC LIMIT 30',id)
      .map(r=>({version:r.version,draft:readVersion(store,id,r.draft,seen)})).find(r=>r.draft&&onlyTimingChanged(r.draft,c.draft,p,c.config));
    if(!earlier)return {available:false,reason:'Something other than timing changed, so these scenes need planning again.'};
    const renewal=renewPlanningReceipts(earlier.draft,c.draft,p,c.config,{sourceRevision:earlier.version,validation:'only timing changed'});
    const draft={...c.draft,stagedPlanning:{...c.draft.stagedPlanning,planned:renewal.stagedPlanning.planned,renewals:renewal.stagedPlanning.renewals}};
    const restored=stagedStatus(draft,p,c.config).scenes.filter(s=>s.planned&&stale.some(x=>x.id===s.id));
    if(restored.length!==stale.length)return {available:false,reason:'Not every scene can be restored safely; plan the remaining scenes again.'};
    if(body.confirm!==true)return {available:true,fromVersion:earlier.version,scenes:restored.map(s=>s.title)};
    timingCheck(id,p,c)(draft);
    tx(()=>{const latest=read(id);requireVersion(body,latest);persist(id,{...c,draft,version:c.version+1});
      timingNotice(p,'Scene plans restored',`${restored.length} scene ${restored.length===1?'plan is':'plans are'} current again, from saved version ${earlier.version}.`);});
    publish();
    return {available:true,restored:restored.length};
  }
  function timingRepair(id,body){
    const p=projectBy(id),c=read(id);requireVersion(body,c);
    if(c.approved||!c.draft||!wantsSequences(c.config.details?.fields))throw error(409,'Choose an unapproved sequence draft to review local repairs.');
    const library=all('SELECT l.*, a.mime,a.bytes FROM library_entries l JOIN assets a ON a.id=l.asset_id WHERE l.approved IS NOT NULL');
    const scope=body.scope??'blockers';
    if(!['blockers','motion'].includes(scope))throw error(400,'Invalid local repair scope.');
    const motion=scope==='motion';
    const propose=motion?proposeMotionLinkRepairs:proposeLocalRepairs;
    const allIssues=draft=>inspectProduction({draft,previous:c.previousApproved,config:c.config,kind:p.kind,concept:p.premise,library,existingSceneAssets:c.existingSceneAssets}).issues;
    const review=draft=>allIssues(draft).filter(i=>motion?((i.severity==='Warning'||i.severity==='Unverified')&&i.text.startsWith('Animation readiness:')):i.severity==='Blocking');
    const before=review(c.draft);
    const {changes}=propose(c.draft);
    const matches=(issue,change)=>issue.id===change.id;
    const available=changes.filter(change=>before.some(issue=>issue.repairId===change.id));
    // Bind the receipt to both the exact offered edits and their review context.
    const context=project=>[project.kind,project.premise,project.format];
    const proposal=hash([id,c.version,scope,c.config,c.draft,context(p),before,available]);
    if(body.proposal===undefined)return {version:c.version,scope,proposal,changes:available,total:before.length,repairable:before.filter(issue=>available.some(change=>matches(issue,change))).length,unresolved:before.filter(issue=>!available.some(change=>matches(issue,change))).map(({id,text,repairability,sceneId,shotId})=>({id,text,repairability,sceneId,shotId}))};
    if(body.proposal!==proposal)throw conflict();
    if(body.confirm!==true||!Array.isArray(body.selected)||!body.selected.length||body.selected.some(id=>typeof id!=='string'||!available.some(x=>x.id===id))||new Set(body.selected).size!==body.selected.length)
      throw error(400,'Review and confirm the selected local repairs.');
    const result=propose(c.draft,new Set(body.selected));
    const reviewed=available.filter(change=>body.selected.includes(change.id));
    if(result.changes.length!==body.selected.length||hash(result.changes)!==hash(reviewed))throw conflict();
    // Revalidate a copy without saving any incidental normalization. Existing
    // structural failures may remain in a historical draft, but never accept a
    // newly revealed or changed structural failure as a successful repair.
    const structuralIssues=draft=>{
      try{validatePlan(structuredClone(draft),c.config,p.kind,false,validation(id,{workInProgress:draft.schemaVersion===2}));return [];}
      catch(e){if(!(e instanceof CreativeError)||e.status!==400)throw e;return e.issues??[e.message];}
    };
    const priorStructural=structuralIssues(c.draft),nextStructural=structuralIssues(result.draft);
    if(nextStructural.length){
      if(priorStructural.length>=50||nextStructural.length>=50)throw error(409,'Too many structural errors to verify a safe partial repair.');
      const counts=new Map();
      for(const issue of priorStructural)counts.set(issue,(counts.get(issue)??0)+1);
      for(const issue of nextStructural){
        const n=counts.get(issue)??0;
        if(!n)throw error(409,'The repair would introduce or reveal a different structural error. Nothing was saved. '+issue);
        counts.set(issue,n-1);
      }
      if(!motion&&result.changes.some(c=>c.edits.some(e=>'field' in e))&&nextStructural.length>=priorStructural.length)
        throw error(409,'Cannot verify the selected technical correction until the other structural errors are resolved.');
    }
    const after=review(result.draft);
    if(motion){const oldBlockers=allIssues(c.draft).filter(i=>i.severity==='Blocking');const nextBlockers=allIssues(result.draft).filter(i=>i.severity==='Blocking');if(hash(oldBlockers)!==hash(nextBlockers))throw error(409,'Motion repair would change creative blockers. Nothing was saved.');}
    const key=i=>i.id??stringify([i.area,i.sceneId,i.shotId,i.sequenceId,i.text]);
    const remaining=new Map();
    for(const i of before)remaining.set(key(i),(remaining.get(key(i))??0)+1);
    for(const i of after){
      const n=remaining.get(key(i))??0;
      if(!n)throw error(409,'The repair would introduce a new finding. Nothing was saved.');
      remaining.set(key(i),n-1);
    }
    if(after.some(i=>result.changes.some(change=>matches(i,change))))throw error(409,'A selected local finding remains. Nothing was saved.');
    // Same synchronous versioned persistence as ordinary draft saving. No media writes
    // or provider calls; downstream fingerprints are checked on reapproval.
    tx(()=>{
      const latest=read(id);requireVersion(body,latest);
      if(latest.approved||hash([latest.config,latest.draft,context(projectBy(id))])!==hash([c.config,c.draft,context(p)]))throw conflict();
      persist(id,{...c,draft:result.draft,version:c.version+1});
    });
    publish();
    return {...read(id),timingRepair:{before:before.length,resolved:before.length-after.length,remaining:after.length,
      changed:result.changes.reduce((n,c)=>n+c.edits.length,0),aiRequests:0,aiTokens:0}};
  }
  async function productionRepair(id,body){
    projectBy(id);
    const c=read(id);requireVersion(body,c);
    if(c.approved||!c.draft||!wantsSequences(c.config.details?.fields))throw error(409,'Choose an unapproved sequence draft to review repairs.');
    const shotId=body.shotId;
    if(shotId!==undefined&&(typeof shotId!=='string'||!c.draft.scenes.some(s=>s.production?.shots.some(q=>q.id===shotId))))
      throw error(400,'Choose a shot from the current draft.');
    const {draft,changes}=proposeSafeBackgrounds(c.draft,shotId,{fullFrame:true});
    const proposal=hash(shotId===undefined?[id,c.version,changes,draft]:[id,c.version,shotId,changes,draft]);
    if(body.proposal===undefined)return {version:c.version,proposal,changes};
    if(body.proposal!==proposal)throw conflict();
    if(!changes.length)throw error(409,'There are no safe complete-frame repairs to apply.');
    if(!backupRepair)throw error(503,'The plan could not be backed up; no repairs were applied.');
    await backupRepair();
    // saveDraft rechecks the reviewed revision after the online backup completes.
    return saveDraft(id,{version:c.version,draft});
  }
  async function scopedProductionRepair(id,body){
    const p=projectBy(id),c=read(id);requireVersion(body,c);
    if(c.approved||!c.draft||!wantsSequences(c.config.details?.fields))throw error(409,'Choose an unapproved sequence draft.');
    const current=get('SELECT job_id,proposal FROM creative_repair_attempts WHERE project_id=? AND version=?',id,c.version);
    // Re-diagnose older generic rejections from their retained response, without
    // asking the provider or applying a new candidate. Only unchanged shots
    // and unchanged project context are eligible for this read-only operation.
    const diagnoseRejections=saved=>{
      const rejected=saved?.skipped??[];
      if(!rejected.length||!saved?.draft||saved.context!==hash([p.premise,p.format,p.kind]))return rejected;
      const receipt=get('SELECT result FROM creative_response_receipts WHERE job_id=? AND project_id=? ORDER BY ordinal DESC LIMIT 1',current.job_id,id);
      if(!receipt)return rejected;
      try{
        const raw=parse(receipt.result);
        if(!Array.isArray(raw?.replacements))return rejected;
        const oldShots=saved.draft.scenes.flatMap(s=>s.production?.shots??[]);
        const newShots=c.draft.scenes.flatMap(s=>s.production?.shots??[]);
        const eligible=repairCandidates(c.draft,c.config);
        return rejected.map(row=>{
          if(row.reason!=='A proposed state has invalid timing, description or visible identities.')return row;
          const q=eligible.find(q=>q.sequences.some(s=>s.id===row.sequenceId));
          if(!q||hash(oldShots.find(s=>s.id===q.id)??null)!==hash(newShots.find(s=>s.id===q.id)??null))return row;
          try{
            const evaluated=scopedRepair(c.draft,[q.id]).apply({replacements:raw.replacements.filter(r=>r?.sequenceId===row.sequenceId)});
            const reason=evaluated.skipped.find(s=>s.sequenceId===row.sequenceId)?.reason;
            return reason?{...row,reason}:row;
          }catch{return row;}
        });
      }catch{return rejected;}
    };
    if(body.operation==='review'){
      const saved=parse(current?.proposal);
      const candidates=repairCandidates(c.draft,c.config);
      // Older versions stored rejected model output separately. Read only the
      // saved response for the exact job bound to this project's current revision.
      const skipped=diagnoseRejections(saved);
      let results=(saved?.results??[]).map(r=>!r.usable?{...r,reason:skipped.find(s=>s.sequenceId===r.sequenceId)?.reason??r.reason}:r),recovered=saved?.recovered===true;
      if(current&&!saved){
        const rejected=get('SELECT r.result,j.detail FROM creative_rejected r JOIN creative_jobs j ON j.id=r.job WHERE r.job=? AND j.project_id=?',current.job_id,id);
        if(rejected){
          try{
            results=reviewRepairResults(parse(rejected.result),candidates,()=>rejected.detail??'This earlier result did not pass validation.');
            recovered=results.length>0;
          }catch{/* A non-JSON response has no structured candidates to show. */}
        }
      }
      return {version:c.version,candidates,route:routeFor(routes(),'shot')??null,
        attempt:current?{jobId:current.job_id,proposal:saved?.changes??null,skipped,results,recovered}:null};
    }
    if(body.operation==='confirm-still'){
      if(body.confirm!==true||typeof body.reason!=='string'||!body.reason.trim()||body.reason.length>500)throw error(400,'Confirm the intended still composition and provide its creative reason.');
      if(asking(id))throw error(409,'Wait for the active job to finish.');
      if(parse(current?.proposal)?.changes?.length)throw error(409,'Review or dismiss pending proposals first.');
      const draft=structuredClone(c.draft);
      const shots=draft.scenes.flatMap(s=>s.production?.shots??[]).filter(q=>q.id===body.shotId);
      if(shots.length!==1||!missingMotionDirection(shots)||!canConfirmStill(shots[0]))throw error(409,'The affected shot is not eligible for an intentional still decision. Review its current composition.');
      shots[0].intentionalStill={reason:body.reason.trim(),basis:stillDecisionBasis(shots[0])};
      if(!backupRepair)throw error(503,'The plan could not be backed up; no changes applied.');
      await backupRepair();
      const latestAttempt=get('SELECT job_id,proposal FROM creative_repair_attempts WHERE project_id=? AND version=?',id,c.version);
      if(latestAttempt?.job_id!==current?.job_id||latestAttempt?.proposal!==current?.proposal||asking(id))throw conflict();
      return saveDraft(id,{version:c.version,draft});
    }
    if(body.operation==='dismiss'){
      if(body.confirm!==true||!current?.proposal||body.jobId!==current.job_id)throw error(409,'Review the saved proposals before dismissing them.');
      if(asking(id))throw error(409,'Wait for the active job to finish.');
      const saved=parse(current.proposal);
      const ids=new Set(saved.changes.map(s=>s.sequenceId));
      if(!ids.size)throw error(409,'There are no pending proposals to dismiss.');
      const results=(saved.results??[]).map(r=>ids.has(r.sequenceId)&&!r.approved?{...r,usable:false,dismissed:true,reason:'Dismissed by the user without applying.'}:r);
      tx(()=>run('UPDATE creative_repair_attempts SET proposal=? WHERE project_id=? AND version=? AND job_id=?',stringify({...saved,changes:[],results}),id,c.version,current.job_id));
      publish();return {dismissed:ids.size,version:c.version};
    }
    if(body.operation==='apply'){
      if(body.confirm!==true||!current?.proposal||body.jobId!==current.job_id)throw error(409,'Review the saved proposal before applying.');
      const candidate=parse(current.proposal);
      const applied=body.sequenceId===undefined?candidate.changes:candidate.changes.filter(change=>change.sequenceId===body.sequenceId);
      if(!applied.length)throw error(409,'This change is no longer in the proposal. Review the remaining changes.');
      // A proposal made for an earlier version of a movement is stale: the movement changed after it was requested.
      for(const change of applied){
        if(!change.basis)continue;
        const current=c.draft.scenes.flatMap(s=>s.production?.shots??[]).flatMap(q=>q.sequences??[]).find(x=>x.id===change.sequenceId);
        if(!current||proposalBasis(current)!==change.basis)throw error(409,'This movement changed after the proposal was made. Request a new proposal for it.','stale_proposal');
      }
      const selected=new Set(applied.map(change=>change.sequenceId));
      const remaining=candidate.changes.filter(change=>!selected.has(change.sequenceId));
      const replacements=new Map(candidate.draft.scenes.flatMap(s=>(s.production?.shots??[]).flatMap(q=>(q.sequences??[]).filter(x=>selected.has(x.id)).map(x=>[x.id,x]))));
      const draft=structuredClone(c.draft);
      const newMovements=new Map(applied.filter(change=>change.newIntent).map(change=>[change.sequenceId,change.newIntent]));
      // Pull new intents only from the validated candidate, never the client.
      const candidateIntents=new Map(candidate.draft.scenes.flatMap(s=>(s.production?.shots??[]).flatMap(q=>(q.motionIntents??[]).map(m=>[m.id,{shotId:q.id,m}]))));
      let count=0;
      for(const scene of draft.scenes)for(const shot of scene.production?.shots??[]){
        if(shot.sequences)shot.sequences=shot.sequences.map(seq=>{
          const replacement=replacements.get(seq.id);
          if(!replacement)return seq;
          const added=newMovements.get(seq.id);
          if(added){
            const validated=candidateIntents.get(added.id);
            if(!validated||validated.shotId!==shot.id||!validated.m.sequenceIds?.includes(seq.id)||shot.motionIntents?.some(m=>m.id===added.id))throw conflict();
            shot.motionIntents=[...(shot.motionIntents??[]),validated.m];
            delete shot.intentionalStill;
          }
          count++;
          return replacement;
        });
      }
      if(count!==selected.size||replacements.size!==selected.size)throw conflict();
      if(!backupRepair)throw error(503,'The plan could not be backed up; no repairs were applied.');
      await backupRepair();
      const latestProject=projectBy(id);
      const latestAttempt=get('SELECT job_id,proposal FROM creative_repair_attempts WHERE project_id=? AND version=?',id,c.version);
      if(latestAttempt?.job_id!==current.job_id||latestAttempt?.proposal!==current.proposal||hash([latestProject.premise,latestProject.format,latestProject.kind])!==candidate.context)throw conflict();
      return saveDraft(id,{version:c.version,draft},nextVersion=>{
        // Rebind the unapproved changes atomically to the saved draft version.
        const results=(candidate.results??[]).map(r=>r.usable&&selected.has(r.sequenceId)?{...r,approved:true}:r);
        if(remaining.length||results.length)run('UPDATE creative_repair_attempts SET version=?,proposal=? WHERE project_id=? AND version=? AND job_id=?',
          nextVersion,stringify({...candidate,changes:remaining,results}),id,c.version,current.job_id);
      });
    }
    if(body.operation==='estimate'){
      // Read-only size check: the same prompt the start would send, measured without calling the provider or creating a job.
      if(!Array.isArray(body.shotIds)||!body.shotIds.length||body.shotIds.length>9)throw error(400,'Choose 1–9 shots to check.');
      const size=ids=>{const repair=scopedRepair(c.draft,ids,[],c.config);if(!repair?.prompt)throw error(400,'Those shots have no repair to request.');return Buffer.byteLength(repair.prompt);};
      const perShot=Object.fromEntries(body.shotIds.map(id=>[id,size([id])]));
      const bytes=size(body.shotIds);
      return {limit:repairPromptLimit,bytes,fits:bytes<=repairPromptLimit,perShot};
    }
    if(body.operation!=='start'||body.confirm!==true)throw error(400,'Confirm the selected repair scope before using the AI provider.');
    if(!Array.isArray(body.shotIds))throw error(400,'Select affected shots to repair.');
    if((body.previousJobId??null)!==(current?.job_id??null))throw error(409,'The latest repair attempt changed. Review the scope again before requesting another proposal.');
    if(hash(body.route??null)!==hash(routeFor(routes(),'shot')??null))throw error(409,'The configured repair provider changed. Review the route again.');
    const prior=parse(current?.proposal);
    // A queued shot may start while earlier shots of the same queue wait for approval; any other pending proposal blocks a new request.
    const queued=body.queue===true;
    if(queued&&body.shotIds.length!==1)throw error(400,'A queued repair starts one shot at a time.');
    if(prior?.changes?.length&&!(queued&&prior.queue===true))throw error(409,'Review and approve the pending proposals before requesting a replacement batch.');
    const queueBase=queued?(prior?.queue===true?prior:{queue:true,draft:c.draft,changes:[],skipped:[],results:[],context:hash([p.premise,p.format,p.kind])}):null;
    const rejected=diagnoseRejections(prior);
    const selected=new Set(body.shotIds);
    const previousRejections=rejected.filter(r=>repairCandidates(c.draft,c.config).some(q=>selected.has(q.id)&&q.sequences.some(s=>s.id===r.sequenceId)));
    if(previousRejections.length&&body.confirmRetry!==true)throw error(409,'The selected scope includes rejected proposals. Review their reasons and explicitly confirm a new AI attempt.');
    if(body.sequenceIds!==undefined&&(!Array.isArray(body.sequenceIds)||!body.sequenceIds.length||body.sequenceIds.length>9||body.sequenceIds.some(x=>typeof x!=='string')))throw error(400,'Select 1–9 movements to repair.');
    if(body.sequenceIds!==undefined&&body.shotIds.length!==1)throw error(400,'Request a movement repair for one shot at a time.');
    return generate(id,{version:c.version},null,body.shotIds,previousRejections,body.sequenceIds??null,queueBase);
  }
  return {speechRebalance,restoreReceipts,timingRepair,productionRepair,scopedProductionRepair};
}

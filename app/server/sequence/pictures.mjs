import {nothingToPrepare} from '../../shared/approve-uploaded.ts';
import {needsGeneration} from '../../shared/reference-eligibility.ts';
import {anonymousImportance} from '../../shared/sequences.ts';
import {migrateVisualConfig} from '../../shared/image-generation-v2.ts';
import {detectLandmarks} from './landmarks.mjs';
import {createHash,randomUUID} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {join} from 'node:path';
import {describeFrame} from './prepare.mjs';
import {CreativeError} from '../creative/providers.mjs';
import {generationScope} from './assets.mjs';
import {buildExternalAttachmentManifest} from './attachment-manifest.mjs';
import {profileExternalPrompt,isExternalProfileForMedia} from '../../shared/external-prompts/profiles.ts';
import {validateExternalPrompt} from '../../shared/external-prompts/validation.ts';
import {openingSequences} from './opening-gate.mjs';
import {validateVisualReview,visualReviewCriteria} from '../../shared/visual-review.ts';
import {resolveArtworkLifecycle,currentCandidate} from '../../shared/artwork-lifecycle.ts';
import {err,hash} from './common.mjs';

/** The pictures of a plan: candidates, their review and approval, the references they need, and prompts for making them elsewhere. */
export function createPictures({store,load,currentFrames,lock,invalidate,publish,frameSignature,rememberJob,active,media,exporter,renderingStyleOf,imagegen,loadWithReferences}){
  const {get,all,run,tx}=store;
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
  function lifecycle(loaded,frame,candidates=artworkCandidates(loaded,frame),operation=null){
    return resolveArtworkLifecycle({binding:loaded.bindings.get(frame.fingerprint),candidates,referenceOutdated:frame.referenceOutdated,operation,visualRequired:frame.fullFrame===true});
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
  return {analyzeLandmarks,disableMouth,candidateVisualReview,saveVisualReview,artworkCandidates,lifecycle,candidateHistory,frameDestination,externalFramePrompt,pictureReferences,
    pictureReferenceManifest,isFullFrame,requiredReferences,generationBudget,requiredReferenceList,prepare,approveFrames};
}

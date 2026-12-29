import {compileStickDesigns,stickDesignPrompt} from './stick-design.mjs';
import {withoutStyle} from './style-directive.mjs';
import {migrateVisualConfig} from '../../shared/image-generation-v2.ts';
import {narrativePrompt,scenePlanningPrompt,legacyScenePlanningPrompt,compileNarrative,compileScene,proposeSceneSpeechAllocations,retainStaging,recoverNarrativeOutline,missingNarrativePrompt,compileMissingNarrative,cutawayPrompt,compileCutaways} from './staged.mjs';
import {proposeLegacyRecovery} from './recovery-proposals.mjs';
import {validateBeforeNormalization} from './validation-rules.mjs';
import {synchronizeSpeech} from './speech-sync.mjs';
import {wantsSequences} from '../../shared/sequences.ts';
import {guardVisual} from './production.mjs';
import {CreativeError} from './providers.mjs';
import {buildPrompt,decodePlan,validatePlan} from './schema.mjs';
import {scriptProject,projectContext,error,parse,stringify,hash,now,isObject} from './common.mjs';

/** AI answers that did not pass the checks: what can still be used of them, shown first and then saved. */
export function createRejectedAnswers({store,projectBy,read,conflict,asking,seriesContext,validation,persist,notice,publish}){
  const {get,run,tx}=store;
  const recoveryPreviews=new Map();
  const previewReceipt=(inputToken,draft,mode)=>{
    const token=hash([inputToken,mode,draft]);
    recoveryPreviews.set(token,{inputToken,mode,draft:structuredClone(draft)});
    while(recoveryPreviews.size>40)recoveryPreviews.delete(recoveryPreviews.keys().next().value);
    return token;
  };
  const reviewedDraft=(input,token,mode)=>{
    const preview=recoveryPreviews.get(token);
    if(!preview||preview.mode!==mode||preview.inputToken!==input.token)throw error(409,'The saved response or draft changed, or its preview expired. Preview it again before applying.');
    return structuredClone(preview.draft);
  };
  function prepareRejected(job,body={}){
    const row=get(`SELECT j.project_id,j.process,j.state,j.route,j.created,i.spec,i.fingerprint,r.result
      FROM creative_jobs j JOIN creative_job_inputs i ON i.job_id=j.id
      JOIN creative_rejected r ON r.job=j.id WHERE j.id=?`,job);
    if(!row||!['plan','scene-shots'].includes(row.process)||!['failed','interrupted','cancelled'].includes(row.state))throw error(409,'This job has no recoverable creative plan response.');
    const id=row.project_id,p=projectBy(id),c=read(id),spec=parse(row.spec);
    // Other saves in the project move its version. A scene's answer is still usable while that scene and its request are unchanged.
    const moved=spec?.version!==c.version;
    if(c.approved||moved&&spec?.stage!=='scene-shots')throw conflict();
    if(asking(id))throw error(409,'Wait for the active creative job before recovering this response.');
    const route=parse(row.route),visual=migrateVisualConfig(c.config,
      (c.previousApproved?.artDirection??(c.draft?.artDirection?.approved?c.draft.artDirection:null))?.fields);
    const stageScene=spec.stage==='scene-shots'?c.draft?.scenes.find(s=>s.production?.id===spec.sceneId):null;
    if(spec.stage==='scene-shots'&&(!c.staging?.scriptApproved||!stageScene))throw conflict();
    const prompt=spec.stage==='stick-design'?stickDesignPrompt(c.draft,{...spec.design,style:visual.renderingStyle,format:p.format,language:c.config.language}):spec.stage==='script'?narrativePrompt(scriptProject(p,spec.leaveOutShotNotes),c.config,seriesContext(p),spec.includeExisting?c.draft:null):spec.stage==='script-missing'?missingNarrativePrompt(c.draft,p,c.config):spec.stage==='script-cutaways'?cutawayPrompt(c.draft,p,c.config,spec.cutaways):spec.stage==='scene-shots'?scenePlanningPrompt(c.draft,stageScene,p,c.config):buildPrompt(p,{...c.config,renderingStyle:visual.renderingStyle},null,null,null,seriesContext(p),spec.includeExisting?c.draft:null);
    const continued=wantsSequences(c.config.details?.fields)&&(c.config.duration>90||c.config.sceneCount>8);
    // A later app release may improve prompt wording. In that case the old
    // fingerprint cannot be reproduced, but an unchanged draft revision and
    // project timestamp still prove the rejected response belongs here.
    if(spec.context&&hash(projectContext(p,seriesContext(p)))!==spec.context)throw conflict();
    const currentFingerprint=hash([spec.stage?'creative-staged-v4:'+spec.stage:continued?'creative-production-v3-batches':'creative-production-v2',id,route,prompt]);
    const legacyFingerprint=stageScene&&!c.config.motionPlanning&&hash(['creative-staged-v4:scene-shots',id,route,legacyScenePlanningPrompt(c.draft,stageScene,p,c.config)]);
    const unstyledFingerprint=hash([spec.stage?'creative-staged-v4:'+spec.stage:continued?'creative-production-v3-batches':'creative-production-v2',id,route,withoutStyle(prompt)]);
    const sameRequest=[currentFingerprint,legacyFingerprint,unstyledFingerprint].includes(row.fingerprint);
    if(moved){
      const sameScene=spec.sceneHash?hash(stageScene.production)===spec.sceneHash:!c.staging.scenes.find(s=>s.id===spec.sceneId)?.planned;
      if(!sameRequest||!sameScene)throw conflict();
    }
    if(!sameRequest&&p.updated>row.created)
      throw error(409,'The project or creative brief changed since this response. Keep the current draft and start a new request.');
    const raw=decodePlan(body.candidate===undefined?row.result:body.candidate);
    if(!isObject(raw)||stringify(raw).length>600_000)throw error(400,'Enter a structured plan under 600,000 characters.');
    const token=hash([job,id,c.version,p.updated,row.fingerprint,raw]);
    return {id,p,c,raw,token,spec,stageScene,style:visual.renderingStyle};
  }
  function validateRecovery({id,p,c,raw,spec,stageScene,style},notes){
    if(spec?.stage==='script')return compileNarrative(raw,c.draft,p,c.config,id);
    if(spec?.stage==='script-missing')return compileMissingNarrative(raw,c.draft,p,c.config,id);
    if(spec?.stage==='script-cutaways')return compileCutaways(raw,c.draft,p,c.config,id,spec.cutaways);
    if(spec?.stage==='stick-design')return compileStickDesigns(raw,c.draft,spec.design.ids,notes,{...spec.design,style});
    if(spec?.stage==='scene-shots')return compileScene(raw,c.draft,stageScene,p,c.config,id,notes);
    validateBeforeNormalization(raw,c.config);
    const requireSequences=wantsSequences(c.config.details?.fields);
    const draft=guardVisual(c.draft,validatePlan(raw,c.config,p.kind,true,
      validation(id,{ai:true,baseline:c.draft,requireV2:requireSequences||raw.schemaVersion!==undefined,requireSequences})),true);
    return draft;
  }
  function compileRecovery(input,notes){
    const draft=validateRecovery(input,notes);
    if(input.spec?.stage)return draft;
    const {id,p,c}=input,opts=validation(id,{workInProgress:draft.schemaVersion===2});
    const validated=validatePlan(draft,c.config,p.kind,false,opts);
    return retainStaging(c.draft,guardVisual(c.draft,validatePlan(synchronizeSpeech(c.draft,validated,error),c.config,p.kind,false,opts)));
  }
  function previewRejected(job,body={}){
    const input=prepareRejected(job,body);
    const {id,p,c,raw,token}=input;
    try{
      const corrections=[];
      const draft=compileRecovery(input,corrections);
      for(const [si,scene] of draft.scenes.entries()){
        const scenes=raw.scenes?.[si]?.production?.shots??[];
        for(const [qi,shot] of (scene.production?.shots??[]).entries()){
          for(const seq of shot.sequences??[]){
            const before=scenes[qi]?.sequences?.find(s=>s.id===seq.id);
            if(before&&stringify(before.poses)!==stringify(seq.poses)&&corrections.length<50)
              corrections.push(scene.title+' / '+shot.title+' / '+seq.name+': pose timing updated: '+(before.poses??[]).join('; ')+' → '+(seq.poses??[]).join('; '));
            for(const [ai,after] of (seq.actions??[]).entries()){
              const old=before?.actions?.[ai];
              if(!old||old.name!==after.name)continue;
              const changes=[];
              const t=after.timing;
              if(t.type==='interval'&&(t.start!==old.timing?.start||t.end!==old.timing?.end))
                changes.push(`timing ${old.timing?.start}–${old.timing?.end}s → ${t.start}–${t.end}s`);
              if(t.type==='event'&&t.at!==old.timing?.at)changes.push(`cue ${old.timing?.at}s → ${t.at}s`);
              if(old.speed!==undefined&&old.speed!==after.speed)changes.push(`speed ${old.speed} → ${after.speed}`);
              const times=a=>(a.visualStates??[]).map(s=>s.at);
              if(stringify(times(old))!==stringify(times(after)))changes.push(`visual states ${times(old).join(', ')}s → ${times(after).join(', ')}s`);
              if(changes.length&&corrections.length<50)corrections.push(scene.title+' / '+shot.title+' / '+after.name+': '+changes.join('; '));
            }
          }
        }
      }
      return {token:previewReceipt(token,draft,'production'),corrections,issues:[],scenes:draft.scenes.length,shots:draft.scenes.reduce((n,s)=>n+(s.production?.shots.length??0),0),
        ...(body.candidate===undefined?{candidate:raw}:{})};
    }catch(e){
      if(!(e instanceof CreativeError)||e.status!==400&&e.status!==409)throw e;
      let proposal=null,narrativeRecovery=null;
      if(!input.spec?.stage)try{proposal=proposeLegacyRecovery(raw);}catch{/* Malformed responses remain available for manual review. */}
      if(input.stageScene){
        const candidate=proposeSceneSpeechAllocations(raw,input.stageScene);
        if(candidate)try{
          compileRecovery({...input,raw:candidate});
          proposal={candidate,corrections:['Restore approved narration and dialogue using the saved response’s per-shot word and line counts. Review where each line lands before saving.']};
        }catch(err){if(!(err instanceof CreativeError))throw err;}
      }
      if(!input.spec?.stage||input.spec.stage==='script')try{
        const narrative=recoverNarrativeOutline(raw,c.draft,p,c.config,id);
        const duration=narrative.scenes.reduce((n,s)=>n+s.seconds,0);
        narrativeRecovery={token:previewReceipt(token,narrative,'narrative'),scenes:narrative.scenes.length,duration,missingSeconds:c.config.duration-duration};
      }catch{/* Do not offer an invalid narrative import. */}
      return {issues:e.issues??[e.message],corrections:[],...(narrativeRecovery?{narrativeRecovery}:{}),...(proposal?{proposedCandidate:proposal.candidate,proposalCorrections:proposal.corrections}:{}),...(body.candidate===undefined?{candidate:raw}:{})};
    }
  }
  function recoverRejected(job,body={}){
    const input=prepareRejected(job,body);
    if(body.mode==='narrative'){
      if(body.confirm!==true||input.spec?.stage&&input.spec.stage!=='script')throw conflict();
      const {id,c}=input,draft=reviewedDraft(input,body.token,'narrative');
      tx(()=>{persist(id,{...c,draft,version:c.version+1});run("UPDATE creative_jobs SET state='completed',stage='Narrative recovered',detail=?,updated=? WHERE id=?",'Imported only the saved narrative outline. Production details were not imported; complete the missing script scenes before approval.',now(),job);notice(job,'Narrative outline recovered','Review the script and complete any missing duration. No additional AI request was used.');});publish();return read(id);
    }
    const {id,c}=input,draft=reviewedDraft(input,body.token,'production');
    tx(()=>{persist(id,{...c,draft,version:c.version+1});run("UPDATE creative_jobs SET state='completed',stage='Saved response recovered',detail=?,updated=? WHERE id=?",'Recovered the exact previewed draft without another provider request.',now(),job);notice(job,'Creative draft recovered','Review the recovered draft before approval.');});publish();return read(id);
  }
  return {prepareRejected,compileRecovery,previewRejected,recoverRejected};
}

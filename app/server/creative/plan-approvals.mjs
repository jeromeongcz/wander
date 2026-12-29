import {confirmSavedScenePlans,stagedStatus,retainStaging,approveNarrative,reviewExistingScene,assertSceneSpeech} from './staged.mjs';
import {scriptSpeechMessage} from '../../shared/creative-readiness.ts';
import {effectiveGenerationQuality} from '../../shared/image-generation-v2.ts';
import {scenePlanFingerprint} from './staged.mjs';
import {planAssets} from '../sequence/assets.mjs';
import {wantsSequences} from '../../shared/sequences.ts';
import {inspectProduction} from '../../shared/creative-review.ts';
import {randomUUID} from 'node:crypto';
import {CreativeError} from './providers.mjs';
import {saveVersion} from './saved-versions.mjs';
import {factualKinds,validatePlan} from './schema.mjs';
import {error,now} from './common.mjs';

/** Approving and unlocking the script, the scenes and the whole plan. */
export function createPlanApprovals({store,projectBy,read,requireVersion,asking,persist,publish,validation,seedSceneKeys}){
  const {get,all,run,tx}=store;
  function unlockScript(id,body){
    projectBy(id);const c=read(id);requireVersion(body,c);
    if(c.approved||!c.draft?.stagedPlanning||body.confirm!==true||asking(id))throw error(409,'Confirm unlocking an unapproved staged script when no creative job is running.');
    const draft={...c.draft,stagedPlanning:{...c.draft.stagedPlanning,approvedScript:null}};
    tx(()=>persist(id,{...c,draft,version:c.version+1}));publish();return read(id);
  }
  function approveScript(id,body){
    const p=projectBy(id),c=read(id);requireVersion(body,c);
    if(c.approved)throw error(409,'Unlock the approved plan before editing its script.');
    // Phase 4: speech that overflows its scene blocks script approval, whatever the client shows.
    const speechBlock=scriptSpeechMessage(c.draft?.scenes??[]);
    if(speechBlock)throw error(409,speechBlock);
    if(factualKinds.has(p.kind)&&body.confirmSources!==true)throw error(400,'Confirm the reviewed sources support this script.');
    const draft=approveNarrative(c.draft,p,c.config,id);
    tx(()=>persist(id,{...c,draft,version:c.version+1}));publish();return read(id);
  }
  function confirmScenePlan(id,body){
    const p=projectBy(id),c=read(id);requireVersion(body,c);
    if(c.approved||body.confirm!==true||asking(id))throw error(409,'Review the existing scene before confirming its production plan.');
    const scene=c.draft?.scenes.find(s=>s.production?.id===body.sceneId);
    const draft=reviewExistingScene(c.draft,scene,p,c.config,id);
    tx(()=>persist(id,{...c,draft,version:c.version+1}));publish();return read(id);
  }
  // Confirms all saved scene plans that pass review, without AI. The plan is not approved here; approval still needs every scene.
  function confirmScenePlans(id,body){
    const p=projectBy(id),c=read(id);requireVersion(body,c);
    if(c.approved||body.confirm!==true||asking(id))throw error(409,'Confirm the saved scenes when no creative job is running and the plan is not approved.');
    const {draft,confirmed,needsAttention}=confirmSavedScenePlans(c.draft,p,c.config,id);
    if(confirmed.length){tx(()=>persist(id,{...c,draft,version:c.version+1}));publish();}
    return {...read(id),confirmation:{confirmed,needsAttention}};
  }
  // Per-scene shot approval (CR-004): approves one planned scene; the approval lapses when that scene's plan changes.
  function approveScene(id,body){
    const p=projectBy(id),c=read(id);requireVersion(body,c);
    if(!c.draft?.stagedPlanning)throw error(409,'Plan the scene before approving its shots.');
    const scene=c.draft.scenes.find(s=>s.production?.id===body.sceneId);
    if(!scene)throw error(404,'Scene not found.');
    const status=stagedStatus(c.draft,p,c.config).scenes.find(s=>s.id===body.sceneId);
    if(!status?.planned)throw error(409,'Plan this scene before approving its shots.');
    const next=structuredClone(c.draft),stage=next.stagedPlanning;
    stage.approvedScenes={...(stage.approvedScenes??{})};
    if(body.approved===false)delete stage.approvedScenes[body.sceneId];
    else{
      stage.approvedScenes[body.sceneId]=scenePlanFingerprint(scene);
    }
    tx(()=>{persist(id,{...c,draft:next,version:c.version+1});});publish();return read(id);
  }
  function approve(id,body){
    const p=projectBy(id),c=read(id);requireVersion(body,c);
    if(c.approved)return c;
    if(!c.draft)throw error(400,'Save a valid draft before approval.');
    // Creative approval needs the approved script and scene outlines. Shot plans are per scene and may stay open until Scene Production.
    if(c.staging&&!c.staging.scriptApproved)throw error(409,'Approve the script before approving the creative plan.');
    // Phase 4: final creative approval also refuses speech overflow; approved projects are flagged, not revoked (D1).
    const speechBlock=scriptSpeechMessage(c.draft?.scenes??[]);
    if(speechBlock)throw error(409,speechBlock);
    const openScenes=new Set((c.staging?.scenes??[]).flatMap((scene,i)=>scene.planned?[]:[i]));
    const draft=retainStaging(c.draft,validatePlan(c.draft,c.config,p.kind,false,validation(id,{requireSequences:wantsSequences(c.config.details?.fields),openScenes})));
    if(c.staging)for(const [i,scene] of draft.scenes.entries())if(!openScenes.has(i))assertSceneSpeech(draft,scene);
    // Checking the plan may rewrite how a scene is stored without changing it, so a scene approved a moment ago stays approved.
    if(draft.stagedPlanning?.approvedScenes)for(const s of c.staging?.scenes??[])if(s.approved){const scene=draft.scenes.find(x=>x.production.id===s.id);if(scene)draft.stagedPlanning.approvedScenes[s.id]=scenePlanFingerprint(scene);}
    const library=all(`SELECT l.*, a.mime,a.bytes FROM library_entries l JOIN assets a ON a.id=l.asset_id WHERE l.approved IS NOT NULL`);
    const review=inspectProduction({draft,previous:c.previousApproved,config:c.config,kind:p.kind,concept:p.premise,library,existingSceneAssets:c.existingSceneAssets});
    const blocking=review.issues.find(issue=>issue.severity==='Blocking');
    if(blocking)throw error(400,blocking.text);
    // Use the same frame planning rules before committing approval as Visuals uses afterwards.
    if(wantsSequences(c.config.details?.fields))try{
      planAssets(draft,{quality:effectiveGenerationQuality(c.config.quality),config:c.config,format:p.format});
    }catch(e){if(e instanceof CreativeError)throw error(400,e.message);throw e;}
    if(factualKinds.has(p.kind)&&body.confirmSources!==true)
      throw error(400,'Confirm that the script and storyboard are supported by the cited research.');
    tx(()=>{
      persist(id,{...c,draft,approved:now(),version:c.version+1});
      if(body.continue===true)run('UPDATE projects SET step=1 WHERE id=?',id);
      const previous=c.previousApproved?.scenes??[];
      if(previous.length&&JSON.stringify(previous.map(s=>[s.production.id,s.seconds]))!==JSON.stringify(draft.scenes.map(s=>[s.production.id,s.seconds])))
        run('DELETE FROM compose_approvals WHERE project_id=?',id);
      run('DELETE FROM creative_links WHERE project_id=?',id);
      run('UPDATE creative_scene_keys SET present=0 WHERE project_id=?',id);
      for(const [i,planned] of draft.scenes.entries()){
        const planId=planned.production.id;
        const mapping=get('SELECT scene_id FROM creative_scene_keys WHERE project_id=? AND plan_id=?',id,planId);
        const scene=mapping?.scene_id??randomUUID();
        if(mapping){
          run('UPDATE scenes SET title=? WHERE id=? AND project_id=?',planned.title,scene,id);
          const old=previous.find(x=>x.production.id===planId);
          if(old&&old.seconds!==planned.seconds)run("UPDATE scene_motion SET fingerprint='creative-duration-changed' WHERE scene_id=? AND approved IS NOT NULL",scene);
        }else run('INSERT INTO scenes VALUES (?,?,?,?,?)',scene,id,planned.title,null,now());
        run('INSERT INTO creative_scene_keys VALUES (?,?,?,1) ON CONFLICT(project_id,plan_id) DO UPDATE SET present=1',id,planId,scene);
        run('INSERT INTO creative_links VALUES (?,?,?)',id,i,scene);
      }
    });
    publish();return read(id);
  }
  function unlock(id,body){
    projectBy(id);
    const c=read(id);requireVersion(body,c);
    if(c.approved){tx(()=>{seedSceneKeys(id,c);saveVersion(store,id,c,now());persist(id,{...c,approved:null,version:c.version+1});});publish();}
    return read(id);
  }
  return {unlockScript,approveScript,confirmScenePlan,confirmScenePlans,approveScene,approve,unlock};
}

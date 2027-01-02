import {worldById} from '../worlds/library.mjs';
import {placesIn} from '../../shared/worlds/spots.mjs';
import {createReferencePhotos} from './reference-photos.mjs';
import {designTargets} from './stick-design.mjs';
import {canPick,outOfRoom} from './saved-homes.mjs';
import {placeStep} from '../../shared/stick/picks.mjs';
import {assertReadablePlan,assertReadableConfig} from './readable-plan.mjs';
import {speechWarnings} from '../../shared/speech-duration.ts';
import {invalidArtworkStates} from '../../shared/artwork-planning.ts';
import {currentWorld,knownWorld} from '../../shared/stick3d/looks.mjs';
import {migrateVisualConfig,renderingStyles} from '../../shared/image-generation-v2.ts';
import {joinSpeakers} from '../../shared/group-speaker.ts';
import {sceneBasis,restyledDraft,stagedStatus,retainStaging,scriptFingerprint} from './staged.mjs';
import {synchronizeSpeech} from './speech-sync.mjs';
import {sceneScopedChange} from './staged.mjs';
import {randomUUID} from 'node:crypto';
import {guardVisual,validateProduction} from './production.mjs';
import {providers,createProviders} from './providers.mjs';
import {dropOldVersions,readVersion,saveVersion} from './saved-versions.mjs';
import { sharedDraft, sharedApproved, forgetDraft, planSynopsis, planVersion } from './plan-cache.mjs';
import {configDefault,processes,settingsInput,storyLength,validatePlan} from './schema.mjs';
import {error,parse,stringify,hash,now,isObject,exactRoute,routeFor} from './common.mjs';
import {createCreativeTables} from './tables.mjs';
import {createPlanRepairs} from './plan-repairs.mjs';
import {createPlanApprovals} from './plan-approvals.mjs';
import {createRejectedAnswers} from './rejected-answers.mjs';
import {createGeneration} from './generation.mjs';
import {createAiQuestions} from './ai-questions.mjs';
import {directorTargets,directorImpact,applyDirectorValue} from './director-workflow.mjs';
export {exactRoute,routeFor} from './common.mjs';

const processNames=new Map(processes);
const emptyRoutes={default:null,overrides:{}};
/** A saved style or 3D world that was removed reads as the default one. A brief without one stays without one. */
const withKnownStyle=config=>{if(config.renderingStyle)config.renderingStyle=migrateVisualConfig(config).renderingStyle;if(config.world3d)config.world3d=currentWorld(config.world3d);};

export function createCreative({store,publish,adapters=createProviders(),seriesContext=()=>null,backupRepair,drawReference=null}){
  const {get,all,run,tx}=store;
  createCreativeTables({store});
  // Preserve existing legacy rejected payloads; no global eviction of paid responses.
  const catalogs=new Map();
  const probes=new Map();
  const active=new Map();
  /** One request at a time per video, because each answer changes its plan, and two in all. */
  const asking=id=>!!get("SELECT 1 FROM creative_jobs WHERE project_id=? AND state='running'",id);
  const free=id=>!asking(id)&&get("SELECT count(*) AS n FROM creative_jobs WHERE state='running'").n<2;
  function assertFree(id){
    if(asking(id))throw error(409,'An AI request for this project is still running. Wait for it to finish.');
    if(!free(id))throw error(409,'Two other videos are using the AI now. Try again when one of those requests has finished.');
  }
  const photos=createReferencePhotos({store,targetsOf:id=>{projectBy(id);return designTargets(read(id).draft).models;}});
  // Reference designs run one at a time per project; the rest wait here. Each was confirmed when it was asked for.
  // shortcut: the wait list lives in memory, so a server restart drops it; store it in the database if that matters.
  const designing=new Map(); // project id -> {running:[ids], waiting:[{ids,instruction,fresh,photo,view,placed,after}]}
  // The designs the person saved, newest first. shortcut: the AI chooses from the newest 80; add a search when somebody saves more.
  const savedDesigns=()=>get("SELECT 1 FROM sqlite_master WHERE type='table' AND name='stick_library'")?all("SELECT kind,name,data FROM stick_library WHERE kind IN ('location','object') ORDER BY created DESC, id LIMIT 80").map(r=>({kind:r.kind,name:r.name,design:parse(r.data)})):[];
  /** What these designs still need, in order: one look through the saved ones for all of them, then each by itself. */
  function designSteps(id,ids){
    const {draft}=read(id),library=savedDesigns(),designs=draft?.stickDesigns,models=designTargets(draft).models,own=one=>models.some(t=>t.id===one),pick=ids.filter(one=>own(one)&&!designs?.picks?.[one]&&!designs?.models?.some(m=>m.id===one)&&canPick(library,[one]));
    return pick.length?[{pick:true,ids:pick}]:ids.flatMap(one=>{const step=own(one)?placeStep(designs,one):'draw';return step?[{ids:[one],...(step==='view'?{view:true}:{})}]:[];});
  }
  const outdoors=(draft,placeId)=>outOfRoom(draft,placeId,savedDesigns());
  const recoveryChecks=new Map();
  const notice=(job,title,detail)=>run('INSERT INTO creative_notices VALUES (?,?,?,?,?,0)',randomUUID(),job,title,detail,now());
  const projectBy=id=>{
    const p=get('SELECT * FROM projects WHERE id=?',id);
    if(!p)throw error(404,'Project not found.');
    return p;
  };
  const routes=()=>parse(get('SELECT prefs FROM creative_routes WHERE id=1')?.prefs,emptyRoutes);
  const links=id=>Object.fromEntries(all('SELECT position,scene_id FROM creative_links WHERE project_id=?',id).map(x=>[x.position,x.scene_id]));
  const validation=(id,extra={})=>({production:true,namespace:id,...extra});
  /** What most checks need of a plan, without reading a long one again. Shared: read it, never change it. */
  const plan=id=>{
    const draft=sharedDraft(store,id);
    if(!draft?.schemaVersion)return read(id);
    if(!readable.has(draft)){assertReadablePlan(draft);readable.add(draft);}
    const config=parse(get('SELECT config FROM creative_plans WHERE project_id=?',id).config);
    assertReadableConfig(config);delete config.minActionsPerShot;withKnownStyle(config);
    return {config,draft,...planVersion(store,id)};
  };
  const readable=new WeakSet();
  // `shared` is for answers that are only read, such as the state: the drafts in it are the kept ones.
  const read=(id,{shared=false}={})=>{
    const row=shared?{...get('SELECT config FROM creative_plans WHERE project_id=?',id),...planVersion(store,id)}:get('SELECT * FROM creative_plans WHERE project_id=?',id);
    const draft=shared?sharedDraft(store,id):parse(row?.draft);
    // Checking a plan from before versions rewrites it.
    if(shared&&draft&&!draft.schemaVersion)return read(id);
    if(draft?.schemaVersion)assertReadablePlan(draft);
    const config=row?parse(row.config):null;
    if(row)assertReadableConfig(config);
    // Retired preference and removed styles: read past historical values without rewriting saved drafts or receipts.
    if(config){delete config.minActionsPerShot;withKnownStyle(config);}
    const baseline=row&&!shared?get('SELECT draft FROM creative_history WHERE project_id=? AND approved IS NOT NULL AND version<? ORDER BY version DESC LIMIT 1',id,row.version):null;
    const previousApproved=shared?sharedApproved(store,id,row.version):baseline?readVersion(store,id,baseline.draft):null;
    if(previousApproved?.schemaVersion)assertReadablePlan(previousApproved);
    const existingSceneAssets=Object.fromEntries(all('SELECT k.plan_id FROM creative_scene_keys k JOIN scenes s ON s.id=k.scene_id WHERE k.project_id=? AND s.asset_id IS NOT NULL',id).map(x=>[x.plan_id,true]));
    const lastTiming=row?get('SELECT title,detail,created FROM timing_notices WHERE project_id=? ORDER BY created DESC,rowid DESC LIMIT 1',id)??null:null;
    const queue=designing.get(id);
    return row?{lastTiming,...(queue?{designing:{running:queue.running,queued:queue.waiting.flatMap(w=>w.ids)}}:{}),staging:stagedStatus(draft,projectBy(id),config),config,draft:draft&&!draft.schemaVersion?validateProduction(draft,draft,validation(id,{sceneLinks:links(id)})):draft,approved:row.approved,version:row.version,approvedVersion:row.approved?row.version:null,previousApproved,existingSceneAssets,
      history:all('SELECT version,created,approved IS NOT NULL AS approved FROM creative_history WHERE project_id=? ORDER BY version DESC LIMIT 30',id).map(x=>({...x,approved:!!x.approved}))}:
      {config:configDefault,draft:null,approved:null,version:0};
  };
  function persist(id,c){
    c={...c,config:storyLength(c.config,c.draft?.scenes)};forgetDraft(store,id);
    run(`INSERT INTO creative_plans VALUES (?,?,?,?,?)
      ON CONFLICT(project_id) DO UPDATE SET config=excluded.config,draft=excluded.draft,approved=excluded.approved,version=excluded.version`,
      id,stringify(c.config),c.draft?stringify(c.draft):null,c.approved,c.version);
    if(c.draft){
      saveVersion(store,id,c,now());dropOldVersions(store,id);
    }
    // A project whose title the user never typed is named by its creative plan.
    const planTitle=typeof c.draft?.title==='string'?c.draft.title.trim().slice(0,100):'';
    if(planTitle)run('UPDATE projects SET title=?,updated=? WHERE id=? AND title_custom=0',planTitle,now(),id);
    run('UPDATE projects SET updated=? WHERE id=?',now(),id);
  }
  const conflict=()=>error(409,'This plan changed in another action. Reload before saving.');
  function requireVersion(body,c){
    if(body.version!==c.version)throw conflict();
  }
  // One damaged plan must not hide every other project. Import verification asks for `strict` and still fails on it.
  const readForState=(id,strict)=>{
    try{return read(id,{shared:true});}
    catch(e){
      if(strict)throw e;
      console.error('[WanderHub] Unreadable creative plan:',id,e.name);
      return {config:configDefault,draft:null,approved:null,version:0,unreadable:true};
    }
  };
  // For projects that are not open, the studio only needs to know a plan exists and whether it is approved.
  const summaryForState=id=>{
    const row={...get('SELECT config FROM creative_plans WHERE project_id=?',id),...planVersion(store,id)};
    try{
      const config=parse(row.config);assertReadableConfig(config);delete config.minActionsPerShot;withKnownStyle(config);
      return {config,draft:null,approved:row.approved,version:row.version,summary:true,synopsis:planSynopsis(store,id)};
    }catch{return readForState(id,false);}
  };
  // The studio's review compares scenes and requirements of the approved plan, never its stick designs: those are large and left out of the reply.
  const forScreen=c=>c.previousApproved?.stickDesigns?{...c,previousApproved:{...c.previousApproved,stickDesigns:undefined}}:c;
  function stats({strict=false,project=null}={}){
    const recoveryStatus=j=>{
      if(!j.rejected||!['plan','scene-shots'].includes(j.process)||!['failed','interrupted','cancelled'].includes(j.state)||j.current_approval!==null||parse(j.spec)?.version!==j.current_version&&parse(j.spec)?.stage!=='scene-shots')return null;
      if(asking(j.project_id))return {eligible:false,reason:'Wait for the active creative job to finish.'};
      const key=[j.id,j.current_version,j.project_updated].join(':');
      if(recoveryChecks.has(key))return recoveryChecks.get(key);
      let result;
      try{
        const input=prepareRejected(j.id);compileRecovery(input);
        result={eligible:true};
      }catch(e){result={eligible:false,reason:e instanceof Error?e.message:'This stored response cannot be recovered.'};}
      recoveryChecks.set(key,result);
      while(recoveryChecks.size>200)recoveryChecks.delete(recoveryChecks.keys().next().value);
      return result;
    };
    return {
      aiRoutes:routes(),aiLimits:all('SELECT provider FROM creative_limits').map(x=>x.provider),
      creative: Object.fromEntries(all('SELECT project_id FROM creative_plans').map(x=>[x.project_id,project===null||x.project_id===project?forScreen(readForState(x.project_id,strict)):summaryForState(x.project_id)])),
      jobs:all('SELECT j.*, i.job_id IS NOT NULL AS retryable, i.spec, r.job IS NOT NULL AS rejected, p.version AS current_version, p.approved AS current_approval, project.updated AS project_updated FROM creative_jobs j LEFT JOIN creative_job_inputs i ON i.job_id=j.id LEFT JOIN creative_rejected r ON r.job=j.id LEFT JOIN creative_plans p INDEXED BY creative_plans_state ON p.project_id=j.project_id LEFT JOIN projects project ON project.id=j.project_id ORDER BY j.created DESC LIMIT 150').map(j=>({
        id:j.id,scene_id:null,project_id:j.project_id,name:processNames.get(j.process)||'Creative Studio',
        process:j.process,state:j.state,stage:j.stage,done:active.get(j.id)?.done??null,total:active.get(j.id)?.total??null,created:j.created,updated:j.updated,detail:j.detail,
        route:parse(j.route),creativeRetry:!!j.retryable&&['failed','interrupted','cancelled','limit'].includes(j.state),
        creativeRecover:recoveryStatus(j)?.eligible??false,
        creativeRecoveryIssue:recoveryStatus(j)?.reason,
        creativeRecoveryReview:['plan','scene-shots'].includes(j.process)&&['failed','interrupted','cancelled'].includes(j.state)&&!!j.rejected,
        resultMeta:parse(j.result_meta),
      })),
      notices:all(`SELECT id,job_id,title,detail,created,seen FROM creative_notices
        UNION ALL SELECT id,'' AS job_id,title,detail,created,seen FROM timing_notices ORDER BY created DESC LIMIT 100`),
      unread:get('SELECT (SELECT count(*) FROM creative_notices WHERE seen=0)+(SELECT count(*) FROM timing_notices WHERE seen=0) AS count').count,
    };
  }
  async function catalog(provider,renew=false,connect=false){
    if(!providers.includes(provider))throw error(400,'Unknown provider.');
    const cached=catalogs.get(provider);
    if(!renew&&!connect&&cached&&cached.until>now())return cached.models;
    if(probes.has(provider)&&!connect)return probes.get(provider);
    const task=(async()=>{
      if(connect)await adapters[provider].connect?.();
      const models=await adapters[provider].catalog();
      if(!Array.isArray(models)||!models.length)throw error(503,'No compatible models were reported by this provider.');
      catalogs.set(provider,{models,until:now()+5*60_000});
      return models;
    })();
    if(!connect)probes.set(provider,task);
    try{return await task;}
    finally{if(!connect&&probes.get(provider)===task)probes.delete(provider);}
  }
  async function verifyOpenRouterKey(key){
    const adapter=adapters['OpenRouter Free'];
    if(typeof adapter?.connect!=='function')throw error(503,'OpenRouter key verification is not available.');
    await adapter.connect(key);
  }
  async function signIn(provider){
    if(!providers.includes(provider))throw error(400,'Unknown provider.');
    if(!adapters[provider].signIn)throw error(400,provider+' has no sign-in. Configure it on the server.');
    return await adapters[provider].signIn();
  }
  async function finishSignIn(provider,code){
    if(!providers.includes(provider)||!adapters[provider].finishSignIn)throw error(400,'This provider needs no sign-in code.');
    await adapters[provider].finishSignIn(code);
    catalogs.delete(provider);publish();
  }
  async function saveRoutes(body){
    if(!isObject(body.overrides)||Object.keys(body.overrides).length>processes.length)throw error(400,'Invalid routing overrides.');
    const validate=async value=>{
      if(!isObject(value)||!providers.includes(value.provider))throw error(400,'Select a provider.');
      return exactRoute(await catalog(value.provider),value);
    };
    const next={default:body.default===null?null:await validate(body.default),overrides:{}};
    for(const [process,route] of Object.entries(body.overrides)){
      if(!processNames.has(process))throw error(400,'Unknown AI process.');
      next.overrides[process]=await validate(route);
    }
    run(`INSERT INTO creative_routes VALUES (1,?) ON CONFLICT(id) DO UPDATE SET prefs=excluded.prefs`,stringify(next));
    publish();return next;
  }
  function saveConfig(id,body){
    projectBy(id);
    const c=read(id);requireVersion(body,c);
    if(c.approved)throw error(409,'Unlock the approved plan before changing its brief.');
    const config=settingsInput(body.config),format=c.config?.details?.fields?.['Production plan format'];
    // A brief saved without the format marker (a preset, say) must not close Scene Production.
    if(format&&!config.details?.fields?.['Production plan format'])config.details={...config.details,fields:{...config.details?.fields,'Production plan format':format}};
    // Keep prior draft visible even if a duration or source edit requires revalidation.
    persist(id,{...c,config,version:c.version+1});
    publish();return read(id);
  }
  /** Another artwork style or 3D world for a plan that is already approved. Nothing is planned again; sequences.restyle keeps the approvals. */
  function setArtwork(id,body){
    const p=projectBy(id),c=read(id),next={...c.config};
    if(!c.draft)throw error(409,'Write the story first.');
    if(body?.renderingStyle!==undefined){if(!renderingStyles.includes(body.renderingStyle))throw error(400,'Choose an artwork style from the list.');next.renderingStyle=body.renderingStyle;}
    if(body?.world3d!==undefined){if(!body.world3d||!knownWorld(body.world3d))throw error(400,'Choose a 3D world from the list.');next.world3d=currentWorld(body.world3d);}
    if(body?.town!==undefined){
      if(body.town&&!worldById(store,body.town))throw error(400,'Choose a town from Assets → Worlds.');
      next.town=body.town||undefined;delete next.townSpots;
    }
    // One scene's place in the town; no value goes back to the scene's own setting.
    if(body?.spot){
      const {scene,place}=body.spot;
      if(!c.draft.scenes.some(s=>s.production?.id===scene))throw error(400,'Choose a scene in this project.');
      const world=next.town&&worldById(store,next.town);
      if(place&&(!world||(place!=='own'&&!placesIn(world).some(p=>p.key===place))))throw error(400,'Choose a place in the selected world.');
      const {[scene]:_was,...others}=next.townSpots??{};
      next.townSpots={...others,...(place?{[scene]:place}:{})};
    }
    if(get("SELECT id FROM creative_jobs WHERE project_id=? AND state IN ('queued','running')",id))throw error(409,'Wait for this project’s creative job to finish.');
    persist(id,{...c,config:settingsInput(next),draft:restyledDraft(c.draft,p,c.config,settingsInput(next)),version:c.version+1});
    publish();return {message:'Artwork and world settings saved. Your script and recordings are kept.'};
  }
  function initialize(id,config){
    projectBy(id);
    const normalized=settingsInput(config);
    persist(id,{config:normalized,draft:null,approved:null,version:0});
    return read(id);
  }
  function seedSceneKeys(id,c){
    for(const row of all('SELECT position,scene_id FROM creative_links WHERE project_id=?',id)){
      const key=c.draft?.scenes[row.position]?.production?.id;
      if(key)run('INSERT OR IGNORE INTO creative_scene_keys VALUES (?,?,?,1)',id,key,row.scene_id);
    }
  }
  // The user's own Save Draft: refused while any scene's speech is longer than the scene. Internal saves (rebalancing, restore,
  // repairs) still use saveDraft directly, so they are not blocked by an overflow that they are reducing.
  function savedDraftWithSpeechCheck(id,body){
    const scenes=Array.isArray(body?.draft?.scenes)?body.draft.scenes:[];
    const short=speechWarnings(scenes);
    if(short.length)throw error(409,short.length+' scene'+(short.length===1?' needs':'s need')+' more speech time than '+(short.length===1?'its':'their')+' length: '+short.map(x=>(x.title||'Scene '+(x.index+1))+' is '+Math.ceil(x.excess)+'s short').join('; ')+'. Lengthen the video or shorten the speech, then save.','speech_overflow');
    return saveDraft(id,body);
  }
  function saveDraft(id,body,afterPersist,director=false){
    const p=projectBy(id), c=read(id);requireVersion(body,c);
    const opts=validation(id,{workInProgress:body.draft?.schemaVersion===2});
    const validated=validatePlan(body.draft,c.config,p.kind,false,opts);
    // Phase 2 (D1): an approved plan accepts only production edits to existing scenes. The check compares what the client sent with
    // the approved draft, before normalization, so a changed narration is refused rather than silently restored.
    if(!director&&c.approved&&!sceneScopedChange(c.draft,body.draft))throw error(409,'Unlock the approved plan before editing.');
    const narrativeEdited=!!c.draft?.stagedPlanning&&scriptFingerprint(c.draft,p,c.config)!==scriptFingerprint(validated,p,c.config);
    // Taking out a "character" that is only others speaking together changes no words, so the script and its scene plans stay approved.
    const joined=narrativeEdited&&c.draft.characters.filter(x=>!validated.characters.some(y=>y.name===x.name)).reduce((d,x)=>joinSpeakers(d,x.name),c.draft);
    const sameWords=!!joined&&joined!==c.draft&&scriptFingerprint(joined,p,c.config)===scriptFingerprint(validated,p,c.config);
    if(!director&&narrativeEdited&&!sameWords&&c.staging?.scriptApproved)throw error(409,'Unlock the approved script before changing its narrative. Existing scene plans and media will be kept.');
    const draft=retainStaging(c.draft,guardVisual(c.draft,validatePlan(narrativeEdited?validated:synchronizeSpeech(c.draft,validated,error),c.config,p.kind,false,opts)));
    if(director&&narrativeEdited&&draft.stagedPlanning)draft.stagedPlanning.approvedScript=null;
    if(sameWords&&c.staging?.scriptApproved){
      draft.stagedPlanning.approvedScript=scriptFingerprint(draft,p,c.config);
      for(const s of draft.scenes)if(c.staging.scenes.some(x=>x.id===s.production?.id&&x.planned))draft.stagedPlanning.planned[s.production.id]=sceneBasis(draft,s,p,c.config);
    }
    if(draft.stagedPlanning){
      // Existing incomplete states may be repaired individually; do not introduce new placeholders.
      const previous=new Set(invalidArtworkStates(c.draft).map(x=>JSON.stringify(x)));
      const introduced=invalidArtworkStates(draft).find(x=>!previous.has(JSON.stringify(x)));
      if(introduced)throw error(400,introduced.message,'validation');
    }
    const dependentScenes=(c.staging?.scenes??[]).filter(s=>s.planned&&!draft.stagedPlanning?.planned?.[s.id]);
    tx(()=>{persist(id,{...c,draft,approved:dependentScenes.length||director?null:c.approved,version:c.version+1});afterPersist?.(c.version+1);});publish();return read(id);
  }
  function restore(id,body){
    const p=projectBy(id),c=read(id);requireVersion(body,c);
    if(c.approved)throw error(409,'Unlock the approved plan before restoring an older draft.');
    if(!Number.isSafeInteger(body.restoreVersion))throw error(400,'Select a saved version.');
    const row=get('SELECT draft FROM creative_history WHERE project_id=? AND version=?',id,body.restoreVersion);
    if(!row)throw error(404,'Saved plan version not found.');
    const prior=readVersion(store,id,row.draft);
    const scope=body.scope;
    if(!scope)return saveDraft(id,{version:body.version,draft:prior});
    if(!c.draft||!['characters','environments','props','artDirection'].includes(scope.key))throw error(400,'Choose a visual specification.');
    const draft=structuredClone(c.draft);
    if(scope.key==='artDirection'){
      if(!prior.artDirection)throw error(404,'Project style was not present in that version.');
      draft.artDirection={...prior.artDirection,approved:false,locked:false};
    }else{
      const meta=value=>value.identity??value;
      const former=(prior[scope.key]??[]).find(x=>meta(x).id===scope.id);
      const target=(draft[scope.key]??[]).find(x=>meta(x).id===scope.id);
      if(!former||!target)throw error(404,'This identity was not present in both versions.');
      // Restore guidance and description without renaming references in existing scenes.
      if(target.identity){target.identity={...former.identity,approved:false,locked:false};target.description=former.description;}
      else Object.assign(target,former,{name:target.name,approved:false,locked:false});
    }
    return saveDraft(id,{version:body.version,draft});
  }
  const routeOf=process=>routeFor(routes(),process)??null,reviewRoute=()=>routeOf('review');
  const jobOf=id=>get('SELECT id,state,stage,detail FROM creative_jobs WHERE id=?',id)??null;
  // Raw response history is intentionally paginated and scoped to a project.
  // Do not send full payloads with the polling state endpoint.
  function responseHistory(id,body={}){
    projectBy(id);
    const offset=body.offset??0;
    if(!Number.isSafeInteger(offset)||offset<0||offset>1000000)throw error(400,'Invalid response history offset.');
    const rows=all(`SELECT r.id,r.job_id,r.ordinal,r.created,length(CAST(r.result AS BLOB)) AS bytes,
      r.spec,r.fingerprint,r.prompt_hash,r.schema_hash,r.result_meta,j.process,j.state,j.route,
      EXISTS(SELECT 1 FROM creative_rejected x WHERE x.job=j.id) AS rejected
      FROM creative_response_receipts r JOIN creative_jobs j ON j.id=r.job_id
      WHERE r.project_id=? ORDER BY r.created DESC,r.id DESC LIMIT 26 OFFSET ?`,id,offset);
    return {items:rows.slice(0,25).map(x=>({...x,spec:parse(x.spec),route:parse(x.route),result_meta:parse(x.result_meta),rejected:!!x.rejected})),nextOffset:rows.length>25?offset+25:null,total:get('SELECT count(*) AS n FROM creative_response_receipts WHERE project_id=?',id).n};
  }
  function responseDetail(id,receipt){
    projectBy(id);
    const row=get('SELECT result FROM creative_response_receipts WHERE project_id=? AND id=?',id,receipt);
    if(!row)throw error(404,'Saved response not found in this project.');
    return {result:row.result};
  }
  function responseRetention(id,body={}){
    projectBy(id);
    const keep=body.keep;
    if(!Number.isSafeInteger(keep)||keep<0||keep>100000)throw error(400,'Choose a valid number of completed responses to retain.');
    if(get("SELECT id FROM creative_jobs WHERE project_id=? AND state='running'",id))throw error(409,'Wait for this project’s creative job to finish.');
    // Failed/interrupted/cancelled results and any job with a rejected
    // recovery candidate are not eligible for this cleanup.
    const removable=all(`SELECT r.id,length(CAST(r.result AS BLOB)) AS bytes FROM creative_response_receipts r
      JOIN creative_jobs j ON j.id=r.job_id WHERE r.project_id=? AND j.state='completed'
      AND NOT EXISTS(SELECT 1 FROM creative_rejected x WHERE x.job=j.id)
      ORDER BY r.created DESC,r.id DESC LIMIT -1 OFFSET ?`,id,keep);
    const token=hash([id,keep,removable]);
    const result={token,count:removable.length,bytes:removable.reduce((n,x)=>n+x.bytes,0)};
    if(body.token===undefined)return result;
    if(body.confirm!==true||body.token!==token)throw conflict();
    tx(()=>{for(const row of removable)run('DELETE FROM creative_response_receipts WHERE project_id=? AND id=?',id,row.id);});
    publish();return result;
  }
  function recover(){
    tx(()=>{
      for(const {project_id:id} of all('SELECT DISTINCT project_id FROM creative_links'))seedSceneKeys(id,readForState(id));
      for(const {id} of all("SELECT id FROM creative_jobs WHERE state='running'")){
        const detail='The server stopped while this job was running. The saved plan was kept. Check provider usage before manually retrying.';
        run("UPDATE creative_jobs SET state='interrupted',stage='Interrupted',detail=?,updated=? WHERE id=?",detail,now(),id);
        notice(id,'Creative job interrupted',detail);
      }
    });
  }
  // Each file below holds one job. They are made last, because they use what is defined above.
  const {speechRebalance,restoreReceipts,timingRepair,productionRepair,scopedProductionRepair}=createPlanRepairs({store,validation,projectBy,read,requireVersion,conflict,persist,publish,backupRepair,saveDraft,routes,asking,generate:(...a)=>generate(...a)});
  /** Validate the exact current version and scope before saving a reviewed director change. */
  function directorEdit(id,body){
    const c=read(id);projectBy(id);requireVersion(body,c);
    if(!c.draft)throw error(409,'Create a script first.');
    const available=directorTargets(c.draft);
    const changes=Array.isArray(body.changes)?body.changes:[{targetId:body.targetId,value:body.value}];
    if(!changes.length||changes.length>20||new Set(changes.map(x=>x.targetId)).size!==changes.length)throw error(400,'Choose valid fields to change.');
    const targets=changes.map(x=>available.find(t=>t.id===x.targetId));
    if(targets.some(t=>!t))throw error(404,'This field is no longer available.');
    const identityKey=['characterId','environmentId','propId','artDirection'].find(key=>targets[0][key]);
    if(changes.length>1&&(!identityKey||targets.some(t=>t[identityKey]!==targets[0][identityKey])))throw error(400,'Edit one visual identity at a time.');
    let draft=c.draft;
    for(const [i,change] of changes.entries())draft=applyDirectorValue(draft,targets[i],change.value);
    const target=targets[0],affected=directorImpact(c.draft,target);
    const short=speechWarnings(draft.scenes);
    if(short.length)throw error(409,'The changed speech needs more time in: '+short.map(x=>x.title).join(', ')+'. Shorten the line or adjust timing first.');
    if(body.apply!==true)return {version:c.version,target,affected};
    if(get("SELECT id FROM creative_jobs WHERE project_id=? AND state IN ('queued','running')",id))throw error(409,'Wait for the creative job to finish.');
    return saveDraft(id,{version:c.version,draft},undefined,true);
  }
  /** Link approved library images to one visual specification. */
  function directorReferences(id,body){
    const c=read(id);projectBy(id);requireVersion(body,c);
    if(!c.draft)throw error(409,'Create the story first.');
    if(get("SELECT id FROM creative_jobs WHERE project_id=? AND state IN ('queued','running')",id))throw error(409,'Wait for the creative job to finish.');
    const {kind,identityId,referenceIds}=body;
    if(!['character','environment','prop','art'].includes(kind)||!Array.isArray(referenceIds)||referenceIds.length>16||
      referenceIds.some(x=>typeof x!=='string')||new Set(referenceIds).size!==referenceIds.length)
      throw error(400,'Choose up to 16 distinct approved images.');
    for(const ref of referenceIds)if(!get("SELECT l.id FROM library_entries l JOIN assets a ON a.id=l.asset_id WHERE l.id=? AND l.approved IS NOT NULL AND a.mime LIKE 'image/%'",ref))
      throw error(400,'Choose an approved image from the library.');
    const draft=structuredClone(c.draft);
    const item=kind==='character'?draft.characters.find(x=>x.identity?.id===identityId):
      kind==='environment'?draft.environments.find(x=>x.identity?.id===identityId):
      kind==='prop'?draft.props?.find(x=>x.id===identityId):draft.artDirection;
    const spec=kind==='character'||kind==='environment'?item?.identity:item;
    if(!spec)throw error(404,'This visual identity is no longer available.');
    if(spec.locked)throw error(409,'Unlock this visual identity in Creative Studio before editing.');
    spec.referenceIds=referenceIds;spec.approved=false;
    return saveDraft(id,{version:c.version,draft},undefined,true);
  }
  /** Add a story object specification without dispatching AI or replacing existing drawings. */
  function directorProp(id,body){
    const c=read(id);projectBy(id);requireVersion(body,c);
    if(!c.draft)throw error(409,'Create the story first.');
    if(get("SELECT id FROM creative_jobs WHERE project_id=? AND state IN ('queued','running')",id))throw error(409,'Wait for the creative job to finish.');
    const name=typeof body.name==='string'?body.name.trim():'',description=typeof body.description==='string'?body.description.trim():'';
    if(!name||name.length>70||!description||description.length>1800||name.includes('\0')||description.includes('\0'))
      throw error(400,'Enter an object name and description.');
    const props=c.draft.props??[];
    if(props.length>=24)throw error(400,'This story already has 24 objects.');
    if(props.some(p=>p.name.toLowerCase()===name.toLowerCase()))throw error(409,'An object with this name already exists.');
    const prop={id:randomUUID(),name,description,fields:{'Materials':'','Colors':'','Relative scale':''},referenceIds:[],referenceUses:[],approved:false,locked:false,revision:1};
    return saveDraft(id,{version:c.version,draft:{...c.draft,props:[...props,prop]}},undefined,true);
  }
  function directorOutput(id,body){
    const c=read(id);projectBy(id);requireVersion(body,c);
    const {resolution,captions}=body.output??{};
    if(!['720p','1080p'].includes(resolution)||!['embedded','srt','off'].includes(captions))throw error(400,'Choose valid export settings.');
    const autopilot={artChoice:c.config.autopilot?.artChoice??c.config.renderingStyle, ...c.config.autopilot,workflow:c.config.autopilot?.workflow??{mode:'autopilot',checkpoints:[]},output:{resolution,captions}};
    // Export preferences do not change the approved production.
    tx(()=>persist(id,{...c,config:{...c.config,autopilot},version:c.version+1}));publish();return read(id);
  }
  function directorStory(id,body){
    const p=projectBy(id),c=read(id);requireVersion(body,c);
    const s=body.story??{}, title=typeof s.title==='string'?s.title.trim():'',premise=typeof s.premise==='string'?s.premise.trim():'';
    if(!title||title.length>100||!premise||premise.length>40000||!['9:16','16:9','1:1'].includes(s.format)||
      !['AI Decide',...renderingStyles].includes(s.artChoice))throw error(400,'Enter valid story settings.');
    const config=settingsInput({...c.config,genre:s.genre===c.config.genre[0]?c.config.genre:[s.genre],language:s.language,duration:s.duration,autoLength:s.autoLength===true,
      renderingStyle:s.artChoice==='AI Decide'?c.config.renderingStyle:s.artChoice,
      autopilot:{...c.config.autopilot,artChoice:s.artChoice,artResolved:s.artChoice!=='AI Decide'||(c.config.autopilot?.artChoice==='AI Decide'&&c.config.autopilot.artResolved===true),
        workflow:c.config.autopilot?.workflow??{mode:'autopilot',checkpoints:[]}}});
    const affected=(c.draft?.scenes??[]).map(s=>({id:s.production.id,title:s.title}));
    if(body.apply!==true)return {version:c.version,affected};
    if(get("SELECT id FROM creative_jobs WHERE project_id=? AND state IN ('queued','running')",id))throw error(409,'Wait for the creative job to finish.');
    const nextProject={...p,title,premise,format:s.format,title_custom:1};
    let draft=c.draft?restyledDraft(c.draft,nextProject,c.config,config):null;
    if(draft){
      draft.title=title;
      if(p.premise!==premise||p.format!==s.format||c.config.language!==config.language||c.config.duration!==config.duration||JSON.stringify(c.config.genre)!==JSON.stringify(config.genre)){
        if(draft.stagedPlanning){draft.stagedPlanning.approvedScript=null;draft.stagedPlanning.planned={};}
      }
    }
    tx(()=>{
      run('UPDATE projects SET title=?,title_custom=1,premise=?,format=?,updated=? WHERE id=?',title,premise,s.format,now(),id);
      persist(id,{...c,config,draft,approved:null,version:c.version+1});
    });
    publish();return read(id);
  }
  function resolveDirectorStyle(id,body){
    const p=projectBy(id),c=read(id);requireVersion(body,c);
    if(!renderingStyles.includes(body.style))throw error(400,'Choose a supported artwork style.');
    const config=settingsInput({...c.config,renderingStyle:body.style,autopilot:{...c.config.autopilot,
      artChoice:'AI Decide',artResolved:true,workflow:c.config.autopilot?.workflow??{mode:'autopilot',checkpoints:[]}}});
    tx(()=>persist(id,{...c,config,draft:c.draft?restyledDraft(c.draft,p,c.config,config):null,
      approved:c.config.renderingStyle===body.style?c.approved:null,version:c.version+1}));
    publish();return read(id);
  }
  const {unlockScript,approveScript,confirmScenePlan,confirmScenePlans,approveScene,approve,unlock}=createPlanApprovals({store,projectBy,read,requireVersion,asking,persist,publish,validation,seedSceneKeys});
  const {prepareRejected,compileRecovery,previewRejected,recoverRejected}=createRejectedAnswers({store,projectBy,read,conflict,asking,seriesContext,validation,persist,notice,publish});
  const {retry,generate}=createGeneration({store,savedDesigns,designing,read,publish,notice,routes,projectBy,requireVersion,photos,validation,assertFree,seriesContext,persist,active,catalog,adapters,conflict,
    drawReference});
  const {runReview,askOnce,suggestEffects,effectProposal}=createAiQuestions({store,projectBy,assertFree,active,publish,notice,catalog,adapters,routeOf,read,routes,conflict});
  return {directorEdit,directorReferences,directorProp,directorOutput,directorStory,resolveDirectorStyle,directorBrief:projectBy,designSteps,outdoors,photos,free,routes,confirmScenePlans,approveScene,runReview,askOnce,reviewRoute,routeOf,jobOf,responseHistory,responseDetail,responseRetention,suggestEffects,effectProposal,stats,read,plan,catalog,verifyOpenRouterKey,signIn,finishSignIn,saveRoutes,initialize,saveConfig,setArtwork,saveDraft:savedDraftWithSpeechCheck,timingRepair,speechRebalance,restoreReceipts,productionRepair,scopedProductionRepair,generate,approve,approveScript,unlockScript,confirmScenePlan,unlock,restore,recover,retry,recoverRejected,previewRejected,
    clearLimit(provider){if(!providers.includes(provider))throw error(400,'Unknown provider.');run('DELETE FROM creative_limits WHERE provider=?',provider);publish();},
    mark(id){for(const table of ['creative_notices','timing_notices'])if(id)run('UPDATE '+table+' SET seen=1 WHERE id=?',id);else run('UPDATE '+table+' SET seen=1');},
    cancel(job){const s=active.get(job);if(!s)return false;s.controller.abort();return true;},
    /** The request that is out now is finished and saved; a job of many scenes starts no further one. */
    finishEarly(job){const s=active.get(job);if(s)s.enough=true;return !!s;},
    async close(){adapters['Claude Code']?.close?.();const jobs=[...active.values()];for(const s of jobs)s.controller.abort();await Promise.allSettled(jobs.map(s=>s.promise));},
  };
}

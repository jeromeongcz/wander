import {worldById} from '../worlds/library.mjs';
import {placesIn,homeSpot,spotFor} from '../../shared/worlds/spots.mjs';
import {smartObjects} from '../../shared/worlds/smart-objects.mjs';
import {anchorsAt} from '../../shared/worlds/anchors.mjs';
import {furnitureIn} from '../../shared/worlds/furniture.mjs';
import {navigationTargets} from '../../shared/worlds/navigation.mjs';
import {worldReferences} from '../../shared/worlds/provided.mjs';
import {planProblems,viewerImproved,screenplayRewriteProblems} from '../../shared/story-plan.mjs';
import {drawFromPhoto} from './reference-photos.mjs';
import {settingOf} from '../../shared/stick/designs.mjs';
import {softened,compileStickDesigns,designTargets,stickDesignPrompt,stickDesignSchema,viewShape} from './stick-design.mjs';
import {baseFor,canPick,changePrompt,changeSchema,compileChange,compilePick,pickPrompt,pickSchema} from './saved-homes.mjs';
import {placeStep} from '../../shared/stick/picks.mjs';
import {withStyle,withoutStyle} from './style-directive.mjs';
import {followSelection} from './follow-selection.mjs';
import {migrateVisualConfig} from '../../shared/image-generation-v2.ts';
import {writeStoryPlan,readerPrompt,readerSchema,parse as parsePlan} from './story-plan.mjs';
import {plannedShotRefinement,narrativeSchema,scenePlanningSchema,narrativePrompt,scenePlanningPrompt,legacyScenePlanningPrompt,compileNarrative,compileScene,stagedStatus,retainStaging,missingNarrativeContext,missingNarrativeSchema,missingNarrativePrompt,compileMissingNarrative,cutawayContext,cutawayPrompt,cutawaySchema,compileCutaways} from './staged.mjs';
import {validateBeforeNormalization} from './validation-rules.mjs';
import {scopedRepair,mergeRepairQueue} from './scoped-repair.mjs';
import {generateLongSequencePlan} from './continuation.mjs';
import {wantsSequences} from '../../shared/sequences.ts';
import {randomUUID} from 'node:crypto';
import {guardVisual,targetedRefinement} from './production.mjs';
import {CreativeError} from './providers.mjs';
import {buildPrompt,buildSourcePrompt,decodePlan,validateSuggestedSources,sourcesSchema,planSchema,sequencePlanSchema,sceneSchema,validatePlan,validateScene} from './schema.mjs';
import {scriptProject,projectContext,error,repairPromptLimit,parse,stringify,hash,now,exactRoute,routeFor} from './common.mjs';

/** Asks the AI for a plan, a scene or a drawing, one drawing at a time. */
export function createGeneration({store,savedDesigns,designing,read,publish,notice,routes,projectBy,requireVersion,photos,validation,assertFree,seriesContext,persist,active,catalog,adapters,conflict,
  drawReference}){
  const {get,run,tx}=store;
  /** The question, the form of its answer and what the answer changes, for one design request. */
  function designWork(draft,design,look){
    const targets=designTargets(draft).models.filter(t=>design.ids.includes(t.id)),options={instruction:design.instruction,...look};
    if(design.pick){const library=savedDesigns();return {prompt:pickPrompt(draft,targets,library,options),schema:pickSchema(targets,library),compile:(raw,now,notes)=>compilePick(raw,now,targets,library,notes)};}
    const base=design.from?baseFor(draft.stickDesigns,design.ids[0],savedDesigns(),design.from==='own',look.format):null;
    if(base){const how={...options,adjust:design.from==='own'};return {prompt:changePrompt(draft,targets[0],base,how),schema:changeSchema(design.ids,base,viewShape.properties.items.items),compile:(raw,now,notes)=>compileChange(raw,now,targets[0],base,notes,how)};}
    return {prompt:stickDesignPrompt(draft,{...design,...look}),schema:stickDesignSchema(design.ids,false,design.view),compile:(raw,now,notes)=>compileStickDesigns(raw,now,design.ids,notes,{...design,style:look.style})};
  }
  async function nextDesign(id,job,stopped){
    const entry=designing.get(id),designs=stopped?null:read(id)?.draft?.stickDesigns;
    // A saved design that fitted as it is needs no drawing, and neither does the same room at another hour. A view is only added to a place that was drawn.
    const settled=w=>w.after?placeStep(designs,w.ids[0])!=='view':w.placed&&(pick=>!!pick&&(!!pick.same||!!pick.saved&&!pick.change))(designs?.picks?.[w.ids[0]]);
    let next=stopped?null:entry?.waiting.shift();
    while(next&&settled(next))next=entry.waiting.shift();
    if(!next){designing.delete(id);publish();return;}
    entry.running=next.ids;
    try{await generate(id,{version:read(id).version,stage:'stick-design',designIds:next.ids,instruction:next.instruction,fresh:next.fresh,photo:next.photo,view:next.view,placed:next.placed,each:true,queuedRun:true});}
    catch(e){designing.delete(id);notice(job,'Reference design stopped',e.message);publish();}
  }
  function retry(job,body){
    if(body.confirm!==true)throw error(400,'Confirm the retry before sending to the AI provider.');
    const row=get(`SELECT j.state,j.project_id,j.route,i.spec,i.fingerprint FROM creative_jobs j JOIN creative_job_inputs i ON i.job_id=j.id WHERE j.id=?`,job);
    if(!row||!['failed','cancelled','interrupted','limit'].includes(row.state))throw error(409,'This creative job cannot be retried.');
    const spec=parse(row.spec);
    // Other references are often drawn after the one that failed, so it is drawn into the plan as it is now. It still goes to the same AI.
    if(spec.stage==='stick-design'){
      if(stringify(routeFor(routes(),'identity'))!==row.route)throw error(409,'The AI route changed. Start a new request from Creative Studio.');
      const {ids,instruction,fresh,photo,view,placed}=spec.design;
      return generate(row.project_id,{version:read(row.project_id).version,stage:spec.stage,designIds:ids,instruction,fresh,photo,view,placed,each:true,force:true});
    }
    return generate(row.project_id,{...spec,force:true},row.fingerprint);
  }
  async function generate(id,body,expectedFingerprint=null,repairShotIds=null,priorRepairRejections=[],repairSequenceIds=null,repairQueueBase=null){
    const p=projectBy(id),c=read(id);requireVersion(body,c);
    // CR-003: planning scenes that have no plan yet does not unlock the approved creative plan. Only unplanned scenes qualify.
    const requestedScenes=Array.isArray(body.sceneIds)?body.sceneIds:(typeof body.sceneId==='string'?[body.sceneId]:[]);
    const openSceneRequest=(body.stage??null)==='scene-shots'&&!!c.staging?.scriptApproved&&requestedScenes.length>0&&requestedScenes.every(sid=>!c.staging.scenes.find(s=>s.id===sid)?.planned);
    // Phase 2 (D2): one scene, named by sceneId and not by a batch, may be regenerated on an approved plan. An approved scene needs
    // explicit confirmation. Its approval lapses only if the saved replacement differs.
    const singleSceneRegeneration=(body.stage??null)==='scene-shots'&&body.sceneIds===undefined&&typeof body.sceneId==='string'&&!!c.staging?.scriptApproved&&!!c.staging.scenes.find(s=>s.id===body.sceneId);
    if(c.approved&&singleSceneRegeneration&&stagedStatus(c.draft,p,c.config).scenes.find(s=>s.id===body.sceneId)?.approved&&body.confirmRegenerate!==true)
      throw error(409,'Confirm regenerating this approved scene. Nothing changes until a valid replacement is saved, and its approval stays only if the new plan is identical.');
    if(c.approved&&body.stage!=='stick-design'&&!openSceneRequest&&!singleSceneRegeneration)throw error(409,'Unlock the approved plan before making a new draft.');
    if(c.config.mode==='Manual'&&body.reuseSaved!==true)throw error(409,'Manual mode does not call an AI provider. Edit or import a draft locally.');
    const sourcesMode=body.sources===true;
    const stage=body.stage??null;
    if(c.staging?.scriptApproved&&!stage&&(body.target?.type==='text'||body.scene!=null))throw error(409,'Unlock the approved script before refining its narrative.');
    if(stage!==null&&!['script','script-missing','script-cutaways','scene-shots','stick-design'].includes(stage))throw error(400,'Unknown staged creative operation.');
    if(stage&&(sourcesMode||body.target||body.scene!=null||repairShotIds!==null))throw error(400,'Choose one creative operation.');
    if(stage==='script-missing'&&!missingNarrativeContext(c.draft,c.config))throw error(409,'Save a partial script with valid missing duration and scene capacity first.');
    const cutawayCount=stage==='script-cutaways'?body.cutaways:null;
    if(stage==='script-cutaways'){
      if(c.staging?.scriptApproved)throw error(409,'Unlock the approved script before adding cutaways.');
      if(!cutawayContext(c.draft,cutawayCount))throw error(409,'Save a script with at least two scenes first, and ask for 1 to 6 cutaways.');
    }
    const batchIds=stage==='scene-shots'&&body.sceneIds!==undefined?body.sceneIds:null;
    const batchMode=body.sceneBatch??'missing';
    if(body.sceneBatch!==undefined&&(batchIds===null||!['all','missing'].includes(batchMode)))throw error(400,'Choose all scenes or missing scenes for a scene batch.');
    if(batchIds!==null){
      const eligible=c.staging?.scenes.filter(s=>batchMode==='all'||!s.planned).map(s=>s.id)??[];
      if(!Array.isArray(batchIds)||batchIds.length<1||batchIds.length>24||new Set(batchIds).size!==batchIds.length||batchIds.some(id=>typeof id!=='string'||!eligible.includes(id)))throw error(400,'Choose distinct eligible scenes from the approved script, up to its 24-scene limit.');
      if(batchMode==='all'&&(batchIds.length!==eligible.length||batchIds.some((id,i)=>id!==eligible[i])))throw error(400,'Generate all scenes in their approved script order.');
    }
    let design=null;
    if(stage==='stick-design'){
      const targets=designTargets(c.draft),known=[...targets.characters,...targets.models,...targets.effects].map(t=>t.id);
      const world=c.config.town==='built-in-isidro'&&c.draft?.projectTown?c.draft.projectTown:c.config.town&&worldById(store,c.config.town);
      const provided=worldReferences(c.draft,c.config,world),fixed=new Set([...Object.keys(provided.environments),...Object.keys(provided.objects)]);
      const ids=body.designIds??[...targets.characters,...targets.models].map(t=>t.id).filter(id=>!fixed.has(id)&&![...(c.draft?.stickDesigns?.characters??[]),...(c.draft?.stickDesigns?.models??[])].some(d=>d.id===id));
      if(!Array.isArray(ids)||!ids.length||ids.length>24||ids.some(id=>!known.includes(id)||fixed.has(id)))throw error(400,'Choose up to 24 saved references that are not supplied by the 3D world.');
      design={ids,instruction:typeof body.instruction==='string'?body.instruction.trim().slice(0,500):'',...(body.fresh===true?{fresh:true}:{})};
      if(body.view===true){
        const place=c.draft?.stickDesigns?.models?.find(m=>m.id===ids[0]);
        if(ids.length!==1||!ids[0].startsWith('place-')||!place)throw error(400,'Design this environment first, then add its reference view.');
        if(place.views?.length>3)throw error(400,'A place can have four reference views. Remove one first.');
        design.view=true;
      }
      if(body.photo!==undefined){
        if(ids.length!==1||!targets.models.some(t=>t.id===ids[0]))throw error(400,'A photo is for one object or environment at a time.');
        photos.find(id,ids[0],String(body.photo));design.photo=String(body.photo);
        if(routeFor(routes(),'identity')?.provider==='OpenRouter Free')throw error(400,'OpenRouter Free cannot look at pictures yet. Choose Codex or Claude Code for References, or draw without a photo.');
      }
      const entry=designing.get(id),single=ids.map(one=>({ids:[one],instruction:design.instruction,...(design.fresh?{fresh:true}:{}),...(design.view?{view:true}:{}),...(design.photo?{photo:design.photo}:{})}));
      const own=c.draft.stickDesigns,library=design.photo||design.view?[]:savedDesigns(),adjust=!!design.instruction&&!design.fresh,isPlace=one=>one.startsWith('place-');
      if(body.placed===true&&!adjust)design.placed=true;
      // Places and things are first looked for among the saved designs, all of them in one question.
      const toPick=design.photo||design.view||design.placed||adjust?[]:ids.filter(one=>targets.models.some(t=>t.id===one)&&canPick(library,[one])&&(design.fresh||!own?.picks?.[one]||own.models?.some(m=>m.id===one)));
      if(entry&&body.queuedRun!==true){
        const asked=[...entry.running,...entry.waiting.flatMap(w=>w.ids)];
        entry.waiting.push(...single.filter(w=>!asked.includes(w.ids[0])));publish();
        return {cached:false,queued:true};
      }
      const steps=single.map(w=>design.photo||design.view||adjust||!targets.models.some(t=>t.id===w.ids[0])?w:{...w,placed:true});
      if(toPick.length){design.ids=toPick;design.pick=true;if(body.each===true)design.rest=steps;}
      else{
        if(body.each===true&&ids.length>1){design.ids=[ids[0]];design.rest=steps.slice(1);}
        const [one]=design.ids;
        if(design.ids.length===1&&isPlace(one)&&!design.photo&&!design.view){
          if(adjust)design.from=own?.models?.find(m=>m.id===one)?.views?.length?'own':undefined;
          else{
            design.placed=true;
            if(baseFor(own,one,library))design.from='saved';
            // A place that is drawn new is then drawn from a corner too, like the saved ones.
            else if(body.each===true)design.rest=[{ids:[one],instruction:'',view:true,after:true},...(design.rest??[])];
          }
        }
      }
    }
    const stageScene=stage==='scene-shots'?c.draft?.scenes.find(s=>s.production?.id===(batchIds?.[0]??body.sceneId)):null;
    if(stage==='scene-shots'&&(!c.staging?.scriptApproved||!stageScene))throw error(409,'Approve the current script and select a scene before planning shots.');
    const visual=migrateVisualConfig(c.config,(c.previousApproved?.artDirection??(c.draft?.artDirection?.approved?c.draft.artDirection:null))?.fields);

    const requireSequences=wantsSequences(c.config.details?.fields);
    if(sourcesMode&&c.config.details&&c.config.details.research!=='automatic')throw error(400,'Choose automatic source suggestions in the production brief.');
    if(sourcesMode&&(body.target||body.scene!=null))throw error(400,'Choose one creative operation.');
    const repair=repairShotIds!==null?scopedRepair(c.draft,repairShotIds,priorRepairRejections,c.config,repairSequenceIds):null;
    const target=repair??(body.target?(plannedShotRefinement(body.target,c.draft??{scenes:[]},p,c.config,id)??targetedRefinement(body.target,c.draft??{scenes:[],characters:[],environments:[],props:[]},c.config)):null);
    const scene=sourcesMode||target?null:body.scene??null;
    if(scene!==null&&(!Number.isSafeInteger(scene)||scene<0||!c.draft?.scenes[scene]))throw error(400,'Choose a scene to refine.');
    if(scene!==null)validatePlan(c.draft,c.config,p.kind,false,validation(id));
    // An empty change means "AI decides what to improve"; a typed change means "AI follows my instruction".
    const change=scene!==null&&typeof body.change==='string'?body.change.trim().slice(0,500):null;
    const referToExisting=body.includeExisting===true||(expectedFingerprint===null&&body.force===true);
    const process=stage==='script'||stage==='script-missing'||stage==='script-cutaways'?'plan':stage==='stick-design'?'identity':stage==='scene-shots'?'scene-shots':target?.process??(sourcesMode?'research':scene===null?'plan':'scene');
    const route=routeFor(routes(),process);
    if(!route)throw error(400,'Choose and save a default AI route or a process override first.');
    assertFree(id);
    const continuity=seriesContext(p);
    const world=(c.config.town==='built-in-isidro'&&c.draft?.projectTown)||(c.config.town&&worldById(store,c.config.town));
    const home=c.draft?.households?.find(h=>h.name===stageScene?.home?.family);
    const furniture=stage==='scene-shots'&&world&&home?.houseId?furnitureIn(world).filter(f=>f.houseId===home.houseId).map(f=>{
      const spot=placesIn(world).find(s=>s.houseId===f.houseId&&s.room===f.room);
      return {id:f.id,label:f.label,destinations:spot?anchorsAt(world,spot).filter(a=>a.furnitureId===f.id).map(a=>a.id):[]};
    }):[];
    const places=world?placesIn(world):[],sceneSpot=stageScene&&places.find(p=>p.key===(c.config.townSpots?.[stageScene?.production?.id]??homeSpot(stageScene,c.draft?.households,places)??spotFor(stageScene?.environment,places)));
    const promptConfig=world?{...c.config,availableTownPlaces:places.map(p=>p.label),
      ...(stage==='scene-shots'?{availableSmartObjects:smartObjects(world,sceneSpot).map(({id,label,actions})=>({id,label,actions})),availableFurniture:furniture,availableTownTargets:navigationTargets(world,places).filter(t=>{
        if(t.kind==='smart')return false;
        if(t.kind==='place')return true;
        const house=world.items.find(i=>i.id&&t.id.startsWith(i.id+'/'));
        const home=c.draft?.households?.find(h=>h.name===stageScene?.home?.family);
        const words=JSON.stringify([stageScene?.title,stageScene?.beat,stageScene?.environment,stageScene?.narration,stageScene?.dialogue]).toLowerCase();
        return house&&(house.id===home?.houseId||[house.address,house.label].some(n=>n&&words.includes(n.toLowerCase())));
      }).map(({id,label,kind})=>({id,label,kind}))}:{})}:c.config;
    const work=design&&designWork(c.draft,design,{style:visual.renderingStyle,format:p.format,language:c.config.language});
    const prompt=work?work.prompt:stage==='script'?narrativePrompt(scriptProject(p,body.leaveOutShotNotes),promptConfig,continuity,referToExisting?c.draft:null):stage==='script-missing'?missingNarrativePrompt(c.draft,p,c.config):stage==='script-cutaways'?cutawayPrompt(c.draft,p,c.config,cutawayCount):stage==='scene-shots'?scenePlanningPrompt(c.draft,stageScene,p,promptConfig):target?(process==='script'?target.prompt:withStyle(target.prompt,c.config,c.draft?.artDirection?.approved?c.draft.artDirection.fields:undefined)):(sourcesMode?buildSourcePrompt(p,c.config):buildPrompt(p,{...c.config,renderingStyle:visual.renderingStyle},scene===null?null:c.draft,scene,change,continuity,scene===null&&referToExisting?c.draft:null));
    // The reason the answer before this one was refused, so the AI does not make the same mistake. Not part of the saved request: a retry still matches it.
    const last=['script','script-missing','script-cutaways'].includes(stage)?get(`SELECT j.state,j.detail,i.spec,r.job AS rejected FROM creative_jobs j JOIN creative_job_inputs i ON i.job_id=j.id
      LEFT JOIN creative_rejected r ON r.job=j.id WHERE j.project_id=? AND j.process='plan' ORDER BY j.created DESC,j.rowid DESC LIMIT 1`,id):null,lastSpec=parse(last?.spec);
    const refused=last?.state==='failed'&&last.rejected&&lastSpec?.stage===stage&&lastSpec.version===c.version?'Your previous answer could not be used: '+last.detail+' Write it again so that this does not happen. ':'';
    // A repair batch carries the full scope of every shot it names, so it gets its own, larger limit. So does a request that carries a saved story: half of 28 KB is already the app's own rules. Other prompts keep 28 KB.
    // A change to a full shop shows the AI the whole drawing.
    if(Buffer.byteLength(prompt)>(repair||stage&&stage!=='script'?repairPromptLimit:28_000))throw error(400,repair?'These shots are too large to check together ('+Math.ceil(Buffer.byteLength(prompt)/1000)+' KB; the limit is '+Math.round(repairPromptLimit/1000)+' KB). Choose fewer shots for one repair request.':'Shorten the creative brief and source evidence before generation.');
    const continued=!stage&&requireSequences&&process==='plan'&&!target&&!sourcesMode&&scene===null&&(c.config.duration>90||c.config.sceneCount>8);
    const careful=stage==='script'&&c.config.storyPlan===true;
    const key=hash([careful?'creative-story-plan-v1':stage?'creative-staged-v4:'+stage:continued?'creative-production-v3-batches':'creative-production-v2',id,route,prompt]);
    // Answers saved before the style directive existed are still reusable, with no new AI request.
    const unstyledKey=stage&&!careful?hash(['creative-staged-v4:'+stage,id,route,withoutStyle(prompt)]):null;
    const legacyKey=stageScene&&!c.config.motionPlanning&&(expectedFingerprint||body.reuseSaved===true)
      ?hash(['creative-staged-v4:scene-shots',id,route,legacyScenePlanningPrompt(c.draft,stageScene,p,c.config)])
      :null;
    if(expectedFingerprint&&expectedFingerprint!==key&&expectedFingerprint!==legacyKey&&expectedFingerprint!==unstyledKey)
      throw error(409,'The brief, provider route or target changed. Start a new request from Creative Studio.');
    // Plain notes about what was fixed automatically in an AI answer; shown to the user with the result.
    const repairNotes=[];
    const compileStage=(raw,baseline,selected,project=p)=>work?work.compile(raw,baseline.draft,repairNotes):stage==='script'?compileNarrative(raw,baseline.draft,project,baseline.config,id):stage==='script-missing'?compileMissingNarrative(raw,baseline.draft,project,baseline.config,id):stage==='script-cutaways'?compileCutaways(raw,baseline.draft,project,baseline.config,id,cutawayCount):compileScene(raw,baseline.draft,selected,project,baseline.config,id,repairNotes);
    if(body.reuseSaved===true){
      if(!stage||batchIds&&batchIds.length>1)throw error(400,'Choose a single staged response to reuse.');
      const saved=get('SELECT result FROM creative_stage_cache WHERE key=? AND project_id=? AND stage=?',key,id,stage)
        ??(legacyKey?get('SELECT result FROM creative_stage_cache WHERE key=? AND project_id=? AND stage=?',legacyKey,id,stage):null)
        ??get('SELECT result FROM creative_stage_cache WHERE key=? AND project_id=? AND stage=?',unstyledKey,id,stage);
      if(!saved)throw error(404,'No compatible saved response was found. No AI request was sent.');
      const cachedScript=careful?parse(saved.result):null;
      const draft=compileStage(careful?cachedScript.script:saved.result,c,stageScene);
      if(careful)draft.stagedPlanning.storyPlan=cachedScript.storyPlan;
      tx(()=>persist(id,{...c,draft,version:c.version+1}));publish();return {cached:true,...(repairNotes.length?{repairs:[...repairNotes]}:{})};
    }
    const cached=get('SELECT result FROM creative_cache WHERE key=?',key);
    if(!stage&&!repair&&!sourcesMode&&cached&&body.force!==true){
      const raw=parse(cached.result);
      if(!target&&scene===null)validateBeforeNormalization(raw,c.config);
      const draft=retainStaging(c.draft,target?guardVisual(c.draft,target.apply(raw,repairNotes),true):scene===null?guardVisual(c.draft,validatePlan(raw,c.config,p.kind,true,validation(id,{requireSequences})),true):validateScene(raw,c.draft,scene,c.config,p.kind));
      tx(()=>persist(id,{...c,draft,version:c.version+1}));publish();return {cached:true};
    }
    const locked=get('SELECT provider FROM creative_limits WHERE provider=?',route.provider);
    if(locked&&body.confirmLimit!==true)throw error(429,'Provider is paused after a usage limit. Explicitly confirm a new attempt in Settings.');
    const job=randomUUID(),controller=new AbortController();
    tx(()=>{
      if(locked)run('DELETE FROM creative_limits WHERE provider=?',route.provider);
      run('INSERT INTO creative_jobs VALUES (?,?,?,?,?,?,?,?,?,?,?)',job,id,process,scene,'running','Checking provider',
        stringify(route),null,now(),now(),null);
      if(repair)run(`INSERT INTO creative_repair_attempts (project_id,version,job_id,proposal) VALUES (?,?,?,?)
        ON CONFLICT(project_id,version) DO UPDATE SET job_id=excluded.job_id,proposal=excluded.proposal`,id,c.version,job,repairQueueBase?stringify(repairQueueBase):null);
      else run('INSERT INTO creative_job_inputs VALUES (?,?,?)',job,stringify({version:c.version,context:hash(projectContext(p,continuity)),includeExisting:referToExisting,...(stage==='script'&&body.leaveOutShotNotes===true?{leaveOutShotNotes:true}:{}),...(cutawayCount?{cutaways:cutawayCount}:{}),...(stage?{stage,...(design?{design}:{}),...(stageScene?{sceneId:stageScene.production.id,sceneHash:hash(stageScene.production)}:{})}:target?{target:target.payload}:sourcesMode?{sources:true}:scene!==null?{scene,change}:{})}),key);
    });
    if(design){designing.set(id,{running:design.ids,waiting:[...(design.rest??[]),...(designing.get(id)?.waiting??[])]});delete design.rest;}
    const state={controller,promise:null};
    active.set(job,state);publish();
    state.promise=(async()=>{
      let resultMeta=null,received=null,receiptOrdinal=0;
      let activeSceneTitle=stageScene?.title;
      const update=(stage)=>{run('UPDATE creative_jobs SET stage=?,updated=? WHERE id=?',stage,now(),job);publish();};
      try{
        const models=await catalog(route.provider);exactRoute(models,route);
        if(design?.photo&&models.find(m=>m.id===route.model)?.textOnly)throw error(400,'This model cannot look at pictures. Choose another model for References, or draw without a photo.');
        controller.signal.throwIfAborted();
        if(design?.photo)update('Getting the photo');
        const photo=design?.photo?await photos.file(id,design.photo,'large',controller.signal):null;
        update('Waiting for '+route.provider);
        const request=async(input,schema,images,side=false)=>{
          // Full-plan scene counts can be constrained before inference; continuation batches have their own count.
          const fullPlan=schema===planSchema||schema===sequencePlanSchema;
          const responseSchema=!continued&&(fullPlan||schema===narrativeSchema)
            ?{...schema,properties:{...schema.properties,scenes:{...schema.properties.scenes,
              ...(c.config.sceneCount>0?{minItems:c.config.sceneCount}:{}),maxItems:c.config.sceneCount||(c.config.autoLength?24:Math.min(24,c.config.duration))}}}:schema;
          // A staged request already has bounded schema arrays and prompt size. Apply
          // an explicit output cap only to the provider that supports it.
          const outputBudget=stage&&route.provider==='OpenRouter Free'?(stage==='scene-shots'?12000:8000):null;
          controller.signal.throwIfAborted();
          if(typeof body.beforeProviderRequest==='function')body.beforeProviderRequest();
          const answer=await adapters[route.provider].generate(route,followSelection(input,c.config),responseSchema,outputBudget,controller.signal,...(images?[images]:[]));
          // Commit before returning to any parser/compiler, cancellation check,
          // or validation. Every constituent batch response has its own receipt.
          const savedInput=get('SELECT spec,fingerprint FROM creative_job_inputs WHERE job_id=?',job);
          const raw=typeof answer.result==='string'?answer.result:stringify(answer.result);
          if(typeof raw!=='string')throw error(400,'The provider did not return a recoverable result.');
          const metadata={actualModel:answer.actualModel??null,actualReasoning:answer.actualReasoning??null,usage:answer.usage??null};
          tx(()=>{
            run('INSERT INTO creative_response_receipts VALUES (?,?,?,?,?,?,?,?,?,?,?)',randomUUID(),job,id,++receiptOrdinal,savedInput?.spec??null,savedInput?.fingerprint??null,hash(input),hash(responseSchema),raw,stringify(metadata),now());
            resultMeta=receiptOrdinal===1?metadata:{
              actualModel:resultMeta.actualModel===metadata.actualModel?metadata.actualModel:null,
              actualReasoning:resultMeta.actualReasoning===metadata.actualReasoning?metadata.actualReasoning:null,
              usage:Object.fromEntries(['input','output','reasoning'].map(k=>[k,Number.isFinite(resultMeta.usage?.[k])&&Number.isFinite(metadata.usage?.[k])?resultMeta.usage[k]+metadata.usage[k]:null])),
            };
            run('UPDATE creative_jobs SET result_meta=?,updated=? WHERE id=?',stringify(resultMeta),now(),job);
            // The most recent independent stage response is recoverable if the
            // app stops before validation. Multi-request legacy continuation
            // retains its raw receipts but cannot import a constituent batch
            // as a whole plan.
            if(!side&&(stage||!continued&&!target&&!sourcesMode&&scene===null)&&raw.length<=600_000)run('INSERT OR REPLACE INTO creative_rejected VALUES (?,?,?)',job,raw,now());
          });
          return answer;
        };
        // One deliberate batch can plan all eligible scenes in the script. Each
        // completed scene is atomically persisted before the next request.
        // A failed scene retains its exact input revision for no-token recovery.
        if(batchIds&&batchIds.length>1){
          let expected=c.version,saved=0,inARow=0,unattempted=0;
          const failures=[];
          for(const [index,sceneId] of batchIds.entries()){
            controller.signal.throwIfAborted();received=null;
            if(state.enough&&index)break;
            const current=read(id),project=projectBy(id);
            if(current.version!==expected||current.approved||!current.staging?.scriptApproved||hash(projectContext(project,seriesContext(project)))!==hash(projectContext(p,continuity)))throw conflict();
            const selected=current.draft.scenes.find(s=>s.production?.id===sceneId);
            if(!selected)throw conflict();
            activeSceneTitle=selected.title;
            const input=scenePlanningPrompt(current.draft,selected,project,{...current.config,availableTownPlaces:promptConfig.availableTownPlaces});
            if(Buffer.byteLength(input)>repairPromptLimit)throw error(400,'Selected scene context is too long. Shorten its production brief.');
            const fingerprint=hash(['creative-staged-v4:scene-shots',id,route,input]);
            run('UPDATE creative_job_inputs SET spec=?,fingerprint=? WHERE job_id=?',stringify({version:current.version,context:hash(projectContext(project,seriesContext(project))),stage:'scene-shots',sceneId,sceneHash:hash(selected.production)}),fingerprint,job);
            update('Planning scene '+(index+1)+' of '+batchIds.length+' · '+selected.title);
            const answer=await request(input,scenePlanningSchema(current.draft,selected,current.config,project.format));
            controller.signal.throwIfAborted();
            received=answer.result;
            let proposed;const noted=repairNotes.length;
            try{proposed=compileStage(received,current,selected,project);}
            catch(e){
              if(!(e instanceof CreativeError)||e.code!=='validation')throw e;
              // This scene gets its own failed job, holding its paid answer for review, and the next scene still runs.
              repairNotes.length=noted;
              const message=e.message.startsWith(selected.title)?e.message:selected.title+': '+e.message;
              failures.push(message);
              const sceneJob=randomUUID(),text=typeof received==='string'?received:stringify(received);
              tx(()=>{
                run('INSERT INTO creative_jobs VALUES (?,?,?,?,?,?,?,?,?,?,?)',sceneJob,id,process,null,'failed','Draft not saved',stringify(route),stringify({actualModel:answer.actualModel??null,actualReasoning:answer.actualReasoning??null,usage:answer.usage??null}),now(),now(),message);
                run('INSERT INTO creative_job_inputs SELECT ?,spec,fingerprint FROM creative_job_inputs WHERE job_id=?',sceneJob,job);
                if(text.length<=600_000)run('INSERT OR REPLACE INTO creative_rejected VALUES (?,?,?)',sceneJob,text,now());
                run('DELETE FROM creative_rejected WHERE job=?',job);
                // Its response receipt goes with it, so history cleanup treats it as a failed answer.
                run('UPDATE creative_response_receipts SET job_id=? WHERE job_id=? AND ordinal=?',sceneJob,job,receiptOrdinal);
                notice(sceneJob,'Scene not saved',message);
              });
              received=null;publish();
              if(++inARow<2)continue;
              unattempted=batchIds.length-index-1;break;
            }
            const latest=read(id),after=projectBy(id);
            if(latest.version!==expected||latest.approved||hash(projectContext(after,seriesContext(after)))!==hash(projectContext(project,continuity)))throw conflict();
            tx(()=>{persist(id,{...current,draft:proposed,version:expected+1});run('INSERT OR REPLACE INTO creative_stage_cache VALUES (?,?,?,?,?)',fingerprint,id,stage,typeof received==='string'?received:stringify(received),now());run('UPDATE creative_jobs SET result_meta=?,updated=? WHERE id=?',stringify(resultMeta),now(),job);run('DELETE FROM creative_rejected WHERE job=?',job);});
            expected++;saved++;inARow=0;received=null;publish();
          }
          const adjusted=repairNotes.length?'Adjusted automatically: '+repairNotes.join(' '):'';
          const problems=failures.length?[...failures,...(unattempted?[`Stopped after two scenes in a row could not be saved; ${unattempted} scene${unattempted===1?' was':'s were'} not attempted.`]:[]),'Each scene that was not saved has its own job, where you can review the saved AI result without a new request.'].join(' '):'';
          const detail=[problems,adjusted].filter(Boolean).join(' ')||null;
          tx(()=>{
            // Retrying this job would repeat whichever scene ran last; each failed scene carries its own retry instead.
            if(!saved)run('DELETE FROM creative_job_inputs WHERE job_id=?',job);
            run('UPDATE creative_jobs SET state=?,stage=?,result_meta=?,detail=?,updated=? WHERE id=?',saved?'completed':'failed',!saved?'Draft not saved':failures.length?`${saved} of ${batchIds.length} scenes saved`:'Scene batch saved',stringify(resultMeta),detail,now(),job);
            notice(job,!saved?'Creative job failed':failures.length?`${saved} of ${batchIds.length} scenes saved`:'Scene planning batch saved',failures.length?detail:saved+(saved===1?' scene':' scenes')+' saved independently. Review them before approval.'+(adjusted?' '+adjusted:''));
          });
          return;
        }
        // Careful story writing: the plan comes first, and the script is written from it.
        const storyPlan=careful?await writeStoryPlan(async(input,schema)=>(await request(input,schema,undefined,true)).result,{premise:p.premise,kind:p.kind,title:p.title_custom?p.title:'',language:c.config.language,genre:c.config.genre,seconds:c.config.autoLength?undefined:c.config.duration,scenes:c.config.sceneCount||undefined,brief:c.config.details?.fields},update):null;
        controller.signal.throwIfAborted();
        if(careful){
          if(storyPlan.problems.length)throw error(422,'The story outline still needs work: '+storyPlan.problems.join(' '));
          update('Writing the script');
        }
        const result=continued?await generateLongSequencePlan({generate:request,prompt,config:c.config,signal:controller.signal,progress:update}):
          photo?await drawFromPhoto({photo,prompt,update,signal:controller.signal,notes:repairNotes,ask:(text,images)=>request(text,stickDesignSchema(design.ids,true,design.view),images),
            compile:raw=>compileStickDesigns(raw,read(id).draft,design.ids,[],{...design,style:visual.renderingStyle,traced:true}),
            checkPrompt:made=>stickDesignPrompt(read(id).draft,{...design,style:visual.renderingStyle,format:p.format,language:c.config.language,check:made}),
            draw:(draft,signal)=>{if(!drawReference)throw error(422,'No browser to draw with.');return drawReference({id:design.ids[0],designs:{...draft.stickDesigns,models:design.view?draft.stickDesigns.models:softened(draft.stickDesigns.models)},style:visual.renderingStyle,format:p.format,setting:{...settingOf(draft,design.ids[0]),...(design.view?{environment:'room',matchView:{view:draft.stickDesigns.models.find(m=>m.id===design.ids[0]).views.at(-1).id}}:{})}},signal);},
            failed:e=>{if(e.code==='limit')run('INSERT OR REPLACE INTO creative_limits VALUES (?,?)',route.provider,now());}}):
          await request(refused+(careful?narrativePrompt(scriptProject(p,body.leaveOutShotNotes),promptConfig,continuity,referToExisting?c.draft:null,storyPlan):prompt),work?work.schema:stage==='script'?narrativeSchema:stage==='script-missing'?missingNarrativeSchema:stage==='script-cutaways'?cutawaySchema:stage==='scene-shots'?scenePlanningSchema(c.draft,stageScene,c.config,p.format):target?.schema??(sourcesMode?sourcesSchema:scene===null?(requireSequences?sequencePlanSchema:planSchema):sceneSchema));
        controller.signal.throwIfAborted();
        received=result.result;
        update('Validating result');
        if(sourcesMode){
          const merged=validateSuggestedSources(result.result,c.config);
          const latest=read(id),current=projectBy(id);
          if(latest.version!==c.version||current.premise!==p.premise||latest.approved)
            throw error(409,'Project changed while the provider was working. Your sources were preserved.');
          tx(()=>{
            persist(id,{...c,config:{...c.config,sources:merged},version:c.version+1});
            run("UPDATE creative_jobs SET state='completed',stage='Sources suggested',result_meta=?,updated=? WHERE id=?",stringify(resultMeta),now(),job);
            notice(job,'Source suggestions ready','Open each suggested source, check it, then tick “I checked this source” in Script Writing.');
          });
          return;
        }
        let parsed=result.result;
        if(typeof parsed==='string'&&target){
          if(parsed.length>100_000)throw error(400,'The refinement is too large.');
          try{parsed=parse(parsed);}catch{throw error(400,'The provider did not return a structured refinement.');}
        }
        if(repair){
          const candidate=repair.apply(parsed);
          let proposed=c.draft;
          if(candidate.changes.length){
            try{
              proposed=validatePlan(candidate.draft,c.config,p.kind,false,validation(id,{workInProgress:true}));
            }catch(e){
              if(!(e instanceof CreativeError))throw e;
              candidate.skipped.push(...candidate.changes.map(change=>({sequenceId:change.sequenceId,title:change.title,reason:e.message})));
              candidate.changes=[];
              candidate.results=candidate.results.map(r=>r.usable?{...r,usable:false,reason:e.message}:r);
            }
          }
          const stage=candidate.changes.length?'Repair proposal ready':candidate.results.length?'Repair results saved':'No repair suggested';
          const detail=candidate.changes.length?`${candidate.changes.length} usable. ${candidate.results.filter(r=>!r.usable).length} not usable. No draft changes applied.`:
            candidate.results.length?'Results were saved for review, but none passed validation. No draft changes applied.':'The provider returned no repair suggestions. No draft changes applied.';
          const latest=read(id),current=projectBy(id);
          const ctx=project=>hash([project.premise,project.format,project.kind]);
          if(latest.version!==c.version||latest.approved||ctx(current)!==ctx(p))throw conflict();
          tx(()=>{
            // A queued shot adds its changes to the queue's list; a single request replaces the list as before.
            const priorList=parse(get('SELECT proposal FROM creative_repair_attempts WHERE job_id=?',job)?.proposal);
            const finished={draft:proposed,changes:candidate.changes,skipped:candidate.skipped,results:candidate.results,context:ctx(p)};
            run('UPDATE creative_repair_attempts SET proposal=? WHERE job_id=?',stringify(priorList?.queue===true?mergeRepairQueue(priorList,finished):finished),job);
            run("UPDATE creative_jobs SET state='completed',stage=?,detail=?,result_meta=?,updated=? WHERE id=?",stage,detail,stringify(resultMeta),now(),job);
            notice(job,stage,detail);
          });
          return;
        }
        const rawPlan=!stage&&scene===null&&!target?decodePlan(parsed):null;
        if(rawPlan)validateBeforeNormalization(rawPlan,c.config);
        const partial=!!rawPlan&&rawPlan.schemaVersion===undefined;
        const recoveredPlanGaps=!!rawPlan&&Array.isArray(rawPlan.scenes)&&rawPlan.scenes.some(s=>
          !Number.isSafeInteger(s?.seconds)||s.seconds<1||!Array.isArray(s?.production?.shots)||s.production.shots.length===0);
        // A design is merged into the plan as it is now, so anything saved while it was drawn is kept.
        const base=stage==='stick-design'?read(id):c;
        let draft=stage?compileStage(parsed,base,stageScene):retainStaging(c.draft,target?guardVisual(c.draft,target.apply(parsed,repairNotes),true):scene===null?guardVisual(c.draft,validatePlan(rawPlan,c.config,p.kind,true,validation(id,{ai:true,baseline:c.draft,requireV2:requireSequences||!partial,requireSequences})),true):
          validateScene(result.result,c.draft,scene,c.config,p.kind));
        if(careful){
          const problems=planProblems(storyPlan,draft.scenes.length);
          if(problems.length)throw error(422,'The script no longer fits its outline: '+problems.join(' '));
          draft.stagedPlanning.storyPlan=storyPlan;
          delete draft.stagedPlanning.storyPlanStale;
          const reader=[];
          for(let count=1;count<=draft.scenes.length;count++){
            update('Reading scene '+count+' of '+draft.scenes.length);
            try{
              const {result}=await request(readerPrompt(draft,count),readerSchema,undefined,true);
              const impression=parsePlan(result).scenes?.find(s=>s.scene===count);
              if(impression)reader.push(impression);
            }catch(e){
              if(controller.signal.aborted||e.code==='request-budget')throw e;
              if(e.code==='limit')run('INSERT OR REPLACE INTO creative_limits VALUES (?,?)',route.provider,now());
              repairNotes.push('The viewer’s reading stopped after '+reader.length+' scenes: '+e.message);
              break;
            }
          }
          storyPlan.reader=reader;
          // One bounded rewrite before the draft is saved. Keep the first script if the
          // second fails validation, exceeds the provider budget, or reads no better.
          const drift=reader.filter(r=>r.bored?.trim()||r.concern?.trim());
          if(reader.length===draft.scenes.length&&drift.length){
            update('Improving screenplay pacing');
            try{
              const feedback=drift.slice(0,4).map(r=>({scene:r.scene,reason:[r.bored?.trim(),r.concern?.trim()].filter(Boolean).join(' ')}));
              const rewritePrompt=narrativePrompt(scriptProject(p,body.leaveOutShotNotes),promptConfig,continuity,referToExisting?c.draft:null,storyPlan)+
                ' Rewrite the screenplay to address this first-viewer pacing feedback. Preserve the story outline, cast, clue order, reveals and intended silences. Return the same narrative schema. Feedback: '+JSON.stringify(feedback);
              if(Buffer.byteLength(rewritePrompt)>28_000)throw error(400,'The screenplay and feedback are too long for a safe rewrite request.');
              const revised=await request(rewritePrompt,narrativeSchema,undefined,true);
              const candidate=compileStage(revised.result,base,stageScene);
              const rewriteIssues=screenplayRewriteProblems(draft,candidate,storyPlan,feedback.map(f=>f.scene));
              if(rewriteIssues.length)throw error(422,'The rewrite changed protected story content: '+rewriteIssues.slice(0,3).join(' '));
              const outlineIssues=planProblems(storyPlan,candidate.scenes.length);
              if(outlineIssues.length)throw error(422,'The revised screenplay no longer fits its outline: '+outlineIssues.join(' '));
              const second=[];
              for(let count=1;count<=candidate.scenes.length;count++){
                update('Checking revised scene '+count+' of '+candidate.scenes.length);
                const checked=await request(readerPrompt(candidate,count),readerSchema,undefined,true);
                const impression=parsePlan(checked.result).scenes?.find(s=>s.scene===count);
                if(!impression)break;
                second.push(impression);
              }
              if(viewerImproved(reader,second,candidate.scenes.length)){
                parsed=revised.result;
                draft=candidate;
                storyPlan.reader=second;
                draft.stagedPlanning.storyPlan=storyPlan;
                repairNotes.push('A first-viewer pacing concern was improved in one checked rewrite.');
              }else repairNotes.push('The first screenplay was kept because the checked rewrite did not improve the first-viewer concern.');
            }catch(e){
              if(controller.signal.aborted)throw e;
              if(e.code==='limit')run('INSERT OR REPLACE INTO creative_limits VALUES (?,?)',route.provider,now());
              repairNotes.push('The first screenplay was kept because the pacing rewrite could not be checked: '+e.message);
            }
          }
        }
        const latest=read(id),current=projectBy(id);
        // Scene planning for unplanned scenes may land while the creative plan stays approved (CR-003).
        const openSceneWrite=stage==='scene-shots'&&(singleSceneRegeneration||(batchIds??[stageScene?.production?.id]).every(sid=>!c.staging?.scenes.find(s=>s.id===sid)?.planned));
        if(latest.version!==base.version||current.premise!==p.premise||current.title!==p.title||current.kind!==p.kind||current.format!==p.format||(latest.approved&&!openSceneWrite&&stage!=='stick-design')||seriesContext(current)!==continuity)
          throw error(409,'Project changed while the provider was working. The current plan was preserved.');
        tx(()=>{
          persist(id,{...base,draft,version:base.version+1});
          run('DELETE FROM creative_rejected WHERE job=?',job);
          if(stage)run('INSERT OR REPLACE INTO creative_stage_cache VALUES (?,?,?,?,?)',key,id,stage,careful?stringify({script:parsed,storyPlan}):typeof parsed==='string'?parsed:stringify(parsed),now());
          else run('INSERT OR REPLACE INTO creative_cache VALUES (?,?,?)',key,stringify(target?parsed:scene===null?draft:draft.scenes[scene]),now());
          run("UPDATE creative_jobs SET state='completed',stage='Draft saved',result_meta=?,detail=?,updated=? WHERE id=?",stringify(resultMeta),repairNotes.length?'Adjusted automatically: '+repairNotes.join(' '):null,now(),job);
          notice(job,'Creative draft ready',stage==='script'||stage==='script-missing'||stage==='script-cutaways'?'Script saved. Review and approve it before planning scenes and shots.':stage==='stick-design'?design.pick?'Looked through your saved designs. What does not fit as it is gets drawn next.':'References designed. Review and approve each one.':stage==='scene-shots'?'Selected scene shot plan saved. Other scenes and the approved script are preserved.':partial?'Recovered a valid legacy script and storyboard. Review and complete the missing V2 production guidance before approval.':recoveredPlanGaps?'Recovered incomplete scene timing or missing shot details from the scene direction. Review affected shots before approval.':'Review the new draft in Creative Studio before approving.');
        });
      }catch(e){
        const status=controller.signal.aborted?'cancelled':e.code==='limit'?'limit':'failed';
        const message=status==='cancelled'?'Creative job cancelled. The saved plan was kept.':e instanceof CreativeError?e.message:'The provider attempt failed. No fallback or automatic retry was used.';
        const detail=status==='failed'&&activeSceneTitle&&!message.startsWith(activeSceneTitle)
          ?activeSceneTitle+': '+message
          :message;
        tx(()=>{
          if(status==='limit')run('INSERT OR REPLACE INTO creative_limits VALUES (?,?)',route.provider,now());
          // A paid answer that could not be used is kept on this computer, so the cause can be fixed without paying again.
          if(received!==null&&status==='failed'){
            const text=typeof received==='string'?received:stringify(received);
            if(text.length<=600_000){run('INSERT OR REPLACE INTO creative_rejected VALUES (?,?,?)',job,text,now());}
          }
          run('UPDATE creative_jobs SET state=?,stage=?,detail=?,result_meta=?,updated=? WHERE id=?',status,
            status==='limit'?'Usage limit reached':status==='cancelled'?'Cancelled':'Draft not saved',detail,resultMeta?stringify(resultMeta):null,now(),job);
          notice(job,status==='limit'?'Provider limit reached':status==='cancelled'?'Creative job cancelled':'Creative job failed',detail);
        });
      }finally{
        active.delete(job);publish();
        // Cancelling or hitting a usage limit stops the queue; one unusable answer does not.
        // The notice cannot be saved when the project was deleted meanwhile; nobody is left to read it then.
        if(stage==='stick-design')nextDesign(id,job,controller.signal.aborted||/* Without an answer about the saved designs nothing is drawn in their place. */design.pick&&get('SELECT state FROM creative_jobs WHERE id=?',job)?.state!=='completed'||!!get('SELECT 1 FROM creative_limits WHERE provider=?',route.provider)).catch(()=>{});
      }
    })();
    return {id:job,cached:false};
  }
  return {retry,generate};
}

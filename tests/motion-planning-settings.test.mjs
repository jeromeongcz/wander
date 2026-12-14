import test from 'node:test';
import assert from 'node:assert/strict';
import {motionPlanningDefaults,motionPlanningOptions,motionPlanningDirective,advancedMotionPreferences} from '../app/shared/motion-planning.ts';
import {settingsInput,configDefault,buildPrompt} from '../app/server/creative/schema.mjs';
import {compileNarrative,approveNarrative,compileScene,scriptFingerprint,sceneBasis,stagedStatus,scenePlanningPrompt,narrativePrompt} from '../app/server/creative/staged.mjs';
import {targetedRefinement} from '../app/server/creative/production.mjs';
import {scopedRepair} from '../app/server/creative/scoped-repair.mjs';
import {app,until,job} from './helpers/app-fixtures.mjs';

const project={title:'Office',kind:'Original short story',format:'16:9',premise:'A worker walks to the elevator'};
const config={...configDefault,duration:6,sceneCount:1,renderingStyle:'Illustrated',details:{research:'disabled',fields:{'Production plan format':'Sequences','Motion complexity':'Keep the old text verbatim','Asset generation budget':'12'}}};
function planned(){
 const scene={title:'After work',seconds:6,beat:'Mateo approaches the elevator',narration:'',dialogue:[],characters:['Mateo'],environment:'Tower',sourceIds:[]};
 const raw={title:'Office',logline:'A worker leaves.',storyArc:'He reaches the elevator.',script:[],characters:[{name:'Mateo',description:'An office worker',appearance:{age:'30',hair:'Black hair',clothing:'White shirt',physicalDescription:'Tall adult'}}],environments:[{name:'Tower',description:'An office tower'}],props:[],artDirection:{fields:{}},scenes:[scene]};
 let draft=approveNarrative(compileNarrative(raw,null,project,config,'motion-settings'),project,config,'motion-settings');
 const character=draft.characters[0].identity.id,environment=draft.environments[0].identity.id;
 draft=compileScene({objective:scene.beat,emotion:'Calm',style:[],shots:[{title:'Walk',seconds:6,fields:[],characterIds:[character],objectIds:[],camera:'Static',narrationWords:0,dialogueLines:0,states:[{at:0,description:'Mateo prepares to step',change:'new-composition',preserve:'Same office',visibleSubjectIds:[character,environment],focus:'Mateo',framing:'Full shot',visibleText:''},{at:5,description:'Mateo arrives at elevator',change:'structural',preserve:'Same office',visibleSubjectIds:[character,environment],focus:'Mateo',framing:'Full shot',visibleText:''}],movements:[]}]},draft,draft.scenes[0],project,config,'motion-settings');
 return draft;
}

test('server preserves absent legacy settings and round-trips every structured choice without overwriting advanced text',()=>{
 assert.equal(Object.hasOwn(settingsInput(config),'motionPlanning'),false);
 for(const [key,options] of Object.entries(motionPlanningOptions))for(const option of options){
  const input={...config,motionPlanning:{...motionPlanningDefaults,[key]:option.value}};
  const saved=settingsInput(input);
  assert.deepEqual(saved.motionPlanning,input.motionPlanning);
  assert.deepEqual(saved.details,config.details);
  assert.deepEqual(settingsInput(saved),saved);
 }
});
test('invalid versions, extra fields, missing fields and invalid types cannot enter saved configuration',()=>{
 for(const value of [null,[],false,{}, {...motionPlanningDefaults,version:2},{...motionPlanningDefaults,detail:'ultra'},{...motionPlanningDefaults,facialPriority:1},{...motionPlanningDefaults,hiddenBudget:5},Object.fromEntries(Object.entries(motionPlanningDefaults).filter(([k])=>k!=='stateMode'))]){
  assert.throws(()=>settingsInput({...config,motionPlanning:value}),/Invalid Motion & Animation settings/);
 }
});
test('selected motion preferences affect planning prompts, not script/scene receipts or existing authored content',()=>{
 const draft=planned(),before=structuredClone(draft),next={...config,motionPlanning:motionPlanningDefaults},scene=draft.scenes[0];
 assert.equal(scriptFingerprint(draft,project,next),scriptFingerprint(draft,project,config));
 assert.equal(sceneBasis(draft,scene,project,next),sceneBasis(draft,scene,project,config));
 assert.deepEqual(stagedStatus(draft,project,next),stagedStatus(draft,project,config));
 assert.equal(narrativePrompt(project,next,null,null),narrativePrompt(project,config,null,null));
 assert.notEqual(scenePlanningPrompt(draft,scene,project,next),scenePlanningPrompt(draft,scene,project,config));
 assert.match(scenePlanningPrompt(draft,scene,project,next),/"stateMode":"adaptive"/);
 assert.deepEqual(draft,before);
});
test('full-plan, scene refinement, shot refinement and scoped repair share guidance; identity/text scopes do not',()=>{
 const draft=planned(),scene=draft.scenes[0],shot=scene.production.shots[0],next={...config,motionPlanning:{...motionPlanningDefaults,detail:'detailed'}},before=structuredClone(draft);
 const full=buildPrompt(project,next,null,null,null,null),refineScene=buildPrompt(project,next,draft,0,'Clarify the gesture',null);
 const refineShot=targetedRefinement({type:'shot',sceneId:scene.production.id,shotId:shot.id,instruction:'Clarify the gesture'},draft,next).prompt;
 // Unresolved interval: the existing transition is outside the required movement.
 shot.motionIntents=[{id:'walk',subjectId:shot.characterIds[0],type:'walk',visible:'Mateo walks',start:0,end:4,importance:'required',actionIds:[],sequenceIds:[shot.sequences.find(s=>s.fullFrame).id]}];
 const repairInput=structuredClone(draft);
 const repair=scopedRepair(draft,[shot.id],[],next).prompt;
 for(const prompt of [full,refineScene,refineShot,repair]){
  assert.match(prompt,/"detail":"detailed"/);assert.match(prompt,/Keep the old text verbatim/);assert.match(prompt,/take precedence/);
 }
 assert.equal(motionPlanningDirective(config),'');
 assert.deepEqual(advancedMotionPreferences(next),{'Motion complexity':'Keep the old text verbatim'});
 // Identity refinement keeps its previous request exactly.
 const request={type:'identity',kind:'character',id:draft.characters[0].identity.id,instruction:'Clarify appearance'};
 assert.equal(targetedRefinement(request,draft,next).prompt,targetedRefinement(request,draft,config).prompt);
 const textDraft=structuredClone(draft);textDraft.scenes[0].narration='He leaves.';
 const text={type:'text',sceneId:scene.production.id,start:0,end:2,instruction:'Improve'};
 assert.equal(targetedRefinement(text,textDraft,next).prompt,targetedRefinement(text,textDraft,config).prompt);
 const legacy=structuredClone(draft),legacySequence=legacy.scenes[0].production.shots[0].sequences.find(s=>s.fullFrame);
 legacySequence.actionSchemaVersion=1;legacySequence.actions=[{id:'legacy-gesture',subjectId:shot.characterIds[0],name:'Gesture',category:'character',start:0,end:3}];
 const actionPrompt=targetedRefinement({type:'action',sceneId:scene.production.id,shotId:shot.id,sequenceId:legacySequence.id,actionId:'legacy-gesture',instruction:'Clarify gesture'},legacy,next).prompt;
 assert.match(actionPrompt,/"detail":"detailed"/);
 assert.deepEqual(draft,repairInput);
 assert.deepEqual(shot.sequences,before.scenes[0].production.shots[0].sequences);
});
test('versioned settings survive restart, reach generation/regeneration, and preserve approved scene receipts',async t=>{
 const requests=[],route={provider:'Codex',model:'fixture',reasoning:'default'};
 const adapter={catalog:async()=>[{id:'fixture',label:'Offline fixture',reasoning:['default']}],generate:async(_route,prompt,schema)=>{
  requests.push(prompt);
  if(schema.properties.scenes){
   return {result:{title:'Office',logline:'A worker leaves.',storyArc:'He reaches the elevator.',script:[],characters:[{name:'Mateo',description:'Office worker',fields:[{key:'Age',value:'30 years old'},{key:'Hair',value:'Black hair'},{key:'Clothing',value:'White shirt'},{key:'Physical appearance',value:'Tall adult'}]}],environments:[{name:'Tower',description:'Office tower'}],props:[],artDirection:{fields:[]},scenes:[{title:'After work',seconds:6,beat:'Mateo approaches the elevator',narration:'',dialogue:[],characters:['Mateo'],environment:'Tower',sourceIds:[]}]}};
  }
  const brief=JSON.parse(prompt.slice(prompt.lastIndexOf('\n')+1)),character=brief.characters[0].id;
  return {result:{objective:brief.scene.beat,emotion:'Calm',style:[],shots:[{title:'Approach',seconds:6,fields:[],characterIds:[character],objectIds:[],camera:'Static',narrationWords:0,dialogueLines:0,states:[{at:0,description:'Mateo prepares to step',change:'new-composition',preserve:'Same office',visibleSubjectIds:[character],focus:'Mateo',framing:'Full shot',visibleText:''},{at:5,description:'Mateo arrives at elevator',change:'structural',preserve:'Same office',visibleSubjectIds:[character],focus:'Mateo',framing:'Full shot',visibleText:''}],movements:[{subjectId:character,type:'walk',visible:'Mateo walks to elevator',start:0,end:6,importance:'required'}]}]}};
 }};
 const f=await app(t,{creativeAdapters:{Codex:adapter}}),created=await f.post('/projects',{...project,config});assert.equal(created.status,201);
 const base='/projects/'+created.body.id+'/creative',read=async()=>(await f.state()).creative[created.body.id];
 assert.equal((await f.post('/ai/routes',{default:route,overrides:{}})).status,200);
 const generate=async extra=>{
  const response=await f.post(base+'/generate',{version:(await read()).version,...extra});assert.equal(response.status,202,JSON.stringify(response.body));
  await until(async()=>['completed','failed'].includes((await job(f,response.body.id))?.state),'offline planning did not finish',10000);
  assert.equal((await job(f,response.body.id)).state,'completed',JSON.stringify(await job(f,response.body.id)));
 };
 await generate({stage:'script'});
 assert.equal((await f.post(base+'/approve-script',{version:(await read()).version,confirmSources:true})).status,200);
 const sceneId=(await read()).staging.scenes[0].id;
 await generate({stage:'scene-shots',sceneId});
 const approved=await f.post(base+'/approve-scene',{version:(await read()).version,sceneId});assert.equal(approved.status,200,JSON.stringify(approved.body));
 const current=await read(),before=structuredClone(current.draft),next={...current.config,motionPlanning:motionPlanningDefaults};
 assert.equal((await f.post(base+'/config',{version:current.version,config:next})).status,200);
 assert.equal((await f.post(base+'/config',{version:current.version,config:{...next,motionPlanning:{...motionPlanningDefaults,detail:'limited'}}})).status,409);
 await f.stop();await f.restart();const restored=await read();
 assert.deepEqual(restored.config.motionPlanning,motionPlanningDefaults);assert.deepEqual(restored.draft,before);
 assert.deepEqual(restored.staging,current.staging);assert.equal(restored.staging.scenes[0].approved,true);
 const stateBefore=await f.state(),snapshot=await f.get('/projects/'+created.body.id+'/sequences/planning-budget');
 assert.equal(snapshot.status,200,JSON.stringify(snapshot.body));assert.equal(snapshot.body.assets.length,2);
 assert.equal(snapshot.body.summary.missing,2);assert.equal(snapshot.body.summary.measured,false);
 assert.equal((await f.get('/projects/'+created.body.id+'/sequences')).status,409,'ordinary production remains approval-gated');
 const blocked=await f.post('/projects/'+created.body.id+'/sequences/production-assets',{confirm:true});assert.equal(blocked.status,409);
 assert.deepEqual(await f.state(),stateBefore,'budget inspection and blocked execution do not mutate project data or jobs');

 assert.equal(restored.config.details.fields['Motion complexity'],'Keep the old text verbatim');
 // A new scene request uses the selected settings; it does not reuse an old incompatible request.
 await generate({stage:'scene-shots',sceneId,force:true});
 assert.match(requests.at(-1),/"stateMode":"adaptive"/);
 assert.equal(requests.slice(0,2).some(p=>p.includes('Motion & Animation planning preferences:')),false);
 const now=await read(),disabled={...now.config};delete disabled.motionPlanning;
 assert.equal((await f.post(base+'/config',{version:now.version,config:disabled})).status,200);
 assert.equal(Object.hasOwn((await read()).config,'motionPlanning'),false);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import {compileScene,scenePlanningPrompt,scenePlanningSchema,plannedShotRefinement,scriptFingerprint} from '../app/server/creative/staged.mjs';
import {scopedRepair} from '../app/server/creative/scoped-repair.mjs';
import {motionPlanningDefaults} from '../app/shared/motion-planning.ts';
import {shotMotionPlanning,motionSceneGuidance} from '../app/shared/motion-scene-planning.ts';
import {planAssets} from '../app/server/sequence/assets.mjs';
import {validatePlan} from '../app/server/creative/schema.mjs';
import {app,until,job} from './helpers/app-fixtures.mjs';

import {p,config,raw,fixture,response,compile} from './fixtures/adaptive-motion-scene.mjs';

test('selected settings supply shared policy guidance and compact optional semantics without changing legacy contracts',()=>{
 const draft=fixture(),scene=draft.scenes[0],schema=scenePlanningSchema(draft,scene,config).properties.shots.items.properties;
 assert.ok(schema.planningReview);assert.ok(schema.movements.items.properties.planning);assert.ok(schema.states.items.properties.subjectStates.items.properties.faceVisible);
 const legacy={...config};delete legacy.motionPlanning;
 assert.equal(scenePlanningSchema(draft,scene,legacy).properties.shots.items.properties.planningReview,undefined);
 assert.equal(motionSceneGuidance(legacy),'');
 const prompt=scenePlanningPrompt(draft,scene,p,config);assert.match(prompt,/"type":"walk"/);assert.match(prompt,/"range":\{"min":6,"max":8\}/);assert.match(prompt,/"Asset generation budget":"12"/);assert.match(prompt,/never silently/);
 for(const mode of ['ai','manual']){
  const cfg={...config,motionPlanning:{...motionPlanningDefaults,stateMode:mode}},guide=motionSceneGuidance(cfg);
  assert.match(guide,/"examples":\[\]/);assert.match(guide,mode==='manual'?/Do not automatically expand/:/AI decides state coverage freely/);
 }
});
test('an eight-state walking plan preserves speech, timing, subject phases and the stationary listener',()=>{
 const draft=fixture(),before=structuredClone(draft),next=compile(draft,true),first=next.scenes[0].production.shots[0],seq=first.sequences.find(s=>s.fullFrame);
 assert.equal(first.seconds,6);assert.equal(seq.poses.length,8);assert.equal(seq.stateDirections[0].subjectStates[0].phase,'initial');assert.equal(seq.stateDirections.at(-1).subjectStates[0].phase,'final');
 assert.equal(seq.stateDirections[4].subjectStates[1].changes,false);assert.equal(seq.stateDirections[4].subjectStates[1].faceVisible,false);
 assert.equal(first.motionIntents[0].planning.continuous,true);assert.equal(next.scenes[0].narration,raw.scenes[0].narration);assert.deepEqual(next.scenes[0].dialogue,raw.scenes[0].dialogue);
 assert.equal(scriptFingerprint(next,p,config),scriptFingerprint(draft,p,config));assert.deepEqual(draft,before);
 const report=shotMotionPlanning(first,config);assert.equal(report.movements[0].plannedStates,8);assert.equal(report.movements[0].technicalCoverage,'covered');assert.deepEqual(report.movements[0].recommendation.desiredRange,{min:8,max:10});
 assert.equal(report.movements[0].recommendation.artisticVerification,'unverified');
 const restored=validatePlan(next,config,p.kind,false,{production:true,namespace:'adaptive-scene',requireSequences:true});assert.deepEqual(restored.scenes[0].production.shots[0].motionIntents[0].planning,first.motionIntents[0].planning);
});
test('state expansion preserves unchanged IDs and compatible artwork fingerprints; planning-only notes are not visual changes',()=>{
 const base=compile(fixture()),first=base.scenes[0].production.shots[0],old=first.sequences.find(s=>s.fullFrame),next=compile(base,true),current=next.scenes[0].production.shots[0].sequences.find(s=>s.fullFrame);
 assert.equal(current.visualStateIds[0],old.visualStateIds[0]);assert.equal(current.visualStateIds.at(-1),old.visualStateIds.at(-1));
 const prior=planAssets(base,{config,format:p.format}).assets,expanded=planAssets(next,{config,format:p.format}).assets;
 for(const a of prior)assert.ok(expanded.some(b=>b.fingerprint===a.fingerprint),'unchanged state remains compatible: '+a.change);
 const noted=structuredClone(base);noted.scenes[0].production.shots[0].planningReview='Review movement coverage before generation.';
 assert.deepEqual(planAssets(noted,{config,format:p.format}).assets.map(a=>a.fingerprint),prior.map(a=>a.fingerprint));
});
test('one-shot refinement reuses the compiler without touching another shot, speech or required movement',()=>{
 const draft=compile(fixture()),scene=draft.scenes[0],first=scene.production.shots[0],before=structuredClone(draft),target=plannedShotRefinement({type:'shot',sceneId:scene.production.id,shotId:first.id,instruction:'Improve the walking progression'},draft,p,config,'adaptive-scene');
 assert.ok(target.schema.properties.states);assert.match(target.prompt,/Action-aware planning/);
 const input=response(draft,true).shots[0],next=target.apply(input);
 assert.equal(next.scenes[0].production.shots[0].sequences.find(s=>s.fullFrame).poses.length,8);assert.deepEqual(next.scenes[0].production.shots[1],scene.production.shots[1]);
 assert.deepEqual(next.scenes[0].production.shots[0].sequences.filter(s=>!s.fullFrame),first.sequences.filter(s=>!s.fullFrame));assert.equal(next.scenes[0].production.shots[0].fields.Narration,first.fields.Narration);assert.equal(next.scenes[0].narration,scene.narration);assert.deepEqual(draft,before);
 const paraphrased=structuredClone(input);paraphrased.movements[0].visible='A reworded summary';const notes=[];const corrected=target.apply(paraphrased,notes);assert.equal(corrected.scenes[0].production.shots[0].motionIntents[0].visible,first.motionIntents[0].visible);assert.match(notes.join(' '),/retained the authored/);assert.equal(paraphrased.movements[0].visible,'A reworded summary');
 assert.throws(()=>target.apply({...input,seconds:7}),/exact duration/);assert.throws(()=>target.apply({...input,narrationWords:0}),/speech allocation/);assert.throws(()=>target.apply({...input,movements:[]}),/required movement/);
});
test('insufficient states and alternatives remain reviewable without weakening timing checks or approving a story change',()=>{
 const draft=fixture(),r=response(draft);r.shots[0].planningReview='Review a cutaway if the current image budget cannot cover the visible strides.';
 const next=compileScene(r,draft,draft.scenes[0],p,config,'adaptive-scene'),q=next.scenes[0].production.shots[0],report=shotMotionPlanning(q,config);
 assert.equal(report.movements[0].plannedStates,2);assert.ok(report.movements[0].recommendation.desiredRange.min>2);assert.match(report.planningReview,/cutaway/);assert.equal(q.motionIntents[0].importance,'required');
 const bad=response(draft,true);bad.shots[0].states.at(-1).at=6;const notes=[];const fixed=compileScene(bad,draft,draft.scenes[0],p,config,'adaptive-scene',notes);
 assert.ok(Number(fixed.scenes[0].production.shots[0].sequences.find(s=>s.fullFrame).poses.at(-1).split('s:')[0])<6);assert.match(notes.join(' '),/spread evenly/);
 const invalid=response(draft);invalid.shots[0].states[0].subjectStates[0].faceVisible='yes';assert.throws(()=>compileScene(invalid,draft,draft.scenes[0],p,config,'adaptive-scene'),/Face visibility/);
});
test('scoped motion repair receives selected policy context and retains subject phase metadata',()=>{
 const draft=compile(fixture()),q=draft.scenes[0].production.shots[0],seq=q.sequences.find(s=>s.fullFrame);q.motionIntents[0].end=4;
 const request=scopedRepair(draft,[q.id],[],config);assert.match(request.prompt,/Action-aware planning/);
 const actor=q.characterIds[0],result=request.apply({replacements:[{sequenceId:seq.id,method:'frames',effect:'',actions:[],states:[{at:2,description:'Mateo transfers weight onto his forward foot',visibleSubjectIds:[actor],preserve:'Same office and unaffected colleague',subjectStates:[{identityId:actor,phase:'weight-transfer',pose:'Weight on forward leg',faceVisible:true}]}]}]});
 assert.equal(result.changes.length,1,JSON.stringify(result.skipped));
 const changed=result.draft.scenes[0].production.shots[0].sequences.find(s=>s.fullFrame);assert.equal(changed.stateDirections[1].subjectStates[0].phase,'weight-transfer');assert.equal(seq.poses.length,2);
});


test('actual engine generation, regeneration and targeted shot dispatch use the policy with no extra provider or artwork requests',async t=>{
 const requests=[],adapter={catalog:async()=>[{id:'fixture',label:'Offline fixture',reasoning:['default']}],generate:async(route,prompt,schema)=>{
  requests.push({prompt,schema});
  if(schema.properties.scenes)return {result:raw};
  const draft=(await f.state()).creative[id].draft;
  return {result:schema.properties.shots?response(draft,true):response(draft,true).shots[0]};
 }};
 const f=await app(t,{creativeAdapters:{Codex:adapter}}),made=await f.post('/projects',{...p,config}),id=made.body.id,base='/projects/'+id+'/creative';
 const read=async()=>(await f.state()).creative[id];
 assert.equal((await f.post('/ai/routes',{default:{provider:'Codex',model:'fixture',reasoning:'default'},overrides:{}})).status,200);
 const generate=async extra=>{const r=await f.post(base+'/generate',{version:(await read()).version,...extra});assert.equal(r.status,202,JSON.stringify(r.body));await until(async()=>['completed','failed'].includes((await job(f,r.body.id))?.state),'planning did not finish',10000);assert.equal((await job(f,r.body.id)).state,'completed',JSON.stringify(await job(f,r.body.id)));};
 await generate({stage:'script'});assert.equal((await f.post(base+'/approve-script',{version:(await read()).version,confirmSources:true})).status,200);
 const sceneId=(await read()).staging.scenes[0].id;
 await generate({stage:'scene-shots',sceneId});
 const before=await read(),first=before.draft.scenes[0].production.shots[0];
 await generate({target:{type:'shot',sceneId,shotId:first.id,instruction:'Make the stride progression clearer'}});
 await generate({stage:'scene-shots',sceneId,force:true});
 assert.equal(requests.length,4);assert.equal(requests[0].prompt.includes('Action-aware planning'),false);
 for(const request of requests.slice(1))assert.match(request.prompt,/Action-aware planning/);
 assert.ok(requests[1].schema.properties.shots.items.properties.movements.items.properties.planning);assert.ok(requests[2].schema.properties.states,'shot refinement uses the compact state schema');
 const after=await read();assert.equal(after.draft.scenes[0].narration,before.draft.scenes[0].narration);assert.deepEqual(after.draft.scenes[0].dialogue,before.draft.scenes[0].dialogue);assert.equal(after.staging.scriptApproved,true);
 const beforeEstimate=await f.state(),q=after.draft.scenes[0].production.shots[0],estimate=await f.get('/projects/'+id+'/sequences/planning-budget?shotId='+q.id);
 assert.equal(estimate.status,200);assert.equal(estimate.body.assets.length,8);assert.equal(estimate.body.summary.missing,8);
 assert.deepEqual(await f.state(),beforeEstimate);assert.equal((await f.get('/projects/'+id+'/sequences/planning-budget?shotId=not-a-shot')).status,400);
 assert.equal((await f.state()).imagegen.results.length,0,'no ComfyUI artwork generation');
});

test('protected manual directions survive policy regeneration and cannot be silently removed',()=>{
 const draft=compile(fixture()),q=draft.scenes[0].production.shots[0],seq=q.sequences.find(s=>s.fullFrame);
 seq.stateDirections[0].manualOverride=true;seq.stateDirections[0].framing='Full body, low angle';
 const next=compile(draft,true),current=next.scenes[0].production.shots[0].sequences.find(s=>s.fullFrame);
 assert.equal(current.stateDirections[0].manualOverride,true);assert.equal(current.stateDirections[0].framing,'Full body, low angle');
 const changed=response(draft,true);changed.shots[0].states[0].description='Mateo starts from a different composition';
 // A regeneration that words the protected frame differently used to be refused whole. The protected frame now replaces the AI's version of it.
 const notes=[],reworded=compileScene(changed,draft,draft.scenes[0],p,config,'adaptive-scene',notes).scenes[0].production.shots[0].sequences.find(s=>s.fullFrame);
 assert.doesNotMatch(JSON.stringify(reworded),/Mateo starts from a different composition/);
 assert.deepEqual(reworded.stateDirections.filter(d=>d.manualOverride).map(d=>d.framing),['Full body, low angle']);
 assert.match(notes.join(' '),/kept the visual state you edited by hand/);
});

test('concurrency uses actual half-open interval overlap instead of counting every action in the shot',()=>{
 const q=compile(fixture()).scenes[0].production.shots[0],original=q.motionIntents[0];
 q.motionIntents=[original,...[[0,2],[2,4],[4,6]].map(([start,end],i)=>({...original,id:'reaction-'+i,type:'gesture',start,end}))];
 const report=shotMotionPlanning(q,config);assert.deepEqual(report.movements[0].recommendation.desiredRange,{min:8,max:11});
});

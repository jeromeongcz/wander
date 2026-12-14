import test from 'node:test';
import assert from 'node:assert/strict';
import {evaluatePlannedMotionCoverage,evaluateMotionAtExportRates,evaluateMotionCoverage,motionBudgetFinding} from '../app/shared/motion-coverage.ts';
import {shotMotionPlanning} from '../app/shared/motion-scene-planning.ts';
import {inspectProduction} from '../app/shared/creative-review.ts';
import {compileShots} from '../app/server/sequence/assemble.mjs';
import {planAssets} from '../app/server/sequence/assets.mjs';
import {fixture,compile,config,p} from './fixtures/adaptive-motion-scene.mjs';
import {app} from './helpers/app-fixtures.mjs';
const setup=(expanded=false)=>{const draft=compile(fixture(),expanded),q=draft.scenes[0].production.shots[0];return {draft,q,seq:q.sequences.find(s=>s.fullFrame),intent:q.motionIntents[0]};};
const report=q=>shotMotionPlanning(q,config).movements[0].coverage;
const codes=r=>r.findings.map(f=>f.code);

test('sparse walking is temporally valid but has limited physical progression, never artistic completion',()=>{
 const {q}=setup(),r=report(q);
 assert.equal(r.technical.status,'technically-valid');assert.equal(r.planned.status,'needs-additional-states');assert.equal(r.artistic.status,'needs-visual-verification');assert.equal(r.blocking,false);
 for(const code of ['insufficient-planned-states','missing-intermediate-progression','excessive-continuous-hold'])assert.ok(codes(r).includes(code));
});
test('declared complete phases and distinct subject states can establish planned coverage only',()=>{
 const {q}=setup(true),r=report(q);
 assert.equal(r.planned.status,'adequate-planned-coverage');assert.equal(r.findings.length,0);assert.equal(r.artistic.status,'needs-visual-verification');
});
test('a low advisory count alone remains limited motion, not an execution blocker',()=>{
 const {q,seq}=setup();q.motionIntents[0].type='head-turn';delete q.motionIntents[0].planning;
 seq.stateDirections.forEach(d=>d.framing='Close-up');
 const r=report(q);assert.equal(r.planned.status,'limited-motion');assert.deepEqual(codes(r),['insufficient-planned-states']);assert.equal(r.blocking,false);
});
test('unknown phase names and absent phase metadata are reviewable without a creative phase whitelist',()=>{
 const {q,seq}=setup(true);seq.stateDirections.forEach((d,i)=>d.subjectStates[0].phase='Creative beat '+i);
 const r=report(q);assert.equal(r.planned.status,'limited-motion');assert.ok(codes(r).includes('missing-movement-phases'));assert.equal(r.blocking,false);
 assert.equal(q.sequences[0].stateDirections[0].subjectStates[0].phase,'Creative beat 0');
});
test('many images and phase labels cannot disguise equivalent physical subject states',()=>{
 const {q,seq}=setup(true);for(const direction of seq.stateDirections){direction.subjectStates[0].pose='Standing still';direction.subjectStates[0].action='Standing still';direction.subjectStates[0].expression='Neutral';}
 const r=report(q);assert.equal(r.technical.status,'technically-valid');assert.ok(codes(r).includes('equivalent-subject-states'));assert.equal(r.planned.status,'needs-additional-states');assert.equal(r.artistic.status,'needs-visual-verification');
});
test('punctuation-equivalent descriptions and stationary overrides are exposed',()=>{
 const {q,seq}=setup();seq.poses=['0s: Mateo stands by the elevator.','5.7s: MATEO stands by the elevator!'];
 seq.stateDirections.forEach((d,i)=>{d.state=seq.poses[i].split('s: ')[1];d.subjectStates[0].changes=false;d.subjectStates[0].action='Standing';d.subjectStates[0].pose='Standing';});
 const r=report(q);assert.equal(r.technical.status,'technically-valid');assert.ok(codes(r).includes('equivalent-state-descriptions'));assert.ok(codes(r).includes('missing-subject-change'));
});
test('partial invisibility, face framing and unresolved concurrent actions produce actionable review findings',()=>{
 const {q,seq,intent}=setup(true);seq.stateDirections[3].visibleSubjectIds=seq.stateDirections[3].visibleSubjectIds.filter(id=>id!==intent.subjectId);
 assert.ok(codes(report(q)).includes('incorrect-subject-visibility'));
 seq.stateDirections[3].visibleSubjectIds.push(intent.subjectId);q.motionIntents[0].type='expression';delete q.motionIntents[0].planning;seq.stateDirections[0].framing='Wide shot';
 assert.ok(codes(report(q)).includes('inadequate-facial-framing'));
 q.motionIntents.push({...intent,id:'peer',subjectId:q.characterIds[1]});seq.stateDirections[2].subjectStates=seq.stateDirections[2].subjectStates.filter(s=>s.identityId!==q.characterIds[1]);
 assert.ok(codes(report(q)).includes('unresolved-simultaneous-movements'));
});
test('object interaction requires review of object-state evidence, not just moving hands',()=>{
 const {q,seq,intent}=setup(true);q.objectIds=['door'];intent.type='door-opening';intent.planning={category:'object-interaction',pattern:'door'};
 for(const d of seq.stateDirections){d.visibleSubjectIds.push('door');d.subjectStates[0].target='door';d.subjectStates.push({identityId:'door',pose:'Closed door',changes:false});}
 const r=report(q);assert.ok(codes(r).includes('missing-object-state-change'));assert.equal(r.blocking,false);
});
test('repeated full-frame cycles require continuity review and do not establish gait fidelity',()=>{
 const {q,seq}=setup();seq.loop=true;
 const r=report(q);assert.ok(codes(r).includes('repeated-motion-review'));assert.equal(r.planned.status,'needs-production-method-review');assert.equal(r.artistic.status,'needs-visual-verification');
});
test('custom creative content is allowed while concrete unsupported methods block required execution',()=>{
 const {q,seq,intent}=setup(true);intent.type='a creature becomes a storm';delete intent.planning;
 assert.equal(report(q).technical.status,'technically-valid');assert.equal(report(q).blocking,false);assert.equal(report(q).planned.status,'needs-production-method-review');
 seq.method='rig';const r=report(q);assert.equal(r.technical.code,'unsupported-method');assert.equal(r.blocking,true);
 intent.importance='optional';assert.equal(report(q).blocking,false);
});
test('invalid boundaries, stale links, unknown subjects and invisible final states remain technical errors',()=>{
 const {q,seq,intent}=setup(true);
 const validate=(m,ss=[seq])=>evaluateMotionAtExportRates(m,ss,false,{seconds:q.seconds,subjects:q.characterIds});
 assert.equal(validate({...intent,end:7}).code,'invalid-interval');assert.equal(validate({...intent,subjectId:'unknown'}).code,'unknown-subject');
 assert.equal(validate({...intent,sequenceIds:[seq.id,'stale']}).code,'stale-link');assert.equal(validate({...intent,actionIds:['stale']}).code,'stale-link');
 const changed=structuredClone(seq);changed.poses[0]='1s: Begins too late';assert.equal(validate(intent,[changed]).coverage,'unresolved');
 changed.poses[0]=seq.poses[0];changed.poses[changed.poses.length-1]='6s: End at the shot boundary';assert.equal(validate(intent,[changed]).coverage,'unresolved');
});
test('free-text alternative notes cannot bypass required movement execution checks at either output rate',()=>{
 const {draft,q,intent}=setup(true);q.planningReview='Approved off-screen alternative';intent.end=7;intent.coverage='covered';
 const plan=planAssets(draft,{config}),geometry={x:0,y:0,width:100,height:100,w:100,h:100},frames=new Map(plan.assets.map(a=>[a.fingerprint,{assetId:a.fingerprint+'.png',geometry,digest:a.fingerprint}]));
 for(const fps of [24,30])assert.throws(()=>compileShots(draft,plan,frames,{fps}),/Required movement/);
});
test('review findings group by shot and root cause, remain advisory, and do not modify historical data',()=>{
 const {draft,q,intent}=setup(),before=structuredClone(draft);
 q.motionIntents.push({...intent,id:'second-intent'});const input=structuredClone(draft);
 const report=inspectProduction({draft,config,kind:p.kind,concept:p.premise,library:[]});
 const findings=report.issues.filter(f=>f.text.startsWith('Motion coverage review:'));
 assert.ok(findings.length);assert.equal(new Set(findings.map(f=>f.id)).size,findings.length);assert.equal(findings.some(f=>f.severity==='Blocking'),false);assert.deepEqual(draft,input);
 const legacy={...config};delete legacy.motionPlanning;
 assert.equal(shotMotionPlanning(before.scenes[0].production.shots[0],legacy),null);
});
test('the canonical generation-budget decision is exposed once per scope without summing action advice',async t=>{
 const f=await app(t),cfg={...config,details:{...config.details,fields:{...config.details.fields,'Asset generation budget':'1'}}};
 const made=await f.post('/projects',{...p,config:cfg}),id=made.body.id,saved=await f.post('/projects/'+id+'/creative/draft',{version:0,draft:compile(fixture(),true)});assert.equal(saved.status,200);
 const before=await f.state(),shotId=before.creative[id].draft.scenes[0].production.shots[0].id;
 const response=await f.get('/projects/'+id+'/sequences/planning-budget?shotId='+shotId);assert.equal(response.status,200);
 assert.deepEqual(response.body.budgetCheck,{requested:8,remaining:1,exceeds:true,occupied:0,limit:1});assert.equal(response.body.motionFindings.length,1);assert.equal(response.body.motionFindings[0].code,'image-budget');assert.match(response.body.motionFindings[0].detail,/no movement phases were removed/);
 assert.deepEqual(await f.state(),before);
});

test('an outcome at movement end can be planned when it still has screen time inside the shot',()=>{
 const {q,seq,intent}=setup(true);q.seconds=8;seq.end=8;seq.poses[seq.poses.length-1]='6s: Mateo stops at the elevator';
 const r=report(q);assert.equal(intent.end,6);assert.equal(r.technical.status,'technically-valid');assert.equal(r.planned.states,8);assert.equal(r.findings.some(f=>f.code==='missing-movement-phases'),false);
});
test('misordered initial/outcome annotations are not mistaken for valid boundary phases',()=>{
 const {q,seq}=setup(true);seq.stateDirections[0].subjectStates[0].phase='final';seq.stateDirections.at(-1).subjectStates[0].phase='initial';
 assert.ok(codes(report(q)).includes('missing-movement-phases'));
});
test('reducing a saved budget below existing work does not call zero missing images a generation deficit',()=>{
 const f=motionBudgetFinding({requested:0,remaining:0,exceeds:true,occupied:8,limit:1});assert.match(f.detail,/occupies 8 slots/);assert.match(f.detail,/Retain existing artwork/);
});

test('an intentional still keeps one full-frame requirement with no invented movement diagnostics',()=>{
 const draft=compile(fixture()),q=draft.scenes[0].production.shots[1],before=structuredClone(q),r=shotMotionPlanning(q,config);
 assert.equal(r.occurrences,1);assert.equal(r.movements.length,0);assert.equal(q.sequences.find(s=>s.fullFrame).method,'static');assert.deepEqual(q,before);
});
test('registered shot scope overrides an invalid sequence subject in readiness diagnostics',()=>{
 const {q,seq,intent}=setup(true);seq.subjectId='unknown-room';intent.subjectId='unknown-room';
 const r=shotMotionPlanning(q,config,{subjects:q.characterIds}).movements[0].coverage;
 assert.equal(r.technical.code,'unknown-subject');assert.equal(r.blocking,true);
});

test('story-critical contact/change phases receive review without demanding extra images',()=>{
 const {q,seq,intent}=setup(true);intent.planning.storyCritical=true;const r=report(q);assert.ok(codes(r).includes('missing-critical-phase'));assert.equal(r.blocking,false);
 seq.stateDirections[3].subjectStates[0].phase='contact-or-critical-change';assert.equal(codes(report(q)).includes('missing-critical-phase'),false);
});
test('linked executable sequences must themselves remain inside the authored shot',()=>{
 const {q,seq,intent}=setup();
 for(const bad of [{...seq,start:-1},{...seq,end:7}]){
  const r=evaluateMotionAtExportRates(intent,[bad],false,{seconds:q.seconds,subjects:q.characterIds});assert.equal(r.code,'invalid-state-timing');
 }
});

test('verified native procedural movement over a still does not demand additional generated states',()=>{
 const {q,seq,intent}=setup();seq.method='static';seq.description='A complete office illustration';seq.poses=[];
 const action={id:'rain-action',category:'environment',subjectId:seq.subjectId,motionType:'environment-motion',productionMethod:'procedural',timing:{type:'interval',start:0,end:6}};
 const rain={...seq,id:'rain',fullFrame:false,kind:'environment',method:'procedural',description:'Rain',action:'Rain falls',actionSchemaVersion:1,actions:[action]};
 q.sequences.push(rain);q.motionIntents=[{...intent,type:'environment-motion',subjectId:seq.subjectId,actionIds:[action.id],sequenceIds:[rain.id],planning:{category:'environmental',continuous:true}}];
 const r=report(q);assert.equal(r.technical.status,'technically-valid');assert.equal(r.planned.status,'adequate-planned-coverage');assert.equal(r.planned.nativeProcedural,true);assert.equal(r.findings.some(f=>f.code==='insufficient-planned-states'),false);assert.equal(r.blocking,false);
});

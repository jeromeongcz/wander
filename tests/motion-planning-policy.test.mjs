import test from 'node:test';
import assert from 'node:assert/strict';
import {recommendMotionStates,motionPlanningCategories} from '../app/shared/motion-planning-policy.ts';
import {newSequence,fullFrameStateLimit} from '../app/shared/sequences.ts';
import {walkingFixture,planningFixture} from './fixtures/adaptive-motion-baseline.mjs';
import {evaluateMotionCoverage} from '../app/shared/motion-coverage.ts';
import {scenePlanningSchema} from '../app/server/creative/staged.mjs';
const intent=(type='walk',seconds=4)=>({type,visible:'Keep this authored action unchanged',subjectId:'actor',start:0,end:seconds,importance:'required'});
const context={shotSeconds:4};
const plan=(type,extra={},seconds=4)=>recommendMotionStates(intent(type,seconds),{...context,shotSeconds:seconds,...extra});
const codes=r=>r.reasons.map(x=>x.code);

const baselines={
 'head-turn':[[2,3],[3,4],[4,5]],expression:[[2,3],[3,4],[4,6]],gesture:[[2,3],[3,5],[4,6]],
 'door-opening':[[3,4],[4,6],[5,8]],'sit-stand':[[3,4],[4,6],[5,8]],walk:[[4,6],[6,8],[8,12]],run:[[4,6],[6,10],[8,12]],jump:[[3,5],[5,8],[6,10]],
};
for(const [type,ranges] of Object.entries(baselines))test(`${type} uses the advisory Limited/Balanced/Detailed ranges`,()=>{
 for(const [i,detail] of ['limited','balanced','detailed'].entries()){
  const r=plan(type,{detail});assert.deepEqual(r.recommendedRange,{min:ranges[i][0],max:ranges[i][1]});
  assert.equal(r.status,'recommended');assert.equal(r.advisory,true);assert.equal(r.artisticVerification,'unverified');assert.equal(r.action,intent(type).visible);
 }
});
test('an explicit complex interaction receives its advisory ranges, without a required movement whitelist',()=>{
 for(const [i,detail] of ['limited','balanced','detailed'].entries()){
  const r=plan('a creature becomes a storm',{category:'complex-physical',detail});
  assert.deepEqual(r.recommendedRange,[{min:4,max:6},{min:6,max:12},{min:8,max:16}][i]);
  assert.ok(r.phases.includes('contact-or-critical-change'));assert.ok(r.phases.includes('follow-through'));
 }
 const custom=plan('a creature becomes a storm');assert.equal(custom.category,'custom');assert.equal(custom.recommendedRange,null);assert.equal(custom.status,'needs-review');
 assert.equal(custom.action,intent().visible);
 assert.equal(plan('run',{category:'my brand-new creative category'}).category,'custom');
 assert.equal(plan('gliding',{category:'locomotion'}).phases.includes('weight-transfer'),false,'do not invent a walking gait for another form of travel');
});
test('explicit stills remain one image regardless of duration, detail, complexity or concurrent camera activity',()=>{
 for(const detail of ['limited','balanced','detailed']){
  const r=plan('held composition',{category:'intentional-still',detail,complexity:'complex',simultaneousActions:3,storyCritical:true},600);
  assert.deepEqual(r.recommendedRange,{min:1,max:1});assert.deepEqual(r.phases,['initial']);
 }
 assert.notEqual(plan('idle').category,'intentional-still','do not infer stillness from idle or an unknown action');
});
test('duration, complexity, importance and concurrency affect suggestions with explanations, not a new schedule',()=>{
 const base=plan('walk'),long=plan('walk',{},12),complex=plan('walk',{complexity:'complex',simultaneousActions:3,storyCritical:true});
 assert.ok(long.desiredRange.min>base.desiredRange.min);assert.ok(codes(long).includes('duration'));
 assert.ok(complex.desiredRange.min>base.desiredRange.min);assert.ok(codes(complex).includes('concurrency'));assert.ok(codes(complex).includes('story-importance'));
 assert.deepEqual(plan('gesture',{},20).desiredRange,plan('gesture').desiredRange,'a longer hold does not need filler poses');
 assert.ok(plan('door-opening',{continuous:true},12).desiredRange.min>plan('door-opening').desiredRange.min);
});
test('framing and visibility concerns cannot be repaired merely by adding states',()=>{
 for(const r of [plan('expression',{framing:'wide'}),plan('head-turn',{faceVisible:false}),plan('walk',{bodyVisible:false}),plan('walk',{subjectVisible:false})]){
  assert.equal(r.status,'needs-review');assert.ok(r.review.length);assert.equal(r.action,intent().visible);
 }
 assert.deepEqual(plan('expression',{framing:'wide'}).recommendedRange,plan('expression',{framing:'close',faceVisible:true}).recommendedRange);
});
test('native camera and procedural atmosphere need no extra artwork, but cannot stand in for a physical walk',()=>{
 const effect={...newSequence(4),kind:'environment',method:'procedural',description:'Rain over the complete composition'};
 assert.deepEqual(plan('camera',{category:'camera',camera:'Zoom'}).recommendedRange,{min:1,max:1});
 assert.equal(plan('camera',{category:'camera',camera:'Orbit in 3D'}).status,'needs-review');
 assert.deepEqual(plan('environment-motion',{sequence:effect}).recommendedRange,{min:1,max:1});
 assert.equal(plan('walk',{sequence:effect}).status,'needs-review');
 assert.equal(plan('walk',{sequence:{...effect,method:'interpolate'}}).status,'needs-review');
 assert.equal(plan('environment-motion',{sequence:{...effect,description:'Curtains become a monster'}}).recommendedRange.min>1,true);
});
test('speech is not a per-word full-frame schedule and unverified lip-sync is reviewable',()=>{
 const r=plan('speak',{framing:'wide'});assert.equal(r.recommendedRange,null);assert.equal(r.status,'needs-review');assert.deepEqual(r.phases,[]);
 assert.match(r.review.join(' '),/lip-sync/);assert.ok(r.alternatives.length);
});
function cycleContext(){
 const sequence={...newSequence(12),id:'cycle',fullFrame:true,kind:'background',method:'frames',loop:true,poses:['Left leg leads','Weight transfers','Right leg leads','Weight transfers back']};
 const frames=sequence.poses.map((_,i)=>({src:'pose-'+i,duration:.5,crop:{x:0,y:0,width:100,height:100},digest:'pose-'+i}));
 return {shotSeconds:12,sequence,playback:{id:sequence.id,start:0,end:12,speed:1,phase:0,loop:true,travel:0,frames},cycle:{seconds:2,stableComposition:true,stableIdentity:true,travel:'none'}};
}
test('verified stationary loop candidates distinguish unique poses from repeated playback without claiming natural gait',()=>{
 const c=cycleContext(),r=plan('walk',c,12);
 assert.equal(r.cycle.reuse,'eligible-for-review');assert.equal(r.cycle.completeCycles,6);assert.equal(r.cycle.remainingSeconds,0);
 assert.deepEqual(r.recommendedRange,{min:6,max:8});assert.equal(r.artisticVerification,'unverified');
 const partial=plan('walk',{...c,shotSeconds:11},11);assert.equal(partial.cycle.reuse,'not-suitable','compiled schedule must fit the authored shot');
 const validPartial=plan('walk',{...c,playback:{...c.playback,end:11}},11);assert.equal(validPartial.cycle.completeCycles,5);assert.equal(validPartial.cycle.remainingSeconds,1);
});
test('forward travel, wrong periods, unverified identities, invalid schedules and invisible cycle poses disallow reuse',()=>{
 const c=cycleContext();
 for(const overrides of [
  {cycle:{...c.cycle,travel:'forward'}},{cycle:{...c.cycle,travel:'unknown'}},{cycle:{...c.cycle,stableIdentity:false}},
  {cycle:{...c.cycle,stableComposition:false}},{cycle:{...c.cycle,seconds:0}},{cycle:{...c.cycle,seconds:3}},
  {playback:{...c.playback,frames:c.playback.frames.map((f,i)=>({...f,duration:i===0?.03:i===1?.97:.5}))}},{playback:undefined},{playback:{...c.playback,travel:.12}},{playback:{...c.playback,phase:Infinity}},
  {playback:{...c.playback,start:3}},{playback:{...c.playback,frames:c.playback.frames.map(f=>({...f,duration:0}))}},
  {sequence:{...c.sequence,method:'static'}},{sequence:{...c.sequence,loop:false}},
 ]){
  const r=plan('walk',{...c,...overrides},12);assert.equal(r.cycle.reuse,'not-suitable');assert.equal(r.status,'needs-review');assert.ok(r.alternatives.length);
 }
});
test('budget and compatible reuse use supplied planner evidence and never erase required phases',()=>{
 const base=plan('walk'),limited=plan('walk',{compatibleArtwork:2,newImageBudget:1});
 assert.deepEqual(limited.desiredRange,base.desiredRange);assert.deepEqual(limited.phases,base.phases);assert.equal(limited.budgetStatus,'insufficient');assert.deepEqual(limited.newImages,{min:4,max:6});
 assert.equal(plan('walk',{compatibleArtwork:2,newImageBudget:4}).budgetStatus,'partial');
 assert.equal(plan('walk',{compatibleArtwork:8,newImageBudget:0}).budgetStatus,'within');
 assert.equal(plan('walk',{newImageBudget:0}).budgetStatus,'unknown');assert.equal(plan('walk',{newImageBudget:0}).newImages,null);
});
test('schema and 24/30 fps capacity are respected, with the original desired progression retained for review',()=>{
 const long=plan('run',{detail:'detailed',complexity:'complex',simultaneousActions:10},600);
 assert.ok(long.desiredRange.min>fullFrameStateLimit);assert.equal(long.recommendedRange.max,fullFrameStateLimit);assert.equal(long.status,'needs-review');
 const brief=plan('jump',{detail:'detailed'},.1);assert.ok(brief.recommendedRange.max<=3);assert.ok(brief.desiredRange.min>brief.recommendedRange.min);assert.equal(brief.status,'needs-review');
 const occupied=plan('head-turn',{reservedStates:22});assert.equal(occupied.technicalStateLimit,2);assert.equal(occupied.status,'needs-review');assert.deepEqual(occupied.desiredRange,{min:3,max:4});
 const noFrame=recommendMotionStates({...intent('jump'),start:.01,end:.02},{shotSeconds:4});assert.equal(noFrame.technicalStateLimit,0);assert.equal(noFrame.recommendedRange,null);
});
test('invalid or unknown inputs remain reviewable without fabricating ranges or costs',()=>{
 for(const extra of [{shotSeconds:NaN},{shotSeconds:601},{simultaneousActions:0},{compatibleArtwork:-1},{newImageBudget:Infinity},{detail:'ultra'},{reservedStates:25}]){
  const r=recommendMotionStates(intent(),{...context,...extra});assert.equal(r.status,'needs-review');assert.equal(r.desiredRange,null);
 }
 for(const [start,end] of [[NaN,4],[3,2],[-1,4],[0,8]])assert.equal(recommendMotionStates({...intent(),start,end},context).status,'needs-review');
 for(const category of motionPlanningCategories)assert.doesNotThrow(()=>plan('custom movement',{category}));
});
test('deterministic policy does not mutate fixtures or alter the existing temporal coverage decision',()=>{
 const {sequence,intent:movement}=walkingFixture(),before=structuredClone({sequence,movement}),ctx={shotSeconds:6,sequence,compatibleArtwork:0,newImageBudget:3};
 const first=recommendMotionStates(movement,ctx),again=recommendMotionStates(movement,ctx);
 assert.deepEqual(first,again);assert.deepEqual({sequence,movement},before);assert.equal(first.budgetStatus,'insufficient');
 for(const fps of [24,30])assert.equal(evaluateMotionCoverage(movement,[sequence],fps).coverage,'covered','planned adequacy is not the temporal validator');
});

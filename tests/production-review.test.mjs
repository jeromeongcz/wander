import assert from 'node:assert/strict';
import test from 'node:test';
import {productionReview} from '../app/server/creative/production-review.mjs';
import {stickProject} from './helpers/stick-project.mjs';

test('unfinished plans explicitly report unverified checks',()=>{
  const review=productionReview({draft:null});
  assert.ok(review.findings.some(f=>f.kind==='unverified'&&f.source==='Plan'));
  assert.ok(review.findings.some(f=>f.source==='Playback'));
});

test('review separates first-viewer suggestions from continuity blockers and preserves locations',()=>{
  const draft={scenes:[{title:'Home',production:{id:'s1',shots:[{id:'q1',stage:{props:[{instance:'bag',model:'bag'},{instance:'bag',model:'bag'}]}}]}}],
    stagedPlanning:{storyPlan:{scenes:[{scene:1}],reader:[{scene:1,bored:'The opening repeats.'}]},storyPlanStale:true}};
  const before=structuredClone(draft),r=productionReview({draft,approved:false,unavailable:true});
  assert.deepEqual(draft,before);
  assert.ok(r.findings.some(f=>f.kind==='blocker'&&f.source==='Continuity'&&f.shotId==='q1'));
  assert.ok(r.findings.some(f=>f.kind==='suggestion'&&f.source==='First viewer'&&f.sceneId==='s1'));
  assert.ok(r.findings.some(f=>f.kind==='unverified'&&f.source==='First viewer'));
});

test('review endpoint reads the current plan without changing it or requesting AI',{timeout:60000},async t=>{
  let calls=0;const f=await stickProject(t,{onPrompt:()=>calls++});
  const before=await f.doc(),n=calls;
  const review=await f.ok('/projects/'+f.id+'/autopilot/review');
  assert.equal(review.scenes[0].id,f.sceneId);
  assert.ok(review.findings.some(x=>x.source==='Playback'&&x.kind==='unverified'));
  assert.equal((await f.doc()).version,before.version);assert.equal(calls,n);
});

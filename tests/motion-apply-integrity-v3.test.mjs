// V3 Phase 5: an applied movement change saves through the same draft path as any edit (saveDraft). These tests check what
// that does to approved artwork: a changed shot's approval is withdrawn, and an unrelated shot's approval is kept.
import assert from 'node:assert/strict';
import {test} from 'node:test';
import {app} from './helpers/app-fixtures.mjs';
import {sequenceControlFixture} from './helpers/sequence-control-fixture.mjs';

test('changing one shot withdraws only that shot\'s approved artwork',async t=>{
  const f=await app(t),project=await sequenceControlFixture(f,{fullFrame:true});
  const base=project.scope.replace(/\/sequences$/,'');
  const approvedByShot=async()=>{
    const got=await f.get(project.scope);assert.ok(got.body?.assets,'sequence sheet: '+JSON.stringify(got.body).slice(0,300));
    const assets=got.body.assets.filter(a=>a.fullFrame&&a.lifecycle);
    return Object.fromEntries(assets.map(a=>[a.uses[0].shotId,a.lifecycle.approved]));
  };
  const before=await approvedByShot();
  const shotIds=Object.keys(before);
  assert.equal(shotIds.length,2,'the fixture has two shots with complete-shot artwork');
  assert.ok(shotIds.every(id=>before[id]===true),'both shots start approved: '+JSON.stringify(before));
  const state=await f.state(),record=state.creative[project.id];
  const draft=structuredClone(record.draft);
  await f.post(base+'/creative/unlock',{version:record.version});
  const target=draft.scenes.flatMap(s=>s.production.shots).find(q=>q.id===shotIds[0]);
  const seq=target.sequences.find(s=>s.fullFrame);
  seq.description=seq.description+' with a changed detail';
  const saved=await f.post(base+'/creative/draft',{version:(await f.state()).creative[project.id].version,draft});
  assert.equal(saved.status,200,JSON.stringify(saved.body).slice(0,400));
  const reapproved=await f.post(base+'/creative/approve',{continue:true,version:(await f.state()).creative[project.id].version});
  assert.equal(reapproved.status,200,JSON.stringify(reapproved.body).slice(0,300));
  const after=await approvedByShot();
  assert.notEqual(after[shotIds[0]],true,'the changed shot is no longer approved');
  assert.equal(after[shotIds[1]],true,'the unrelated shot keeps its approval');
});

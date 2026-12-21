// References are designed and approved in Scene Production, which only opens once the plan is approved.
import assert from 'node:assert/strict';
import {test} from 'node:test';
import {stickProject} from './helpers/stick-project.mjs';

test('an approved plan takes reference approvals and redesigns, and stays approved',async t=>{
  const f=await stickProject(t),path=`/projects/${f.id}/creative/`;
  const draft=(await f.doc()).draft;
  delete draft.stickDesigns.approved[f.who];
  await f.ok(path+'draft',{version:(await f.doc()).version,draft});
  assert.ok((await f.doc()).approved,'revoking keeps the plan approved');
  assert.equal((await f.doc()).draft.stickDesigns.approved[f.who],undefined);
  const job=await f.ok(path+'generate',{version:(await f.doc()).version,stage:'stick-design',designIds:[f.who],instruction:'taller'},202);
  let state;
  for(let i=0;i<400&&state!=='completed';i++){const found=(await f.ok('/state')).jobs.find(j=>j.id===job.id);state=found?.state;assert.notEqual(state,'failed',JSON.stringify(found));await new Promise(r=>setTimeout(r,25));}
  assert.equal(state,'completed');assert.ok((await f.doc()).approved);
  const changed=(await f.doc()).draft;changed.title='Another title';
  assert.equal((await f.call(path+'draft',{version:(await f.doc()).version,draft:changed})).status,409);
});

test('a compiled shot carries the cast order, so looks stay distinct in preview and export',async t=>{
  const f=await stickProject(t);
  const out=await f.ok(`/projects/${f.id}/sequences/preview`,{shotId:(await f.doc()).draft.scenes[0].production.shots[0].id,visualOnly:true});
  assert.deepEqual(out.shots[0].stick.designs.cast,[f.who]);
});

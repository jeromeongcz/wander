import assert from 'node:assert/strict';
import test from 'node:test';
import {app,job,until} from './helpers/app-fixtures.mjs';
import {sequenceControlFixture} from './helpers/sequence-control-fixture.mjs';

// Batch 3 (CR-008, CR-009, CR-010): approved versions stay usable and protected while working revisions change.
const fps=30;
async function approvedScene(f,shotLengths=[4,3,3,2]){
  const setup=await sequenceControlFixture(f,{shotLengths,duration:shotLengths.reduce((n,s)=>n+s,0)});
  const preview=await f.post(`/projects/${setup.id}/sequences/preview`,{all:true,fps});
  const shots=await f.post(`/projects/${setup.id}/sequences/approve-shots`,{expectedVersions:preview.body.reviewVersions,fps});
  assert.equal(shots.status,200,JSON.stringify(shots.body).slice(0,300));
  const composed=await f.post(`/projects/${setup.id}/compose/approve`,{fps});
  assert.equal(composed.status,200,JSON.stringify(composed.body).slice(0,300));
  return setup;
}

test('CR-010: shot approval refuses versions that were not reviewed',async t=>{
  const f=await app(t),setup=await approvedScene(f);
  // Approving with no review versions is refused, even though the shots are ready.
  const none=await f.post(`/projects/${setup.id}/sequences/approve-shots`,{fps});
  assert.equal(none.status,400,JSON.stringify(none.body).slice(0,200));
  // A stale review is refused explicitly.
  const stale=await f.post(`/projects/${setup.id}/sequences/approve-shots`,{expectedVersions:{[setup.shot.id]:'0'.repeat(64)},shotId:setup.shot.id,fps});
  assert.equal(stale.status,409,JSON.stringify(stale.body).slice(0,200));
});

test('CR-008: a working revision does not change the approved master, and the timeline stays on the approved shots',async t=>{
  const f=await app(t),setup=await approvedScene(f);
  const before=(await f.get(`/projects/${setup.id}/sequences/composition?fps=${fps}`)).body;
  assert.deepEqual(before.pending,[]);
  const edit=await f.post(setup.scope+'/adjust-motion',{sequenceId:setup.camera,speed:1,intensity:1.5});
  assert.equal(edit.status,200,JSON.stringify(edit.body).slice(0,200));
  const after=(await f.get(`/projects/${setup.id}/sequences/composition?fps=${fps}`)).body;
  assert.deepEqual(after.pending,[setup.shot.id]);
  assert.deepEqual(after.shots,before.shots,'the timeline lists the approved shots');
  // Saving a timeline edit uses the approved master, so it is not stale and the master still plays.
  const saved=await f.post(`/projects/${setup.id}/sequences/composition`,{version:after.version,edits:after.shots.map(q=>({id:q.id,start:0,end:q.seconds,hidden:[],audio:{}}))});
  assert.equal(saved.status,200,JSON.stringify(saved.body).slice(0,300));
  const playable=await f.post(`/projects/${setup.id}/sequences/preview`,{all:true,composition:true,fps});
  assert.equal(playable.status,200,JSON.stringify(playable.body).slice(0,300));
  assert.equal(playable.body.seconds,before.shots.reduce((n,q)=>n+q.seconds,0));
  assert.equal((await f.get(`/projects/${setup.id}/sequences/composition?fps=${fps}`)).body.stale,false);
});

test('CR-009: artwork that an approved composition holds cannot be deleted',async t=>{
  const f=await app(t),setup=await approvedScene(f);
  const sheet=(await f.get(setup.scope)).body;
  const approved=sheet.assets.find(a=>a.lifecycle?.approved&&a.candidates?.length);
  assert.ok(approved,'an approved frame exists');
  const candidate=approved.candidates[0];
  const ids=[candidate.id,candidate.prepared?.asset_id].filter(Boolean);
  const attempts=[];
  for(const id of ids){
    const r=await fetch(f.url()+'/api/assets/'+id,{method:'DELETE',headers:{'x-wanderer':'1'}});
    attempts.push({id,status:r.status,body:(await r.json().catch(()=>({})))});
  }
  const refused=attempts.filter(a=>a.status===409&&/approved composition/.test(a.body.error??''));
  assert.ok(refused.length>0,'deleting approved artwork is refused with the composition reason: '+JSON.stringify(attempts).slice(0,400));
});

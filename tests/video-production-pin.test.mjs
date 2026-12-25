import assert from 'node:assert/strict';
import test from 'node:test';
import {app} from './helpers/app-fixtures.mjs';
import {sequenceControlFixture} from './helpers/sequence-control-fixture.mjs';

// Video Production: an approved composition pins each shot's approved version. A later revision reaches the master
// only after the composition is approved again. Shot-level previews still show the revision, so it can be reviewed.
const fps=30;
test('a revised shot does not replace its approved version in the master until the composition is approved again',async t=>{
  const f=await app(t),setup=await sequenceControlFixture(f,{shotLengths:[4,3,3,2],duration:12});
  const master=async()=>f.post(`/projects/${setup.id}/sequences/preview`,{all:true,composition:true,fps});
  const shotPreview=async()=>f.post(`/projects/${setup.id}/sequences/preview`,{shotId:setup.shot.id,fps});
  const approveAll=async()=>{
    const preview=await f.post(`/projects/${setup.id}/sequences/preview`,{all:true,fps});
    assert.equal(preview.status,200,JSON.stringify(preview.body).slice(0,300));
    const shots=await f.post(`/projects/${setup.id}/sequences/approve-shots`,{expectedVersions:preview.body.reviewVersions,fps});
    assert.equal(shots.status,200,JSON.stringify(shots.body).slice(0,300));
    const composed=await f.post(`/projects/${setup.id}/compose/approve`,{fps});
    assert.equal(composed.status,200,JSON.stringify(composed.body).slice(0,300));
    assert.equal(composed.body.compose,true);
  };
  await approveAll();
  const approvedMaster=(await master()).body.shots;
  const approvedShot=approvedMaster.find(q=>q.id===setup.shot.id);
  assert.ok(approvedShot);
  assert.deepEqual((await f.get(`/projects/${setup.id}/sequences/composition?fps=${fps}`)).body.pending,[]);

  // Revise the approved shot: a stronger camera move.
  const edit=await f.post(setup.scope+'/adjust-motion',{sequenceId:setup.camera,speed:1,intensity:1.5});
  assert.equal(edit.status,200,JSON.stringify(edit.body).slice(0,300));
  const revisedShot=(await shotPreview()).body.shots[0];
  assert.notDeepEqual(revisedShot,approvedShot,'the shot-level preview shows the revision');

  // The master keeps the approved version and reports the pending revision.
  assert.deepEqual((await master()).body.shots,approvedMaster,'the master keeps the approved version');
  const pending=(await f.get(`/projects/${setup.id}/sequences/composition?fps=${fps}`)).body.pending;
  assert.deepEqual(pending,[setup.shot.id]);
  assert.equal((await f.get(setup.scope)).body.approvals.compose,false);

  // Approving the composition again replaces the approved version in the master.
  await approveAll();
  assert.deepEqual((await f.get(`/projects/${setup.id}/sequences/composition?fps=${fps}`)).body.pending,[]);
  const newMaster=(await master()).body.shots.find(q=>q.id===setup.shot.id);
  assert.deepEqual(newMaster,revisedShot,'the master now shows the approved revision');
});
test('once every shot is approved again, Video Production plays the new version before the composition is approved',async t=>{
  const f=await app(t),setup=await sequenceControlFixture(f,{shotLengths:[4,3,3,2],duration:12}),base=`/projects/${setup.id}/sequences`;
  const preview=all=>f.post(base+'/preview',{all:true,fps,...all}),compose=()=>f.post(`/projects/${setup.id}/compose/approve`,{fps});
  const approveShots=async()=>assert.equal((await f.post(base+'/approve-shots',{expectedVersions:(await preview()).body.reviewVersions,fps})).status,200);
  const played=async()=>(await preview({composition:true})).body.shots.find(q=>q.id===setup.shot.id);
  await approveShots();await compose();const old=await played();
  await f.post(setup.scope+'/adjust-motion',{sequenceId:setup.camera,speed:1,intensity:1.5});
  assert.deepEqual(await played(),old,'a shot still waiting for approval does not reach the video');
  await approveShots();const shown=await played();assert.notDeepEqual(shown,old);
  assert.equal((await f.get(setup.scope)).body.approvals.compose,false,'export still waits for the approval');
  assert.equal((await compose()).body.compose,true);assert.deepEqual(await played(),shown,'what was played is what was approved');
});

import assert from 'node:assert/strict';
import test from 'node:test';
import {app,until,job} from "./helpers/app-fixtures.mjs";
import {sequenceControlFixture} from './helpers/sequence-control-fixture.mjs';

// A complete 12-second scene with four shots (4, 3, 3 and 2 seconds). Artwork comes from local PNG uploads and is
// prepared locally, as in the sequence control tests. Nothing is generated live and no provider is called.
// Approvals are stored per output frame rate, so every step uses the project's 30 fps default.
const fps=30;
test('a 12-second four-shot scene prepares, previews and composes as one scene',async t=>{
  const f=await app(t);
  const setup=await sequenceControlFixture(f,{shotLengths:[4,3,3,2],duration:12});
  const sheet=await f.get(setup.scope);
  assert.equal(sheet.status,200,JSON.stringify(sheet.body).slice(0,300));
  assert.deepEqual(sheet.body.shots.map(q=>q.seconds),[4,3,3,2]);
  assert.equal(sheet.body.shots.reduce((n,q)=>n+q.seconds,0),12);
  const preview=await f.post(`/projects/${setup.id}/sequences/preview`,{all:true,fps});
  assert.equal(preview.status,200,JSON.stringify(preview.body).slice(0,300));
  assert.equal(preview.body.seconds,12);
  assert.equal(preview.body.fps,fps);
  assert.deepEqual(preview.body.shots.map(q=>[q.playStart,q.playEnd]),[[0,4],[4,7],[7,10],[10,12]]);
  // Every shot boundary lands on a whole frame at this rate.
  for(const q of preview.body.shots)assert.equal(Math.abs(q.playEnd*fps-Math.round(q.playEnd*fps)),0);
  const shotsApproved=await f.post(`/projects/${setup.id}/sequences/approve-shots`,{expectedVersions:preview.body.reviewVersions,fps});
  assert.equal(shotsApproved.status,200,JSON.stringify(shotsApproved.body).slice(0,400));
  assert.equal(shotsApproved.body.visuals,true);
  const composition=await f.get(`/projects/${setup.id}/sequences/composition`);
  assert.equal(composition.status,200,JSON.stringify(composition.body).slice(0,300));
  assert.equal(composition.body.shots.length,4);
  const composed=await f.post(`/projects/${setup.id}/compose/approve`,{fps});
  assert.equal(composed.status,200,JSON.stringify(composed.body).slice(0,400));
  assert.equal(composed.body.visuals,true);
  assert.equal(composed.body.compose,true);
  // Scene audio: one ambience bed for the whole 12-second scene, synthesized locally.
  const sceneId=(await f.state()).scenes.find(s=>s.project_id===setup.id).id;
  const bed=await f.post(`/scenes/${sceneId}/sound/synthesize`,{slot:"bed",seconds:12});
  assert.equal(bed.status,202,JSON.stringify(bed.body).slice(0,300));
  await until(async()=>(await job(f,bed.body.id))?.state==="completed","ambience did not finish",20000);
  const sound=(await f.state()).sound[sceneId];
  assert.equal(sound.tracks.length,1);
  assert.equal(sound.tracks[0].slot,"bed");
  assert.ok(Math.abs(sound.tracks[0].duration-12)<.05,"bed covers the 12-second scene");
  // The same bed is reused, not synthesized twice.
  const again=await f.post(`/scenes/${sceneId}/sound/synthesize`,{slot:"bed",seconds:12});
  assert.equal(again.status,202);
  assert.equal(again.body.reused,true);
  assert.equal((await f.state()).sound[sceneId].tracks.length,1);
});

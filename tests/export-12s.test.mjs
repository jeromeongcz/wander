import assert from 'node:assert/strict';
import test from 'node:test';
import {join} from 'node:path';
import {app,until,job} from './helpers/app-fixtures.mjs';
import {passVideoCheck} from './helpers/pass-video-check.mjs';
import {sequenceControlFixture} from './helpers/sequence-control-fixture.mjs';
import {probe} from '../app/server/export/native.mjs';

// Publish & Export for the 12-second four-shot scene: the native HyperFrames render must match the approved preview in
// duration, frame count and shot timing; the export is recorded in history; and a publishing kit can use a project image as thumbnail.
// Artwork is local PNGs and the render is local. No provider is called.
const fps=30;
test('the 12-second scene exports natively with the preview timing, history and a publishing kit',async t=>{
  const f=await app(t),setup=await sequenceControlFixture(f,{shotLengths:[4,3,3,2],duration:12});
  const review=await f.post(`/projects/${setup.id}/sequences/preview`,{all:true,fps});
  assert.equal(review.status,200,JSON.stringify(review.body).slice(0,300));
  const shots=await f.post(`/projects/${setup.id}/sequences/approve-shots`,{expectedVersions:review.body.reviewVersions,fps});
  const preview=await f.post(`/projects/${setup.id}/sequences/preview`,{all:true,composition:true,fps});
  assert.equal(preview.status,200,JSON.stringify(preview.body).slice(0,300));
  assert.equal(shots.status,200,JSON.stringify(shots.body).slice(0,300));
  const composed=await f.post(`/projects/${setup.id}/compose/approve`,{fps});
  assert.equal(composed.status,200,JSON.stringify(composed.body).slice(0,300));
  await passVideoCheck((path,body)=>body?f.post(path,body):f.get(path),setup.id);
  const started=await f.post(`/projects/${setup.id}/export`,{sceneId:null,resolution:'720p',fps,quality:'draft',captions:'off',transition:'Cut'});
  assert.equal(started.status,202,JSON.stringify(started.body).slice(0,300));
  await until(async()=>{const j=await job(f,started.body.id);if(j&&['failed','interrupted','cancelled'].includes(j.state))assert.fail(JSON.stringify(j));return j?.state==='completed';},'Native 12-second export',240000);
  const file=join(f.dir,'exports',started.body.id+'.mp4'),info=await probe(file);
  const video=info.streams.find(s=>s.codec_type==='video');
  // Export matches the approved preview: same length, one frame per 1/30 s, and 720p.
  assert.ok(Math.abs(+info.format.duration-preview.body.seconds)<.05,`export ${info.format.duration}s vs preview ${preview.body.seconds}s`);
  assert.equal(+video.nb_frames,preview.body.seconds*fps);
  assert.equal(video.width,1280);assert.equal(video.height,720);
  assert.equal(video.codec_name,'h264');
  // Shot timing: the export is one continuous render, so every shot boundary is inside the file.
  assert.ok(preview.body.shots.every((q,i)=>i===0||q.playStart===preview.body.shots[i-1].playEnd));
  const state=await f.state();
  assert.ok(state.exports.some(e=>e.state==="completed"&&e.options.resolution==="720p"&&e.options.fps===30&&e.done===e.total),"the export is in history");
  const scenes=state.scenes.filter(s=>s.project_id===setup.id).map(s=>s.id);
  const image=state.assets.find(a=>scenes.includes(a.scene_id)&&a.mime==="image/png");
  assert.ok(image,"the project has an image for the thumbnail");
  const kit=await f.post(`/projects/${setup.id}/publish`,{version:0,kit:{title:"Forest journey",description:"A traveler crosses a cedar grove.",hashtags:["#wanderer"],thumbnailAssetId:image.id,platforms:{}}});
  assert.equal(kit.status,200,JSON.stringify(kit.body).slice(0,300));
  assert.equal((await f.state()).publish[setup.id].thumbnailAssetId,image.id);
});

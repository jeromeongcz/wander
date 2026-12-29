import assert from 'node:assert/strict';
import test from 'node:test';
import {join} from 'node:path';
import {app,until,job} from './helpers/app-fixtures.mjs';
import {passVideoCheck} from './helpers/pass-video-check.mjs';
import {sequenceControlFixture} from './helpers/sequence-control-fixture.mjs';
import {probe} from '../app/server/export/native.mjs';
import {synthAmbience} from '../app/server/audio/engine.mjs';

// CR-016: a timed audio cue prepared from an imported local WAV reaches the exported file. The WAV is generated locally, the
// cue uses no speech engine, and the export is a local native render. The check is on the file: an audio stream exists.
const fps=30;

test('a sequence audio cue prepared from an imported WAV is in the exported 12-second file',async t=>{
  const f=await app(t),setup=await sequenceControlFixture(f,{shotLengths:[4,3,3,2],duration:12,audio:true,ambience:true});
  const cues=(await f.get(setup.scope)).body.audio.map(a=>a.id);
  assert.ok(cues.length>=4,'every shot has a narration cue');
  // Import a local WAV into the project; a sequence audio source must be a WAV or MP3 from this project's scenes.
  const sceneId=(await f.state()).scenes.find(s=>s.project_id===setup.id).id;
  const imported=await fetch(f.url()+'/api/scenes/'+sceneId+'/sound/import/effect',{method:'POST',headers:{'x-wanderer':'1','content-type':'audio/wav','x-file-name':'cue'},body:synthAmbience(1)});
  assert.equal(imported.status,201,await imported.clone().text());
  const wav=(await f.state()).assets.find(a=>a.mime==='audio/wav'&&a.scene_id===sceneId);
  assert.ok(wav,'the WAV is an asset of the project');
  // Preview and approval need timed audio for every cue, so each one is prepared from the same WAV, one job at a time.
  for(const sequenceId of cues){
    const prepared=await f.post(setup.scope+'/audio',{sourceId:wav.id,sequenceId});
    assert.equal(prepared.status,202,JSON.stringify(prepared.body).slice(0,300));
    await until(async()=>(await job(f,prepared.body.id))?.state!=='running','audio cue did not finish',60000);
    const finished=await job(f,prepared.body.id);
    assert.equal(finished.state,'completed',JSON.stringify({sequenceId,stage:finished.stage,detail:finished.detail}));
  }
  // Exercise native FFmpeg envelope staging on a real local fixture recording.
  const ambient=(await f.get(setup.scope)).body.audio.find(a=>a.kind==='ambience');
  assert.ok(ambient?.assetId);
  const mix=await f.post(setup.scope+'/audio-mix',{sequenceId:ambient.id,assetId:ambient.assetId,revision:ambient.mix.revision,gain:.8,trimStart:0,trimEnd:null,fadeIn:.2,fadeOut:.2});
  assert.equal(mix.status,200,JSON.stringify(mix.body));
  const review=await f.post(`/projects/${setup.id}/sequences/preview`,{all:true,fps});
  assert.equal(review.status,200,JSON.stringify(review.body).slice(0,300));
  const shots=await f.post(`/projects/${setup.id}/sequences/approve-shots`,{expectedVersions:review.body.reviewVersions,fps});
  assert.equal(shots.status,200,JSON.stringify(shots.body).slice(0,300));
  const composed=await f.post(`/projects/${setup.id}/compose/approve`,{fps});
  assert.equal(composed.status,200,JSON.stringify(composed.body).slice(0,300));
  await passVideoCheck((path,body)=>body?f.post(path,body):f.get(path),setup.id);
  const started=await f.post(`/projects/${setup.id}/export`,{sceneId:null,resolution:'720p',fps,quality:'draft',captions:'off',transition:'Cut'});
  assert.equal(started.status,202,JSON.stringify(started.body).slice(0,300));
  await until(async()=>{const j=await job(f,started.body.id);if(j&&['failed','interrupted','cancelled'].includes(j.state))assert.fail(JSON.stringify(j));return j?.state==='completed';},'Native 12-second export with sequence audio',240000);
  const info=await probe(join(f.dir,'exports',started.body.id+'.mp4'));
  const audio=info.streams.find(s=>s.codec_type==='audio');
  assert.ok(audio,'the exported file has an audio stream');
  assert.ok(Math.abs(+info.format.duration-12)<.1,'the export is the 12-second scene');
  // The file's audio carries the cues: the export's own quality check measured a real peak, not silence or clipping.
  const record=(await f.state()).exports.find(e=>e.id===started.body.id);
  const quality=record?.result?.quality;
  assert.ok(quality,'the export recorded a quality report');
  assert.ok(quality.peakDb!==null&&quality.peakDb>-40,`the audio has real signal (peak ${quality.peakDb} dB)`);
  assert.ok(quality.peakDb<-.15,`the audio does not clip (peak ${quality.peakDb} dB)`);
});

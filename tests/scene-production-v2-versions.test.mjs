import assert from 'node:assert/strict';
import test from 'node:test';
import {app,until,job} from './helpers/app-fixtures.mjs';
import {sequenceControlFixture} from './helpers/sequence-control-fixture.mjs';
import {synthAmbience} from '../app/server/audio/engine.mjs';

test('a fully approved scene keeps its immutable accepted version while one shot is revised',async t=>{
  const f=await app(t),{scope,sceneId,shot,camera}=await sequenceControlFixture(f);
  const preview=await f.post(scope+'/preview',{sceneId,fps:30});
  assert.equal(preview.status,200,JSON.stringify(preview.body));
  assert.equal((await f.post(scope+'/approve-shots',{sceneId,fps:30,expectedVersions:preview.body.reviewVersions})).status,200);
  const before=(await f.get(scope)).body.sceneVersions.find(v=>v.sceneId===sceneId);
  assert.ok(before.fingerprint);assert.equal(before.versions,1);assert.equal(before.current,true);
  assert.equal((await f.post(scope+'/adjust-motion',{sequenceId:camera,speed:1,intensity:1.5})).status,200);
  const working=(await f.get(scope)).body.sceneVersions.find(v=>v.sceneId===sceneId);
  assert.equal(working.fingerprint,before.fingerprint);assert.equal(working.versions,1);assert.equal(working.current,false);
  const master=await f.get(scope+'/composition');
  assert.equal(master.status,200,JSON.stringify(master.body));assert.ok(master.body.pending.includes(shot.id));
  const updated=await f.post(scope+'/preview',{shotId:shot.id,fps:30});
  assert.equal(updated.status,200,JSON.stringify(updated.body));
  assert.notEqual(updated.body.reviewVersions[shot.id],preview.body.reviewVersions[shot.id]);
  assert.equal((await f.post(scope+'/approve-shots',{shotId:shot.id,fps:30,expectedVersions:updated.body.reviewVersions})).status,200);
  const after=(await f.get(scope)).body.sceneVersions.find(v=>v.sceneId===sceneId);
  assert.notEqual(after.fingerprint,before.fingerprint);assert.equal(after.current,true);assert.equal(after.versions,2);
  assert.deepEqual((await f.get(scope+'/composition')).body.pending,[]);
  const repeated=await f.post(scope+'/preview',{sceneId,fps:30});
  assert.equal((await f.post(scope+'/approve-shots',{sceneId,fps:30,expectedVersions:repeated.body.reviewVersions})).status,200);
  assert.equal((await f.get(scope)).body.sceneVersions.find(v=>v.sceneId===sceneId).versions,2);
});

test('cue mix is recording scoped, rejects stale edits and preserves speech wording and timing',async t=>{
  const f=await app(t),setup=await sequenceControlFixture(f,{audio:true});
  const localScene=(await f.state()).scenes.find(s=>s.project_id===setup.id).id;
  const uploaded=await fetch(f.url()+'/api/scenes/'+localScene+'/sound/import/effect',{method:'POST',headers:{'x-wanderer':'1','content-type':'audio/wav','x-file-name':'cue'},body:synthAmbience(1)});
  assert.equal(uploaded.status,201,await uploaded.clone().text());
  const wav=(await f.state()).assets.find(a=>a.mime==='audio/wav'&&a.scene_id===localScene);
  const cues=(await f.get(setup.scope)).body.audio;
  assert.ok(cues.length>0);
  for(const cue of cues){
    const prepared=await f.post(setup.scope+'/audio',{sourceId:wav.id,sequenceId:cue.id});
    assert.equal(prepared.status,202,JSON.stringify(prepared.body));
    await until(async()=>(await job(f,prepared.body.id))?.state!=='running','audio cue did not finish',60000);
    assert.equal((await job(f,prepared.body.id)).state,'completed');
  }
  const cue=(await f.get(setup.scope)).body.audio[0];
  const scope=setup.scope,review=await f.post(scope+'/preview',{all:true,fps:30});
  assert.equal(review.status,200,JSON.stringify(review.body));
  const original=review.body.shots.flatMap(q=>q.audio).find(a=>a.id===cue.id);
  const body={sequenceId:cue.id,assetId:cue.assetId,revision:cue.mix.revision,gain:.5,trimStart:0,trimEnd:null};
  assert.equal((await f.post(scope+'/audio-mix',{...body,trimStart:.1})).status,409);
  assert.equal((await f.post(scope+'/audio-mix',{...body,gain:0})).status,400);
  assert.equal((await f.post(scope+'/audio-mix',{...body,fadeIn:.1})).status,409);
  const saved=await f.post(scope+'/audio-mix',body);assert.equal(saved.status,200,JSON.stringify(saved.body));
  assert.equal((await f.post(scope+'/audio-mix',body)).status,409);
  const after=await f.post(scope+'/preview',{all:true,fps:30});
  assert.equal(after.status,200,JSON.stringify(after.body));
  const mixed=after.body.shots.flatMap(q=>q.audio).find(a=>a.id===cue.id);
  assert.equal(mixed.gain,original.gain*.5);assert.equal(mixed.src,original.src);
  assert.equal(mixed.duration,original.duration);assert.equal(mixed.start,original.start);
  assert.deepEqual(after.body.shots.map(q=>q.cues),review.body.shots.map(q=>q.cues));
  assert.notEqual(after.body.reviewVersions[cue.shotId],review.body.reviewVersions[cue.shotId]);
});

test('non-speech source trim and mute preserve the planned cue window and original recording',async t=>{
  const f=await app(t),{scope}=await sequenceControlFixture(f,{ambience:true});
  const sheet=(await f.get(scope)).body,ids=sheet.audio.map(a=>a.id);
  assert.ok(ids.length>0);
  for(const sequenceId of ids){
    const prepared=await f.post(scope+'/audio',{sequenceId});
    assert.equal(prepared.status,202,JSON.stringify(prepared.body));
    await until(async()=>(await job(f,prepared.body.id))?.state!=='running','ambience did not finish',60000);
    assert.equal((await job(f,prepared.body.id)).state,'completed');
    const take=(await f.get(scope)).body.audio.find(a=>a.id===sequenceId);
    assert.ok(take.pending,'generated ambience waits for review');
    assert.equal((await f.post(scope+'/audio-accept',{sequenceId,assetId:take.pending.assetId})).status,200);
  }
  const cue=(await f.get(scope)).body.audio[0];
  const review=await f.post(scope+'/preview',{shotId:cue.shotId,fps:30});
  assert.equal(review.status,200,JSON.stringify(review.body));
  const original=review.body.shots[0].audio.find(a=>a.id===cue.id);
  const request={sequenceId:cue.id,assetId:cue.assetId,revision:cue.mix.revision,gain:0,trimStart:.25,trimEnd:1.25,fadeIn:.2,fadeOut:.3};
  assert.equal((await f.post(scope+'/audio-mix',{...request,trimEnd:cue.duration+1})).status,400);
  assert.equal((await f.post(scope+'/audio-mix',{...request,fadeIn:.8,fadeOut:.8})).status,400);
  const saved=await f.post(scope+'/audio-mix',request);
  assert.equal(saved.status,200,JSON.stringify(saved.body));
  const revised=await f.post(scope+'/preview',{shotId:cue.shotId,fps:30});
  assert.equal(revised.status,200,JSON.stringify(revised.body));
  const mixed=revised.body.shots[0].audio.find(a=>a.id===cue.id);
  assert.equal(mixed.src,original.src);assert.equal(mixed.start,original.start);
  assert.equal(mixed.duration,1);assert.equal(mixed.offset,.25);assert.equal(mixed.gain,0);
  assert.deepEqual(mixed.fade,{start:.25,end:1.25,fadeIn:.2,fadeOut:.3});
  assert.equal(revised.body.seconds,review.body.seconds);
});

test('manual camera execution is bounded, affects only its shot and resets to the approved plan',async t=>{
  const f=await app(t),{scope,shot,other,camera}=await sequenceControlFixture(f);
  const before=await f.post(scope+'/preview',{all:true,fps:30});
  assert.equal(before.status,200,JSON.stringify(before.body));
  const settings={pan:-.1,tilt:.04,zoom:.15,shake:.003,easing:'ease-in-out'};
  const body={sequenceId:camera,speed:1,intensity:1,camera:settings};
  assert.equal((await f.post(scope+'/adjust-motion',{...body,camera:{...settings,zoom:1}})).status,400);
  assert.equal((await f.post(scope+'/adjust-motion',{...body,camera:{...settings,easing:'unknown'}})).status,400);
  assert.equal((await f.post(scope+'/adjust-motion',body)).status,200);
  const after=await f.post(scope+'/preview',{all:true,fps:30});
  assert.equal(after.status,200,JSON.stringify(after.body));
  const compiled=after.body.shots.find(q=>q.id===shot.id);
  for(const [key,value] of Object.entries(settings))assert.equal(compiled.camera[key],value);
  assert.notEqual(after.body.reviewVersions[shot.id],before.body.reviewVersions[shot.id]);
  assert.equal(after.body.reviewVersions[other.id],before.body.reviewVersions[other.id]);
  assert.equal((await f.post(scope+'/adjust-motion',{...body,camera:null})).status,200);
  const reset=await f.post(scope+'/preview',{all:true,fps:30});
  assert.equal(reset.status,200,JSON.stringify(reset.body));
  assert.deepEqual(reset.body.reviewVersions,before.body.reviewVersions);
});

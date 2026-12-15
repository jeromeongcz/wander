import assert from 'node:assert/strict';
import test from 'node:test';
import {app} from './helpers/app-fixtures.mjs';
import {sequenceControlFixture} from './helpers/sequence-control-fixture.mjs';
import {audioPrompts,cuePrompt} from '../app/shared/audio-prompt.ts';

async function setup(t){
  const f=await app(t),s=await sequenceControlFixture(f,{shotLengths:[4,3,3,2],duration:12,audio:true});
  const sheet=async()=>(await f.get(s.scope)).body;
  return {f,s,sheet};
}

test('the sheet carries the audio plan: project time from the timeline, one profile per speaker',async t=>{
  const {sheet}=await setup(t);
  const {audioPlan}=await sheet();
  assert.equal(audioPlan.seconds,12);
  assert.ok(audioPlan.count>0);
  assert.equal(audioPlan.profiles[0].id,'N01');assert.equal(audioPlan.profiles[0].role,'Narrator');
  const cues=audioPlan.scenes.flatMap(s=>s.shots.flatMap(q=>q.cues));
  assert.ok(cues.every(c=>c.end<=audioPlan.seconds+1e-6&&c.start>=0));
  assert.deepEqual(cues.map(c=>c.number),cues.map((_,i)=>i+1));
  const [{text}]=audioPrompts(audioPlan);
  for(const c of cues)assert.ok(text.includes('\n'+c.text),'approved wording is in the prompt verbatim');
});

test('saving a voice profile and cue direction reaches the prompt and changes no recording, key or approval',async t=>{
  const {f,s,sheet}=await setup(t);
  const before=await sheet();
  const cue=before.audioPlan.scenes.flatMap(x=>x.shots.flatMap(q=>q.cues))[0];
  const audioBefore=JSON.stringify(before.audio.map(a=>[a.id,a.hasAudio,a.assetId,a.delivery,a.voice]));
  const approvalsBefore=JSON.stringify(before.approvals);
  for(const bad of [{description:'x'.repeat(301)},{pronunciations:[{word:'A',say:''}]},{emotion:5}])
    assert.equal((await f.post(s.scope+'/voice-profile',{sequenceId:cue.id,...bad})).status,400,JSON.stringify(bad));
  assert.equal((await f.post(s.scope+'/voice-profile',{sequenceId:'nope',description:'x'})).status,400);
  assert.equal((await f.post(s.scope+'/voice-profile',{sequenceId:cue.id,description:'Warm, resonant voice',style:'Restrained',emotion:'Calm',pronunciations:[{word:'Mizunoe',say:'mee-zoo-no-eh'}]})).status,200);
  assert.equal((await f.post(s.scope+'/cue-direction',{sequenceId:cue.id,emotion:'Curious',emphasis:'the first word',delivery:'Intimate'})).status,200);
  const after=await sheet();
  const profile=after.audioPlan.profiles.find(p=>p.identity==='@narrator');
  assert.deepEqual([profile.description,profile.emotion,profile.pronunciations[0].say,profile.pace,profile.pause],['Warm, resonant voice','Calm','mee-zoo-no-eh',1,0]);
  const planned=after.audioPlan.scenes.flatMap(x=>x.shots.flatMap(q=>q.cues)).find(c=>c.id===cue.id);
  assert.deepEqual([planned.emotion,planned.emphasis],['Curious','the first word']);
  assert.match(cuePrompt(after.audioPlan,cue.id),/Emotion: Curious[\s\S]*Pronunciation: Mizunoe = mee-zoo-no-eh/);
  assert.equal(JSON.stringify(after.audio.map(a=>[a.id,a.hasAudio,a.assetId,a.delivery,a.voice])),audioBefore,'recordings, keys and delivery are untouched');
  assert.equal(JSON.stringify(after.approvals),approvalsBefore,'approvals are untouched');
  // Clearing direction removes it.
  await f.post(s.scope+'/cue-direction',{sequenceId:cue.id});
  assert.equal((await sheet()).audioPlan.scenes.flatMap(x=>x.shots.flatMap(q=>q.cues)).find(c=>c.id===cue.id).emotion,'');
});

test('pace and pauses saved earlier are kept when the profile text is saved, and the reverse',async t=>{
  const {f,s,sheet}=await setup(t);
  const cue=(await sheet()).audioPlan.scenes.flatMap(x=>x.shots.flatMap(q=>q.cues))[0];
  assert.equal((await f.post(s.scope+'/voice-delivery',{sequenceId:cue.id,pace:.9,pause:250})).status,200);
  await f.post(s.scope+'/voice-profile',{sequenceId:cue.id,description:'Gentle'});
  let profile=(await sheet()).audioPlan.profiles.find(p=>p.identity==='@narrator');
  assert.deepEqual([profile.pace,profile.pause,profile.description],[.9,250,'Gentle']);
  await f.post(s.scope+'/voice-delivery',{sequenceId:cue.id,pace:1,pause:0});
  profile=(await sheet()).audioPlan.profiles.find(p=>p.identity==='@narrator');
  assert.deepEqual([profile.pace,profile.pause,profile.description],[1,0,'Gentle'],'resetting pace keeps the saved description');
});

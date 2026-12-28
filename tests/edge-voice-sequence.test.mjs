// A project that has no recordings yet starts on an Edge online voice that matches the speaker's gender, and never over a choice the person made.
import assert from 'node:assert/strict';
import test from 'node:test';
import {app} from './helpers/app-fixtures.mjs';
import {sequenceControlFixture} from './helpers/sequence-control-fixture.mjs';
import {DatabaseSync} from 'node:sqlite';
import {join} from 'node:path';

const put=(f,body)=>fetch(f.url()+'/api/audio-production/online-voices',{method:'PUT',headers:{'x-wanderer':'1','content-type':'application/json'},body:JSON.stringify(body)});

async function setup(t,{narrator={gender:'female',ageGroup:'adult'},chosen=null,language=null}={}){
  const f=await app(t,{}),s=await sequenceControlFixture(f,{shotLengths:[4,3,3,2],duration:12,audio:true,language});
  await f.stop();
  const db=new DatabaseSync(join(f.dir,'wanderer.sqlite'));
  const plan=JSON.parse(db.prepare('SELECT draft FROM creative_plans WHERE project_id=?').get(s.id).draft);
  db.prepare('UPDATE creative_plans SET draft=? WHERE project_id=?').run(JSON.stringify({...plan,narrator}),s.id);
  if(chosen)db.prepare("INSERT INTO sequence_voices VALUES (?,'@narrator',?)").run(s.id,chosen);
  db.close();await f.restart();
  return {f,s,sheet:async()=>(await f.get(s.scope)).body,narration:async()=>(await f.get(s.scope)).body.audio.find(a=>a.kind==='narration')};
}

test('a woman narrator starts on the female Edge voice for the project language',async t=>{
  const x=await setup(t);
  const cue=await x.narration();
  assert.equal(cue.voice,'edge:en-PH-RosaNeural');assert.equal(cue.voiceFrom,'automatic');
});
test('a man narrator starts on the male Edge voice',async t=>{
  const x=await setup(t,{narrator:{gender:'male',ageGroup:'adult'}});
  assert.equal((await x.narration()).voice,'edge:en-PH-JamesNeural');
});
test('a narrator the story does not describe is a man, unless the project was recorded with the older default',async t=>{
  const x=await setup(t,{narrator:{gender:'unspecified',ageGroup:'unspecified'},language:'Filipino'});
  const cue=await x.narration();assert.equal(cue.voice,'edge:fil-PH-AngeloNeural');assert.equal(cue.voiceFrom,'default');
  await x.f.stop();
  const db=new DatabaseSync(join(x.f.dir,'wanderer.sqlite'));
  db.prepare("UPDATE sequence_default_engine SET kind='edge-cast' WHERE project_id=?").run(x.s.id);
  assert.equal(db.prepare('SELECT count(*) n FROM sequence_audio WHERE project_id=?').get(x.s.id).n,0);
  db.close();await x.f.restart();
  assert.equal((await x.narration()).voice,'edge:fil-PH-AngeloNeural','nothing is recorded yet, so it gets the new default too');
  await x.f.stop();
  const again=new DatabaseSync(join(x.f.dir,'wanderer.sqlite'),{enableForeignKeyConstraints:false});
  again.prepare("UPDATE sequence_default_engine SET kind='edge-cast' WHERE project_id=?").run(x.s.id);
  again.prepare("INSERT INTO sequence_audio(project_id,sequence_id,key,asset_id,duration,metadata,created) VALUES (?,?,'old','none',1,'{}',1)").run(x.s.id,cue.id);again.close();await x.f.restart();
  assert.equal((await x.narration()).voice,'edge:fil-PH-BlessicaNeural','what is recorded stays valid');
});
test('the Edge voices are listed for the project language only',async t=>{
  const x=await setup(t);
  const edge=(await x.sheet()).voiceOptions.filter(v=>v.engine==='edge');
  assert.deepEqual([...new Set(edge.map(v=>v.id.split('@')[0]))].sort(),['edge:en-PH-JamesNeural','edge:en-PH-RosaNeural']);
});
test('a voice the person chose is not replaced by the default',async t=>{
  const x=await setup(t,{chosen:'cmu_us_awb'});
  const cue=await x.narration();assert.equal(cue.voice,'cmu_us_awb');
});
test('the choice of default is remembered: a project that already has recordings keeps the local voice',async t=>{
  const f=await app(t,{}),s=await sequenceControlFixture(f,{shotLengths:[4,3,3,2],duration:12,audio:true});
  await f.stop();
  const db=new DatabaseSync(join(f.dir,'wanderer.sqlite'));
  db.prepare("INSERT INTO sequence_default_engine VALUES (?,'local') ON CONFLICT(project_id) DO UPDATE SET kind='local'").run(s.id);db.close();await f.restart();
  const cue=(await f.get(s.scope)).body.audio.find(a=>a.kind==='narration');
  assert.equal(cue.voice,'cmu_us_slt');
});

test('online voices can be turned off and on; off removes the Edge voices from the list and survives a restart',async t=>{
  const x=await setup(t);
  assert.deepEqual((await x.f.get('/audio-production/online-voices')).body,{enabled:true});
  assert.equal((await put(x.f,{enabled:'no'})).status,400);
  assert.equal((await put(x.f,{enabled:false})).status,200);
  assert.equal((await x.sheet()).voiceOptions.some(v=>v.engine==='edge'),false);
  await x.f.restart();
  assert.deepEqual((await x.f.get('/audio-production/online-voices')).body,{enabled:false});
  assert.equal((await put(x.f,{enabled:true})).status,200);
  assert.equal((await x.sheet()).voiceOptions.some(v=>v.engine==='edge'),true);
});

test('a Filipino line on an Edge voice has an engine, so it can be generated',async t=>{
  const x=await setup(t,{language:'Filipino'});
  const cue=await x.narration();
  assert.equal(cue.voice,'edge:fil-PH-BlessicaNeural');
  assert.equal(cue.engine,'Edge online voice');
});

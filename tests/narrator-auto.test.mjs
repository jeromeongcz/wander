// The narrator's voice is picked once from what the story says about the narrator, and never over a choice the person made.
import assert from 'node:assert/strict';
import test from 'node:test';
import {app} from './helpers/app-fixtures.mjs';
import {sequenceControlFixture} from './helpers/sequence-control-fixture.mjs';
import {DatabaseSync} from 'node:sqlite';
import {join} from 'node:path';

async function setup(t,{narrator={gender:'female',ageGroup:'adult'},voiceTraits=['female','adult'],chosen=null}={}){
  const f=await app(t,{}),s=await sequenceControlFixture(f,{shotLengths:[4,3,3,2],duration:12,audio:true});
  await f.stop();
  const db=new DatabaseSync(join(f.dir,'wanderer.sqlite'));
  db.prepare("INSERT INTO voice_profiles(id,name,language,state,created,updated,gender,age_group) VALUES ('test-profile','Ana','en','approved',1,1,?,?)").run(...voiceTraits);
  db.prepare("INSERT INTO voice_profile_versions(id,profile_id,version,state,engine,created,approved_at,revoked_at) VALUES ('test-version','test-profile',1,'approved','zonos3-mini',1,1,NULL)").run();
  const plan=JSON.parse(db.prepare('SELECT draft FROM creative_plans WHERE project_id=?').get(s.id).draft);
  db.prepare('UPDATE creative_plans SET draft=? WHERE project_id=?').run(JSON.stringify({...plan,narrator}),s.id);
  if(chosen)db.prepare("INSERT INTO sequence_voices VALUES (?,'@narrator',?)").run(s.id,chosen);
  db.close();await f.restart();
  const narration=async()=>(await f.get(s.scope)).body.audio.find(a=>a.kind==='narration');
  return {f,s,narration,rows:()=>{const d=new DatabaseSync(join(f.dir,'wanderer.sqlite'),{readOnly:true});try{return d.prepare('SELECT identity,voice FROM sequence_voices WHERE project_id=?').all(s.id);}finally{d.close();}}};
}

test('a woman narrator gets the approved adult female voice, labelled as picked automatically',async t=>{
  const x=await setup(t);
  const cue=await x.narration();
  assert.equal(cue.voice,'clone:test-version');assert.equal(cue.voiceFrom,'automatic');
  assert.deepEqual(x.rows().map(r=>r.identity).sort(),['@narrator','@narrator-auto']);
});

test('a cloned voice of the other gender is not picked',async t=>{
  const x=await setup(t,{voiceTraits:['male','adult']});
  const cue=await x.narration();
  // A male cloned voice is not used for a woman; a system voice of her gender may be, when this computer has one.
  assert.notEqual(cue.voice,'clone:test-version');assert.ok(!x.rows().some(r=>r.voice==='clone:test-version'));
});

test('a narrator the story does not name picks nothing',async t=>{
  const x=await setup(t,{narrator:{gender:'unspecified',ageGroup:'unspecified'}});
  await x.narration();assert.equal(x.rows().length,0);
});

test('a voice the person chose is never replaced',async t=>{
  const x=await setup(t,{chosen:'cmu_us_awb'});
  const cue=await x.narration();
  assert.equal(cue.voice,'cmu_us_awb');assert.equal(cue.voiceFrom,'narrator');
  assert.deepEqual(x.rows().map(r=>r.identity),['@narrator']);
});

test('choosing a voice by hand clears the automatic label',async t=>{
  const x=await setup(t);
  const cue=await x.narration();assert.equal(cue.voiceFrom,'automatic');
  const r=await x.f.post(x.s.scope+'/voice',{sequenceId:cue.id,voice:'cmu_us_awb'});
  assert.equal(r.status,200,JSON.stringify(r.body));
  const after=await x.narration();
  assert.equal(after.voice,'cmu_us_awb');assert.equal(after.voiceFrom,'narrator');
  assert.deepEqual(x.rows().map(r=>r.identity),['@narrator']);
});

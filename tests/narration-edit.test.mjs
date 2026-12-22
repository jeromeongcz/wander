// Changing what one narration line says, from the audio screen. A fake voice speaks, so no engine is needed.
import assert from 'node:assert/strict';
import test from 'node:test';
import {app,until,job} from './helpers/app-fixtures.mjs';
import {sequenceControlFixture} from './helpers/sequence-control-fixture.mjs';
import {synthAmbience} from '../app/server/audio/engine.mjs';
import {DatabaseSync} from 'node:sqlite';
import {join} from 'node:path';

async function setup(t){
  const spoken=[];let fail=false;
  const cloneSpeech=async({text})=>{spoken.push(text);if(fail)throw new Error('The voice engine stopped.');return {bytes:synthAmbience(1),duration:1,phones:[],visemes:[],engine:'ZONOS3-Mini'};};
  const f=await app(t,{cloneSpeech}),s=await sequenceControlFixture(f,{shotLengths:[4,3,3,2],duration:12,audio:true});
  const sceneId=(await f.state()).scenes.find(x=>x.project_id===s.id).id;
  const sheet=async()=>(await f.get(s.scope)).body;
  const id=(await sheet()).audio.find(a=>a.kind==='narration').id;
  const cue=async()=>(await sheet()).audio.find(a=>a.id===id);
  const script=(await sheet()).shots.flatMap(q=>q.sequences).find(q=>q.id===id).description;
  // The line starts out with a recording of the script's words, then the narrator becomes a cloned voice.
  const known=new Set((await f.state()).assets.map(a=>a.id));
  const up=await fetch(f.url()+'/api/scenes/'+sceneId+'/sound/import/effect',{method:'POST',headers:{'x-wanderer':'1','content-type':'audio/wav','x-file-name':'first'},body:synthAmbience(2)});
  assert.equal(up.status,201);
  const sourceId=(await f.state()).assets.find(a=>!known.has(a.id)).id;
  const first=await f.post(s.scope+'/audio',{sourceId,sequenceId:id});
  await until(async()=>(await job(f,first.body.id))?.state!=='running','first take',60000);
  const original=(await cue()).assetId;assert.ok(original);
  await f.stop();
  const db=new DatabaseSync(join(f.dir,'wanderer.sqlite'));
  db.prepare("INSERT INTO voice_profiles(id,name,language,state,created,updated) VALUES ('test-profile','Jerome','en','approved',1,1)").run();
  db.prepare("INSERT INTO voice_profile_versions(id,profile_id,version,state,engine,created,approved_at,revoked_at) VALUES ('test-version','test-profile',1,'approved','zonos3-mini',1,1,NULL)").run();
  db.prepare("INSERT INTO sequence_voices VALUES (?,'@narrator','clone:test-version') ON CONFLICT(project_id,identity) DO UPDATE SET voice=excluded.voice").run(s.id);
  db.close();
  await f.restart();
  const words=async body=>{const r=await f.post(s.scope+'/narration-words',{sequenceId:id,...body});
    if(r.status!==202)return r;
    await until(async()=>(await job(f,r.body.id))?.state!=='running','words job',60000);
    return {...r,job:await job(f,r.body.id)};};
  return {f,s,sheet,cue,id,script,original,spoken,words,breakVoice:()=>{fail=true;}};
}
const text=async(x)=>(await x.sheet()).shots.flatMap(q=>q.sequences).find(q=>q.id===x.id).description;

test('new words are spoken as a draft, and nothing changes until it is used',async t=>{
  const x=await setup(t);
  const r=await x.words({words:'Sato reaches a hidden village.'});
  assert.equal(r.status,202);assert.equal(r.job.state,'completed',JSON.stringify(r.job));
  assert.deepEqual(x.spoken,['Sato reaches a hidden village.']);
  const cue=await x.cue();
  assert.equal(cue.draft.words,'Sato reaches a hidden village.');assert.ok(cue.draft.assetId);assert.equal(cue.draft.duration,1);
  assert.equal(cue.assetId,x.original);
  assert.equal(await text(x),x.script);
});

test('using the draft makes the line say the new words, with the new recording',async t=>{
  const x=await setup(t);
  await x.words({words:'Sato reaches a hidden village.'});
  const draft=(await x.cue()).draft.assetId;
  const r=await x.words({accept:true,assetId:draft});
  assert.equal(r.status,200,JSON.stringify(r.body));
  const cue=await x.cue();
  assert.equal(cue.assetId,draft);assert.equal(cue.draft,null);assert.equal(cue.scriptWords,x.script);
  assert.equal(await text(x),'Sato reaches a hidden village.');
  const sheet=await x.sheet();
  assert.equal(sheet.syncReport.rows.find(q=>q.cueId===x.id).text,'Sato reaches a hidden village.');
  assert.match(JSON.stringify(sheet.captions.cues.find(q=>q.sequenceId===x.id).cues),/hidden/);
});

test('the script, the approved plan and every other line are untouched',async t=>{
  const x=await setup(t);
  const plan=(await x.f.get('/projects/'+x.s.id+'/creative')).body.draft,before=await x.sheet();
  await x.words({words:'Sato reaches a hidden village.'});
  await x.words({accept:true,assetId:(await x.cue()).draft.assetId});
  const after=await x.sheet();
  assert.deepEqual((await x.f.get('/projects/'+x.s.id+'/creative')).body.draft,plan);
  const others=sheet=>sheet.shots.flatMap(q=>q.sequences).filter(q=>q.id!==x.id);
  assert.deepEqual(others(after),others(before));
  assert.deepEqual((after.assets??[]).map(a=>a.fingerprint),(before.assets??[]).map(a=>a.fingerprint),'no artwork needs remaking');
});

test('rejecting the draft leaves the line as it was',async t=>{
  const x=await setup(t);
  await x.words({words:'Something else.'});
  assert.equal((await x.words({reject:true})).status,200);
  const cue=await x.cue();
  assert.equal(cue.draft,null);assert.equal(cue.assetId,x.original);assert.equal(await text(x),x.script);
});

test("going back to the script's words brings the earlier recording back",async t=>{
  const x=await setup(t);
  await x.words({words:'Sato reaches a hidden village.'});
  await x.words({accept:true,assetId:(await x.cue()).draft.assetId});
  assert.equal((await x.words({script:true})).status,200);
  const cue=await x.cue();
  assert.equal(await text(x),x.script);assert.equal(cue.assetId,x.original);assert.equal(cue.scriptWords,null);
});

test('edited words and their recording survive a restart',async t=>{
  const x=await setup(t);
  await x.words({words:'Sato reaches a hidden village.'});
  const draft=(await x.cue()).draft.assetId;
  await x.words({accept:true,assetId:draft});
  await x.f.stop();await x.f.restart();
  assert.equal((await x.cue()).assetId,draft);assert.equal(await text(x),'Sato reaches a hidden village.');
});

test('trim and speed work on a line with edited words',async t=>{
  const x=await setup(t);
  await x.words({words:'Sato reaches a hidden village.'});
  const draft=(await x.cue()).draft.assetId;
  await x.words({accept:true,assetId:draft});
  const r=await x.f.post(x.s.scope+'/audio-fit',{sequenceId:x.id,trimStart:0,trimEnd:.9,speed:1.1});
  assert.equal(r.status,202,JSON.stringify(r.body));
  await until(async()=>(await job(x.f,r.body.id))?.state!=='running','fit',60000);
  assert.equal((await x.cue()).fit.original,draft);
});

test('a voice that fails changes nothing and says why',async t=>{
  const x=await setup(t);x.breakVoice();
  const r=await x.words({words:'Something else.'});
  assert.equal(r.job.state,'failed');assert.match(r.job.detail,/voice engine stopped/);
  const cue=await x.cue();assert.equal(cue.draft,null);assert.equal(cue.assetId,x.original);
});

test('empty or over-long words, and a stale draft, are refused',async t=>{
  const x=await setup(t);
  for(const words of ['','   ','a'.repeat(501)])assert.equal((await x.words({words})).status,400);
  assert.equal((await x.words({accept:true,assetId:'not-a-draft'})).status,409);
  assert.equal((await x.f.post(x.s.scope+'/narration-words',{sequenceId:'nope',words:'Hello.'})).status,404);
  assert.deepEqual(x.spoken,[]);
});

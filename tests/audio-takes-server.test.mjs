import assert from 'node:assert/strict';
import test from 'node:test';
import {app,until,job} from './helpers/app-fixtures.mjs';
import {sequenceControlFixture} from './helpers/sequence-control-fixture.mjs';
import {synthAmbience} from '../app/server/audio/engine.mjs';
import {DatabaseSync} from 'node:sqlite';
import {join} from 'node:path';
import {legacyAudioKey} from '../app/server/sequence/audio.mjs';

// Phase 1 recording reliability, end to end with imported WAV files only (no speech engine, no AI).
async function cueSetup(t){
  const f=await app(t),setup=await sequenceControlFixture(f,{shotLengths:[4,3,3,2],duration:12,audio:true});
  const sceneId=(await f.state()).scenes.find(s=>s.project_id===setup.id).id;
  const sheet=async()=>(await f.get(setup.scope)).body;
  const cue=async id=>(await sheet()).audio.find(a=>a.id===id);
  const narration=(await sheet()).audio.filter(a=>a.kind==='narration');
  let n=0;
  async function importWav(seconds){
    // Different lengths give different files, so each import is its own recording.
    const body=synthAmbience(seconds+(n++)*0.001),known=new Set((await f.state()).assets.map(a=>a.id));
    const r=await fetch(f.url()+'/api/scenes/'+sceneId+'/sound/import/effect',{method:'POST',headers:{'x-wanderer':'1','content-type':'audio/wav','x-file-name':'take'+n},body});
    assert.equal(r.status,201,await r.clone().text());
    return (await f.state()).assets.find(a=>!known.has(a.id)&&a.mime==='audio/wav'&&a.scene_id===sceneId).id;
  }
  async function assign(sequenceId,seconds,expected='completed'){
    const sourceId=await importWav(seconds);
    const r=await f.post(setup.scope+'/audio',{sourceId,sequenceId});
    if(r.status!==202)return r;
    await until(async()=>(await job(f,r.body.id))?.state!=='running','audio cue did not finish',60000);
    assert.equal((await job(f,r.body.id)).state,expected);
    return {status:202,sourceId};
  }
  return {f,setup,sheet,cue,narration,assign,importWav,sceneId};
}

test('speech longer than its slot is kept with its true length, flagged, and blocks preview instead of being refused',async t=>{
  const {f,setup,cue,narration,assign}=await cueSetup(t);
  const id=narration[0].id,slot=setup.shot.sequences.find(s=>s.id===id);
  const seconds=slot.end-slot.start+1.5;
  await assign(id,seconds);
  const item=await cue(id);
  assert.equal(item.hasAudio,true);
  assert.ok(item.duration>seconds-.1,'true length kept, not cut to the slot ('+item.duration+')');
  assert.equal(item.overlong,true);
  const preview=await f.post(`/projects/${setup.id}/sequences/preview`,{all:true,fps:30});
  assert.equal(preview.status,409);
  assert.match(preview.body.error??JSON.stringify(preview.body),/longer than/i);
});

test('a new recording over an existing one waits for acceptance, and is not made twice',async t=>{
  const {f,setup,cue,narration,assign}=await cueSetup(t);
  const id=narration[0].id;
  await assign(id,1);
  const first=(await cue(id)).assetId;
  assert.ok(first,'the first take is accepted at once');
  await assign(id,1.2);
  let item=await cue(id);
  assert.equal(item.assetId,first,'the active take is unchanged');
  assert.ok(item.pending?.assetId&&item.pending.assetId!==first,'the new take waits');
  const second=await f.post(setup.scope+'/audio',{sequenceId:id,replaceSpeech:true});
  assert.equal(second.status,409,'a waiting take is not generated twice');
  assert.equal((await f.post(setup.scope+'/audio-accept',{sequenceId:id,assetId:'not-it'})).status,409);
  const accepted=await f.post(setup.scope+'/audio-accept',{sequenceId:id,assetId:item.pending.assetId});
  assert.equal(accepted.status,200,JSON.stringify(accepted.body));
  item=await cue(id);
  assert.equal(item.assetId,accepted.body.assetId);
  assert.equal(item.pending,null);
  assert.ok(item.versions.some(v=>v.assetId===first),'the earlier take stays in history');
  await assign(id,1.4);
  item=await cue(id);
  assert.equal((await f.post(setup.scope+'/audio-discard',{sequenceId:id,assetId:item.pending.assetId})).status,200);
  item=await cue(id);
  assert.equal(item.pending,null);
  assert.equal(item.assetId,accepted.body.assetId);
});

test('after a voice change the approved take keeps playing, and a new take replaces it only when accepted',async t=>{
  const {f,setup,cue,narration,assign}=await cueSetup(t);
  const id=narration[0].id;
  await assign(id,1);
  const before=await cue(id);
  assert.equal((await f.post(setup.scope+'/voice',{sequenceId:id,voice:'cmu_us_kal'})).status,200);
  const changed=await cue(id);
  assert.equal(changed.hasAudio,true);
  assert.equal(changed.assetId,before.assetId);
  await assign(id,1.2);
  const waiting=await cue(id);
  assert.equal(waiting.assetId,before.assetId);
  assert.equal((await f.post(setup.scope+'/audio-accept',{sequenceId:id,assetId:waiting.pending.assetId})).status,200);
  const after=await cue(id);
  assert.notEqual(after.assetId,before.assetId);
  const earlier=after.versions.find(v=>v.assetId===before.assetId);
  assert.ok(earlier,'the earlier take is listed');
  assert.equal((await f.post(setup.scope+'/audio-restore',{sequenceId:id,versionId:earlier.id})).status,200);
  assert.equal((await cue(id)).assetId,before.assetId);
});

test('a take for other words is refused for another cue, whatever the request says',async t=>{
  const {f,setup,cue,narration,assign}=await cueSetup(t);
  const [a,b]=narration;
  await assign(a.id,1);
  const take=(await cue(a.id)).assetId;
  const r=await f.post(setup.scope+'/audio-restore',{sequenceId:b.id,assetId:take,acceptDifferences:true});
  assert.equal(r.status,409);
  assert.equal((await cue(b.id)).hasAudio,false);
});

test('every take is listed, not only the latest twelve',async t=>{
  const {f,setup,cue,narration,assign}=await cueSetup(t);
  const id=narration[0].id;
  await assign(id,1);
  for(let i=0;i<13;i++){
    await assign(id,1+i/100);
    const waiting=(await cue(id)).pending;
    assert.equal((await f.post(setup.scope+'/audio-accept',{sequenceId:id,assetId:waiting.assetId})).status,200);
  }
  assert.equal((await cue(id)).versions.length,13);
});

test('recordings saved under the earlier key format are carried over and keep their settings',async t=>{
  const {f,setup,cue,narration,assign}=await cueSetup(t);
  const id=narration[0].id,plan=setup.shot.sequences.find(x=>x.id===id);
  await assign(id,1);
  const before=await cue(id);
  await f.stop();
  const db=new DatabaseSync(join(f.dir,'wanderer.sqlite'));
  const row=db.prepare('SELECT key,metadata FROM sequence_audio WHERE sequence_id=?').get(id);
  const {spec:_,...old}=JSON.parse(row.metadata);
  db.prepare('UPDATE sequence_audio SET key=?,metadata=? WHERE sequence_id=?').run(legacyAudioKey(plan,'English'),JSON.stringify(old),id);
  // An earlier project had its recordings made with the local voice, which is what the default stays for it.
  db.prepare("INSERT INTO sequence_default_engine VALUES ((SELECT project_id FROM sequence_audio WHERE sequence_id=?),'local') ON CONFLICT(project_id) DO UPDATE SET kind='local'").run(id);
  db.close();
  await f.restart();
  const after=await cue(id);
  assert.equal(after.hasAudio,true,'the saved recording still matches its cue');
  assert.equal(after.assetId,before.assetId);
  const check=new DatabaseSync(join(f.dir,'wanderer.sqlite'));
  assert.ok(JSON.parse(check.prepare('SELECT metadata FROM sequence_audio WHERE sequence_id=?').get(id).metadata).spec,'the words it was made for are now recorded');
  check.close();
});

test('after a replan changes a cue id, the old take is offered for the same words and only then',async t=>{
  const {f,setup,cue,narration,assign}=await cueSetup(t);
  const id=narration[0].id;
  await assign(id,1);
  const take=(await cue(id)).assetId;
  const base='/projects/'+setup.id,snapshot=(await f.state()).creative[setup.id];
  const unlocked=await f.post(base+'/creative/unlock',{version:snapshot.version});
  assert.equal(unlocked.status,200,JSON.stringify(unlocked.body));
  const draft=structuredClone(unlocked.body.draft),renamed=id+'-again';
  const shot=draft.scenes[0].production.shots[0];
  shot.sequences.find(x=>x.id===id).id=renamed;
  const saved=await f.post(base+'/creative/draft',{version:unlocked.body.version,draft});
  assert.equal(saved.status,200,JSON.stringify(saved.body));
  assert.equal((await f.post(base+'/creative/approve',{version:saved.body.version})).status,200);
  const moved=await cue(renamed);
  assert.equal(moved.hasAudio,false);
  const offered=moved.versions.find(v=>v.assetId===take);
  assert.ok(offered?.moved,'the take saved under the old id is offered');
  assert.equal((await f.post(setup.scope+'/audio-restore',{sequenceId:renamed,assetId:take})).status,200);
  assert.equal((await cue(renamed)).assetId,take);
});

test('regenerate speaks lines that already have a recording, and skips lines waiting for review',async t=>{
  const {f,setup,narration,assign,cue}=await cueSetup(t);
  const id=narration[0].id;
  await assign(id,1);
  const plain=await f.post(setup.scope+'/audio',{sequenceId:id,speechOnly:true});
  assert.equal(plain.status,409,'without regenerate a recorded line needs nothing');
  const again=await f.post(setup.scope+'/audio',{sequenceId:id,speechOnly:true,regenerate:true});
  assert.equal(again.status,202,JSON.stringify(again.body));
  await until(async()=>(await job(f,again.body.id))?.state!=='running','regenerate did not finish',60000);
  assert.ok((await cue(id)).assetId,'the current recording is untouched');
  await assign(id,1.2);
  const waiting=await f.post(setup.scope+'/audio',{sequenceId:id,speechOnly:true,regenerate:true});
  assert.equal(waiting.status,409,'a line waiting for review is not regenerated');
  // Asked for by name, a waiting line is spoken again too: the new take waits in its place and the earlier one stays in the line's history.
  const before=await cue(id),earlier=before.pending.assetId;
  const redo=await f.post(setup.scope+'/audio',{sequenceId:id,speechOnly:true,regenerate:true,includeWaiting:true});
  assert.equal(redo.status,202,JSON.stringify(redo.body));
  await until(async()=>(await job(f,redo.body.id))?.state!=='running','regenerate did not finish',60000);
  const after=await cue(id),made=await job(f,redo.body.id);
  if(made.state==='completed'){assert.notEqual(after.pending.assetId,earlier);assert.ok(after.versions.some(v=>v.assetId===earlier),'the earlier take is kept');}
  else assert.equal(after.pending.assetId,earlier,'if nothing could be spoken, the waiting take stays');
  assert.equal(after.assetId,before.assetId,'the recording in the video is untouched');
  // Every waiting recording can be approved at once.
  const all=await f.post(setup.scope+'/audio-accept',{all:true});assert.equal(all.status,200,JSON.stringify(all.body));const now=await cue(id);assert.equal(now.assetId,after.pending.assetId);assert.equal(now.pending,null);
  assert.equal((await f.post(setup.scope+'/audio-accept',{all:true})).status,409);
});

test('a line that still plays an earlier voice is pointed out, and only those are recorded again',async t=>{
  const {f,setup,sheet,cue,narration,assign}=await cueSetup(t),[one,two]=narration;
  await assign(one.id,1);await assign(two.id,1);
  assert.equal((await sheet()).audio.filter(a=>a.otherVoice).length,0,'an uploaded recording was made by no voice here');
  const again=()=>f.post(setup.scope+'/audio',{speechOnly:true,regenerate:true,otherVoice:true});
  assert.equal((await again()).status,409);
  const db=new DatabaseSync(join(f.dir,'wanderer.sqlite'));
  db.prepare("UPDATE sequence_audio SET metadata=json_set(metadata,'$.source','Edge online voice','$.spec.voice','edge:fil-PH-BlessicaNeural') WHERE sequence_id=?").run(one.id);db.close();
  assert.equal((await cue(one.id)).otherVoice,true);assert.equal((await cue(two.id)).otherVoice,false);
  const made=await again();assert.equal(made.status,202,JSON.stringify(made.body));
  await until(async()=>(await job(f,made.body.id))?.state!=='running','it did not finish',60000);
  assert.equal((await job(f,made.body.id)).total,1);assert.ok((await cue(one.id)).assetId,'the recording in the video keeps playing');
});

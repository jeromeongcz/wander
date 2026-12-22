import assert from 'node:assert/strict';
import test from 'node:test';
import {app,until,job} from './helpers/app-fixtures.mjs';
import {sequenceControlFixture} from './helpers/sequence-control-fixture.mjs';
import {synthAmbience} from '../app/server/audio/engine.mjs';
import {DatabaseSync} from 'node:sqlite';
import {readFile} from 'node:fs/promises';
import {join} from 'node:path';

// D1: which take a cue plays is a decision the person made. Changing the voice, or generating, never changes it.
async function setup(t,{cloneSpeech,ambience=false}={}){
  const f=await app(t,{cloneSpeech}),s=await sequenceControlFixture(f,{shotLengths:[4,3,3,2],duration:12,audio:true,ambience});
  const sceneId=(await f.state()).scenes.find(x=>x.project_id===s.id).id;
  const sheet=async()=>(await f.get(s.scope)).body;
  const cue=async id=>(await sheet()).audio.find(a=>a.id===id);
  const id=(await sheet()).audio.find(a=>a.kind==='narration').id;
  let n=0;
  async function assign(seconds){
    const body=synthAmbience(seconds+(n++)*0.001),known=new Set((await f.state()).assets.map(a=>a.id));
    const up=await fetch(f.url()+'/api/scenes/'+sceneId+'/sound/import/effect',{method:'POST',headers:{'x-wanderer':'1','content-type':'audio/wav','x-file-name':'take'+n},body});
    assert.equal(up.status,201);
    const sourceId=(await f.state()).assets.find(a=>!known.has(a.id)&&a.mime==='audio/wav'&&a.scene_id===sceneId).id;
    await run({sourceId,sequenceId:id});
  }
  async function run(body,expected='completed'){
    const r=await f.post(s.scope+'/audio',body);
    assert.equal(r.status,202,JSON.stringify(r.body));
    await until(async()=>(await job(f,r.body.id))?.state!=='running','audio job did not finish',60000);
    assert.equal((await job(f,r.body.id)).state,expected);
    return r.body.id;
  }
  const voice=async v=>{const r=await f.post(s.scope+'/voice',{sequenceId:id,voice:v});assert.equal(r.status,200,JSON.stringify(r.body));};
  async function useClone({revoked=false}={}){
    await f.stop();
    const db=new DatabaseSync(join(f.dir,'wanderer.sqlite'));
    db.prepare("INSERT INTO voice_profiles(id,name,language,state,created,updated) VALUES ('test-profile','Jerome','en','approved',1,1)").run();
    db.prepare("INSERT INTO voice_profile_versions(id,profile_id,version,state,engine,created,approved_at,revoked_at) VALUES ('test-version','test-profile',1,'approved','zonos3-mini',1,1,?)").run(revoked?1:null);
    db.prepare("INSERT INTO sequence_voices VALUES (?,'@narrator','clone:test-version') ON CONFLICT(project_id,identity) DO UPDATE SET voice=excluded.voice").run(s.id);
    db.close();
    await f.restart();
  }
  return {f,s,sheet,cue,id,assign,run,voice,useClone};
}
const clone=async()=>({bytes:synthAmbience(1),duration:1,phones:[],visemes:[],engine:'ZONOS3-Mini'});

test('scene voice generation targets speech only and keeps every generated take pending',async t=>{
  const {f,s,sheet,run,useClone}=await setup(t,{cloneSpeech:clone,ambience:true});
  await useClone();
  const before=await sheet(),sceneId=before.shots[0].sceneId;
  const speech=before.audio.filter(item=>item.kind==='narration'&&before.shots.some(shot=>shot.id===item.shotId&&shot.sceneId===sceneId));
  assert.ok(speech.length>0);
  await run({sceneId,speechOnly:true});
  const after=await sheet();
  assert.ok(speech.every(item=>after.audio.find(cue=>cue.id===item.id)?.pending?.assetId));
  assert.ok(speech.every(item=>!after.audio.find(cue=>cue.id===item.id)?.hasAudio));
  assert.ok(after.audio.filter(item=>item.kind==='ambience').every(item=>!item.pending&&!item.hasAudio));
  assert.equal((await f.post(s.scope+'/audio',{sceneId,speechOnly:true})).status,409,'waiting takes are not overwritten');
});

test('scene cue reports the pinned cloned engine instead of a fixed Zonos label',async t=>{
  const {f,s,sheet,useClone}=await setup(t,{cloneSpeech:clone});
  await useClone();
  await f.stop();
  const db=new DatabaseSync(join(f.dir,'wanderer.sqlite'));
  db.prepare("UPDATE voice_profile_versions SET engine='voxcpm2' WHERE id='test-version'").run();db.close();
  await f.restart();
  let current=await sheet();
  assert.equal(current.audio.find(item=>item.kind==='narration').engine,'voxcpm2');
  assert.equal(current.voiceOptions.find(item=>item.id==='clone:test-version').engine,'voxcpm2');
  await f.stop();
  const studio=new DatabaseSync(join(f.dir,'wanderer.sqlite'));
  studio.prepare("UPDATE voice_profile_versions SET engine='voicestudio' WHERE id='test-version'").run();studio.close();
  await f.restart();current=await sheet();
  assert.equal(current.audio.find(item=>item.kind==='narration').engine,'voicestudio');
  assert.equal(current.voiceOptions.find(item=>item.id==='clone:test-version').engine,'voicestudio');
});

test('a chosen scene voice applies to its shots while a shot override stays explicit',async t=>{
  const {f,s,sheet}=await setup(t);
  const before=await sheet(),narration=before.audio.filter(item=>item.kind==='narration');
  const sceneId=before.shots[0].sceneId,first=narration.find(item=>item.shotId===before.shots[0].id);
  assert.ok(first);
  assert.equal((await f.post(s.scope+'/voice-override',{sequenceId:first.id,scope:'scene',voice:'cmu_us_kal'})).status,200);
  let rows=(await sheet()).audio.filter(item=>item.kind==='narration'&&before.shots.some(shot=>shot.id===item.shotId&&shot.sceneId===sceneId));
  assert.ok(rows.length>1);assert.ok(rows.every(item=>item.voice==='cmu_us_kal'));
  assert.equal((await f.post(s.scope+'/voice-override',{sequenceId:first.id,scope:'shot',voice:'cmu_us_awb'})).status,200);
  rows=(await sheet()).audio.filter(item=>item.kind==='narration'&&before.shots.some(shot=>shot.id===item.shotId&&shot.sceneId===sceneId));
  assert.equal(rows.find(item=>item.id===first.id).voice,'cmu_us_awb');
  assert.ok(rows.filter(item=>item.id!==first.id).every(item=>item.voice==='cmu_us_kal'));
});

test('changing the narrator voice leaves the approved take playing, byte for byte',async t=>{
  const {f,cue,id,assign,voice}=await setup(t);
  await assign(1);
  const before=await cue(id),bytes=await readFile(join(f.dir,'media',before.assetId));
  await voice('cmu_us_kal');
  const after=await cue(id);
  assert.equal(after.hasAudio,true);
  assert.equal(after.assetId,before.assetId);
  assert.equal(after.voice,'cmu_us_kal','the new voice is selected for what is made next');
  assert.deepEqual(await readFile(join(f.dir,'media',after.assetId)),bytes);
});

test('changing pace and pauses leaves the approved take playing',async t=>{
  const {f,s,cue,id,assign}=await setup(t);
  await assign(1);
  const before=(await cue(id)).assetId;
  assert.equal((await f.post(s.scope+'/voice-delivery',{sequenceId:id,pace:.8,pause:500})).status,200);
  assert.equal((await cue(id)).assetId,before);
});

test('the approved take is still there after a restart under the new voice',async t=>{
  const {f,cue,id,assign,voice}=await setup(t);
  await assign(1);
  const before=(await cue(id)).assetId;
  await voice('cmu_us_kal');
  await f.stop();await f.restart();
  assert.equal((await cue(id)).assetId,before);
});

test('a recording made after a voice change waits beside the approved take; approving swaps them and keeps the old one',async t=>{
  const {f,s,cue,id,assign,voice}=await setup(t);
  await assign(1);
  const first=(await cue(id)).assetId;
  await voice('cmu_us_kal');
  await assign(1.2);
  let item=await cue(id);
  assert.equal(item.assetId,first);
  assert.ok(item.pending&&item.pending.assetId!==first);
  assert.equal((await f.post(s.scope+'/audio-accept',{sequenceId:id,assetId:item.pending.assetId})).status,200);
  item=await cue(id);
  assert.notEqual(item.assetId,first);
  assert.ok(item.versions.some(v=>v.assetId===first),'the previous take is in history');
});

test('a rejected take goes to history and can be restored',async t=>{
  const {f,s,cue,id,assign}=await setup(t);
  await assign(1);
  const first=(await cue(id)).assetId;
  await assign(1.2);
  const waiting=(await cue(id)).pending.assetId;
  assert.equal((await f.post(s.scope+'/audio-discard',{sequenceId:id,assetId:waiting})).status,200);
  let item=await cue(id);
  assert.equal(item.assetId,first);
  assert.equal(item.pending,null);
  const rejected=item.versions.find(v=>v.assetId===waiting);
  assert.ok(rejected,'the rejected take is listed');
  assert.equal(rejected.rejected,true);
  assert.equal((await f.post(s.scope+'/audio-restore',{sequenceId:id,versionId:rejected.id,acceptDifferences:true})).status,200);
  item=await cue(id);
  assert.equal(item.assetId,waiting);
  assert.ok(item.versions.some(v=>v.assetId===first));
});

test('the first take in a cloned voice waits for approval and is not what the cue plays',async t=>{
  const {f,s,cue,id,run,useClone}=await setup(t,{cloneSpeech:clone});
  await useClone();
  await run({sequenceId:id});
  let item=await cue(id);
  assert.equal(item.hasAudio,false,'nothing plays until it is approved');
  assert.ok(item.pending?.assetId);
  assert.equal(item.pending.source,'ZONOS3-Mini');
  const again=await f.post(s.scope+'/audio',{sequenceId:id});
  assert.equal(again.status,409,'a cue with a take waiting is not generated again');
  assert.equal((await f.post(s.scope+'/audio-accept',{sequenceId:id,assetId:item.pending.assetId})).status,200);
  item=await cue(id);
  assert.equal(item.hasAudio,true);
});

test('a cloned take for a cue that already has approved audio waits, and records the voice version that made it',async t=>{
  const seen=[];
  const {f,cue,id,assign,run,useClone}=await setup(t,{cloneSpeech:async input=>{seen.push(input);return clone();}});
  await assign(1);
  const first=(await cue(id)).assetId;
  await useClone();
  await run({sequenceId:id,replaceSpeech:true});
  const item=await cue(id);
  assert.equal(item.assetId,first);
  assert.ok(item.pending);
  assert.equal(seen[0].versionId,'test-version');
  const db=new DatabaseSync(join(f.dir,'wanderer.sqlite'));
  const meta=JSON.parse(db.prepare('SELECT metadata FROM sequence_audio_pending WHERE sequence_id=?').get(id).metadata);
  db.close();
  assert.equal(meta.spec.voice,'clone:test-version');
});

test('failed cloned generation leaves the approved take unchanged',async t=>{
  const {cue,id,assign,run,useClone}=await setup(t,{cloneSpeech:async()=>{throw new Error('out of memory');}});
  await assign(1);
  const before=await cue(id);
  await useClone();
  await run({sequenceId:id,replaceSpeech:true},'failed');
  const after=await cue(id);
  assert.equal(after.assetId,before.assetId);
  assert.equal(after.pending,null);
});

test('a cue whose cloned voice had its permission revoked generates nothing, and keeps its approved take',async t=>{
  let called=0;
  const {f,cue,id,assign,run,useClone}=await setup(t,{cloneSpeech:async()=>{called++;return clone();}});
  await assign(1);
  const before=(await cue(id)).assetId;
  await useClone({revoked:true});
  const jobId=await run({sequenceId:id,replaceSpeech:true},'failed');
  assert.equal(called,0);
  assert.match((await job(f,jobId)).detail,/revoked/i);
  assert.equal((await cue(id)).assetId,before);
});

test('cancelled cloned generation leaves the approved take unchanged',async t=>{
  let started;const running=new Promise(r=>{started=r;});
  const {f,s,cue,id,assign,useClone}=await setup(t,{cloneSpeech:({signal})=>new Promise((_,reject)=>{started();signal.addEventListener('abort',()=>reject(signal.reason),{once:true});})});
  await assign(1);
  const before=(await cue(id)).assetId;
  await useClone();
  const r=await f.post(s.scope+'/audio',{sequenceId:id,replaceSpeech:true});
  assert.equal(r.status,202);
  await Promise.race([running,new Promise((_,no)=>setTimeout(()=>no(new Error('cloned generation never started')),15000).unref())]);
  assert.equal((await f.post('/jobs/'+r.body.id+'/cancel',{})).status<300,true);
  await until(async()=>(await job(f,r.body.id))?.state!=='running','job did not stop',20000);
  assert.equal((await cue(id)).assetId,before);
});

test('a restart in the middle of generation leaves the approved take unchanged',async t=>{
  let started;const running=new Promise(r=>{started=r;});
  const {f,s,cue,id,assign,useClone}=await setup(t,{cloneSpeech:({signal})=>new Promise((_,reject)=>{started();signal.addEventListener('abort',()=>reject(signal.reason),{once:true});})});
  await assign(1);
  const before=(await cue(id)).assetId;
  await useClone();
  assert.equal((await f.post(s.scope+'/audio',{sequenceId:id,replaceSpeech:true})).status,202);
  await Promise.race([running,new Promise((_,no)=>setTimeout(()=>no(new Error('cloned generation never started')),15000).unref())]);
  await f.stop();await f.restart();
  const after=await cue(id);
  assert.equal(after.assetId,before);
  assert.equal(after.pending,null);
});

test('while a take is waiting, another one cannot take its place',async t=>{
  const {f,s,cue,id,assign,run}=await setup(t);
  await assign(1);
  await assign(1.2);
  const earlier=(await cue(id)).pending.assetId;
  const refused=await f.post(s.scope+'/audio',{sequenceId:id,replaceSpeech:true});
  assert.equal(refused.status,409);
  assert.equal((await cue(id)).pending.assetId,earlier);
});

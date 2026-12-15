import assert from 'node:assert/strict';
import test from 'node:test';
import {DatabaseSync} from 'node:sqlite';
import {join} from 'node:path';
import {app,until,job} from './helpers/app-fixtures.mjs';
import {sequenceControlFixture} from './helpers/sequence-control-fixture.mjs';
import {multiSpeakerRecording} from './helpers/synthetic-recording.mjs';

// External audio Phase 6: a project made before these phases reopens with its recordings, approvals and windows intact.
async function withRecording(t){
  const f=await app(t),s=await sequenceControlFixture(f,{shotLengths:[4,3,3,2],duration:12,audio:true});
  const sheet=async()=>(await f.get(s.scope)).body;
  const cues=(await sheet()).audioPlan.scenes.flatMap(x=>x.shots.flatMap(q=>q.cues));
  const up=await fetch(f.url()+'/api/projects/'+s.id+'/audio-sources',{method:'POST',headers:{'x-wanderer':'1','content-type':'audio/wav','x-file-name':'s.wav','x-source-scope':'project','x-source-scenes':'%5B%5D'},body:multiSpeakerRecording(cues,12,()=>220)});
  const {id}=await up.json();
  await until(async()=>(await f.get('/projects/'+s.id+'/audio-sources')).body[0].status==='ready','not analysed',30000);
  await f.post(s.scope+'/source-windows',{sourceId:id,windows:cues.map(c=>({sequenceId:c.id,start:c.start,end:c.end}))});
  const run=await f.post(s.scope+'/source-apply',{sourceId:id,sequenceIds:cues.map(c=>c.id)});
  await until(async()=>(await job(f,run.body.id))?.state!=='running','apply did not finish',60000);
  return {f,s,sheet,cues,id};
}

test('restarting keeps recordings, windows, takes and the report exactly as they were',async t=>{
  const {f,s,sheet,id}=await withRecording(t);
  const before=await sheet(),sources=(await f.get('/projects/'+s.id+'/audio-sources')).body;
  await f.stop();await f.restart();
  const after=await sheet();
  assert.deepEqual(after.audio.map(a=>[a.id,a.assetId,a.duration,a.hasAudio]),before.audio.map(a=>[a.id,a.assetId,a.duration,a.hasAudio]));
  assert.deepEqual(after.syncReport,before.syncReport);
  assert.deepEqual((await f.get('/projects/'+s.id+'/audio-sources')).body.map(x=>[x.id,x.status,x.windows]),sources.map(x=>[x.id,x.status,x.windows]));
  assert.equal((await fetch(f.url()+'/api/assets/'+id)).status,200,'the original recording is still served');
});

test('a database from the Phase 2 build gains the Phase 3 columns and keeps its windows applied',async t=>{
  const {f,s,sheet,cues}=await withRecording(t);
  const before=(await f.get('/projects/'+s.id+'/audio-sources')).body[0].windows;
  await f.stop();
  const raw=new DatabaseSync(join(f.dir,'wanderer.sqlite'));
  raw.exec('ALTER TABLE audio_source_windows DROP COLUMN method;ALTER TABLE audio_source_windows DROP COLUMN confidence;DROP TABLE audio_source_words;');
  raw.close();
  await f.restart();
  const after=(await f.get('/projects/'+s.id+'/audio-sources')).body[0].windows;
  assert.equal(after.length,cues.length);
  assert.ok(after.every(w=>w.method==='manual'&&w.applied===true),'older windows count as manual and stay applied');
  assert.deepEqual(after.map(w=>[w.sequenceId,w.start,w.end]),before.map(w=>[w.sequenceId,w.start,w.end]));
  assert.ok((await sheet()).syncReport.rows.length>0);
});

test('a project with no recordings is unchanged by the new tables and report',async t=>{
  const f=await app(t),s=await sequenceControlFixture(f,{shotLengths:[4,3,3,2],duration:12,audio:true});
  const sheet=(await f.get(s.scope)).body;
  assert.deepEqual(sheet.sources,[]);
  assert.equal(sheet.syncReport.summary.missing,sheet.syncReport.summary.total);
  await f.stop();await f.restart();
  assert.deepEqual((await f.get(s.scope)).body.audio.map(a=>[a.id,a.hasAudio]),sheet.audio.map(a=>[a.id,a.hasAudio]));
});

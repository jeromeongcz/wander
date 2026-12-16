import assert from 'node:assert/strict';
import test from 'node:test';
import {app,until} from './helpers/app-fixtures.mjs';
import {sequenceControlFixture} from './helpers/sequence-control-fixture.mjs';
import {multiSpeakerRecording,wavOf} from './helpers/synthetic-recording.mjs';

async function setup(t){
  const f=await app(t),s=await sequenceControlFixture(f,{shotLengths:[4,3,3,2],duration:12,audio:true});
  const plan=(await f.get(s.scope)).body.audioPlan.scenes.flatMap(x=>x.shots.flatMap(q=>q.cues));
  const toLibrary=async(bytes,name='narration.wav')=>{
    const r=await fetch(f.url()+'/api/audio-production/library',{method:'POST',headers:{'x-wanderer':'1','content-type':'audio/wav','x-file-name':encodeURIComponent(name)},body:bytes});
    const made=await r.json();
    await until(async()=>(await f.state()).jobs.every(j=>j.state!=='running'),'analysis did not finish',20000);
    return made;
  };
  const use=(body,project=s.id)=>f.post('/projects/'+project+'/audio-sources/from-library',body);
  return {f,s,plan,toLibrary,use};
}

test('a library recording becomes a project recording, with its origin shown, and the library copy stays',async t=>{
  const {f,s,plan,toLibrary,use}=await setup(t);
  const bytes=multiSpeakerRecording(plan,12,cue=>cue.speaker==='Narrator'?220:330);
  const made=await toLibrary(bytes);
  const r=await use({libraryId:made.id,scope:'project'});
  assert.equal(r.status,201,JSON.stringify(r.body));
  assert.equal(r.body.scope,'project');
  assert.equal(r.body.libraryId,made.id);
  assert.match(r.body.name,/narration/);
  const list=await until(async()=>{const l=(await f.get('/projects/'+s.id+'/audio-sources')).body;return l.every(x=>x.status!=='analysing')&&l;},'the recording was not analysed',20000);
  assert.equal(list[0].status,'ready','it is analysed like any uploaded recording');
  const served=Buffer.from(await (await fetch(f.url()+'/api/assets/'+list[0].id)).arrayBuffer());
  assert.ok(served.equals(bytes),'a byte-for-byte copy');
  assert.equal((await f.get('/audio-production/library')).body.some(e=>e.id===made.id),true,'the library file stays');
  assert.equal((await use({libraryId:made.id,scope:'project'})).status,409,'the same file twice is refused');
});

test('only a ready audio file in a format the video understands can be used, for a chosen scope',async t=>{
  const {f,s,plan,toLibrary,use}=await setup(t);
  assert.equal((await use({libraryId:'11111111-1111-4111-8111-111111111111',scope:'project'})).status,404);
  assert.equal((await use({libraryId:7,scope:'project'})).status,400);
  const made=await toLibrary(multiSpeakerRecording(plan,12,()=>220));
  assert.equal((await use({libraryId:made.id,scope:'nope'})).status,400);
  assert.equal((await use({libraryId:made.id,scope:'scenes',scenes:['not-a-scene']})).status,400);
  assert.equal((await use({libraryId:made.id,scope:'project'},'11111111-1111-4111-8111-111111111111')).status,404);
  assert.equal((await f.get('/projects/'+s.id+'/audio-sources')).body.length,0,'nothing was added by the refusals');
});

test('two projects can use the same library recording',async t=>{
  const {f,s,plan,toLibrary,use}=await setup(t);
  const other=await sequenceControlFixture(f,{shotLengths:[4,3,3,2],duration:12,audio:true});
  const made=await toLibrary(multiSpeakerRecording(plan,12,()=>220));
  assert.equal((await use({libraryId:made.id,scope:'project'})).status,201);
  assert.equal((await use({libraryId:made.id,scope:'project'},other.id)).status,201);
  assert.equal((await f.get('/projects/'+s.id+'/audio-sources')).body.length,1);
  await until(async()=>(await f.get('/projects/'+s.id+'/audio-sources')).body.concat((await f.get('/projects/'+other.id+'/audio-sources')).body).every(x=>x.status!=='analysing'),'analysis did not finish',20000);
});

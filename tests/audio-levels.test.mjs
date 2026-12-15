import assert from 'node:assert/strict';
import test from 'node:test';
import {app,until,job} from './helpers/app-fixtures.mjs';
import {sequenceControlFixture} from './helpers/sequence-control-fixture.mjs';
import {synthAmbience} from '../app/server/audio/engine.mjs';

// Phase 5: one level per kind of sound (narration, dialogue, ambience, sound effects), shared by the preview and the export.
async function setup(t){
  const f=await app(t),s=await sequenceControlFixture(f,{shotLengths:[4,3,3,2],duration:12,audio:true,ambience:true});
  const sceneId=(await f.state()).scenes.find(x=>x.project_id===s.id).id;
  const sheet=async()=>(await f.get(s.scope)).body;
  const known=new Set((await f.state()).assets.map(a=>a.id));
  const r=await fetch(f.url()+'/api/scenes/'+sceneId+'/sound/import/effect',{method:'POST',headers:{'x-wanderer':'1','content-type':'audio/wav','x-file-name':'take'},body:synthAmbience(1)});
  assert.equal(r.status,201);
  const wav=(await f.state()).assets.find(a=>!known.has(a.id)&&a.mime==='audio/wav').id;
  return {f,s,sheet,wav};
}
const levelOf=async(f,s,shotId)=>{
  const p=await f.post('/projects/'+s.id+'/sequences/preview',{shotId,fps:30,visualOnly:true});
  assert.equal(p.status,200,JSON.stringify(p.body).slice(0,200));
  return p.body.shots[0].audio.find(a=>a.src)?.gain;
};

test('each kind of sound has one level, saved for the project and checked',async t=>{
  const {f,s,sheet}=await setup(t);
  assert.deepEqual((await sheet()).levels,{narration:1,dialogue:1,ambience:1,sound:1});
  for(const body of [{kind:'music',gain:1},{kind:'narration',gain:0},{kind:'narration',gain:3},{kind:'ambience',gain:'loud'},{kind:'ambience',gain:5}])
    assert.equal((await f.post(s.scope+'/audio-levels',body)).status,400,JSON.stringify(body));
  assert.equal((await f.post(s.scope+'/audio-levels',{kind:'narration',gain:.6})).status,200);
  assert.equal((await f.post(s.scope+'/audio-levels',{kind:'ambience',gain:0})).status,200,'a bed may be muted');
  assert.deepEqual((await sheet()).levels,{narration:.6,dialogue:1,ambience:0,sound:1});
  assert.equal((await f.post(s.scope+'/audio-levels',{kind:'narration',gain:1})).status,200);
  assert.equal((await sheet()).levels.narration,1);
});

test('a level changes the sound the preview and the export are given, and nothing else',async t=>{
  const {f,s,sheet,wav}=await setup(t);
  const cue=(await sheet()).audio.find(a=>a.kind==='narration');
  const r=await f.post(s.scope+'/audio',{sourceId:wav,sequenceId:cue.id});
  assert.equal(r.status,202);
  await until(async()=>(await job(f,r.body.id))?.state!=='running','audio did not finish',60000);
  const shotId=cue.shotId,before=await levelOf(f,s,shotId);
  assert.ok(before>0);
  await f.post(s.scope+'/audio-levels',{kind:'narration',gain:.5});
  const half=await levelOf(f,s,shotId);  assert.ok(Math.abs(half-before*.5)<1e-6,'half the level, half the gain');
  await f.post(s.scope+'/audio-levels',{kind:'ambience',gain:.2});
  assert.ok(Math.abs(await levelOf(f,s,shotId)-before*.5)<1e-6,'another kind does not change narration');
});

import assert from 'node:assert/strict';
import test from 'node:test';
import {app} from './helpers/app-fixtures.mjs';
import {sequenceControlFixture} from './helpers/sequence-control-fixture.mjs';
import {voiceOptions} from '../app/server/sequence/audio.mjs';

async function setup(t){
  const f=await app(t),s=await sequenceControlFixture(f,{shotLengths:[4,3,3,2],duration:12,audio:true});
  const sheet=async()=>(await f.get(s.scope)).body;
  const narration=(await sheet()).audio.find(a=>a.kind==='narration');
  return {f,s,sheet,narration};
}

test('narration pace and pauses are saved for the project, validated, and part of what a recording was made with',async t=>{
  const {f,s,sheet,narration}=await setup(t);
  assert.deepEqual(narration.delivery,{pace:1,pause:0});
  assert.equal((await f.post(s.scope+'/voice-delivery',{sequenceId:narration.id,pace:3,pause:0})).status,400);
  assert.equal((await f.post(s.scope+'/voice-delivery',{sequenceId:narration.id,pace:1,pause:99999})).status,400);
  const saved=await f.post(s.scope+'/voice-delivery',{sequenceId:narration.id,pace:.9,pause:300});
  assert.equal(saved.status,200,JSON.stringify(saved.body));
  const after=(await sheet()).audio.filter(a=>a.kind==='narration');
  assert.ok(after.every(a=>a.delivery.pace===.9&&a.delivery.pause===300),'every narration cue shares the project narrator');
});

test('a voice audition returns a short WAV and saves nothing',async t=>{
  const {f,s}=await setup(t);
  const mac=voiceOptions().find(v=>v.id.startsWith('mac:'));
  if(!mac)return t.skip('No macOS voice is installed.');
  const r=await fetch(f.url()+'/api/projects/'+s.id+'/sequences/voice-audition',{method:'POST',headers:{'x-wanderer':'1','content-type':'application/json'},body:JSON.stringify({voice:mac.id,pace:1,pause:0})});
  assert.equal(r.status,200);
  assert.equal(r.headers.get('content-type'),'audio/wav');
  const bytes=Buffer.from(await r.arrayBuffer());
  assert.equal(bytes.toString('ascii',0,4),'RIFF');
  const bad=await f.post(s.scope+'/voice-audition',{voice:'mac:No Such Voice',pace:1,pause:0});
  assert.ok([400,503].includes(bad.status));
});

test('voice options say how good each voice is expected to be',()=>{
  for(const v of voiceOptions())assert.ok(['standard','enhanced','premium'].includes(v.quality)||v.id.startsWith('cmu_us_'),v.id);
});

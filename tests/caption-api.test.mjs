import assert from 'node:assert/strict';
import test from 'node:test';
import {app} from './helpers/app-fixtures.mjs';
import {recordCue} from './helpers/narration-recording.mjs';
import {sequenceControlFixture} from './helpers/sequence-control-fixture.mjs';

async function setup(t){
  const f=await app(t,{creativeAdapters:{}}),s=await sequenceControlFixture(f,{fullFrame:true,audio:true});
  const sheet=async()=>(await f.get(s.scope)).body;
  const voice=(await sheet()).audio.find(a=>a.kind==='narration'&&a.shotId===s.shot.id);
  await recordCue(f,s,voice.id);
  const shot=async()=>{const r=await f.post(s.scope+'/preview',{shotId:s.shot.id});assert.equal(r.status,200,JSON.stringify(r.body));return r.body.shots[0];};
  const row=async()=>(await sheet()).captions.cues.find(c=>c.sequenceId===voice.id);
  return {f,s,sheet,voice,shot,row};
}

test('a caption style is saved per level, inherited, reset and guarded against stale saves',async t=>{
  const {f,s,sheet,shot}=await setup(t);
  assert.equal((await shot()).captionLook.preset,'storytime','the artwork style brings its own captions');
  const save=(scope,targetId,revision,style)=>f.post(s.scope+'/caption-style',{scope,targetId,revision,style});
  assert.equal((await save('project','',0,{preset:'boxed',position:'top'})).status,200);
  assert.equal((await save('shot',s.shot.id,0,{preset:'outline'})).status,200);
  assert.deepEqual([(await shot()).captionLook.preset,(await shot()).captionLook.position],['outline','top']);
  assert.equal((await save('shot',s.shot.id,0,{preset:'minimal'})).status,409);
  assert.equal((await save('project','',1,{position:1.5})).status,400,'a position off the slider is refused');
  assert.equal((await save('project','',1,{preset:'boxed',position:.4})).status,200,'a position between bottom and top is accepted');
  assert.equal((await save('shot','no-such-shot',0,{preset:'minimal'})).status,404);
  assert.equal((await save('project','',1,{preset:'rainbow'})).status,400);
  const revision=(await sheet()).captions.styles.find(x=>x.scope==='shot').revision;
  assert.equal((await save('shot',s.shot.id,revision,null)).status,200);
  assert.equal((await shot()).captionLook.preset,'boxed');
  await save('shot',s.shot.id,0,{enabled:false});
  assert.deepEqual((await shot()).cues,[]);
});

test('corrected caption text and timing reach the shot, leave the script alone, and can be reset',async t=>{
  const {f,s,voice,shot,row}=await setup(t);
  const before=await row();
  assert.equal(before.edited,false);assert.ok(before.cues.length);
  const save=(revision,cues,assetId=before.assetId)=>f.post(s.scope+'/caption-cues',{sequenceId:voice.id,assetId,revision,cues});
  const first=await save(0,[{start:.5,end:1.5,text:'Corrected words'}]);assert.equal(first.status,200,JSON.stringify([first.body,before]));
  assert.deepEqual((await shot()).cues.map(c=>c.text),['Corrected words']);
  assert.equal((await shot()).cues[0].start,.5);
  assert.equal((await row()).edited,true);
  assert.equal((await f.get(s.scope)).body.shots.find(q=>q.id===s.shot.id).sequences.find(q=>q.id===voice.id).description,
    'The forest grew quiet as the traveler followed the last light.','approved narration is not rewritten');
  assert.equal((await save(0,[{start:0,end:1,text:'x'}])).status,409);
  assert.equal((await save(1,[{start:2,end:1,text:'x'}])).status,400);
  assert.equal((await save(1,[{start:0,end:1,text:'x'}],'00000000-0000-0000-0000-000000000000')).status,409);
  assert.equal((await save(1,null)).status,200);
  assert.deepEqual((await shot()).cues.map(c=>c.text),before.cues.map(c=>c.text));
});

test('Fix All gives quick captions more time, saves it as a correction, and says so when there is nothing to do',async t=>{
  const {f,s,voice,shot,row}=await setup(t),before=await row(),end=before.seconds;
  assert.equal((await f.post(s.scope+'/caption-style',{scope:'project',targetId:'',revision:0,style:{mode:'phrase'}})).status,200);
  assert.equal((await f.post(s.scope+'/caption-fit',{})).status,409,'nothing is too quick');assert.equal((await row()).revision,0);
  assert.equal((await f.post(s.scope+'/caption-cues',{sequenceId:voice.id,assetId:before.assetId,revision:0,cues:[{start:0,end:end-.1,text:'The forest grew'},{start:end-.1,end,text:'quiet tonight.'}]})).status,200);
  const fixed=await f.post(s.scope+'/caption-fit',{});assert.equal(fixed.status,200,JSON.stringify(fixed.body));assert.equal(fixed.body.fixed,1);
  const cues=(await shot()).cues;assert.deepEqual(cues.map(c=>c.text),['The forest grew','quiet tonight.']);assert.ok(cues[1].end-cues[1].start>=.29);
  assert.equal((await row()).revision,2);assert.equal((await f.post(s.scope+'/caption-fit',{})).status,409);
});

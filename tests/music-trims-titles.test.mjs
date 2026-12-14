import assert from 'node:assert/strict';
import test from 'node:test';
import {app} from './helpers/app-fixtures.mjs';
import {sequenceControlFixture} from './helpers/sequence-control-fixture.mjs';
import {validateSettings} from '../app/server/music.mjs';
import {duckCue,musicPlan} from '../app/server/export/master-audio.mjs';

test('music trims are validated: start within 0 to 600 s, end blank or above zero, and a valid span',()=>{
  assert.deepEqual(validateSettings({trimStart:2,trimEnd:9}),{trimStart:2,trimEnd:9});
  assert.deepEqual(validateSettings({trimEnd:null}),{trimEnd:null},'blank end means the end of the file');
  assert.throws(()=>validateSettings({trimStart:-1}));
  assert.throws(()=>validateSettings({trimEnd:0}));
  assert.throws(()=>validateSettings({trimStart:'2'}));
});

test('a trimmed span plays from its start for its length, and loops within the span',()=>{
  const music={duration:20,settings:{gain:0.25,loop:false,duck:false,fadeIn:0,fadeOut:0,trimStart:5,trimEnd:9}};
  const once=musicPlan([],10,music,'m.wav');
  assert.equal(once[0].mediaStart,5,'plays from the trim start');
  assert.ok(Math.abs(once.reduce((n,s)=>n+s.duration,0)-4)<1e-6,'stops at the trim end, 4 s after the start');
  const looped={...music,settings:{...music.settings,loop:true}};
  const repeated=musicPlan([],10,looped,'m.wav');
  assert.ok(Math.abs(repeated.reduce((n,s)=>n+s.duration,0)-10)<1e-6,'loops across the video');
  assert.ok(repeated.every(s=>s.mediaStart>=5-1e-6&&s.mediaStart<=9+1e-6),'every loop stays inside the trimmed span');
});

test('narration and dialogue duck scene beds and sound effects only while someone speaks',()=>{
  const pieces=duckCue({start:0,duration:6,mediaStart:0,volume:0.5,asset:{id:'bed'}},[{start:1,end:3}]);
  assert.deepEqual(pieces.map(p=>[p.start,p.duration,p.mediaStart,p.volume]),[[0,1,0,0.5],[1,2,1,0.18],[3,3,3,0.5]]);
  assert.deepEqual(duckCue({start:0,duration:6,mediaStart:0,volume:0.5,asset:{id:'bed'}},[]).length,1,'no speech, no split');
});

test('title cards in the preview: the scenes move after the intro, the outro follows, and the limits are enforced',async t=>{
  const f=await app(t);
  const approved=await sequenceControlFixture(f,{shotLengths:[4,3,3,2],duration:12});
  const url=`/projects/${approved.id}/sequences/preview`;
  const plain=await f.post(url,{all:true,fps:30});
  assert.equal(plain.status,200,JSON.stringify(plain.body).slice(0,200));
  assert.equal(plain.body.seconds,12);
  assert.equal(plain.body.titles,undefined,'no titles without title text');
  const titled=await f.post(url,{all:true,fps:30,titles:{intro:{text:'Forest',seconds:2},outro:{text:'The end',seconds:1.5}}});
  assert.equal(titled.status,200,JSON.stringify(titled.body).slice(0,200));
  assert.equal(titled.body.seconds,15.5);
  assert.equal(titled.body.titles.leadSeconds,2);
  assert.equal(titled.body.titles.sceneEnd,14);
  assert.equal(titled.body.shots[0].playStart,2,'the first scene starts after the intro');
  const refused=await f.post(url,{all:true,fps:30,titles:{intro:{text:'x'.repeat(121),seconds:2}}});
  assert.equal(refused.status,400);
});

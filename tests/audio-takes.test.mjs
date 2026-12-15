import assert from 'node:assert/strict';
import test from 'node:test';
import {audioKey,legacyAudioKey,takeSpec,compareTake} from '../app/server/sequence/audio.mjs';

// Phase 1 recording reliability: what identifies a recording, and when an older take may be reused.
const seq={kind:'narration',subjectId:'',start:0,end:4,description:'The lantern glowed.',action:'Slow and warm'};
const route={engine:'eSpeak NG',voice:'fil'};

test('a take belongs to the spoken words, speaker, language and voice, not to the direction text or the slot',()=>{
  assert.equal(audioKey(seq,'English'),audioKey({...seq,action:'Fast and loud'},'English'));
  assert.equal(audioKey(seq,'English'),audioKey({...seq,start:2,end:9},'English'));
  assert.notEqual(audioKey(seq,'English'),audioKey({...seq,description:'The lantern went out.'},'English'));
  assert.notEqual(audioKey(seq,'English'),audioKey(seq,'English','mac:Samantha'));
  assert.notEqual(audioKey({...seq,kind:'dialogue',subjectId:'sara'},'English'),audioKey({...seq,kind:'dialogue',subjectId:'tom'},'English'));
});

test('switching the local speech engine for Filipino is a different take',()=>{
  const piper={engine:'Piper',model:'/models/fil.onnx'};
  assert.notEqual(audioKey(seq,'Filipino','cmu_us_slt',route),audioKey(seq,'Filipino','cmu_us_slt',piper));
  assert.equal(audioKey(seq,'Filipino','cmu_us_slt',route),audioKey({...seq,action:'x'},'Filipino','cmu_us_slt',route));
});

test('the earlier key format is still computable so saved recordings can be carried over',()=>{
  assert.notEqual(legacyAudioKey(seq,'English'),audioKey(seq,'English'));
  assert.notEqual(legacyAudioKey(seq,'English'),legacyAudioKey({...seq,action:'Other'},'English'));
});

test('an older take may differ in voice or engine, but never in speaker, words, language or fit',()=>{
  const spec=takeSpec(seq,'English','cmu_us_slt',null);
  const now=takeSpec(seq,'English','mac:Samantha',null);
  assert.deepEqual(compareTake(spec,now,3,4),{differences:['voice'],blocked:null});
  assert.deepEqual(compareTake(spec,spec,3,4),{differences:[],blocked:null});
  assert.match(compareTake({...spec,text:'Another line.'},now,3,4).blocked,/words/);
  assert.match(compareTake({...spec,subjectId:'tom',kind:'dialogue'},{...now,kind:'dialogue',subjectId:'sara'},3,4).blocked,/speaker/);
  assert.match(compareTake({...spec,language:'Filipino'},now,3,4).blocked,/language/);
  assert.match(compareTake(spec,now,5,4).blocked,/longer/);
  assert.match(compareTake(null,now,3,4).blocked,/earlier/);
  assert.deepEqual(compareTake(takeSpec(seq,'Filipino','cmu_us_slt',route),takeSpec(seq,'Filipino','cmu_us_slt',{engine:'Piper',model:'/m.onnx'}),3,4),{differences:['engine'],blocked:null});
});

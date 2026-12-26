import test from 'node:test';
import assert from 'node:assert/strict';
import {mouthAt,shapesOf} from '../app/shared/stick/mouth-shapes.mjs';
import {actorPose} from '../app/shared/stick/motion.mjs';

test('the letters of a word give its mouth shapes, in turn',()=>{
  assert.deepEqual(shapesOf('Mama').map(s=>s[0]),['M','A','M','A']);
  assert.deepEqual(shapesOf('opo').map(s=>s[0]),['O','M','O']);
  assert.deepEqual(shapesOf('ang').map(s=>s[0]),['A']);
  assert.deepEqual(shapesOf('Niño').map(s=>s[0]),['L','E','L','O']);
});
test('lips close for m and rest between words',()=>{
  const words=[{text:'Mama',start:1,end:2},{text:'5',start:2.5,end:3}];
  assert.equal(mouthAt(words,1.01).a,'M');
  assert.equal(mouthAt(words,1.3).a,'A');
  assert.equal(mouthAt(words,2.2).a,'rest');
  assert.equal(mouthAt(words,9).a,'rest');
  assert.ok(mouthAt(words,2.7).a);
});
test('only a line that brings its words shapes the mouth, and silence closes it',()=>{
  const actor={id:'a',x:0,seed:1},pose=(cue,t)=>actorPose(actor,{actions:[],heard:true,cues:[{speakerId:'a',start:0,duration:1,...cue}]},t).gesture.mouth;
  const words=[{text:'opo',start:0,end:1}];
  assert.equal(pose({envelope:Array(20).fill(.3)},.1),undefined);
  assert.equal(pose({envelope:Array(20).fill(.3),words},.1).a,'O');
  assert.equal(pose({envelope:Array(20).fill(0),words},.1),undefined);
});

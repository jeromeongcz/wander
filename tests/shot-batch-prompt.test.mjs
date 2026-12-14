import test from 'node:test';
import assert from 'node:assert/strict';
import {shotBatchPrompt} from '../app/shared/shot-batch-prompt.ts';

test('a shot copies as one batch: header, global rules, then one block per picture with its time',()=>{
  const text=shotBatchPrompt([
    {opening:true,at:0,description:'Eli stands at the stair.',framing:'Full figure',subjects:['Eli','Mara']},
    {opening:false,at:0.75,description:'Eli raises the camera.',focus:'the shutter'},
  ]);
  assert.match(text,/^Generate 2 separate images in sequence\./);
  assert.match(text,/GLOBAL RULES\n- Aspect ratio: 16:9 landscape/);
  assert.match(text,/- Do not create a collage or storyboard grid\./);
  assert.match(text,/IMAGE 1 — Opening Frame \(0\.00s\)\nEli stands at the stair\.\nFraming: Full figure\.\nVisible subjects: Eli, Mara\./);
  assert.match(text,/IMAGE 2 — Keyframe \(0\.75s\)\nEli raises the camera\.\nVisual focus: the shutter\./);
  assert.ok(text.indexOf('IMAGE 1')<text.indexOf('IMAGE 2'));
  assert.ok(text.endsWith('\n'));
});

test('one picture uses the singular, and an empty shot gives no text',()=>{
  assert.match(shotBatchPrompt([{opening:true,at:0,description:'Still.'}]),/^Generate 1 separate image in sequence\./);
  assert.equal(shotBatchPrompt([]),'');
});

test('stray spaces and missing parts are tidied, not printed as empty lines',()=>{
  const text=shotBatchPrompt([{opening:false,at:1.5,description:'  Mara   turns \n away. ',framing:'  ',subjects:['','Nico']}]);
  assert.match(text,/IMAGE 1 — Keyframe \(1\.50s\)\nMara turns away\.\nVisible subjects: Nico\.\n/);
  assert.doesNotMatch(text,/Framing:/);
});

test('a line that already ends in a full stop gets one, not two',()=>{
  const text=shotBatchPrompt([{opening:false,at:2,description:'Still.',framing:'Medium.',preserve:'Lantern stays unlit.'}]);
  assert.doesNotMatch(text,/\.\./);
  assert.match(text,/Framing: Medium\.\n/);
  assert.match(text,/Keep: Lantern stays unlit\.\n/);
});

test('the global rules tell the generator to ask for a missing reference instead of inventing one',()=>{
  const text=shotBatchPrompt([{opening:true,at:0,description:'Still.'}]);
  assert.match(text,/- If a picture needs a character, object or place reference that is not attached, stop and ask me for that reference before making the image\./);
});

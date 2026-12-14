import test from 'node:test';
import assert from 'node:assert/strict';
import {shotBatchPrompt} from '../app/shared/shot-batch-prompt.ts';

const states=[
  {opening:true,at:0,description:'Eli stands at the stair.',framing:'Full figure',subjects:['Eli','Mara']},
  {opening:false,at:0.75,description:'Eli raises the camera.',focus:'the shutter'},
];

test('the shot copies in the sequential template: rules, both phases, validation, then each picture in order',()=>{
  const text=shotBatchPrompt(states,{aspectRatio:'16:9',renderingStyle:'Concept Art'});
  assert.match(text,/^Entire Shot — Sequential Image Generation\n/);
  for(const heading of ['Execution Rules','Phase 1 — Generate the Opening Frame','Phase 2 — Generate All Keyframes','Global Output Requirements','Generation Validation','Image Requests'])
    assert.ok(text.includes(heading),heading);
  assert.ok(text.indexOf('Phase 1')<text.indexOf('Phase 2'));
  assert.ok(text.indexOf('Image Requests')<text.indexOf('IMAGE 1 — Opening Frame (0.00s)'));
  assert.ok(text.indexOf('IMAGE 1 — Opening Frame (0.00s)')<text.indexOf('IMAGE 2 — Keyframe (0.75s)'));
  assert.match(text,/IMAGE 1 — Opening Frame \(0\.00s\)\nEli stands at the stair\.\nFraming: Full figure\.\nVisible subjects: Eli, Mara\./);
  assert.match(text,/IMAGE 2 — Keyframe \(0\.75s\)\nEli raises the camera\.\nVisual focus: the shutter\./);
  assert.match(text,/- Aspect ratio: 16:9/);
  assert.match(text,/- Rendering style: Concept Art/);
  assert.ok(text.endsWith('using the opening frame as the permanent visual foundation.\n'));
});

test('the reference rule is in the execution rules: ask for a missing reference, do not invent one',()=>{
  const text=shotBatchPrompt(states);
  assert.match(text,/- If a required character, object or place reference is not attached, stop and ask me for that reference before generating that image\. Do not invent a substitute\./);
});

test('an unset style or aspect ratio is stated, not invented; an empty shot gives no text',()=>{
  const text=shotBatchPrompt([{opening:true,at:0,description:'Still.'}]);
  assert.match(text,/- Rendering style: Not set in the project/);
  assert.match(text,/- Aspect ratio: 16:9/);
  assert.equal(shotBatchPrompt([]),'');
});

test('stray spaces and missing parts are tidied, and a line keeps one full stop',()=>{
  const text=shotBatchPrompt([{opening:false,at:1.5,description:'  Mara   turns \n away. ',framing:'Medium.',subjects:['','Nico'],preserve:'Lantern stays unlit.'}]);
  assert.match(text,/IMAGE 1 — Keyframe \(1\.50s\)\nMara turns away\.\nFraming: Medium\.\nVisible subjects: Nico\.\nKeep: Lantern stays unlit\.\n/);
  assert.doesNotMatch(text,/\.\./);
});

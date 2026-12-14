import test from 'node:test';
import assert from 'node:assert/strict';
import {shotBatchPrompt,SHOT_PROMPT_HEADINGS} from '../app/shared/shot-batch-prompt.ts';

const states=[
  {opening:true,at:0,description:'Eli stands at the stair.',framing:'Full figure',subjects:['Eli','Mara']},
  {opening:false,at:0.75,description:'Eli raises the camera.',focus:'the shutter'},
];
const references=[{file:'Eli.jpg',name:'Eli',kind:'character'},{file:'Stair.png',name:'Stair',kind:'environment'}];

test('every section of the template is there once, in order, then each picture in order',()=>{
  const lines=shotBatchPrompt(states,{aspectRatio:'16:9',renderingStyle:'Illustrated',artisticDirection:'Soft cel shading',references}).split('\n');
  const at=SHOT_PROMPT_HEADINGS.map(heading=>lines.indexOf(heading));
  assert.ok(at.every((position,index)=>position>=0&&(!index||position>at[index-1])),JSON.stringify(at));
  const text=lines.join('\n');
  assert.match(text,/Image Requests\nIMAGE 1 — Opening Frame \(0\.00s\)\nEli stands at the stair\.\nFraming: Full figure\.\nVisible subjects: Eli, Mara\.\n\nIMAGE 2 — Keyframe \(0\.75s\)\nEli raises the camera\.\nVisual focus: the shutter\./);
  assert.match(text,/- Aspect ratio: 16:9\n- Rendering style: Illustrated\n- Artistic direction: Soft cel shading/);
  assert.match(text,/Required Reference Attachments\n- Eli\.jpg — Eli \(character reference\)\n- Stair\.png — Stair \(environment reference\)/);
});

test('the pictures are packaged as a ZIP named the way the batch upload reads it',()=>{
  const text=shotBatchPrompt(states);
  assert.match(text,/one ZIP file/);assert.match(text,/IMAGE-1\.png, IMAGE-2\.png/);
});

test('what the project has not set is said, not invented; an empty shot gives no text',()=>{
  const text=shotBatchPrompt([{opening:true,at:0,description:'Still.'}]);
  assert.match(text,/- Rendering style: Not set in the project\n- Artistic direction: Not set in the project/);
  assert.match(text,/No approved reference images are saved for this shot/);
  assert.match(text,/stop and request the missing reference\.\n- Do not invent substitute references\./);
  assert.equal(shotBatchPrompt([]),'');
});

test('stray spaces and missing parts are tidied, and a line keeps one full stop',()=>{
  const text=shotBatchPrompt([{opening:false,at:1.5,description:'  Mara   turns \n away. ',framing:'Medium.',subjects:['','Nico'],preserve:'Lantern stays unlit.'}]);
  assert.match(text,/IMAGE 1 — Keyframe \(1\.50s\)\nMara turns away\.\nFraming: Medium\.\nVisible subjects: Nico\.\nKeep: Lantern stays unlit\.\n/);
  assert.doesNotMatch(text,/\.\./);
});

test('an approved opening frame is listed as the picture to match',()=>{
  const text=shotBatchPrompt(states,{references:[{file:'Opening-Frame.png',name:'Opening Frame',kind:'opening'}]});
  assert.match(text,/- Opening-Frame\.png — the approved opening frame of this shot: match its environment, composition and lighting exactly/);
});

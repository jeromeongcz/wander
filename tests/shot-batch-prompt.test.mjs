import test from 'node:test';
import assert from 'node:assert/strict';
import {shotBatchPrompt,SHOT_PROMPT_HEADINGS} from '../app/shared/shot-batch-prompt.ts';

const states=[
  {opening:true,at:0,description:'Eli stands at the stair.',framing:'Full figure',subjects:['Eli','Mara']},
  {opening:false,at:0.75,description:'Eli raises the camera.',focus:'the shutter'},
];
const files={suffix:'dc5abecb2cae',scene:1,shot:2};
const options={aspectRatio:'16:9',renderingStyle:'Illustrated',artisticDirection:'Soft cel shading',projectName:'The Village',sceneTitle:'Arrival',shotTitle:'Greeting',seconds:6,files,
  references:[{file:'Eli.jpg',name:'Eli',kind:'character'}]};

test('every section is there once and in order, with the project settings filled in',()=>{
  const lines=shotBatchPrompt(states,options).split('\n');
  const at=SHOT_PROMPT_HEADINGS.map(heading=>lines.indexOf(heading));
  assert.ok(at.every((position,index)=>position>=0&&(!index||position>at[index-1])),JSON.stringify(at));
  assert.match(lines.join('\n'),/Project: The Village\nProject suffix: dc5abecb2cae\nScene: 1 — Arrival\nShot: 2 — Greeting\nShot duration: 6\.00s\nAspect ratio: 16:9\nRendering style: Illustrated\nRequested images: 2/);
});

test('each picture has its own filename, and the ZIP is named for the shot',()=>{
  const text=shotBatchPrompt(states,options);
  assert.match(text,/IMAGE 1 — Opening Frame \(0\.00s\)\nFilename: dc5abecb2cae-scene1-shot2-img-1\.png\nEli stands at the stair\./);
  assert.match(text,/IMAGE 2 — Keyframe \(0\.75s\)\nFilename: dc5abecb2cae-scene1-shot2-img-2\.png\n/);
  assert.match(text,/into:\ndc5abecb2cae-scene1-shot2\.zip\n/);
});

test('with an approved opening frame attached it is not requested again, and numbers do not move',()=>{
  const text=shotBatchPrompt(states,{...options,references:[{file:'Opening-Frame.png',name:'Opening Frame',kind:'opening'}]});
  assert.match(text,/- Opening-Frame\.png — the approved opening frame \(image 1\)/);
  assert.doesNotMatch(text,/IMAGE 1 —/);
  assert.match(text,/IMAGE 2 — Keyframe/);assert.match(text,/Requested images: 1\n/);
});

test('what is not set is said, stray spaces are tidied, and an empty shot gives no text',()=>{
  const text=shotBatchPrompt([{opening:false,at:1.5,description:'  Mara   turns \n away. ',subjects:['','Nico'],preserve:'Lantern stays unlit.'}]);
  assert.match(text,/Rendering style: Not set in the project/);
  assert.match(text,/Mara turns away\.\nVisible subjects: Nico\.\nKeep: Lantern stays unlit\.\n/);
  assert.equal(shotBatchPrompt([]),'');
});

test('the run is interactive: one image, then wait, with the reply commands and a ZIP on the last one',()=>{
  const text=shotBatchPrompt(states,options);
  assert.match(text,/^Entire Shot — Interactive Sequential Image Generation\n/);
  assert.match(text,/Generate only the current requested image and wait for my approval before continuing\./);
  for(const command of ['NEXT / MOVE ON / 👍','ACCEPT —','RETRY / 👎','CORRECT: [instructions]','STATUS —','EXPORT —'])assert.ok(text.includes(command),command);
  assert.ok(text.endsWith('Begin now.\n'));
});

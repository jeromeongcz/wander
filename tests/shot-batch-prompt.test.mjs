import test from 'node:test';
import assert from 'node:assert/strict';
import {shotBatchPrompt,SHOT_PROMPT_HEADINGS} from '../app/shared/shot-batch-prompt.ts';

const states=[
  {opening:true,at:0,description:'Eli stands at the stair.',framing:'Full figure',subjects:['Eli','Mara']},
  {opening:false,at:0.75,description:'Eli raises the camera.',focus:'the shutter'},
];
const files={projectId:'b8b02520-3a0e-4e21-9308-dc5abecb2cae',scene:1,shot:2};
const options={aspectRatio:'16:9',renderingStyle:'Illustrated',artisticDirection:'Soft cel shading',projectName:'The Village',sceneTitle:'Arrival',shotTitle:'Greeting',seconds:6,files,
  references:[{file:'Eli.jpg',name:'Eli',kind:'character'}]};

test('every section is there once and in order, with the project settings filled in',()=>{
  const lines=shotBatchPrompt(states,options).split('\n');
  // The list covers both modes; these two belong to the batch run only.
  const at=SHOT_PROMPT_HEADINGS.filter(heading=>heading!=='Entire Shot — Sequential Image Generation'&&heading!=='Validation'&&!heading.startsWith('Missing')).map(heading=>lines.indexOf(heading));
  assert.ok(at.every((position,index)=>position>=0&&(!index||position>at[index-1])),JSON.stringify(at));
  assert.match(lines.join('\n'),/Project: The Village\nProject suffix: b2cae\nScene: 1 — Arrival\nShot: 2 — Greeting\nShot duration: 6\.00s\nAspect ratio: 16:9\nRendering style: Illustrated\nOpening frame status: Not approved yet\. Generate IMAGE 1 first and wait for my acceptance\.\nReference generation status: All required references are approved\nTotal requested reference images: 0\nTotal requested shot images: 2\nTotal generation operations: 2/);
});

test('each picture has its own filename, and the ZIP is named for the shot',()=>{
  const text=shotBatchPrompt(states,options);
  assert.match(text,/IMAGE 1 — Opening Frame \(0\.00s\)\nFilename: b2cae-scene1-shot2-img-1\.png\nVisual state: Eli stands at the stair\./);
  assert.match(text,/IMAGE 2 — Keyframe \(0\.75s\)\nFilename: b2cae-scene1-shot2-img-2\.png\n/);
  assert.match(text,/into:\nb2cae-scene1-shot2\.zip\n/);
});

test('with an approved opening frame attached it is not requested again, and numbers do not move',()=>{
  const text=shotBatchPrompt(states,{...options,openingApproved:true,references:[{file:'Opening-Frame.png',name:'Opening Frame',kind:'opening'}]});
  assert.match(text,/- Opening-Frame\.png — approved opening frame \(image 1\)/);
  assert.doesNotMatch(text,/IMAGE 1 —/);
  assert.match(text,/IMAGE 2 — Keyframe/);assert.match(text,/Total requested shot images: 1\n/);
});

test('what is not set is said, stray spaces are tidied, and an empty shot gives no text',()=>{
  const text=shotBatchPrompt([{opening:false,at:1.5,description:'  Mara   turns \n away. ',subjects:['','Nico'],preserve:'Lantern stays unlit.'}]);
  assert.match(text,/Rendering style: Not set in the project/);
  assert.match(text,/Visual state: Mara turns away\.\nVisible subjects: Nico\.\nPreserve: Lantern stays unlit\.\n/);
  assert.equal(shotBatchPrompt([]),'');
});

test('the run is interactive: one image, then wait, with the reply commands and a ZIP on the last one',()=>{
  const text=shotBatchPrompt(states,options);
  assert.match(text,/^Entire Shot — Interactive Sequential Image Generation\n/);
  assert.match(text,/Stop and wait for my command\./);
  for(const command of ['NEXT / MOVE ON / 👍','ACCEPT —','RETRY / 👎','CORRECT: [instructions]','STATUS —','EXPORT —'])assert.ok(text.includes(command),command);
  assert.ok(text.endsWith('Begin now.\n'));
});

const sceneStates=[
  {shot:{number:1,title:'Greeting'},number:1,file:'b2cae-scene1-shot1-img-1.png',opening:true,reused:true,at:0,description:'Eli waits.'},
  {shot:{number:1,title:'Greeting'},number:2,file:'b2cae-scene1-shot1-img-2.png',opening:false,at:0.75,description:'Eli bows.'},
  {shot:{number:2,title:'Doorway'},number:1,file:'b2cae-scene1-shot2-img-1.png',opening:true,reused:false,at:0,description:'Mara opens the door.'},
  {shot:{number:2,title:'Doorway'},number:2,file:'b2cae-scene1-shot2-img-2.png',opening:false,at:1,description:'Mara smiles.'},
];

test('a scene run asks shot by shot, with each shot’s own numbers and filenames',()=>{
  const text=shotBatchPrompt(sceneStates,{...options,scope:'scene',references:[{file:'shot1-Opening-Frame.png',name:'Shot 1',kind:'opening'}]});
  assert.ok(text.startsWith('Entire Scene — Interactive Sequential Image Generation\n'),text.slice(0,80));
  assert.match(text,/SHOT 1 — Greeting\nSHOT 1 · IMAGE 2 — Keyframe \(0\.75s\)\nFilename: b2cae-scene1-shot1-img-2\.png/);
  assert.match(text,/SHOT 2 — Doorway\nSHOT 2 · IMAGE 1 — Opening Frame \(0\.00s\)\nFilename: b2cae-scene1-shot2-img-1\.png/);
  assert.doesNotMatch(text,/SHOT 1 · IMAGE 1 —/,'an approved opening frame is attached, not requested');
  assert.match(text,/- shot1-Opening-Frame\.png — approved opening frame of Shot 1/);
  assert.match(text,/This run covers 2 shots/);
  assert.match(text,/Shot 1 opening frame: Approved, attached\. Do not generate it\.\nShot 2 opening frame: Not approved yet\. Generate it first and wait for my acceptance\./);
  assert.match(text,/Total requested shot images: 3\n/);
  assert.match(text,/into:\nb2cae-scene1\.zip\n/);
  assert.doesNotMatch(text,/\nShot duration:/);
});

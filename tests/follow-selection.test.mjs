// Generating and regenerating follow the artwork style and 3D world that are selected now, whatever the plan was first written for.
import assert from 'node:assert/strict';
import test from 'node:test';
import {followSelection,artField} from '../app/server/creative/follow-selection.mjs';
import {stickProject} from './helpers/stick-project.mjs';

const old={'Art style':'Bold Line Stickman','Character design rules':'Consistent pale circular faces, stick limbs, clothing colors, and distinguishing marks.','Contrast':'Strong black outlines against pale faces and warm backgrounds.','Positive prompt':'Flat outlines, simple stick limbs.','Visual restrictions':'Keep every person in the Bold Line Stickman technique.','Color palette':'Warm cream.'};
const ask=(data,config)=>JSON.parse(followSelection('Plan it.\n'+JSON.stringify(data),config).split('\n').at(-1));
const cartoon={renderingStyle:'Cinematic Cartoon'};
test('the old style\'s words are not sent, and everything else is',()=>{
  const {style,characters}=ask({style:old,characters:[{name:'Mara',fields:{'Physical appearance':'Slim build, pale circular face, simple stick limbs.',Hair:'Black bun'}}],scene:{narration:'He drew a stick figure, a pale face.'}},cartoon);
  assert.equal(style['Art style'],'Cinematic Cartoon');assert.equal(style['Character design rules'],'clothing colors, distinguishing marks.');
  assert.doesNotMatch(JSON.stringify(style),/Bold Line|\bpale\b|simple stick/i);assert.equal(style['Color palette'],'Warm cream.');
  assert.deepEqual(characters[0].fields,{'Physical appearance':'Slim build',Hair:'Black bun'});
});
test('the story\'s own words are never touched, and a request with nothing to correct is sent as it was',()=>{
  const story={scene:{narration:'He drew a stick figure, a pale face.',dialogue:[{line:'Bold Line Stickman!'}]}};
  assert.deepEqual(ask(story,cartoon),story);
  const same='Plan it.\n'+JSON.stringify({style:{...old,'Art style':'Storytime Stickman','Visual restrictions':'Keep it calm.'},n:1.50});assert.equal(followSelection(same,{renderingStyle:'Storytime Stickman'}),same);
  assert.equal(followSelection('No data here.',cartoon),'No data here.');assert.equal(followSelection(same,null),same);
});
test('going back to a stickman style drops the cartoon words; shot directions given as pairs are cleaned too',()=>{
  assert.equal(artField('Character design rules','Cartoon people with full arms and legs, warm colours','Storytime Stickman'),'warm colours');
  assert.deepEqual(ask({fields:[{key:'Art style',value:'Cinematic Cartoon'},{key:'Mood',value:'calm'}]},{renderingStyle:'Storytime Stickman'}).fields,[{key:'Art style',value:'Storytime Stickman'},{key:'Mood',value:'calm'}]);
});
test('the 3D world is stated only while one is on',()=>{
  const p='Design it.\n{}';assert.match(followSelection(p,{...cartoon,world3d:'Paper Model 3D'}),/Paper Model 3D.*solid/);
  assert.match(followSelection(p,{...cartoon,world3d:'Neon Silhouette 3D'}),/3D world "Graphic Novel 3D"/,'a removed world is the default one');assert.doesNotMatch(followSelection(p,cartoon),/3D world/);
});
test('through the server: after a switch, designing a reference and planning a scene again are asked for in the new style and world',async t=>{
  const asked=[],f=await stickProject(t,{onPrompt:p=>asked.push(p)}),path=`/projects/${f.id}/creative/`;
  await f.ok(`/projects/${f.id}/sequences/artwork-style`,{renderingStyle:'Cinematic Cartoon',world3d:'Soft Studio 3D'});
  const run=async body=>{asked.length=0;const job=await f.ok(path+'generate',{version:(await f.doc()).version,...body},202);for(let i=0;i<400;i++){const s=(await f.ok('/state')).jobs.find(j=>j.id===job.id)?.state;if(s==='completed')return asked.join('\n');assert.notEqual(s,'failed');await new Promise(r=>setTimeout(r,25));}assert.fail('timed out');};
  for(const body of [{stage:'stick-design',designIds:[f.who]},{stage:'scene-shots',sceneId:f.sceneId,confirmRegenerate:true}]){
    const p=await run(body);assert.match(p,/Cinematic Cartoon/,body.stage);assert.match(p,/Soft Studio 3D/,body.stage);assert.doesNotMatch(p,/Bold Line Stickman/,body.stage);
  }
});

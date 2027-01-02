import assert from 'node:assert/strict';
import test from 'node:test';
import {workflowOptions,directorTargets,directorImpact,applyDirectorValue,outputDirectorTargets,audioDirectorTargets,applyAudioDirector} from '../app/server/creative/director-workflow.mjs';
import {stickProject} from './helpers/stick-project.mjs';

test('production modes validate checkpoints and default to continuous operation',()=>{
  assert.deepEqual(workflowOptions(),{mode:'autopilot',checkpoints:[]});
  assert.deepEqual(workflowOptions({mode:'guided',checkpoints:['script','video']}),{mode:'guided',checkpoints:['script','video']});
  for(const v of [{mode:'guided',checkpoints:['bad']},{mode:'guided',checkpoints:['script','script']},{mode:'unknown',checkpoints:[]}])
    assert.throws(()=>workflowOptions(v),/checkpoints/);
});

test('character and shot edits retain unrelated material and report their scope',()=>{
  const draft={title:'Story',characters:[{name:'Nico',identity:{id:'nico',fields:{Hair:'Long',Clothing:'Blue shirt'}}},{name:'Father',identity:{id:'dad',fields:{}}}],
    environments:[],props:[],scenes:[
      {title:'Home',characters:['Nico'],production:{id:'s1',shots:[{id:'q1',camera:'Static',fields:{Expressions:'Happy'}}]}},
      {title:'Road',characters:['Father'],production:{id:'s2',shots:[{id:'q2',camera:'Static',fields:{}}]}}
    ]};
  const targets=directorTargets(draft),hair=targets.find(t=>t.id==='character/nico/Hair');
  assert.deepEqual(directorImpact(draft,hair),[{id:'s1',title:'Home'}]);
  const next=applyDirectorValue(draft,hair,'Short');
  assert.equal(next.characters[0].identity.fields.Hair,'Short');assert.equal(draft.characters[0].identity.fields.Hair,'Long');
  assert.deepEqual(next.scenes,draft.scenes);
  const camera=targets.find(t=>t.shotId==='q2'&&t.choices);
  assert.deepEqual(directorImpact(draft,camera),[{id:'s2',title:'Road'}]);
  assert.throws(()=>applyDirectorValue(draft,camera,'invalid camera'));
});

test('audio and export proposals expose supported values and dispatch scoped changes',()=>{
  const sheet={voiceOptions:[{id:'v1',label:'Voice 1'}],audio:[{id:'a',voice:'v1',delivery:{pace:1,pause:0}}],
    audioPlan:{profiles:[],scenes:[{id:'s',title:'Home',shots:[{cues:[{id:'a',identity:'n',speaker:'Nico'}]}]}]}};
  const targets=audioDirectorTargets(sheet),voice=targets.find(t=>t.field==='voice');
  assert.deepEqual(voice.affected,[{id:'s',title:'Home'}]);assert.equal(voice.choiceLabels.v1,'Voice 1');
  const calls=[];applyAudioDirector({setVoice:(...args)=>calls.push(args)},'p',voice,'v1');
  assert.deepEqual(calls,[['p',{sequenceId:'a',voice:'v1'}]]);
  assert.equal(outputDirectorTargets({resolution:'1080p',captions:'off'}).length,2);
});

test('reviewed character and story changes persist with version checks',{timeout:60000},async t=>{
  const f=await stickProject(t),base='/projects/'+f.id+'/director';
  let doc=await f.doc();const target=(await f.ok(base+'/targets')).targets.find(t=>t.characterId===f.who&&t.field==='Hair');
  assert.ok(target);
  const preview=await f.ok(base+'/edit',{version:doc.version,targetId:target.id,value:'Short black hair'});
  assert.equal(preview.affected[0].id,f.sceneId);assert.equal((await f.doc()).version,doc.version);
  await f.ok(base+'/edit',{version:doc.version,changes:[{targetId:target.id,value:'Short black hair'}],apply:true});
  doc=await f.doc();assert.equal(doc.draft.characters[0].identity.fields.Hair,'Short black hair');assert.equal(doc.approved,null);
  assert.equal((await f.call(base+'/edit',{version:doc.version-1,targetId:target.id,value:'Long',apply:true})).status,409);
  const project=(await f.ok('/state')).projects.find(p=>p.id===f.id);
  const story={title:'The grove',premise:project.premise,format:project.format,genre:doc.config.genre[0],language:doc.config.language,
    duration:doc.config.duration,autoLength:!!doc.config.autoLength,artChoice:'Bold Line Cartoon Stickman'};
  await f.ok(base+'/story',{version:doc.version,story,apply:true});
  doc=await f.doc();assert.equal(doc.config.renderingStyle,'Bold Line Cartoon Stickman');assert.equal(doc.draft.scenes.length,1);
  await f.ok(base+'/output',{version:doc.version,output:{resolution:'720p',captions:'srt'}});
  doc=await f.doc();assert.deepEqual(doc.config.autopilot.output,{resolution:'720p',captions:'srt'});
});

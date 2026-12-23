// Task 7 of the 3D plan, server side: the world is stored by name, carried into each compiled shot, asked for in the planning request, and validated through the same call sites.
import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFile} from 'node:fs/promises';
import {settingsInput,configDefault} from '../app/server/creative/schema.mjs';
import {scenePlanningPrompt} from '../app/server/creative/staged.mjs';
import {compileShots} from '../app/server/sequence/assemble.mjs';
import {validateStage} from '../app/shared/stick/stage.mjs';

const project={title:'Forest',title_custom:0,kind:'Folklore',format:'16:9',premise:'A lantern in a forest.'};
const scene={title:'Road',seconds:8,beat:'B',narration:'Rain falls.',dialogue:[],characters:[],environment:'Road',shot:'Wide',art:'Dim',motion:'Still',transition:'Cut',audio:'Rain',sourceIds:[],production:{id:'s1',shots:[]}};
const draft={title:'Forest',logline:'L',storyArc:'A',characters:[],environments:[{name:'Road',description:'A road.',identity:{id:'env',fields:{}}}],props:[],scenes:[scene],artDirection:{fields:{}},stagedPlanning:{approvedScript:null,planned:{}}};
const config=(extra={})=>({...configDefault,duration:8,renderingStyle:'Bold Line Stickman',...extra});

test('the saved setting: absent and null are Off, a look name is kept, an id or an unknown name is refused',()=>{
  assert.equal('world3d' in settingsInput(config()),false);
  assert.equal('world3d' in settingsInput(config({world3d:null})),false);
  assert.equal(settingsInput(config({world3d:'Sculpted Line 3D'})).world3d,'Sculpted Line 3D');
  assert.equal(settingsInput(config({world3d:'Sculpted Line 3D'})).renderingStyle,'Bold Line Stickman','the character style is untouched');
  assert.throws(()=>settingsInput(config({world3d:'sculpted-line-3d'})),/Unknown 3D world/);
  assert.throws(()=>settingsInput(config({world3d:'Nope 3D'})),/Unknown 3D world/);
});

const draftWith=(extra)=>({scenes:[{production:{id:'sc',shots:[
  {id:'one',title:'one',seconds:2,fields:{},camera:'static',sequences:[],stage:{environment:'village',effect:'none',camera:'static',actors:[{id:'a',x:0,face:1,scale:1,color:'#d5a64e',depth:2}],actions:[],props:[]}},
  {id:'two',title:'two',seconds:2,fields:{},camera:'static',sequences:[],stage:{environment:'village',effect:'none',camera:'static',transition:'Fade',actors:[{id:'a',x:0,face:1,scale:1,color:'#d5a64e'}],actions:[],props:[]}}]}}],
  stickDesigns:{characters:[{id:'a'}],models:[],movements:[],effects:[]},...extra});

test('a compiled shot and the shot before it carry the saved world and the stage depth',()=>{
  const [one,two]=compileShots(draftWith(),{sequences:[]},[],{style:'Bold Line Stickman',world3d:'Sculpted Line 3D'});
  assert.equal(one.stick.world3d,'Sculpted Line 3D');
  assert.equal(two.stick.world3d,'Sculpted Line 3D');
  assert.equal(two.stick.previous.world3d,'Sculpted Line 3D');
  assert.equal(one.stick.stage.actors[0].depth,2,'depth survives compilation');
  assert.equal(one.stick.style,'Bold Line Stickman');
});

test('with the world Off the compiled shot has no world field',()=>{
  for(const world3d of [undefined,null]){
    const [one,two]=compileShots(draftWith(),{sequences:[]},[],{style:'Bold Line Stickman',...(world3d===undefined?{}:{world3d})});
    assert.equal('world3d' in one.stick,false);assert.equal('world3d' in two.stick.previous,false);
  }
});

test('a scene plan request asks for depth and view fields only when a world is on',()=>{
  const on=scenePlanningPrompt(draft,scene,project,config({world3d:'Sculpted Line 3D'})),off=scenePlanningPrompt(draft,scene,project,config());
  assert.match(on,/targetDepth/);assert.match(on,/view3d/);
  assert.doesNotMatch(off,/targetDepth|view3d/);
  assert.equal(scenePlanningPrompt(draft,scene,project,config({world3d:null})),off);
});

test('an impossible walk is refused naming the shot, and all three call sites use that same validator',async()=>{
  const walk={environment:'village',effect:'none',camera:'static',actors:[{id:'a',x:0,face:1,scale:1,color:'#d5a64e'}],props:[],objects:[],comic:[],
    actions:[{subject:'a',kind:'walk',start:0,duration:2,targetX:1,targetDepth:-4}],view3d:{distance:6.5}};
  assert.throws(()=>validateStage(walk,{characterIds:['a'],seconds:4,title:'Arrive'}),/Shot Arrive: .*camera/);
  for(const file of ['../app/server/creative/production.mjs','../app/server/creative/staged.mjs','../app/server/sequence/production.mjs'])
    assert.match(await readFile(new URL(file,import.meta.url),'utf8'),/validateStage\(/,file);
});

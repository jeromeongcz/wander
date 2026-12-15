// A script may give a line to someone it forgot to list, often a crowd. The whole script must not be lost for that.
import test from 'node:test';
import assert from 'node:assert/strict';
import {compileNarrative} from '../app/server/creative/staged.mjs';
import {configDefault} from '../app/shared/creative.ts';

const p={title:'Parade',title_custom:1,premise:'A night parade',kind:'Original short story',format:'16:9'};
const config={...configDefault,duration:6,sceneCount:1,details:{research:'disabled',fields:{'Production plan format':'Sequences'}}};
const script=(dialogue,characters=['Mara'])=>({title:'Parade',logline:'Masks come down the street',storyArc:'Mara watches the parade pass.',script:[],
  characters:[{name:'Mara',description:'A girl at a window'}],environments:[{name:'Street',description:'A lantern-lit street'}],props:[],
  scenes:[{title:'Arrival',seconds:6,beat:'The parade arrives',narration:'',dialogue,characters,environment:'Street',sourceIds:[]}]});

test('an unlisted speaker is added to the cast and the scene',()=>{
  const draft=compileNarrative(script([{speaker:'Villagers',line:'Close your shutters.'},{speaker:'Mara',line:'Why?'}]),null,p,config,'ns');
  assert.deepEqual(draft.characters.map(c=>c.name),['Mara','Villagers']);
  assert.ok(draft.characters[1].identity?.id,'it can be given an appearance like any character');
  assert.deepEqual(draft.scenes[0].characters,['Mara','Villagers']);
  assert.deepEqual(draft.scenes[0].dialogue.map(d=>d.speaker),['Villagers','Mara']);
});

test('a listed speaker written in another case stays one character',()=>{
  const draft=compileNarrative(script([{speaker:' mara ',line:'Why?'}]),null,p,config,'ns');
  assert.deepEqual([draft.characters.map(c=>c.name),draft.scenes[0].dialogue[0].speaker],[['Mara'],'Mara']);
});

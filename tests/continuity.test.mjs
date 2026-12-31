import test from 'node:test';
import assert from 'node:assert/strict';
import {continuityProblems} from '../app/shared/continuity.mjs';
import {planFindings} from '../app/shared/shot-check.ts';

const shot=(id,stage,sceneId='s')=>({id,sceneId,stage:{actors:[{id:'lia',x:0}],props:[],actions:[],...stage}});
const said=(...shots)=>continuityProblems(shots).map(p=>p.shotId+': '+p.text);

test('what is in a hand stays there until it is seen to leave it',()=>{
  const holding={props:[{model:'bag',holder:'lia'}]};
  assert.match(said(shot('1',holding),shot('2',{}))[0],/bag was in lia’s hand and is gone/);
  assert.match(said(shot('1',holding),shot('2',{props:[{model:'bag'}]}))[0],/without being put down/);
  assert.deepEqual(said(shot('1',holding),shot('2',{props:[{model:'bag'}],actions:[{subject:'lia',kind:'putdown',object:'bag',start:1}]})),[]);
  assert.match(said(shot('1',{props:[{model:'cup'}]}),shot('2',{props:[{model:'cup',holder:'lia'}]}))[0],/nobody picked it up/);
  assert.deepEqual(said(shot('1',holding),shot('2',{},'another scene')),[]);
});
test('people do not jump across the picture or act from outside it',()=>{
  assert.match(said(shot('1',{actions:[{subject:'lia',kind:'walk',targetX:4.5,start:0}]}),shot('2',{actors:[{id:'lia',x:-3}]}))[0],/jumps across/);
  assert.match(said(shot('1',{actions:[{subject:'noel',kind:'wave',start:0}]}))[0],/noel does something but is not in the shot/);
});

test('Check shots reports the story plan and the slips between shots',()=>{
  const sheet={shots:[shot('1',{props:[{model:'bag',holder:'lia'}]}),shot('2',{})],audio:[],approvals:{shots:[]},storyPlan:{shape:'mystery',scenes:[],secrets:[]}};
  const lines=planFindings(sheet,[{id:'s',title:'S'}]).map(f=>f.line);
  assert.ok(lines.includes('continuity')&&lines.includes('story'));
});

test('a thing on the table neither vanishes nor appears by itself',()=>{
  const plate={props:[{model:'plate'}]};
  assert.match(said(shot('1',plate),shot('2',{}))[0],/plate was lying there in the shot before and is gone/);
  assert.match(said(shot('1',{}),shot('2',plate))[0],/plate is lying there, but was not/);
  assert.deepEqual(said(shot('1',plate),shot('2',plate)),[]);
  assert.deepEqual(said(shot('1',{props:[{model:'plate',holder:'lia'}],actions:[{subject:'lia',kind:'putdown',object:'plate',start:0}]}),shot('2',plate)),[]);
});

test('identical props retain independent ownership when a prop is put down',()=>{
  const red={model:'cup',instance:'red',holder:'lia'},blue={model:'cup',instance:'blue'};
  const a=shot('1',{props:[red,blue],actions:[{subject:'lia',object:'red',kind:'putdown',start:2}]});
  const b=shot('2',{props:[red,blue]});
  const problems=continuityProblems([a,b]);
  assert.equal(problems.length,1);
  assert.equal(problems[0].blocking,true);
  assert.match(problems[0].text,/nobody picked it up/);
});

// Planning like a director: what the AI is asked for, and what a finished plan is gently questioned about.
import assert from 'node:assert/strict';
import test from 'node:test';
import {planNotes} from '../app/shared/stick/plan-notes.mjs';
import {scenePlanningPrompt} from '../app/server/creative/staged.mjs';
import {configDefault} from '../app/server/creative/schema.mjs';
import {stickProject} from './helpers/stick-project.mjs';

const shot=(sceneId,time,over={},stage={})=>({id:sceneId+time+(over.title??''),sceneId,sceneTitle:'Scene '+sceneId,title:'Shot',seconds:5,stage:{time,actors:[],actions:[{subject:'a',kind:'walk',start:0,duration:4}],props:[],...stage},...over});
const kinds=(shots,models)=>planNotes(shots,models).map(n=>n.kind);
test('time that runs backwards is questioned; a new morning or going on is not',()=>{
  const [n]=planNotes([shot('1','night'),shot('2','sunset')]);assert.deepEqual([n.kind,n.sceneId,n.time],['time','2','night']);
  assert.deepEqual(kinds([shot('1','day'),shot('2','night'),shot('3','morning')]),[]);
});
test('a long shot where nothing happens is named',()=>{
  assert.deepEqual(kinds([shot('1','day',{},{actions:[{subject:'a',kind:'look',at:'b',start:0,duration:5}]})]),['still']);
  assert.deepEqual(kinds([shot('1','day',{seconds:3},{actions:[]})]),[]);
});
test('an important paper never shown close gets a ready close-up, in a quiet shot',()=>{
  const models=[{id:'m',name:'Remittance receipt'},{id:'c',name:'Cup'}],props=[{model:'m'},{model:'c'}],talk={subject:'a',kind:'talk',start:0,duration:5};
  const [n,...rest]=planNotes([shot('1','day',{title:'loud'},{props,actions:[talk]}),shot('1','day',{title:'quiet'},{props})],models);
  assert.deepEqual(rest,[]);assert.equal(n.shotId,'1dayquiet');assert.equal(n.insert.model,'m');
  assert.deepEqual(kinds([shot('1','day',{},{props,inserts:[{preset:'card',model:'m'}]})],models),[]);
});
test('a suggestion is saved through the shot editor: the time for a whole scene',async t=>{
  const f=await stickProject(t,{shots:2}),path=`/projects/${f.id}/sequences`,sheet=()=>f.ok(path);
  await f.ok(path+'/stick-stage',{sceneId:(await sheet()).shots[0].sceneId,time:'night'});
  assert.deepEqual((await sheet()).shots.map(s=>s.stage.time),['night','night']);
  const sceneId=(await sheet()).shots[0].sceneId;await f.ok(path+'/stick-stage',{sceneId,time:'sunset',effect:'rain'});
  assert.deepEqual((await sheet()).shots.map(s=>[s.stage.time,s.stage.effect]),[['sunset','rain'],['sunset','rain']]);
  assert.equal((await f.call(path+'/stick-stage',{sceneId,time:'day',effect:'lava'})).status,400);
  assert.equal((await f.call(path+'/stick-stage',{sceneId:'nope',time:'night'})).status,400);
});
test('the plan request asks for varied shots, hands on things, close-ups of key papers and a steady time of day',()=>{
  const scene=(id,shots=[])=>({title:id,seconds:8,beat:'B',narration:'She reads.',dialogue:[],characters:[],environment:'Road',sourceIds:[],production:{id,shots}});
  const draft={title:'T',logline:'L',storyArc:'A',characters:[],environments:[{name:'Road',description:'R',identity:{id:'e',fields:{}}}],props:[],scenes:[scene('a',[{stage:{time:'night'}}]),scene('b')],artDirection:{fields:{}}};
  const ask=s=>scenePlanningPrompt(draft,s,{title:'T',kind:'Original short story',format:'9:16',premise:'P'},{...configDefault,duration:16,renderingStyle:'Cinematic Cartoon'});
  const p=ask(draft.scenes[1]);for(const want of [/framing for what the audience needs to see/,/hold still when the silence matters/,/pickup, putdown, open and write/,/ended at night/,/key figures/])assert.match(p,want);
  assert.doesNotMatch(ask(draft.scenes[0]),/ended at/);
});
import {validateStage} from '../app/shared/stick/stage.mjs';
test('every suggested close-up can be saved as it is, whatever the paper is called',()=>{
  for(const name of ['Slip','Remittance receipt','Certificate of enrollment and good standing'])for(const seconds of [4,5,8]){
    const [n]=planNotes([shot('1','day',{seconds},{props:[{model:'m'}]})],[{id:'m',name}]);
    assert.doesNotThrow(()=>validateStage({environment:'room',actors:[],actions:[],inserts:[n.insert]},{seconds,modelIds:['m'],title:'T'}),name+' '+seconds);
  }
});

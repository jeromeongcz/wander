// Inserts in the storyboard: the planner is asked for a purposeful insert only, and a person's edited insert survives a new plan.
import assert from 'node:assert/strict';
import test from 'node:test';
import {scenePlanningPrompt} from '../app/server/creative/staged.mjs';
import {configDefault} from '../app/server/creative/schema.mjs';
import {markEdited,keepEditedInserts} from '../app/server/sequence/insert-edits.mjs';

const project={title:'Slip',title_custom:0,kind:'Original short story',format:'16:9',premise:'A remittance slip.'};
const scene={title:'Bank',seconds:8,beat:'B',narration:'She reads the slip.',dialogue:[],characters:[],environment:'Road',shot:'Wide',art:'Dim',motion:'Still',transition:'Cut',audio:'Rain',sourceIds:[],production:{id:'s1',shots:[]}};
const draft={title:'T',logline:'L',storyArc:'A',characters:[],environments:[{name:'Road',description:'A road.',identity:{id:'env',fields:{}}}],props:[],scenes:[scene],artDirection:{fields:{}},stagedPlanning:{approvedScript:null}};

test('the plan request explains inserts as purposeful, tied to the story beat, and not for every mention of a document',()=>{
  const p=scenePlanningPrompt(draft,scene,project,{...configDefault,duration:8,renderingStyle:'Bold Line Stickman'});
  assert.match(p,/inserts/);assert.match(p,/purpose/);assert.match(p,/story beat/);assert.match(p,/Do not add an insert only because/);
  assert.match(p,/phone/i);assert.match(p,/fullFrame/);assert.match(p,/null/);
});

const planned=[{preset:'document',presentation:'overlay',purpose:'reveals the amount',start:1,duration:4,title:'SLIP',rows:[{label:'Amount',value:'1,000'}]}];
const shot=(inserts,seconds=8)=>({id:'one',title:'one',seconds,stage:{environment:'village',inserts}});

test('an unchanged insert stays a plan insert, and a changed one is flagged edited',()=>{
  assert.equal(markEdited(planned,planned)[0].edited,undefined);
  const changed=markEdited([{...planned[0],rows:[{label:'Amount',value:'9,000'}]}],planned);
  assert.equal(changed[0].edited,true);
  assert.equal(markEdited([planned[0],{...planned[0],start:5,duration:2}],planned)[1].edited,true,'an added insert is the person\'s');
  assert.equal(markEdited(changed,planned)[0].edited,true,'it stays flagged');
});
test('when the scene is planned again the edited insert is kept and the new proposal is offered beside it',()=>{
  const mine=markEdited([{...planned[0],title:'MY WORDING'}],planned);
  const newPlan=[{...planned[0],title:'AI REWRITE',start:2}];
  const out=keepEditedInserts(shot(newPlan),{inserts:mine});
  assert.equal(out.stage.inserts[0].title,'MY WORDING');
  assert.deepEqual(out.insertReview,{kept:true,proposed:newPlan});
});
test('an unedited insert is replaced by the new plan, with nothing to review',()=>{
  const out=keepEditedInserts(shot([{...planned[0],title:'NEW'}]),{inserts:planned});
  assert.equal(out.stage.inserts[0].title,'NEW');assert.equal(out.insertReview,undefined);
});
test('an edited insert that no longer fits the new shot is not applied, but is shown for review with the reason',()=>{
  const mine=markEdited([{...planned[0],title:'MINE',start:5,duration:3}],planned);
  const out=keepEditedInserts(shot(null,4),{inserts:mine});
  assert.equal(out.insertReview.kept,false);assert.match(out.insertReview.reason,/must start and end inside the 4s shot/);
  assert.equal(out.insertReview.yours[0].title,'MINE');assert.equal(out.stage.inserts,null);
});

import {stickProject} from './helpers/stick-project.mjs';
test('saving through the shot editor flags a changed insert as edited and keeps an untouched one a plan insert',async t=>{
  const insert={preset:'document',presentation:'overlay',purpose:'reveals the amount',beat:'the slip',start:1,duration:4,title:'SLIP',rows:[{label:'Amount',value:'1,000'}]};
  const f=await stickProject(t,{stageOf:s=>({...s,inserts:[insert,{...insert,title:'SECOND',start:5,duration:2.8}]})});
  const shots=async()=>(await f.ok(`/projects/${f.id}/sequences`)).shots;
  const [shot]=await shots();
  assert.equal(shot.stage.inserts.length,2);assert.equal(shot.stage.inserts[0].purpose,'reveals the amount');
  const stage=structuredClone(shot.stage);stage.inserts[1].title='MY SECOND';
  await f.ok(`/projects/${f.id}/sequences/stick-stage`,{shotId:shot.id,stage});
  const after=(await shots())[0].stage.inserts;
  assert.equal(after[0].edited,undefined);assert.equal(after[1].edited,true);assert.equal(after[1].title,'MY SECOND');
  const bad=structuredClone(shot.stage);bad.inserts[0].duration=.8;
  const refused=await f.call(`/projects/${f.id}/sequences/stick-stage`,{shotId:shot.id,stage:bad});
  assert.equal(refused.status,400);assert.match(refused.body.error??JSON.stringify(refused.body),/needs at least .* to be read/);
});

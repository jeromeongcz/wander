// Inserts in the storyboard: the planner is asked for a purposeful insert only, and a person's edited insert survives a new plan.
import assert from 'node:assert/strict';
import test from 'node:test';
import {scenePlanningPrompt} from '../app/server/creative/staged.mjs';
import {configDefault} from '../app/server/creative/schema.mjs';
import {fitInserts,validateInserts} from '../app/shared/stick/inserts.mjs';
import {validateStage} from '../app/shared/stick/stage.mjs';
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

// An AI answer is paid for: a card that nearly works is fitted, and one that cannot be shown is left out, never the whole scene refused.
const fitted=(insert,seconds=6)=>{
  const notes=[],out=fitInserts([insert],{seconds,title:'Call',notes});
  if(out)validateStage({environment:'room',effect:'none',camera:'static',actors:[],actions:[],props:[],inserts:out},{seconds,title:'Call'});
  return {one:out?.[0],count:out?.length??0,notes};
};
const nulls={text:null,stamp:null,author:null,stats:null,layout:null,mark:null,month:null,year:null,circles:null,style:null,model:null,lines:null,rows:null,messages:null,comments:null};
test('a card shown too briefly stays long enough to be read, and starts earlier when the shot ends',()=>{
  const call={...nulls,preset:'phone',presentation:'fullFrame',purpose:'shows who is calling',start:1,duration:1.5,title:'Nanay',layout:'call'};
  assert.throws(()=>validateInserts([call],{seconds:6}),/needs at least 2.1s/);
  const a=fitted(call);assert.equal(a.one.start,1);assert.ok(a.one.duration>=2.1);assert.match(a.notes[0],/^Call: /);
  const b=fitted(call,3);assert.ok(b.one.start<1&&b.one.start+b.one.duration<=3);
});
test('a phone title of a few words keeps all its words on two lines',()=>{
  const phone={...nulls,preset:'phone',presentation:'fullFrame',purpose:'shows messages never sent',start:0,duration:6,title:'Mga hindi naipadala',layout:'message',messages:[{from:'me',text:'Anak, kumain ka na ba?'},{from:'me',text:'Miss na kita, anak.'},{from:'me',text:'Huwag na. Baka makaistorbo ako.'}]};
  const {one,notes}=fitted({...phone,duration:7},7);assert.equal(one.title,phone.title);assert.equal(one.messages.length,3);assert.deepEqual(notes,[]);
  // Too little time to read it all: the last line goes, not the card.
  const short=fitted(phone);assert.equal(short.one.messages.length,2);assert.match(short.notes[0],/last lines were left out/);
});
test('words that cannot fit are shortened, too much is cut from the end, and a small card fills the frame',()=>{
  const card={...nulls,preset:'card',presentation:'overlay',purpose:'names the place',start:0,duration:6,title:'The very long name of a small family store beside the old river road'};
  const a=fitted(card);assert.match(a.one.title,/^The very long name.*…$/);assert.match(a.notes[0],/shortened/);
  const b=fitted({...nulls,preset:'phone',presentation:'fullFrame',purpose:'shows a long chat',start:0,duration:12,title:'Ana',layout:'message',messages:Array.from({length:8},()=>({from:'me',text:'This is a rather long message to read'}))},12);
  assert.ok(b.one.messages.length<8&&b.one.messages.length>0);
  assert.equal(fitted({...nulls,preset:'phone',presentation:'overlay',purpose:'shows a message',start:0,duration:5,title:'Ana',layout:'message',messages:[{from:'them',text:'You passed!'}]}).one.presentation,'fullFrame');
});
test('a card that cannot be shown is left out with the reason, and a good one is untouched',()=>{
  const bad=fitted({...nulls,preset:'hologram',presentation:'overlay',purpose:'x',start:0,duration:3});assert.equal(bad.count,0);assert.match(bad.notes[0],/left out/);
  assert.equal(fitted({...nulls,preset:'calendar',presentation:'fullFrame',purpose:'x',start:0,duration:3}).count,0,'no month');
  const good={preset:'document',presentation:'overlay',purpose:'reveals the amount',start:1,duration:4,title:'SLIP',rows:[{label:'Amount',value:'1,000'}]},g=fitted(good);assert.deepEqual([g.one,g.notes],[good,[]]);
  assert.equal(fitInserts(null,{seconds:4}),null);
});
test('a longer card does not run into the next one',()=>{
  const one=(title,start,duration)=>({preset:'sign',presentation:'overlay',purpose:'p',start,duration,lines:[title]}),out=fitInserts([one('Closed until Monday',0,1),one('Open now',1.5,2)],{seconds:6,notes:[]});
  assert.equal(out.length,2);assert.ok(out[0].start+out[0].duration<=out[1].start+1e-6);
});

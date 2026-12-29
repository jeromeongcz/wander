// Silent time: the script is told how much to say, a scene that says too little is pointed out, and silent seconds can be taken out of a finished plan.
import assert from 'node:assert/strict';
import test from 'node:test';
import {shotSilence} from '../app/shared/shot-silence.ts';
import {quietScenes} from '../app/shared/speech-duration.ts';
import {planFindings} from '../app/shared/shot-check.ts';
import {planTrim} from '../app/server/creative/speech-rebalance.mjs';
import {narrativePrompt,speechFill} from '../app/server/creative/staged.mjs';
import {configDefault} from '../app/server/creative/schema.mjs';
import {stickProject} from './helpers/stick-project.mjs';

const words=n=>Array.from({length:n},(_,i)=>'w'+i).join(' ');
const line=(id,start,end,n=3)=>({id,kind:'narration',method:'audio',start,end,description:words(n)});

test('a shot is cut to its voice, never to less than its words need, and not at all before it is recorded',()=>{
  const shot={seconds:8,sequences:[line('a',0,8)]};
  assert.deepEqual(shotSilence(shot,[{id:'a',hasAudio:true,duration:2.6}]),{voice:2.6,shortest:3});
  assert.equal(shotSilence(shot,[{id:'a',hasAudio:false}]),null);
  assert.equal(shotSilence({seconds:8,sequences:[line('a',0,8,12)]},[{id:'a',hasAudio:true,duration:2}]).shortest,5,'twelve words are held to the estimate');
  assert.deepEqual(shotSilence({seconds:7,sequences:[]},[]),{voice:0,shortest:3},'a pause in the story');
  assert.equal(shotSilence({seconds:2,sequences:[]},[]).shortest,2,'never longer than it is');
  const two=shotSilence({seconds:10,sequences:[line('a',0,5),line('b',5,10)]},[{id:'a',hasAudio:true,duration:2.5},{id:'b',hasAudio:true,duration:1}]);
  assert.ok(2.5<=two.shortest*.5,'the longest line still fits its share: '+two.shortest);
});

test('scenes that say too little are listed, unless the whole script is silent',()=>{
  const scene=(title,seconds,n)=>({title,seconds,narration:words(n),dialogue:[]});
  assert.deepEqual(quietScenes([scene('Full',10,23),scene('Empty',10,6),scene('Short',4,1)]).map(q=>q.title),['Empty']);
  assert.deepEqual(quietScenes([scene('A',20,0),scene('B',20,0)]),[]);
});

test('the script AI is told how many words the video needs, and is not asked for dialogue when there is none',()=>{
  const p={id:'p',title:'T',topic:'x',format:'9:16',kind:'Original short story'};
  const sent=narrativePrompt(p,{...configDefault,duration:60},null,null);
  assert.match(sent,/60 seconds about 130 words in all/);
  assert.doesNotMatch(speechFill(60,{dialogue:false}),/dialogue|answer each other/);
});

test('trimming cuts what it can and leaves a shot that needs its time',()=>{
  const shot=(id,seconds)=>({id,title:id,seconds,sequences:[],narration:'',dialogue:[]});
  const draft={scenes:[{title:'One',seconds:14,production:{shots:[shot('a',8),shot('b',6)]}}]};
  const r=planTrim(draft,{a:3,b:3},d=>{if(d.scenes[0].production.shots[1].seconds<6)throw Object.assign(new Error('needs its time'),{status:409});});
  assert.deepEqual([r.duration,r.changes.map(c=>[c.shotId,c.from,c.to])],[9,[['a',8,3]]]);
  assert.equal(draft.scenes[0].seconds,14,'the saved plan is not touched');
});

test('silent time is shown first, then taken out: the plan stays approved and an unchanged shot too',{timeout:60_000},async t=>{
  let n=0;
  const f=await stickProject(t,{shots:2,stageOf:stage=>n++%2?{...stage,transition:'Cut',inserts:[{preset:'document',presentation:'overlay',purpose:'reveals the amount',start:0,duration:4,title:'REMITTANCE',rows:[{label:'Amount',value:'12,000'},{label:'Ref',value:'0042'}],stamp:'PAID TODAY'}]}:stage}),base=`/projects/${f.id}/sequences`,trim=`/projects/${f.id}/trim-silence`;
  await f.compose();const keep=kept=>f.ok(`/projects/${f.id}/video-check`,{kept});
  // Silence that somebody kept is not taken out.
  assert.match((await f.call(trim,{preview:true})).body.error,/no silent time/);await keep([]);
  const before=await f.ok(base);assert.deepEqual(before.shots.map(q=>q.seconds),[4,4]);
  assert.equal(planFindings(before,[]).filter(x=>x.line==='quiet').length,2);
  assert.deepEqual(await f.ok(trim,{preview:true}),{before:8,after:7,shots:1});
  assert.ok((await f.doc()).approved,'asking changes nothing');assert.equal((await f.doc()).config.duration,8);
  assert.match((await f.ok(trim,{})).message,/7 seconds instead of 8\. 1 shot is shorter\. 1 approved shot needs approving again/);
  const doc=await f.doc(),after=await f.ok(base);
  assert.ok(doc.approved&&doc.staging.scriptApproved);assert.equal(doc.config.duration,7);
  assert.deepEqual(after.shots.map(q=>q.seconds),[3,4]);
  assert.deepEqual(after.approvals.shots.map(q=>q.approved),[false,true]);
  assert.equal((await f.call(trim,{})).status,409);
});

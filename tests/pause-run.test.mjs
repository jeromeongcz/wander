// Pause lets the AI finish what it is working on, saves it, and starts nothing new. Continue goes on from there, also after a restart.
import assert from 'node:assert/strict';
import test from 'node:test';
import {heldRun} from './helpers/held-run.mjs';

test('the answer the AI is working on is kept, and many scenes stop between two scenes',{timeout:60_000},async t=>{
  const f=await heldRun(t);assert.deepEqual(await f.pause(),{pausing:false},'nothing runs yet');
  await f.begin();await f.asked(1);assert.deepEqual(await f.pause(),{pausing:true});
  let run=await f.run();assert.deepEqual([run.state,run.pausing],['running',true],'it waits for the answer');f.answer();
  run=await f.ended();assert.deepEqual([run.state,run.pausing,run.step],['paused',false,'script'],run.detail);assert.match(run.detail,/^Paused\. .*Press Continue/);
  {const s=await f.call('/state');assert.equal(s.creative[f.id].draft?.scenes.length,3,'the story is saved: '+JSON.stringify(s.jobs.map(j=>[j.state,j.detail])));};assert.equal(f.sent(),1);
  // Still paused after the app was closed and opened.
  await f.restart();assert.equal((await f.run()).state,'paused');
  await f.begin();await f.asked(2);assert.equal((await f.run()).step,'shots','the story is not written again');
  // The places are drawn first, one request each; then all scenes are planned in one job.
  let n=2;while(f.kinds.at(-1)!=='shots'){f.answer();await f.asked(++n);}
  await f.pause();f.answer();run=await f.ended();assert.equal(run.state,'paused',run.detail);assert.deepEqual([f.sent(),await f.planned()],[n,1],'one scene is saved and the next is not asked for');
  await f.begin();await f.asked(n+1);f.answer();await f.asked(n+2);f.answer();
  for(let i=0;i<200&&await f.planned()<3;i++)await new Promise(r=>setTimeout(r,25));assert.equal(await f.planned(),3);assert.equal(f.kinds.filter(k=>k==='shots').length,3,'no scene is asked for twice');assert.equal(f.kinds.filter(k=>k==='story').length,1);
});
test('Cancel still stops at once, also while pausing',{timeout:30_000},async t=>{
  const f=await heldRun(t,{scenes:1});await f.begin();await f.asked(1);await f.pause();await f.cancel();f.answer();
  const run=await f.ended();assert.equal(run.state,'cancelled');assert.ok(!(await f.call('/state')).creative[f.id].draft?.scenes?.length);
});

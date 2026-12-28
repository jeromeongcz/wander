import test from 'node:test';
import assert from 'node:assert/strict';
import {stickProject} from './helpers/stick-project.mjs';

test('designs asked for while one runs wait their turn, and approving in the meantime does not lose them',async t=>{
  let hold=false,release=()=>{};
  const f=await stickProject(t,{gate:()=>hold?new Promise(done=>{release=done}):null});
  const creative=`/projects/${f.id}/creative/`,place='place-'+(await f.doc()).draft.environments[0].identity.id;
  const ask=async designIds=>f.ok(creative+'generate',{version:(await f.doc()).version,stage:'stick-design',designIds},202);
  const settled=async()=>{for(let i=0;i<400;i++){const doc=await f.doc();if(!doc.designing)return doc;hold=false;release();await new Promise(r=>setTimeout(r,25))}assert.fail('queue never emptied')};
  hold=true;
  await ask([f.who]);
  assert.equal((await ask([place])).queued,true);
  assert.equal((await ask([place])).queued,true,'asking twice queues it once');
  assert.deepEqual((await f.doc()).designing,{running:[f.who],queued:[place]});
  // Saving something while the design runs must not throw the paid answer away.
  const draft=(await f.doc()).draft;delete draft.stickDesigns.approved[f.who];
  await f.ok(creative+'draft',{version:(await f.doc()).version,draft});
  const done=await settled();
  assert.deepEqual(done.draft.stickDesigns.models.map(m=>m.id),[place]);
  assert.equal(done.draft.stickDesigns.approved[f.who],undefined,'the save made while it ran is kept');
  assert.deepEqual((await f.ok('/state')).jobs.filter(j=>j.project_id===f.id&&j.process==='identity').map(j=>j.state),['completed','completed','completed','completed'],'the place is drawn, and then from a corner');
});

test('several at once are designed one request each',async t=>{
  const f=await stickProject(t);
  const place='place-'+(await f.doc()).draft.environments[0].identity.id;
  await f.ok(`/projects/${f.id}/creative/generate`,{version:(await f.doc()).version,stage:'stick-design',designIds:[f.who,place],each:true},202);
  for(let i=0;i<400&&(await f.doc()).designing;i++)await new Promise(r=>setTimeout(r,25));
  assert.equal((await f.ok('/state')).jobs.filter(j=>j.project_id===f.id&&j.process==='identity').length,4,'a new place is also drawn from a corner');
});

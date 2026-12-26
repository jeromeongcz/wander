// Another artwork style or 3D world keeps what was approved; "Recreate with AI" makes a new project and leaves the old one alone.
import assert from 'node:assert/strict';
import test from 'node:test';
import {until} from './helpers/app-fixtures.mjs';
import {storytime} from '../app/shared/stick/build.mjs';
import {stickProject} from './helpers/stick-project.mjs';

test('a new artwork style or 3D world keeps every approval, up to the whole video',async t=>{
  const f=await stickProject(t,{shots:2}),base=`/projects/${f.id}/sequences`;await f.compose();
  const before=(await f.ok(base)).approvals;assert.ok(before.visuals&&before.compose);
  for(const change of [{renderingStyle:storytime},{world3d:'Sculpted Line 3D'},{world3d:'Woodcut 3D'}]){
    const said=await f.ok(base+'/artwork-style',change),now=(await f.ok(base)).approvals;
    assert.match(said.message,/approvals are kept/);
    assert.ok(now.visuals&&now.compose,JSON.stringify([change,now]));
    assert.notDeepEqual(now.shots.map(s=>s.fingerprint),before.shots.map(s=>s.fingerprint));
    // The video that would be exported is the new look, not the approved old one.
    const master=(await f.ok(base+'/preview',{all:true,composition:true,fps:30})).shots,shown=(await f.ok(base+'/preview',{all:true,fps:30})).shots;
    assert.deepEqual(master.map(q=>q.stick.style),shown.map(q=>q.stick.style));assert.deepEqual((await f.ok(base+'/composition')).pending,[]);
  }
});
test('a saved timeline keeps its cuts',async t=>{
  const f=await stickProject(t,{shots:2}),base=`/projects/${f.id}/sequences`;await f.compose();
  const {shots}=await f.ok(base+'/composition'),edits=shots.map((q,i)=>({id:q.id,start:i?0:.5,end:q.seconds}));
  await f.ok(base+'/composition',{version:0,edits});await f.ok(`/projects/${f.id}/compose/approve`,{fps:30});
  await f.ok(base+'/artwork-style',{renderingStyle:storytime});
  const after=await f.ok(base+'/composition');assert.equal(after.stale,false);assert.equal(after.edits[0].start,.5);assert.ok((await f.ok(base)).approvals.compose);
});
test('what was not approved yet still waits, and an edited shot is not approved by a style change',async t=>{
  const f=await stickProject(t,{shots:2}),base=`/projects/${f.id}/sequences`;
  await f.ok(base+'/artwork-style',{world3d:'Sculpted Line 3D'});
  assert.deepEqual((await f.ok(base)).approvals.shots.map(s=>s.approved),[false,false]);
  await f.compose();
  const [,last]=(await f.ok(base)).approvals.shots,{version,draft}=await f.doc(),{stage}=draft.scenes[0].production.shots[1];
  await f.ok(base+'/stick-stage',{version,shotId:last.id,stage:{...stage,time:'night'}});
  assert.deepEqual((await f.ok(base)).approvals.shots.map(s=>s.approved),[true,false]);
  await f.ok(base+'/artwork-style',{renderingStyle:storytime});
  const now=(await f.ok(base)).approvals;assert.deepEqual(now.shots.map(s=>s.approved),[true,false]);assert.equal(now.compose,false);
});
test('recreating makes a new project from the same brief and does not touch the old one',async t=>{
  let hold=null;const f=await stickProject(t,{gate:()=>hold}),path=`/projects/${f.id}/autopilot`,old=async()=>{const s=await f.ok('/state');return [s.projects.find(p=>p.id===f.id),s.creative[f.id].version,s.autopilot.find(r=>r.projectId===f.id)];};
  const before=await old(),plan=await f.ok(path+'/recreate');
  assert.ok(plan.budget>(await f.ok(path)).budget,'everything is asked again');
  assert.equal((await f.call(path+'/recreate',{budget:plan.budget})).status,400);
  assert.equal((await f.call(path+'/recreate',{confirm:true,budget:1})).status,409);
  assert.equal((await f.ok('/state')).projects.length,1,'a refused request makes nothing');
  let free;hold=new Promise(r=>{free=r;});
  const made=await f.ok(path+'/recreate',{confirm:true,budget:plan.budget,stopBeforeExport:true},202);
  await until(async()=>(await f.ok('/state?project='+made.id)).creative[made.id].draft?.scenes?.length,'no story was written',10_000);
  await f.ok(`/projects/${made.id}/autopilot/cancel`,{});free();
  const s=await f.ok('/state'),next=s.projects.find(p=>p.id===made.id);
  assert.deepEqual([next.kind,next.format,next.premise,next.title_custom],['Original short story','16:9','Mira walks.',0]);
  assert.equal(s.creative[made.id].config.duration,8);assert.deepEqual(await old(),before);
});

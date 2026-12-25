// The cover on a project's tile: the preview gives the first shot to whoever does not know the plan.
import assert from 'node:assert/strict';
import test from 'node:test';
import {stickProject} from './helpers/stick-project.mjs';

test('the first shot can be asked for without knowing its id',{timeout:60_000},async t=>{
  const f=await stickProject(t,{shots:2}),path=`/projects/${f.id}/sequences/preview`;
  const all=await f.ok(path,{all:true,visualOnly:true}),{shots}=await f.ok(path,{first:true,visualOnly:true});
  assert.equal(all.shots.length,2);assert.deepEqual(shots.map(q=>q.id),[all.shots[0].id]);assert.ok(shots[0].stick);
  assert.deepEqual((await f.ok(path,{shotId:all.shots[1].id,visualOnly:true})).shots.map(q=>q.id),[all.shots[1].id]);
  assert.equal((await f.call(path,{visualOnly:true})).status,400);
  const empty=await f.ok('/projects',{title:'Empty',kind:'Original short story',format:'9:16',premise:'Nothing yet.'},201);
  assert.ok((await f.call(`/projects/${empty.id}/sequences/preview`,{first:true,visualOnly:true})).status>=400);
});

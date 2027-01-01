import test from 'node:test';
import assert from 'node:assert/strict';
import {worldDebugMap} from '../app/shared/worlds/debug-map.mjs';

test('debug snapshots use world coordinates and retain rejected route warnings',()=>{
  const world={items:[{id:'home',type:'house',rooms:true,x:10,z:20,turn:Math.PI/2}]};
  const spot={x:10,z:20,turn:Math.PI/2},stage={actors:[{id:'A'}],actions:[{subject:'A',kind:'walk'}]};
  const plan={starts:{A:[0,2]},routes:{0:{kind:'walk',start:0,duration:2,points:[[0,2],[2,2]]}},warnings:['example']};
  const camera={position:[0,2,10],target:[0,1,2],fov:40};
  const frame=worldDebugMap(world,spot,2,plan,stage,camera,1);
  assert.ok(Math.abs(frame.actors[0].at[0]-10)<1e-8);
  assert.ok(Math.abs(frame.actors[0].at[1]-19)<1e-8);
  assert.ok(Math.abs(frame.actors[0].facing[1]+1)<1e-8);
  assert.ok(frame.solids.length>0);
  assert.deepEqual(frame.warnings,['example']);
  assert.deepEqual(frame,worldDebugMap(world,spot,2,plan,stage,camera,1));
});

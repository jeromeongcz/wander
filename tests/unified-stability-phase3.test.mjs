import test from 'node:test';
import assert from 'node:assert/strict';
import {createResourceManager,memoryPlanningLimit} from '../app/server/engine-management/resource-manager.mjs';

test('planning limits and long-running leases are explicit and released',async()=>{
  assert.equal(memoryPlanningLimit(16*1024**3),8*1024**3);
  assert.equal(memoryPlanningLimit(8*1024**3),4*1024**3);
  assert.equal(memoryPlanningLimit(0),null);
  const beats=[],released=[];
  const manager=createResourceManager({maxEstimatedMemoryBytes:100,heartbeatMs:5,
    lock:{acquire:()=>true,beat:owner=>beats.push(owner),release:owner=>released.push(owner)}});
  assert.equal(manager.acquire('inference','bad',{estimatedMemoryBytes:-1}).reason,'invalid-estimate');
  assert.equal(manager.acquire('inference','large',{estimatedMemoryBytes:101}).reason,'memory-limit');
  assert.equal(manager.acquire('inference','one').acquired,true);
  await new Promise(r=>setTimeout(r,25));
  assert.ok(beats.length>0);
  assert.equal(manager.policy().activeCount,1);
  assert.equal(manager.release('one'),true);
  const count=beats.length;await new Promise(r=>setTimeout(r,15));
  assert.equal(beats.length,count);assert.deepEqual(released,['one']);
});

import assert from 'node:assert/strict';
import test from 'node:test';
import {creativeGenerationBlockers} from '../app/client/creative-generation.ts';

const ready={
  offline:false,starting:false,running:false,locked:false,scriptLocked:false,
  stale:false,configDirty:false,dirtyNotes:false,manual:false,structuredEdit:false,
  routeMissing:false,routeLimited:false,
};

test('full generation allows an editable draft and explains every other gate',()=>{
  assert.deepEqual(creativeGenerationBlockers(ready),[]);
  const reasons={
    offline:/Reconnect/,starting:/current Creative Studio action/,running:/AI request of this project/,aiFull:/Two other videos/,
    locked:/Unlock the approved plan/,scriptLocked:/Unlock the approved script/,
    stale:/latest saved version/,configDirty:/Save your brief/,dirtyNotes:/Save your story notes/,
    manual:/Workflow mode/,structuredEdit:/structured draft/,routeMissing:/Choose a route/,routeLimited:/usage limit/,
  };
  for(const [gate,reason] of Object.entries(reasons)){
    const blockers=creativeGenerationBlockers({...ready,[gate]:true});
    assert.equal(blockers.length,1,gate);
    assert.match(blockers[0],reason);
  }
  const combined=creativeGenerationBlockers({...ready,configDirty:true,routeMissing:true});
  assert.equal(combined.length,2);
});

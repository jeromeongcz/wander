import test from 'node:test';
import assert from 'node:assert/strict';
import {creativeApprovalReasons} from '../app/client/creative-approval-state.ts';
const ready={unavailable:false,stale:false,configDirty:false,draftDirty:false,hasSavedDraft:true,blocked:false,stagePending:false,speechOverflow:false,needsSources:false,sourcesConfirmed:false};
test('warnings alone do not block approval',()=>assert.deepEqual(creativeApprovalReasons(ready),[]));
test('restored edits and factual confirmation have actionable reasons',()=>{
  assert.deepEqual(creativeApprovalReasons({...ready,draftDirty:true,needsSources:true}),[
    'Save your pending edits before approving.','Confirm the cited sources support the factual claims.']);
});
test('timing and server blockers remain enforced',()=>{
  assert.equal(creativeApprovalReasons({...ready,blocked:true,speechOverflow:true,stagePending:true,stale:true}).length,4);
});

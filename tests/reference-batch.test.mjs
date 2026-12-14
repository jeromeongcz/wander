import test from 'node:test';
import assert from 'node:assert/strict';
import {referenceCounts} from '../app/shared/reference-batch.ts';

test('a zero missing count is reported with drafts still available to review',()=>{
  const onlyDrafts=[{key:'character:kael',kind:'character',name:'Kael',stage:'review'}];
  const counts=referenceCounts(onlyDrafts,'required');
  assert.equal(counts.missing,0);
  assert.equal(counts.drafts,1);
});

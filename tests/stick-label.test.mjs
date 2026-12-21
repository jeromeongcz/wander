import assert from 'node:assert/strict';
import {test} from 'node:test';
import {motionSummaryLabel} from '../app/shared/motion-coverage.ts';

test('drawn shots are labelled by what their stage animates',()=>{
  const walk={stage:{actions:[{kind:'walk'},{kind:'talk'}]}},still={stage:{actions:[]}};
  assert.equal(motionSummaryLabel([walk,still]),'2 actions');
  assert.equal(motionSummaryLabel([{stage:{actions:[{kind:'wave'}]}}]),'1 action');
});

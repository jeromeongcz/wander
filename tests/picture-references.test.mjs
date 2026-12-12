import assert from 'node:assert/strict';
import test from 'node:test';
import {app} from './helpers/imagegen-fixtures.mjs';
import {sequenceControlFixture} from './helpers/sequence-control-fixture.mjs';

// Phase 7: the prompt dialog's recommended-reference route. `tests/full-frame-production.test.mjs` checks that the resolved
// ids (`libraryReferenceIds`) are computed correctly; this checks the route that turns them into thumbnails. This fixture's
// pictures have no approved library entries, so the positive (populated) case is not exercised end to end here.
test('a picture with no approved library references returns an empty manifest; an unknown picture is refused',async t=>{
  const f=await app(t);
  const setup=await sequenceControlFixture(f,{prepare:false,fullFrame:true,animated:true,productionMode:'guided',shotLengths:[7],duration:7,renderingStyle:'Anime'});
  const base='/projects/'+setup.id;
  const report=(await f.get(base+'/sequences')).body;
  const opening=report.openingFrameApproval.openings[0].fingerprint;
  const found=await f.get(base+'/sequences/references/'+opening);
  assert.equal(found.status,200,JSON.stringify(found.body).slice(0,200));
  assert.equal(found.body.fingerprint,opening);
  assert.deepEqual(found.body.attachments,[]);
  assert.deepEqual(found.body.warnings,[]);
  assert.deepEqual(found.body.references,[],'legacy thumbnail clients retain their existing field');
  assert.equal((await f.get(base+'/sequences/references/'+'0'.repeat(32))).status,404);
});

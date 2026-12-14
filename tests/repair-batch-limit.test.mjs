// A repair batch may carry the full scope of several shots, so its size limit is larger than the 28 KB used for other prompts.
import assert from 'node:assert/strict';
import {test} from 'node:test';
import {app} from './helpers/app-fixtures.mjs';
import {p,config,fixture,compile} from './fixtures/adaptive-motion-scene.mjs';

test('the repair size estimate reports the repair batch limit, and a fitting batch is marked as fitting',async t=>{
  const f=await app(t),created=await f.post('/projects',{...p,config}),id=created.body.id,base='/projects/'+id;
  const draft=compile(fixture());
  assert.equal((await f.post(base+'/creative/draft',{version:0,draft})).status,200);
  const version=(await f.state()).creative[id].version;
  const review=await f.post(base+'/creative/scoped-production-repair',{operation:'review',version});
  const ids=review.body.candidates.map(c=>c.id);
  assert.ok(ids.length>0,'the adaptive fixture has a repair candidate');
  const estimate=await f.post(base+'/creative/scoped-production-repair',{operation:'estimate',version,shotIds:ids});
  assert.equal(estimate.status,200,JSON.stringify(estimate.body));
  assert.equal(estimate.body.limit,60000);
  assert.equal(estimate.body.fits,estimate.body.bytes<=60000);
  assert.equal(estimate.body.fits,true);
});

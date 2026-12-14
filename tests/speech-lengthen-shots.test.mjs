// Regression: a scene's own speech must be covered by its shots when Lengthen runs. Before this fix, speech stored on the
// scene with shots present was ignored, so Lengthen reported the video as long enough and offered only "Keep".
import assert from 'node:assert/strict';
import {test} from 'node:test';
import {app} from './helpers/app-fixtures.mjs';
import {p,config,fixture,compile} from './fixtures/adaptive-motion-scene.mjs';
import {seedDraft} from './helpers/speech-seed.mjs';

const words=n=>Array.from({length:n},(_,i)=>'w'+i).join(' ');

test('Lengthen covers scene speech that the shots do not carry, and the lengthened script saves',async t=>{
  const f=await app(t),created=await f.post('/projects',{...p,config}),id=created.body.id,base='/projects/'+id;
  const draft=compile(fixture());
  assert.equal((await f.post(base+'/creative/draft',{version:0,draft})).status,200);
  // Scene narration longer than the scene's 10 seconds; the shots carry no speech of their own.
  seedDraft(f,id,{...draft,scenes:draft.scenes.map(s=>({...s,narration:words(30)}))});
  const before=(await f.state()).creative[id];
  const preview=await f.post(base+'/creative/speech-rebalance',{version:before.version,scope:'lengthen'});
  assert.equal(preview.status,200,JSON.stringify(preview.body));
  assert.equal(preview.body.lengthenTo,13,'the video must grow to cover 12.4s of speech');
  assert.ok(preview.body.changes.length>0,'the preview lists what changes');
  const applied=await f.post(base+'/creative/speech-rebalance',{version:before.version,scope:'lengthen',confirm:true,proposal:preview.body.proposal});
  assert.equal(applied.status,200,JSON.stringify(applied.body));
  const after=(await f.state()).creative[id];
  assert.equal(after.config.duration,13);
  const saved=await f.post(base+'/creative/draft',{version:after.version,draft:after.draft});
  assert.equal(saved.status,200,'the lengthened script passes the save check');
});

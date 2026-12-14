// Saving a draft is refused while any scene's speech is longer than the scene. Only the user's own save is checked.
import assert from 'node:assert/strict';
import {test} from 'node:test';
import {app} from './helpers/app-fixtures.mjs';
import {p,config,fixture,compile} from './fixtures/adaptive-motion-scene.mjs';

const words=n=>Array.from({length:n},(_,i)=>'word'+i).join(' ');

test('a draft whose speech is longer than its scene is refused, and a fitting draft still saves',async t=>{
  const f=await app(t),created=await f.post('/projects',{...p,config}),id=created.body.id,base='/projects/'+id;
  const fitting=compile(fixture());
  const first=await f.post(base+'/creative/draft',{version:0,draft:fitting});
  assert.equal(first.status,200,JSON.stringify(first.body).slice(0,300));
  const overflowing=structuredClone(first.body.draft);
  overflowing.scenes[0].dialogue=[{speakerId:overflowing.scenes[0].dialogue?.[0]?.speakerId??'',line:words(200)}];
  const refused=await f.post(base+'/creative/draft',{version:first.body.version,draft:overflowing});
  assert.equal(refused.status,409,JSON.stringify(refused.body).slice(0,300));
  assert.match(refused.body.error,/more speech time than its length/);
  assert.match(refused.body.error,/Lengthen the video or shorten the speech/);
});

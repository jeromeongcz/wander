import test from 'node:test';
import assert from 'node:assert/strict';
import {stickProject} from './helpers/stick-project.mjs';

test('a whole scene can be watched silently before its voices are prepared',async t=>{
  const f=await stickProject(t),base=`/projects/${f.id}/sequences/preview`;
  const played=await f.call(base,{sceneId:f.sceneId,fps:30,visualOnly:true});
  assert.equal(played.status,200,JSON.stringify(played.body).slice(0,200));
  assert.ok(played.body.shots.length);
  assert.equal((await f.call(base,{all:true,fps:30,visualOnly:true})).status,200,'all scenes too');
  assert.equal((await f.call(base,{all:true,composition:true,fps:30,visualOnly:true})).status,400,'the composed film still needs its audio');
});

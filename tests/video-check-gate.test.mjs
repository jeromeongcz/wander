// A whole video leaves this server only when it passed Check video as it is now.
import assert from 'node:assert/strict';
import test from 'node:test';
import {writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {defaultExport} from '../app/shared/export.ts';
import {shotSigns} from '../app/shared/video-check.ts';
import {stickProject} from './helpers/stick-project.mjs';

test('no export of the whole video without a check that is still true',{timeout:60_000},async t=>{
  const renderer=async(manifest,{dir})=>{const destination=join(dir,'result.mp4');await writeFile(destination,JSON.stringify(manifest.scenes.length));return {destination,srt:null,width:1280,height:720,seconds:8,frames:240,audio:false};};
  const f=await stickProject(t,{shots:2,server:{renderer}}),base=`/projects/${f.id}/sequences`,path=`/projects/${f.id}/video-check`;await f.compose();
  const ask=(more={})=>f.call(`/projects/${f.id}/export`,{...defaultExport,resolution:'720p',fps:30,captions:'off',sceneId:null,...more}),sign=async()=>[...shotSigns(await f.ok(base)).values()].join(),{kept}=await f.ok(path);
  assert.ok(kept.length);
  // Taking back what was kept opens the check again; a check of another version is not taken for this one.
  await f.ok(path,{kept:[]});const refused=await ask();assert.equal(refused.status,409);assert.match(refused.body.error,/not passed Check video/);
  assert.match((await f.call(path,{passed:await sign()})).body.error,/still has something/);
  await f.ok(path,{kept});assert.equal((await f.call(path,{passed:'old'})).status,409);await f.ok(path,{passed:await sign()});
  // Captions are part of what was checked.
  const level=(await f.ok(base)).captions.styles.find(s=>s.scope==='project');
  await f.ok(base+'/caption-style',{scope:'project',targetId:'',revision:level?.revision??0,style:{...level?.style,position:.3}});
  const local=(await f.ok('/state')).scenes.find(s=>s.project_id===f.id).id;
  assert.notEqual((await ask()).status,202);assert.doesNotMatch((await ask({sceneId:local})).body.error??'',/Check video/,'one scene as a test needs no check');
  await f.compose();assert.equal((await ask()).status,202);
});

test('audio placements, the master mix and timeline edits invalidate the video check',()=>{
  const base={format:'9:16',shots:[{id:'shot',sceneId:'scene',seconds:5,sequences:[]}],levels:{music:1},placements:[]};
  const sign=sheet=>shotSigns(sheet).get('shot');
  for(const changed of [{levels:{music:.25}},{placements:[{scope:'shot',shotId:'shot',gain:.25}]},{compositionEdits:'{"trim":1}'},{format:'16:9'}]){
    assert.notEqual(sign(base),sign({...base,...changed}));
  }
});

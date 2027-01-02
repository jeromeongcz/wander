import assert from 'node:assert/strict';
import test from 'node:test';
import {readFile,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {stickProject} from './helpers/stick-project.mjs';
import {until} from './helpers/app-fixtures.mjs';
import {wavOf} from './helpers/synthetic-recording.mjs';
import {defaultExport} from '../app/shared/export.ts';

test('music changes invalidate the video check and queued exports before rendering',{timeout:60_000},async t=>{
  let release,entered,renderCount=0,pinned;
  const hold=new Promise(r=>{release=r}), started=new Promise(r=>{entered=r});
  t.after(()=>release());
  const renderer=async(manifest,{dir,assetPaths})=>{
    renderCount++;
    pinned=assetPaths[manifest.masterSound.music.asset.id];
    entered();await hold;
    assert.deepEqual(await readFile(pinned),wavOf([['tone',2]]),'the running export retains its original music');
    const destination=join(dir,'result.mp4');await writeFile(destination,'video');
    return {destination,srt:null,width:1280,height:720,seconds:8,frames:240,audio:true};
  };
  const f=await stickProject(t,{server:{renderer}});
  const music=async(method,body,type)=>{
    const r=await fetch(`${f.url}/api/projects/${f.id}/music`,{method,
      headers:{'x-wanderer':'1','content-type':type,'x-file-name':'song.wav'},body});
    assert.ok(r.ok,`${method} ${r.status}`);
  };
  const check=()=>f.ok(`/projects/${f.id}/video-check`);
  const opts={...defaultExport,resolution:'720p',fps:30,quality:'draft',captions:'off',sceneId:null};
  await music('POST',wavOf([['tone',2]]),'audio/wav');
  await f.compose();
  assert.equal((await check()).passed,true);
  const first=await f.ok(`/projects/${f.id}/export`,opts,202);
  await started;
  const second=await f.ok(`/projects/${f.id}/export`,{...opts,quality:'looks'},202);
  await music('PATCH',JSON.stringify({gain:.1}),'application/json');
  assert.equal((await check()).passed,false);
  await music('PATCH',JSON.stringify({gain:.25}),'application/json');
  assert.equal((await check()).passed,true,'restoring the checked gain restores the pass');
  await music('POST',wavOf([['tone',3]]),'audio/wav');
  release();
  const jobs=()=>f.ok('/state');
  await until(async()=>((await jobs()).exports.find(e=>e.id===second.id)?.state==='failed'),'queued export was not rejected',15000);
  assert.equal((await jobs()).exports.find(e=>e.id===first.id).state,'completed');
  assert.equal(renderCount,1,'the stale manifest must not reach the renderer');
});

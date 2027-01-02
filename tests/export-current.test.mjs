// A finished video is only "the current one" while everything that is heard and seen in it is still the same.
import assert from 'node:assert/strict';
import test from 'node:test';
import {writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {stickProject} from './helpers/stick-project.mjs';
import {until} from './helpers/app-fixtures.mjs';
import {wavOf} from './helpers/synthetic-recording.mjs';
import {passVideoCheck} from './helpers/pass-video-check.mjs';
import {defaultExport} from '../app/shared/export.ts';

test('changing the teaser, the music or its level marks the finished video as an older one; undoing it does not',{timeout:60_000},async t=>{
  const renderer=async(manifest,{dir})=>{const destination=join(dir,'result.mp4');await writeFile(destination,JSON.stringify(manifest.scenes.length));return {destination,srt:null,width:1280,height:720,seconds:8,frames:240,audio:true};};
  const f=await stickProject(t,{shots:4,server:{renderer}});await f.compose();
  const shots=(await f.ok(`/projects/${f.id}/sequences`)).shots,render=async sceneId=>{
    const {id}=await f.ok(`/projects/${f.id}/export`,{...defaultExport,resolution:'720p',fps:30,quality:'draft',captions:'off',sceneId},202);
    await until(async()=>(await f.ok('/state')).exports.find(e=>e.id===id).state==='completed','the export did not finish');return id;
  };
  const old=async id=>(await f.ok('/state')).exports.find(e=>e.id===id).sequenceStale;
  const teaser=shotId=>f.ok(`/projects/${f.id}/teaser`,{shotId}),music=async(method,body,type)=>{const r=await fetch(`${f.url}/api/projects/${f.id}/music`,{method,headers:{'x-wanderer':'1','content-type':type,'x-file-name':'song.wav'},body});assert.ok(r.ok,`${method} ${r.status}`);};

  const whole=await render(null),scene=await render((await f.ok('/state')).scenes.find(s=>s.project_id===f.id).id);
  assert.equal(await old(whole),false);assert.equal(await old(scene),false);

  await teaser(shots[2].id);assert.equal(await old(whole),true,'a teaser was added');assert.equal(await old(scene),false,'one scene on its own has no teaser');
  const teased=await render(null);assert.equal(await old(teased),false);
  await teaser(shots[1].id);assert.equal(await old(teased),true,'another teaser was chosen');
  await teaser(shots[2].id);assert.equal(await old(teased),false,'back to the one in the video');
  await teaser(null);assert.equal(await old(whole),false);

  await music('POST',wavOf([['tone',2]]),'audio/wav');assert.equal(await old(whole),true,'music was added');assert.equal(await old(scene),false,'one scene on its own has no background music');
  await passVideoCheck(f.call,f.id);
  const sung=await render(null);assert.equal(await old(sung),false);
  await music('PATCH',JSON.stringify({gain:.1}),'application/json');assert.equal(await old(sung),true,'the music is quieter now');
});

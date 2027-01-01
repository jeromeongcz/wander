import assert from 'node:assert/strict';
import test from 'node:test';
import {start} from '../app/server/index.mjs';
import {stickProject} from './helpers/stick-project.mjs';
import {mkdir} from 'node:fs/promises';
import {join,resolve} from 'node:path';
import {renderNative} from '../app/server/export/native.mjs';

test('a saved town project reopens with the same place and can render its preview', {timeout:600000},async t=>{
  const f=await stickProject(t),base='/projects/'+f.id+'/sequences';
  await f.compose();
  const copy=await f.ok('/worlds',{from:'built-in-isidro'},201);
  await f.ok(base+'/artwork-style',{world3d:'Soft Studio 3D',town:copy.id,spot:{scene:f.sceneId,place:'market'}});
  const before=(await f.ok(base+'/preview',{all:true,fps:24,visualOnly:true})).shots[0].stick;
  assert.equal(before.town.at.key,'market');
  await f.server.close(); f.server.close=async()=>{};
  const reopened=await start({dir:f.dir,port:0,creativeAdapters:{}});
  try {
  const url='http://127.0.0.1:'+reopened.port+'/api'+base+'/preview';
  const response=await fetch(url,{method:'POST',headers:{'content-type':'application/json','x-wanderer':'1'},body:JSON.stringify({all:true,fps:24,visualOnly:true})});
  const body=await response.json();assert.equal(response.status,200,JSON.stringify(body).slice(0,300));
  const after=body.shots[0].stick;
  assert.deepEqual(after.town,before.town);assert.deepEqual(after.stage,before.stage);
  if(process.env.WANDER_ACCEPTANCE_DIR){
    const dir=resolve(process.env.WANDER_ACCEPTANCE_DIR);await mkdir(join(dir,'media'),{recursive:true});
    const seconds=8,sequence={id:'saved-shot',seconds,start:0,end:seconds,layers:[],effects:[],audio:[],cues:[],
      camera:{pan:0,tilt:0,zoom:0,shake:0,focus:0,start:0,end:seconds},stick:after};
    const result=await renderNative({format:'16:9',options:{resolution:'720p',fps:24,quality:'draft',captions:'off',transition:'Cut',sceneId:null},scenes:[{sceneId:f.sceneId,seconds,sequence}]},
      {dir:join(dir,'render'),media:join(dir,'media'),signal:new AbortController().signal,progress:()=>{}});
    assert.equal(result.frames,192);console.log('Saved project video: '+result.destination);
  }
  } finally {await reopened.close();}
});


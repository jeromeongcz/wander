import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdtemp, rm, readdir } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createStore } from '../app/server/store.mjs';
import { createWhisperModelManager } from '../app/server/audio/recognition/model-manager.mjs';
import { WHISPER_MODELS, WHISPER_REVISION } from '../app/server/audio/recognition/catalog.mjs';

const smallBytes=Buffer.from('verified model fixture bytes');
const fixture=[{id:'fixture-tiny',name:'Fixture Tiny',file:'fixture.bin',bytes:smallBytes.length,sha256:createHash('sha256').update(smallBytes).digest('hex'),
  source:'https://huggingface.co/ggerganov/whisper.cpp/resolve/pinned/fixture.bin',revision:'pinned',repository:'test',description:'fixture',license:'MIT',commercialEligibility:'review-required',languages:{English:'en'}}];
async function setup(t,{body=smallBytes,resourceManager=null,fetchFile:providedFetch=null}={}){
  const dir=await mkdtemp(join(tmpdir(),'whisper-manager-')),store=createStore(':memory:');
  t.after(async()=>{store.close();await rm(dir,{recursive:true,force:true});});
  const fetchFile=providedFetch??(async url=>new Response(body,{status:200,headers:{'content-length':String(body.length)}}));
  return {dir,store,manager:createWhisperModelManager({store,dir,fetchFile,resourceManager,catalog:fixture,platform:'linux',architecture:'x64'})};
}
const confirmed=async(manager,id,action)=>{const plan=manager.plan(id,action);return {planId:plan.planId,confirm:true,licenseAcknowledged:true};};

test('Whisper catalog artifacts are pinned to exact revisions, sizes and SHA-256 digests',()=>{
  assert.equal(WHISPER_MODELS.length,8);
  assert.ok(WHISPER_MODELS.every(item=>item.revision===WHISPER_REVISION&&item.source.includes('/resolve/'+WHISPER_REVISION+'/')&&/^[a-f0-9]{64}$/.test(item.sha256)));
  assert.deepEqual(WHISPER_MODELS.map(x=>x.id),['whisper-tiny','whisper-base','whisper-small','whisper-medium','whisper-turbo-q5','whisper-large-v3-q5','whisper-turbo','whisper-large-v3']);
  assert.ok(WHISPER_MODELS.every(item=>item.commercialEligibility==='review-required'&&item.compatibility==='benchmark-required'));
});

test('install waits for the exact current plan, verifies the whole artifact, and keeps an unselected catalog entry',async t=>{
  const {manager}=await setup(t);
  await assert.rejects(manager.install({modelId:'fixture-tiny',planId:'old',confirm:true,licenseAcknowledged:true}),/Review the current installation plan/);
  const approval=await confirmed(manager,'fixture-tiny','install');
  const started=await manager.install({modelId:'fixture-tiny',...approval});
  assert.equal(started.state,'downloading');await manager.wait('fixture-tiny');
  const s=await manager.status();assert.equal(s.download.state,'done');
  assert.equal(s.models[0].installed,true);assert.equal(s.activeModelId,'whisper-small');
  assert.equal((await manager.file('fixture-tiny')).model.revision,'pinned');
});

test('integrity failure removes partial bytes and never registers an installation',async t=>{
  const {manager,dir}=await setup(t,{body:Buffer.from('tampered model fixture bytes')});
  const started=await manager.install({modelId:'fixture-tiny',...await confirmed(manager,'fixture-tiny','install')});
  await manager.wait('fixture-tiny');
  const s=await manager.status();assert.equal(s.download.state,'failed');assert.match(s.download.detail,/SHA-256/);
  assert.equal(s.models[0].installed,false);
  assert.deepEqual(await readdir(join(dir,'models','whisper')),[]);
  assert.ok(started.jobId);
});

test('model download refuses an untrusted redirect before requesting its target',async t=>{
  let requested=0;const fetchFile=async()=>{requested++;return new Response(null,{status:302,headers:{location:'http://127.0.0.1/private'}});};
  const {manager}=await setup(t,{fetchFile});
  const started=await manager.install({modelId:'fixture-tiny',...await confirmed(manager,'fixture-tiny','install')});await manager.wait('fixture-tiny');
  const status=await manager.status();assert.equal(status.download.state,'failed');assert.match(status.download.detail,/unapproved host/);assert.equal(requested,1);assert.equal(started.modelId,'fixture-tiny');
});

test('activation is explicit; active model removal is blocked and later removal preserves provenance rows',async t=>{
  const {manager,store}=await setup(t);
  await manager.install({modelId:'fixture-tiny',...await confirmed(manager,'fixture-tiny','install')});await manager.wait('fixture-tiny');
  await manager.activate('fixture-tiny');
  assert.equal((await manager.status()).activeModelId,'fixture-tiny');
  const p=manager.plan('fixture-tiny','remove');assert.equal(p.active,true);
  await assert.rejects(manager.remove({modelId:'fixture-tiny',planId:p.planId,confirm:true}),/deactivate recognition/);
  await manager.activate(null);
  const removal=manager.plan('fixture-tiny','remove');
  await manager.remove({modelId:'fixture-tiny',planId:removal.planId,confirm:true});
  assert.equal((await manager.status()).models[0].installed,false);
  assert.equal(store.get('SELECT count(*) AS n FROM speech_recognition_installations').n,0);
});

test('a connected resource manager can block model installation during active inference',async t=>{
  const {manager}=await setup(t,{resourceManager:{acquire:()=>({acquired:false}),release(){}}});
  await assert.rejects(manager.install({modelId:'fixture-tiny',...await confirmed(manager,'fixture-tiny','install')}),/active inference or media job/);
});


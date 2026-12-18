import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,mkdir,readFile,rm,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {createStore} from '../app/server/store.mjs';
import {createInstallationRegistry} from '../app/server/engine-management/installation-registry.mjs';
import {SAM2_CATALOG,SAM2_UPSTREAM} from '../app/server/sequence/sam2-catalog.mjs';
import {createSam2Manager} from '../app/server/sequence/sam2-manager.mjs';
import {app} from './helpers/app-fixtures.mjs';
import {createSam2Subjects} from '../app/server/sequence/sam2-subjects.mjs';
import {png} from './helpers/app-fixtures.mjs';

const bytes=Buffer.from('local SAM2 checkpoint fixture; not a model');
const fixture=[{id:'sam2.1-hiera-tiny',name:'SAM2 fixture',description:'Synthetic lifecycle fixture.',supportedVersions:['v1'],
  artifact:{version:'v1',url:'https://huggingface.co/facebook/sam2/resolve/v1/model.pt',filename:'model.pt',bytes:bytes.length,sha256:createHash('sha256').update(bytes).digest('hex')},
  dependencies:[],license:'Apache-2.0',operatingSystems:['linux'],architectures:['x64'],installedBytes:bytes.length,available:true}];

test('SAM 2.1 catalog pins upstream source and checksum while staying benchmark-required',()=>{
  assert.equal(SAM2_UPSTREAM.revision,'2b90b9f5ceec907a1c18123530e92e794ad901a4');
  assert.equal(SAM2_UPSTREAM.license,'Apache-2.0');
  assert.deepEqual(SAM2_CATALOG.map(x=>x.name),['SAM 2.1 Hiera Tiny','SAM 2.1 Hiera Small','SAM 2.1 Hiera Large']);
  assert.ok(SAM2_CATALOG.every(x=>x.artifact.bytes===x.downloadBytes&&/^[a-f0-9]{64}$/.test(x.artifact.sha256)));
  assert.ok(SAM2_CATALOG.every(x=>x.operatingSystems.includes('darwin')&&!x.operatingSystems.includes('win32')));
});

test('SAM 2 checkpoint lifecycle requires exact confirmation and retains catalog after safe removal',async t=>{
  const store=createStore(':memory:'),dir=await mkdtemp(join(tmpdir(),'sam2-manager-'));
  t.after(async()=>{store.close();await rm(dir,{recursive:true,force:true});});
  const installations=createInstallationRegistry({store});
  let resourceBusy=false;
  const manager=createSam2Manager({store,dir,installations,catalog:fixture,freeBytes:async()=>1024*1024,resourceManager:{acquire:()=>({acquired:!resourceBusy}),release:()=>true},
    hostReader:async()=>({platform:'linux',architecture:'x64',fingerprint:'fixture-host',totalMemoryBytes:8*1024**3}),
    fetchFn:async(_url,options)=>{assert.equal(options.redirect,'manual');return new Response(bytes);}});
  const before=await manager.list(),plan=manager.plan(fixture[0].id,'install');
  assert.equal(before.runtime.validated,false);assert.equal(before.entries[0].installation,null);
  assert.match(plan.consequence,/does not install Python/);
  await assert.rejects(manager.install({catalogId:fixture[0].id,planId:plan.planId,confirm:true}),/acknowledge the Apache-2.0/);
  await assert.rejects(manager.install({catalogId:fixture[0].id,planId:'stale',confirm:true,licenseAcknowledged:true}),/source or requirements changed/);
  const installed=await manager.install({catalogId:fixture[0].id,planId:plan.planId,confirm:true,licenseAcknowledged:true});
  assert.equal(installed.state,'installed-unvalidated');
  assert.deepEqual(await readFile(installed.installation.actual_path),bytes);
  const removal=manager.plan(fixture[0].id,'remove');
  assert.deepEqual(removal.preserve,['permanent catalog entry','SAM masks and tracking results','motion/effect configurations','projects and approvals']);
  resourceBusy=true;
  await assert.rejects(manager.remove({catalogId:fixture[0].id,planId:removal.planId,confirm:true}),/Wait for active SAM 2 inference/);
  assert.equal((await manager.list()).entries[0].installation.state,'installed-unvalidated');
  resourceBusy=false;
  await manager.remove({catalogId:fixture[0].id,planId:removal.planId,confirm:true});
  const after=await manager.list();
  assert.equal(after.entries.length,1);assert.equal(after.entries[0].installation.state,'uninstalled');
  assert.equal(after.runtime.validated,false);
  const checked=await manager.checkRuntime({platform:'darwin',run:async(command,args)=>{
    assert.equal(command,'python3');assert.equal(args[0],'-c');
    return JSON.stringify({python:'3.12.1',torch:'2.5.1',torchvision:'0.20.1',sam2:true,cuda:false,mps:true});
  }});
  assert.equal(checked.state,'installed-unvalidated');assert.equal(checked.validated,false);assert.equal(checked.acceleration.mps,true);
  assert.equal((await manager.checkRuntime({platform:'win32'})).state,'unsupported-platform');
});

test('server exposes the SAM 2 catalog and plan without downloading or activating a model',async t=>{
  const f=await app(t);
  const catalog=await f.get('/motion-effects/sam2');
  assert.equal(catalog.status,200);assert.equal(catalog.body.entries.length,3);
  assert.equal(catalog.body.runtime.validated,false);
  const selected=catalog.body.entries.find(entry=>entry.id==='sam2.1-hiera-tiny');
  assert.equal(selected.installation,null);assert.equal(selected.compatibility.label,'Benchmark required');
  const plan=await f.post('/motion-effects/sam2/plan',{catalogId:selected.id,action:'install'});
  assert.equal(plan.status,200);assert.equal(plan.body.downloadBytes,156008466);
  assert.match(plan.body.consequence,/does not install Python/);
  assert.equal((await f.get('/motion-effects/sam2')).body.entries[0].installation,null);
});

test('SAM 2 image masks are project-scoped new assets and stay pending until separately reviewed',async t=>{
  const store=createStore(':memory:'),dir=await mkdtemp(join(tmpdir(),'sam2-mask-')),media=join(dir,'media'),modelRoot=join(dir,'managed-models');
  t.after(async()=>{store.close();await rm(dir,{recursive:true,force:true});});
  const source=png(2,2),checkpoint=Buffer.from('fixture checkpoint');await mkdir(media,{recursive:true});await mkdir(modelRoot,{recursive:true});
  const project='11111111-1111-4111-8111-111111111111',scene='22222222-2222-4222-8222-222222222222',shot='33333333-3333-4333-8333-333333333333',sourceId='44444444-4444-4444-8444-444444444444';
  store.run('INSERT INTO projects(id,title,format,kind,updated) VALUES (?,?,?,?,?)',project,'Test','16:9','Folklore',1);
  store.run('INSERT INTO scenes(id,project_id,title,created) VALUES (?,?,?,?)',scene,project,'Scene',1);
  store.run('INSERT INTO assets(id,scene_id,name,mime,bytes,created) VALUES (?,?,?,?,?,?)',sourceId,scene,'source.png','image/png',source.length,1);
  await writeFile(join(media,sourceId),source);
  const entry={...fixture[0],artifact:{...fixture[0].artifact,bytes:checkpoint.length,sha256:createHash('sha256').update(checkpoint).digest('hex')}};
  const modelDir=join(modelRoot,entry.id,'v1');await mkdir(modelDir,{recursive:true});const checkpointPath=join(modelDir,'model.pt');await writeFile(checkpointPath,checkpoint);
  const installations=createInstallationRegistry({store});installations.record({catalogId:entry.id,version:'v1',path:checkpointPath,ownership:'managed',integrityStatus:'verified'});
  const subjects=createSam2Subjects({store,dir,media,installations,catalog:[entry],shotsFor:()=>[{id:shot,title:'Masked shot',seconds:3}],
    resourceManager:{acquire:()=>({acquired:true}),release:()=>true},runner:async input=>{assert.equal(input.device,'cpu');await writeFile(input.output,png(2,2));return {width:2,height:2,score:.91};}});
  const result=await subjects.segment(project,{shotId:shot,sourceAssetId:sourceId,modelId:entry.id,device:'cpu',points:[{x:.4,y:.5,label:'include'}]});
  assert.equal(result.mask.status,'pending');assert.equal(result.mask.sourceAssetId,sourceId);
  assert.equal(subjects.list(project)[0].status,'pending');
  const original=await readFile(join(media,sourceId));assert.deepEqual(original,source);
  const saved=subjects.review(project,result.mask.id,{confirm:true,action:'approve',note:'Subject outline checked'});
  assert.equal(saved.status,'approved');assert.equal(saved.review,'Subject outline checked');
  await assert.rejects(Promise.resolve().then(()=>subjects.review(project,result.mask.id,{confirm:true,action:'reject'})),/already been reviewed/);
  assert.equal(store.get('SELECT count(*) AS n FROM assets WHERE scene_id=?',scene).n,2);
  assert.ok(store.get('SELECT id FROM projects WHERE id=?',project));
});

test('SAM 2 video tracking creates one pending mask per selected visual state and preserves the source assets',async t=>{
  const store=createStore(':memory:'),dir=await mkdtemp(join(tmpdir(),'sam2-track-')),media=join(dir,'media'),modelRoot=join(dir,'managed-models');
  t.after(async()=>{store.close();await rm(dir,{recursive:true,force:true});});
  const source=png(2,2),checkpoint=Buffer.from('fixture checkpoint');await mkdir(media,{recursive:true});await mkdir(modelRoot,{recursive:true});
  const project='11111111-1111-4111-8111-111111111111',scene='22222222-2222-4222-8222-222222222222',shot='33333333-3333-4333-8333-333333333333';
  const sourceIds=['44444444-4444-4444-8444-444444444444','55555555-5555-4555-8555-555555555555'];
  store.run('INSERT INTO projects(id,title,format,kind,updated) VALUES (?,?,?,?,?)',project,'Test','16:9','Folklore',1);
  store.run('INSERT INTO scenes(id,project_id,title,created) VALUES (?,?,?,?)',scene,project,'Scene',1);
  for(const [index,id] of sourceIds.entries()){
    store.run('INSERT INTO assets(id,scene_id,name,mime,bytes,created) VALUES (?,?,?,?,?,?)',id,scene,`frame-${index}.png`,'image/png',source.length,index+1);
    await writeFile(join(media,id),source);
  }
  const entry={...fixture[0],artifact:{...fixture[0].artifact,bytes:checkpoint.length,sha256:createHash('sha256').update(checkpoint).digest('hex')}};
  const modelDir=join(modelRoot,entry.id,'v1');await mkdir(modelDir,{recursive:true});const checkpointPath=join(modelDir,'model.pt');await writeFile(checkpointPath,checkpoint);
  const installations=createInstallationRegistry({store});installations.record({catalogId:entry.id,version:'v1',path:checkpointPath,ownership:'managed',integrityStatus:'verified'});
  const subjects=createSam2Subjects({store,dir,media,installations,catalog:[entry],shotsFor:()=>[{id:shot,title:'Tracked shot',seconds:4}],
    resourceManager:{acquire:()=>({acquired:true}),release:()=>true},runner:async input=>{
      assert.equal(input.mode,'track');assert.equal(input.anchorIndex,0);assert.equal(input.sourceFrames.length,2);
      await writeFile(join(input.outputDir,'00000.png'),png(2,2));await writeFile(join(input.outputDir,'00001.png'),png(2,2));
      return {frames:[{score:.9},{score:.8}]};
    }});
  const tracked=await subjects.track(project,{shotId:shot,sourceAssetIds:sourceIds,anchorIndex:0,modelId:entry.id,device:'cpu',points:[{x:.5,y:.5,label:'include'}]});
  assert.equal(tracked.masks.length,2);assert.ok(tracked.masks.every(mask=>mask.status==='pending'&&mask.trackingId===tracked.trackingId));
  assert.deepEqual(tracked.masks.map(mask=>mask.trackTime),[0,4]);
  for(const mask of tracked.masks)subjects.review(project,mask.id,{confirm:true,action:'approve'});
  assert.deepEqual(subjects.list(project,shot).map(mask=>mask.status),['approved','approved']);
  for(const id of sourceIds)assert.deepEqual(await readFile(join(media,id)),source);
  assert.equal(store.get('SELECT count(*) AS n FROM assets WHERE scene_id=?',scene).n,4);
});

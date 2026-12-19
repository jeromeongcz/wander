import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdtemp, mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createZonos3Installer } from '../app/server/audio-production/engines/zonos3-install.mjs';
import { matchesCheckpoint } from '../app/server/audio-production/engines/zonos3-integrity.mjs';
import { createStore } from '../app/server/store.mjs';
import { createInstallationRegistry, restoredInstallationRow } from '../app/server/engine-management/installation-registry.mjs';
import { createSam2Manager } from '../app/server/sequence/sam2-manager.mjs';
import { createRecognizer } from '../app/server/audio/recognizer.mjs';
import { createWhisperModelManager } from '../app/server/audio/recognition/model-manager.mjs';

const digest=bytes=>createHash('sha256').update(bytes).digest('hex');
async function temp(t){
  const dir=await mkdtemp(join(tmpdir(),'production-lifecycle-'));
  t.after(()=>rm(dir,{recursive:true,force:true}));
  return dir;
}

test('Zonos replaces a same-size corrupt managed checkpoint only with verified bytes',async t=>{
  const home=await temp(t),bytes=Buffer.from('valid'),spec={size:bytes.length,sha256:digest(bytes)};
  await mkdir(join(home,'gguf'));const path=join(home,'gguf','model.gguf');
  await writeFile(path,'wrong');assert.equal(await matchesCheckpoint(path,spec),false);
  let fetches=0;
  const installer=createZonos3Installer({home,files:{'model.gguf':spec},findTool:async n=>n,
    run:async()=>{},freeBytes:async()=>1e12,fetchFn:async()=>{fetches++;return new Response(bytes);}});
  const run=()=>installer.install({signal:new AbortController().signal,stage:()=>{}});
  await run();assert.equal(fetches,1);assert.deepEqual(await readFile(path),bytes);
  await run();assert.equal(fetches,1,'verified checkpoints can be reused');
  assert.ok(!(await readdir(join(home,'gguf'))).some(name=>name.endsWith('.part')));
});

test('restored SAM metadata can be reinstalled and cannot be deleted as a local file',async t=>{
  const dir=await temp(t),store=createStore(':memory:');t.after(()=>store.close());
  const installations=createInstallationRegistry({store}),bytes=Buffer.from('checkpoint');
  const entry={id:'sam2-fixture',name:'SAM fixture',supportedVersions:['v1'],dependencies:[],license:'Apache-2.0',
    operatingSystems:[process.platform],architectures:[process.arch],available:true,installedBytes:bytes.length,
    artifact:{version:'v1',url:'https://huggingface.co/test/model',filename:'model.pt',bytes:bytes.length,sha256:digest(bytes)}};
  const restored=restoredInstallationRow({actual_path:'/old/path'});
  installations.record({catalogId:entry.id,version:'v1',ownership:'managed',state:restored.state,path:restored.actual_path});
  const manager=createSam2Manager({store,dir,installations,catalog:[entry],freeBytes:async()=>1e9,fetchFn:async()=>new Response(bytes)});
  assert.equal((await manager.list()).entries[0].installation.state,'missing-files');
  assert.throws(()=>manager.plan(entry.id,'remove'),/not installed/);
  const plan=manager.plan(entry.id,'install');
  const result=await manager.install({catalogId:entry.id,planId:plan.planId,confirm:true,licenseAcknowledged:true});
  assert.deepEqual(await readFile(result.installation.actual_path),bytes);
});

test('Whisper runtime can be rechecked after a previously missing CLI is installed',async t=>{
  const dir=await temp(t);let available=false;
  const recognizer=createRecognizer({dir,exec:async()=>{if(!available)throw new Error('missing');return {out:'',err:''};}});
  t.after(()=>recognizer.close());
  assert.equal((await recognizer.status()).engine.found,false);
  available=true;
  assert.equal((await recognizer.recheckRuntime()).engine.found,true);
});

test('Whisper marks a changed checkpoint for repair after verification fails',async t=>{
  const dir=await temp(t),store=createStore(':memory:');t.after(()=>store.close());
  const bytes=Buffer.from('valid'),item={id:'fixture',name:'Fixture',file:'fixture.bin',bytes:bytes.length,
    sha256:digest(bytes),revision:'v1',source:'https://huggingface.co/test/model',license:'MIT'};
  const manager=createWhisperModelManager({store,dir,catalog:[item],fetchFile:async()=>new Response(bytes,{headers:{'content-length':String(bytes.length)}})});
  const plan=manager.plan(item.id,'install');
  await manager.install({modelId:item.id,planId:plan.planId,confirm:true,licenseAcknowledged:true});
  await manager.wait(item.id);await manager.activate(item.id);
  const installed=await manager.file(item.id);await writeFile(installed.path,'wrong');
  await assert.rejects(manager.file(item.id),/SHA-256/);
  assert.equal((await manager.list())[0].state,'repair-required');
  assert.equal((await manager.list())[0].installed,false);
});

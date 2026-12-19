import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm, writeFile, symlink } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
import { createStore } from '../app/server/store.mjs';
import { ENGINE_CATALOG, catalogById } from '../app/server/engine-management/catalog.mjs';
import { assessCompatibility } from '../app/server/engine-management/compatibility.mjs';
import { detectHardware } from '../app/server/engine-management/hardware-detection.mjs';
import { createInstallationRegistry, restoredInstallationRow } from '../app/server/engine-management/installation-registry.mjs';
import { createVerifiedInstaller } from '../app/server/engine-management/installer.mjs';
import { downloadVerifiedArtifact } from '../app/server/engine-management/download-manager.mjs';
import { uninstallManaged } from '../app/server/engine-management/uninstaller.mjs';
import { createResourceManager } from '../app/server/engine-management/resource-manager.mjs';
import { createEngineRegistry } from '../app/server/audio-production/engines/registry.mjs';
import { zonos3Adapter } from '../app/server/audio-production/engines/zonos3-adapter.mjs';
import { TABLE_MODULE, inspectTables, workspacePolicy } from '../app/server/transfers/registry.mjs';
import { app } from './helpers/app-fixtures.mjs';

const bytes = Buffer.from('small local fixture; no model weights');
const digest = createHash('sha256').update(bytes).digest('hex');
const fakeCatalog = [{
  id: 'fixture-whisper', name: 'Fixture model', description: 'Tiny synthetic artifact for lifecycle tests.', classification: 'model',
  supportedVersions: ['v1'], dependencies: [], operatingSystems: ['linux'], architectures: ['x64'], capabilities: ['speech-recognition'], languages: ['en'],
  downloadBytes: bytes.length, installedBytes: bytes.length, temporaryBytes: bytes.length, minimumRamBytes: null, minimumVramBytes: null,
  upstream: 'https://huggingface.co/example/model', artifactSource: 'https://huggingface.co/example/model/resolve/v1/file.bin',
  license: 'MIT', commercialEligibility: 'eligible', installationMethod: 'verified-artifact', maintenance: 'supported', available: true,
  artifact: { version: 'v1', url: 'https://huggingface.co/example/model/resolve/v1/file.bin', filename: 'fixture.bin', bytes: bytes.length, sha256: digest },
}];

test('verified artifact downloads follow bounded HTTPS redirects only within approved hosts',async t=>{
  const root=await mkdtemp(join(tmpdir(),'verified-redirect-'));t.after(()=>rm(root,{recursive:true,force:true}));
  const calls=[];
  const artifact={url:'https://huggingface.co/example/model/resolve/pinned/model.bin',filename:'model.bin',bytes:bytes.length,sha256:digest};
  const result=await downloadVerifiedArtifact({artifact,destination:root,fetchFn:async(url,options)=>{
    calls.push([String(url),options.redirect]);
    if(calls.length===1)return new Response(null,{status:302,headers:{location:'https://cas-bridge.xethub.hf.co/opaque/model.bin'}});
    return new Response(bytes);
  }});
  assert.equal(result.sha256,digest);assert.equal(calls.length,2);assert.ok(calls.every(row=>row[1]==='manual'));
  let requested=0;
  await assert.rejects(downloadVerifiedArtifact({artifact,destination:root,fetchFn:async()=>{
    requested++;return new Response(null,{status:302,headers:{location:'http://127.0.0.1/private'}});
  }}),/unapproved host/);
  assert.equal(requested,1);
});

test('VoxCPM2 model redirects to the exact Hugging Face AWS CDN host',async t=>{
  const root=await mkdtemp(join(tmpdir(),'vox-cdn-'));t.after(()=>rm(root,{recursive:true,force:true}));
  const artifact={url:'https://huggingface.co/openbmb/VoxCPM2/resolve/pinned/model.safetensors',filename:'model.safetensors',bytes:bytes.length,sha256:digest};
  const calls=[];
  const result=await downloadVerifiedArtifact({artifact,destination:root,fetchFn:async(url,options)=>{
    calls.push(String(url));assert.equal(options.redirect,'manual');
    return calls.length===1 ? new Response(null,{status:302,headers:{location:'https://us.aws.cdn.hf.co/opaque/model.safetensors?signature=test'}}) : new Response(bytes);
  }});
  assert.equal(result.sha256,digest);assert.equal(calls.length,2);
  for(const location of ['https://us.aws.cdn.hf.co.evil.example/file','http://us.aws.cdn.hf.co/file','https://user@us.aws.cdn.hf.co/file'])
    await assert.rejects(downloadVerifiedArtifact({artifact,destination:root,fetchFn:async()=>new Response(null,{status:302,headers:{location}})}),/unapproved host/);
});

test('rejected redirect diagnostics omit signed URL parameters',async t=>{
  const root=await mkdtemp(join(tmpdir(),'redirect-diagnostics-'));t.after(()=>rm(root,{recursive:true,force:true}));
  const artifact={url:'https://huggingface.co/example/model/resolve/v1/file.bin',filename:'file.bin',bytes:bytes.length,sha256:digest};
  await assert.rejects(downloadVerifiedArtifact({artifact,destination:root,fetchFn:async()=>new Response(null,{status:302,headers:{location:'https://unknown.example/file?secret=token'}})}),
    error=>error.message.includes('unknown.example')&&!error.message.includes('secret')&&!error.message.includes('token'));
});

test('permanent catalog and installation records are separate', t => {
  const store = createStore(':memory:'); t.after(() => store.close());
  const registry = createInstallationRegistry({ store, now: () => 10 });
  const created = registry.record({ catalogId: 'zonos3', version: 'pinned', path: '/managed/zonos3', ownership: 'managed', state: 'ready', integrityStatus: 'verified' });
  assert.equal(created.state, 'ready');
  assert.equal(registry.markUninstalled(created.id).state, 'uninstalled');
  assert.equal(registry.list('zonos3').length, 1);
  assert.equal(catalogById('zonos3').name, 'ZONOS3-Mini');
  assert.ok(ENGINE_CATALOG.every(row => row.supportedVersions.length && row.classification));
});

test('compatibility distinguishes incompatible, benchmark-required and validated configurations', () => {
  const row = { operatingSystems: ['darwin'], architectures: ['arm64'], supportedVersions: ['v2'], minimumRamBytes: null };
  assert.equal(assessCompatibility(row, { platform: 'win32', arch: 'x64' }).label, 'Incompatible');
  const host = { platform: 'darwin', architecture: 'arm64', fingerprint: 'host-a' };
  assert.equal(assessCompatibility(row, host).label, 'Benchmark required');
  assert.equal(assessCompatibility(row, host, { validation: { valid: true, hostFingerprint: 'host-a', catalogVersion: 'v2' } }).label, 'Compatible');
  assert.equal(assessCompatibility(row, host, { validation: { valid: true, recommended: true, hostFingerprint: 'host-a', catalogVersion: 'v2' } }).label, 'Recommended');
  assert.equal(assessCompatibility(row, host, { validation: { valid: true, recommended: true, hostFingerprint: 'host-a', catalogVersion: 'old' } }).label, 'Benchmark required');
  assert.equal(assessCompatibility(row, { platform: 'darwin', architecture: 'x64' }).label, 'Incompatible');
});

test('host inventory supports simulated profiles and reports accelerators as unknown', async () => {
  const host = await detectHardware({ architecture: 'arm64', os: { hostname: () => 'fixture-host', platform: () => 'darwin', release: () => '15.0', cpus: () => [{ model: 'Apple M1' }], totalmem: () => 16 * 1024 ** 3, freemem: () => 8 * 1024 ** 3 }, storagePath: '/fixture', diskUsage: async () => ({ bavail: 4, bsize: 1024 }) });
  assert.equal(host.machine, 'fixture-host');
  assert.equal(host.architecture, 'arm64');
  assert.equal(host.totalMemoryBytes, 16 * 1024 ** 3);
  assert.equal(host.availableDiskBytes, 4096);
  assert.equal(host.acceleration.metal, 'unknown');
  assert.equal(host.validation, 'unvalidated');
});

test('verified artifact lifecycle requires the exact confirmation, verifies bytes, and retains catalog after removal', async t => {
  const store = createStore(':memory:'), root = await mkdtemp(join(tmpdir(), 'engine-managed-'));
  t.after(async () => { store.close(); await rm(root, { recursive: true, force: true }); });
  const registry = createInstallationRegistry({ store });
  let fetched = 0;
  const installer = createVerifiedInstaller({ store, root, catalog: fakeCatalog, registry, freeBytes: async () => 1024 * 1024,
    fetchFn: async (_url, options) => { fetched++; assert.equal(options.redirect, 'manual'); return new Response(bytes, { headers: { 'content-type': 'application/octet-stream', 'content-length': String(bytes.length) } }); } });
  const plan = installer.plan('fixture-whisper', 'v1');
  await assert.rejects(installer.install({ catalogId: 'fixture-whisper', version: 'v1', confirmedPlanId: 'old-plan' }), /Confirm the current installation plan/);
  assert.equal(fetched, 0);
  const result = await installer.install({ catalogId: 'fixture-whisper', version: 'v1', confirmedPlanId: plan.planId });
  assert.equal(result.state, 'installed-unvalidated');
  assert.equal(result.installation.integrity_status, 'verified');
  assert.deepEqual(await readFile(result.installation.actual_path), bytes);
  assert.equal(store.get('SELECT state FROM engine_operations WHERE id=?', result.operationId).state, 'completed');
  const removed = await uninstallManaged({ installation: result.installation, root, registry });
  assert.equal(removed.state, 'uninstalled');
  assert.equal(removed.actual_path, null);
  assert.equal(installer.plan('fixture-whisper', 'v1').catalogId, 'fixture-whisper');
  const again = await installer.install({ catalogId: 'fixture-whisper', version: 'v1', confirmedPlanId: installer.plan('fixture-whisper', 'v1').planId });
  assert.equal(again.state, 'installed-unvalidated');
  assert.equal(fetched, 2);
});

test('corrupt or unpinned artifacts are rejected and partial files are removed', async t => {
  const store = createStore(':memory:'), root = await mkdtemp(join(tmpdir(), 'engine-corrupt-'));
  t.after(async () => { store.close(); await rm(root, { recursive: true, force: true }); });
  const registry = createInstallationRegistry({ store });
  const badCatalog = [{ ...fakeCatalog[0], artifact: { ...fakeCatalog[0].artifact, sha256: '0'.repeat(64) } }];
  const installer = createVerifiedInstaller({ store, root, catalog: badCatalog, registry, freeBytes: async () => 1024 * 1024,
    fetchFn: async () => new Response(bytes) });
  const plan = installer.plan('fixture-whisper', 'v1');
  await assert.rejects(installer.install({ catalogId: 'fixture-whisper', version: 'v1', confirmedPlanId: plan.planId }), /integrity check failed/);
  assert.equal(registry.list().length, 0);
  assert.equal(store.get("SELECT state FROM engine_operations WHERE state='failed'").state, 'failed');
  await assert.rejects(createVerifiedInstaller({ store, root, catalog: [{ ...fakeCatalog[0], artifact: null }], registry }).install({ catalogId: 'fixture-whisper', version: 'v1' }), /no verified managed artifact/);
});

test('verified model installation waits for the shared inference resource lease', async t => {
  const store = createStore(':memory:'), root = await mkdtemp(join(tmpdir(), 'engine-busy-'));
  t.after(async () => { store.close(); await rm(root, { recursive: true, force: true }); });
  const registry = createInstallationRegistry({ store }); let fetched = false;
  const installer = createVerifiedInstaller({ store, root, catalog: fakeCatalog, registry,
    resourceManager: { acquire: () => ({ acquired: false, reason: 'busy' }), release: () => assert.fail('no lease should be released') },
    fetchFn: async () => { fetched = true; return new Response(bytes); } });
  const plan = installer.plan('fixture-whisper', 'v1');
  await assert.rejects(installer.install({ catalogId: 'fixture-whisper', version: 'v1', confirmedPlanId: plan.planId }), /Wait for the active inference/);
  assert.equal(fetched, false);
});

test('verified model installation refuses a catalog directory symlink', async t => {
  const store = createStore(':memory:'), root = await mkdtemp(join(tmpdir(), 'engine-link-root-')),
    outside = await mkdtemp(join(tmpdir(), 'engine-link-outside-'));
  t.after(async () => { store.close(); await rm(root, { recursive: true, force: true }); await rm(outside, { recursive: true, force: true }); });
  const registry = createInstallationRegistry({ store });
  await symlink(outside, join(root, 'fixture-whisper'));
  const installer = createVerifiedInstaller({ store, root, catalog: fakeCatalog, registry, freeBytes: async () => 1024 * 1024,
    fetchFn: async () => new Response(bytes) });
  const plan = installer.plan('fixture-whisper', 'v1');
  await assert.rejects(installer.install({ catalogId: 'fixture-whisper', version: 'v1', confirmedPlanId: plan.planId }), /symbolic link/);
  assert.deepEqual(await (await import('node:fs/promises')).readdir(outside), []);
  assert.equal(registry.list().length, 0);
});

test('generic uninstaller blocks external, active, dependent and out-of-root artifacts', async t => {
  const root = await mkdtemp(join(tmpdir(), 'engine-owned-')), outside = await mkdtemp(join(tmpdir(), 'engine-outside-'));
  t.after(async () => { await rm(root, { recursive: true, force: true }); await rm(outside, { recursive: true, force: true }); });
  const file = join(root, 'model.bin'); await writeFile(file, bytes);
  const store = createStore(':memory:'); t.after(() => store.close());
  const registry = createInstallationRegistry({ store });
  const owned = registry.record({ catalogId: 'fixture', version: 'v1', path: file, ownership: 'managed' });
  await assert.rejects(uninstallManaged({ installation: owned, root, registry, activeJobs: ['job'] }), /Stop or cancel/);
  await assert.rejects(uninstallManaged({ installation: owned, root, registry, dependents: ['other'] }), /depend/);
  const external = registry.record({ catalogId: 'external', version: 'v1', path: file, ownership: 'external' });
  await assert.rejects(uninstallManaged({ installation: external, root, registry }), /externally owned/);
  const out = join(outside, 'outside.bin'); await writeFile(out, bytes);
  const pathOut = registry.record({ catalogId: 'path-out', version: 'v1', path: out, ownership: 'managed' });
  await assert.rejects(uninstallManaged({ installation: pathOut, root, registry }), /outside/);
  const link = join(root, 'linked.bin'); await symlink(out, link);
  const symlinkRecord = registry.record({ catalogId: 'symlink', version: 'v1', path: link, ownership: 'managed' });
  await assert.rejects(uninstallManaged({ installation: symlinkRecord, root, registry }), /outside/);
  const internal = join(root, 'internal.bin'); await writeFile(internal, bytes);
  const internalLink = join(root, 'internal-link.bin'); await symlink(internal, internalLink);
  const internalLinkRecord = registry.record({ catalogId: 'internal-link', version: 'v1', path: internalLink, ownership: 'managed' });
  await assert.rejects(uninstallManaged({ installation: internalLinkRecord, root, registry }), /not a link/);
});

test('resource manager limits concurrency and delegates cross-process lock ownership', () => {
  const calls = [];
  const lock = { acquire: (kind, owner) => { calls.push(['acquire', kind, owner]); return owner !== 'blocked'; }, beat: owner => calls.push(['beat', owner]), release: owner => calls.push(['release', owner]) };
  const manager = createResourceManager({ lock, maxConcurrent: 1, maxEstimatedMemoryBytes: 100, profile: 'fixture' });
  const first = manager.acquire('tts', 'one', { estimatedMemoryBytes: 80 });
  assert.equal(first.acquired, true);
  assert.equal(manager.acquire('asr', 'two').reason, 'busy');
  assert.equal(manager.acquire('tts', 'large', { estimatedMemoryBytes: 101 }).reason, 'memory-limit');
  manager.heartbeat('one'); manager.release('one');
  assert.equal(manager.acquire('tts', 'blocked').reason, 'machine-busy');
  assert.ok(calls.some(call => call[0] === 'beat'));
  assert.ok(calls.some(call => call[0] === 'release'));
});

test('adapter registry remains capability-aware when an optional engine is down', async () => {
  const zonos = zonos3Adapter({ status: async () => ({ state: 'setup' }), synthesize: async input => input });
  const registry = createEngineRegistry([zonos, { id: 'optional', capabilities: async () => ({ speechGeneration: true }), status: async () => { throw new Error('not installed'); } }]);
  assert.deepEqual(registry.ids(), ['zonos3', 'optional']);
  const rows = await registry.list();
  assert.equal(rows[0].capabilities.voiceCloning, true);
  assert.equal(rows[1].status.state, 'unavailable');
  assert.equal(await registry.get('zonos3').generate({ text: 'hello' }).then(v => v.text), 'hello');
});

test('engine persistence is explicitly classified and restored paths are invalidated', () => {
  assert.equal(TABLE_MODULE.engine_installations, 'audio-production');
  assert.equal(TABLE_MODULE.engine_operations, 'activity');
  assert.equal(workspacePolicy('managed-models/whisper/v1/model.bin').policy, 'installation-review');
  const restored = restoredInstallationRow({ actual_path: '/old/host/models/a.bin', integrity_status: 'verified', runtime_status: 'ready', state: 'ready' });
  assert.equal(restored.actual_path, null);
  assert.equal(restored.integrity_status, 'unknown');
  assert.equal(restored.runtime_status, 'unavailable');
  assert.equal(restored.state, 'missing-files');
  const store = createStore(':memory:');
  try { createInstallationRegistry({ store }); assert.deepEqual(inspectTables(store).unknown, []); }
  finally { store.close(); }
});

test('server exposes host and permanent catalog while an unavailable optional VoiceStudio stays non-blocking', async t => {
  const f = await app(t);
  const catalog = await f.get('/audio-production/catalog');
  assert.equal(catalog.status, 200);
  assert.deepEqual(catalog.body.entries.map(entry => entry.id), ['zonos3', 'whisper-small', 'voicestudio-local']);
  assert.equal(catalog.body.externalDiscovery.state, 'disconnected');
  assert.equal(catalog.body.entries.find(entry => entry.id === 'voicestudio-local').state, 'disconnected');
  const host = await f.get('/audio-production/host');
  assert.equal(host.status, 200);
  assert.equal(host.body.validation, 'unvalidated');
});

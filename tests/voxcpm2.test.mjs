import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdtemp, mkdir, writeFile, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createVoxCpm2, VOX_REVISION } from '../app/server/audio-production/engines/voxcpm2.mjs';

async function fixture(t) {
  const root = await mkdtemp(join(tmpdir(), 'wanderhub-vox-test-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  const bytes = Buffer.from('test model');
  const files = { 'model.safetensors': { size: bytes.length, sha256: createHash('sha256').update(bytes).digest('hex') } };
  const commands = [], requests = [];
  const vox = createVoxCpm2({
    home: join(root, 'engines', 'zonos3'), platform: 'linux', arch: 'x64', files,
    diskSpaceFn: async () => 20e9, findPythonFn: async () => ({ command: 'python3', args: [] }),
    runFn: async (cmd, args) => {
      commands.push([cmd, args]);
      if (args.includes('venv')) {
        const dir = join(root, 'engines', 'voxcpm2', 'venv', 'bin');
        await mkdir(dir, { recursive: true }); await writeFile(join(dir, 'python'), 'stub');
      }
    },
    fetchFn: async url => { requests.push(String(url)); return new Response(bytes); }
  });
  return { root, vox, commands, requests };
}

test('catalog and plan are read-only; install uses pinned URLs and verified files', async t => {
  const { vox, commands, requests } = await fixture(t);
  assert.equal((await vox.status()).state, 'setup');
  const plan = await vox.plan();
  assert.equal(plan.available, true);
  assert.equal(commands.length, 0); assert.equal(requests.length, 0);
  const stages = [];
  assert.equal((await vox.install({ signal: new AbortController().signal, stage: s => stages.push(s) })).state, 'ready');
  assert.ok(requests[0].includes('/' + VOX_REVISION + '/'));
  assert.ok(commands.some(([, args]) => args.includes('voxcpm==2.0.3')));
  assert.ok(stages.some(s => s.includes('verifying')));
  assert.equal((await vox.plan()).available, false);
});

test('unmanaged directories are never overwritten', async t => {
  const { root, vox, commands } = await fixture(t);
  const dir = join(root, 'engines', 'voxcpm2');
  await mkdir(dir, { recursive: true }); await writeFile(join(dir, 'keep.txt'), 'keep');
  await assert.rejects(vox.install({ signal: new AbortController().signal, stage() {} }), /not owned/);
  assert.equal(await readFile(join(dir, 'keep.txt'), 'utf8'), 'keep');
  assert.equal(commands.length, 0);
});

test('unsupported hosts cannot install', async () => {
  const vox = createVoxCpm2({ home: '/tmp/example/zonos3', platform: 'freebsd', arch: 'x64' });
  assert.equal((await vox.status()).state, 'unsupported');
  assert.equal((await vox.plan()).available, false);
});

test('a retry reuses verified model files without downloading them again', async t => {
  const { root, vox, requests } = await fixture(t);
  const options = { signal: new AbortController().signal, stage() {} };
  await vox.install(options);
  await rm(join(root, 'engines', 'voxcpm2', 'wanderhub-voxcpm2.json'));
  const stages = [];
  await vox.install({ ...options, stage: s => stages.push(s) });
  assert.equal(requests.length, 1);
  assert.ok(stages.includes('Reusing verified model files'));
});

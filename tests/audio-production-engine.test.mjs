import test from 'node:test';
import assert from 'node:assert/strict';
import { chmod, mkdir, mkdtemp, readdir, readFile, rm, truncate, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { app, until, sleep } from './helpers/app-fixtures.mjs';
import { wavOf } from './helpers/synthetic-recording.mjs';
import { createZonos3, EXPECTED_FILES } from '../app/server/audio-production/engines/zonos3.mjs';
import { fakeEngine, NO_SHELL } from './helpers/fake-engine.mjs';

const recognizer = { status: async () => ({ engine: { found: false }, model: { installed: false }, languages: [], download: { state: 'idle' } }) };
const calm = async () => ({ pressure: 1, swapMb: 100 });

const alive = pid => { try { process.kill(pid, 0); return true; } catch { return false; } };
const send = (f, bytes, name = 'voice.wav') => fetch(f.url() + '/api/audio-production/library', { method: 'POST', headers: { 'x-wanderer': '1', 'content-type': 'audio/wav', 'x-file-name': encodeURIComponent(name) }, body: bytes }).then(r => r.json());
const put = (f, path, body) => fetch(f.url() + '/api/audio-production' + path, { method: 'PUT', headers: { 'x-wanderer': '1', 'content-type': 'application/json' }, body: JSON.stringify(body) }).then(async r => ({ status: r.status, body: await r.json() }));
const settled = f => until(async () => (await f.state()).jobs.every(j => j.state !== 'running'), 'work did not finish', 20000);
async function ready(t, engineOptions = {}) {
  const root = await mkdtemp(join(tmpdir(), 'engine-')); t.after(() => rm(root, { recursive: true, force: true }));
  const engine = await fakeEngine(root);
  const f = await app(t, { recognizer, engine: { readMachine: calm, pollMs: 20, ...engineOptions } });
  assert.equal((await put(f, '/engines/zonos3', { dir: engine.dir })).status, 200);
  const made = await send(f, wavOf([['quiet', 1], ['tone', 7], ['quiet', 1]]));
  await settled(f);
  const sample = (await f.post(`/audio-production/library/${made.id}/samples`, { start: 1, end: 7 })).body;
  return { f, engine, sample };
}
const check = (f, body) => f.post('/audio-production/engines/zonos3/check', body);

test('the engine reports why it is not usable: wrong system, no folder, missing files', async () => {
  const root = await mkdtemp(join(tmpdir(), 'engine-status-'));
  try {
    const store = new Map();
    const settings = { get: key => store.get(key) ?? null, set: (key, value) => store.set(key, value) };
    const base = { settings, env: {}, readMachine: calm };
    assert.equal((await createZonos3({ ...base, platform: 'win32', arch: 'x64' }).status()).state, 'unsupported');
    assert.equal((await createZonos3({ ...base, platform: 'darwin', arch: 'x64' }).status()).state, 'unsupported');
    const mac = createZonos3({ ...base, platform: 'darwin', arch: 'arm64' });
    const none = await mac.status();
    assert.equal(none.state, 'setup');
    assert.match(none.detail, /folder/i);
    assert.deepEqual(none.languages, { verified: ['en'], untested: ['tl'] }, 'only English is claimed as checked');
    await assert.rejects(mac.setDir('relative/path'), /full path/i);
    await assert.rejects(mac.setDir(join(root, 'missing')), /not found|does not exist/i);
    const { dir } = await fakeEngine(root);
    await truncate(join(dir, 'gguf', 'backbone-ptq.gguf'), 10);
    const broken = await mac.setDir(dir);
    assert.equal(broken.state, 'setup');
    assert.match(broken.detail, /backbone-ptq\.gguf/);
    await truncate(join(dir, 'gguf', 'backbone-ptq.gguf'), EXPECTED_FILES['backbone-ptq.gguf']);
    assert.equal((await mac.status()).state, 'ready');
    assert.equal((await createZonos3({ ...base, platform: 'darwin', arch: 'arm64' }).status()).state, 'ready', 'the folder is remembered');
  } finally { await rm(root, { recursive: true, force: true }); }
});

test('a self-check speaks a phrase in the reference voice and saves a labelled, traceable clip as a global job', { skip: NO_SHELL }, async t => {
  process.env.WANDERHUB_TEST_SECRET = 'must-not-reach-the-worker';
  t.after(() => { delete process.env.WANDERHUB_TEST_SECRET; });
  const { f, sample } = await ready(t);
  assert.equal((await f.get('/audio-production/engines')).body[0].state, 'ready');
  const started = await check(f, { referenceId: sample.id });
  assert.equal(started.status, 202);
  const done = await until(async () => (await f.state()).jobs.find(j => j.id === started.body.jobId && j.state !== 'running'), 'the check did not finish', 20000);
  assert.equal(done.state, 'completed');
  assert.equal(done.scope, 'global');
  assert.equal(done.done, done.total);
  const clip = (await f.get('/audio-production/library')).body.find(e => e.role === 'generated');
  assert.ok(clip, 'the generated clip is in the library');
  assert.equal(clip.sourceId, sample.id);
  assert.ok(Math.abs(clip.duration - 2) < 0.2);
  assert.equal(clip.generation.engine, 'zonos3-mini');
  assert.equal(clip.generation.referenceId, sample.id);
  assert.match(clip.generation.text, /test of the voice engine/i);
  assert.equal(clip.generation.metrics.saw_secret, false, 'the worker does not inherit the app environment');
  assert.equal(clip.generation.metrics.offline, '1');
  assert.equal(clip.generation.metrics.rtf, 0.25);
  assert.equal((await f.get('/audio-production')).body.globalAssets >= 3, true);
  assert.deepEqual((await readdir(join(f.dir, 'media'))).filter(n => n.endsWith('.part')), [], 'no partial files are left');
  assert.equal((await f.state()).jobs.some(j => j.name === 'Testing voice engine' && j.state === 'running'), false);
});

test('a check is refused until the engine is ready, for a missing reference, or for text that is too long', async t => {
  const f = await app(t, { recognizer, engine: { readMachine: calm } });
  assert.equal((await check(f, { referenceId: '11111111-1111-4111-8111-111111111111' })).status, 409, 'engine not set up');
  const { f: g, sample } = await ready(t);
  assert.equal((await check(g, { referenceId: '11111111-1111-4111-8111-111111111111' })).status, 404);
  assert.equal((await check(g, { referenceId: sample.id, text: 'x'.repeat(401) })).status, 400);
  assert.equal((await check(g, { referenceId: sample.id, text: '   ' })).status, 400);
  assert.equal((await check(g, { text: 'hello there' })).status, 400, 'a reference is required');
});

test('cancelling stops the worker process, releases the machine lock and leaves no clip', { skip: NO_SHELL }, async t => {
  const { f, engine, sample } = await ready(t);
  const started = await check(f, { referenceId: sample.id, text: 'MODE:slow please wait' });
  const pid = Number(await until(async () => existsSync(engine.pidFile) && (await readFile(engine.pidFile, 'utf8')), 'the worker did not start'));
  await until(async () => (await f.state()).jobs.find(j => j.id === started.body.jobId)?.stage === 'Speaking', 'the worker never reached speaking');
  assert.equal((await check(f, { referenceId: sample.id })).status, 409, 'only one engine job at a time');
  assert.equal((await f.post('/audio-production/engines/zonos3/cancel')).status, 200);
  const job = await until(async () => (await f.state()).jobs.find(j => j.id === started.body.jobId && j.state !== 'running'), 'the job did not stop');
  assert.equal(job.state, 'cancelled');
  await until(async () => !alive(pid), 'the worker process is still running');
  assert.equal((await f.get('/audio-production/library')).body.some(e => e.role === 'generated'), false);
  assert.equal((await check(f, { referenceId: sample.id })).status, 202, 'the lock was released, so the next check can start');
});

test('critical memory pressure stops the worker and says why', { skip: NO_SHELL }, async t => {
  let pressure = 1;
  const { f, engine, sample } = await ready(t, { readMachine: async () => ({ pressure, swapMb: 100 }) });
  const started = await check(f, { referenceId: sample.id, text: 'MODE:slow memory' });
  await until(async () => existsSync(engine.pidFile), 'the worker did not start');
  const pid = Number(await readFile(engine.pidFile, 'utf8'));
  pressure = 4;
  const job = await until(async () => (await f.state()).jobs.find(j => j.id === started.body.jobId && j.state !== 'running'), 'the job did not stop');
  assert.equal(job.state, 'failed');
  assert.match(job.detail, /critical memory pressure/);
  await until(async () => !alive(pid), 'the worker process is still running');
});

test('a worker that crashes, or finishes without a file, fails the job with a plain reason and nothing is saved', { skip: NO_SHELL }, async t => {
  const { f, sample } = await ready(t);
  for (const [text, reason] of [['MODE:crash now', /model file is broken|stopped/i], ['MODE:nofile please', /no audio file|did not produce/i]]) {
    const started = await check(f, { referenceId: sample.id, text });
    const job = await until(async () => (await f.state()).jobs.find(j => j.id === started.body.jobId && j.state !== 'running'), 'the job did not stop');
    assert.equal(job.state, 'failed');
    assert.match(job.detail, reason);
  }
  assert.equal((await f.get('/audio-production/library')).body.some(e => e.role === 'generated'), false);
});

test('an engine job does not start while another heavy job holds the machine lock', { skip: NO_SHELL }, async t => {
  const { createStore } = await import('../app/server/store.mjs');
  const { createAudioLibrary } = await import('../app/server/audio-production/library.mjs');
  const { createVoiceEngines } = await import('../app/server/audio-production/engines/index.mjs');
  const root = await mkdtemp(join(tmpdir(), 'engine-lock-')); t.after(() => rm(root, { recursive: true, force: true }));
  await mkdir(join(root, 'media'));
  const store = createStore(join(root, 'x.db'));
  const library = createAudioLibrary({ store, media: join(root, 'media') });
  const engines = createVoiceEngines({ store, library, media: join(root, 'media'), lock: { acquire: () => false, beat() {}, release() {} }, platform: 'darwin', arch: 'arm64', readMachine: calm });
  const engine = await fakeEngine(root);
  await engines.zonos3.setDir(engine.dir);
  const bytes = wavOf([['quiet', 1], ['tone', 7], ['quiet', 1]]);
  const { Readable } = await import('node:stream');
  const made = await library.upload({ name: 'a.wav', size: bytes.length, stream: Readable.from([bytes]), contentType: 'audio/wav' });
  const sample = await library.createSample(made.id, { start: 1, end: 7 });
  await assert.rejects(engines.check({ referenceId: sample.id }), e => e.status === 409 && /active media job/i.test(e.message));
  assert.deepEqual(store.all("SELECT id FROM jobs WHERE name='Testing voice engine'"), [], 'no job was created while the lock was held');
  await library.close(); store.close();
});

test('the memory guard allows up to 2 GB of swap growth and stops the engine beyond it', async () => {
  const { guardMachine } = await import('../app/server/audio-production/engines/machine.mjs');
  const run = async growth => {
    let reads = 0, stopped = null;
    const guard = guardMachine({ intervalMs: 5, read: async () => ({ pressure: 1, swapMb: 1000 + (reads++ ? growth : 0) }), onStop: reason => { stopped = reason; } });
    await new Promise(r => setTimeout(r, 200)); guard.end(); return stopped;
  };
  assert.equal(await run(1900), null);
  assert.match(await run(2100), /swap use grew by more than 2 GB/);
});

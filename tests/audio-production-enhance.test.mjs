import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
import { app, until } from './helpers/app-fixtures.mjs';
import { wavOf } from './helpers/synthetic-recording.mjs';
import { fakeEngine, NO_SHELL } from './helpers/fake-engine.mjs';

const recognizer = { status: async () => ({ engine: { found: false }, model: { installed: false }, languages: [], download: { state: 'idle' } }) };
const settled = f => until(async () => (await f.state()).jobs.every(j => j.state !== 'running'), 'work did not finish', 40000);
const put = (f, path, body) => fetch(f.url() + '/api/audio-production' + path, { method: 'PUT', headers: { 'x-wanderer': '1', 'content-type': 'application/json' }, body: JSON.stringify(body) }).then(async r => ({ status: r.status, body: await r.json() }));
const send = async (f, bytes, name = 'quiet.wav') => { const made = await (await fetch(f.url() + '/api/audio-production/library', { method: 'POST', headers: { 'x-wanderer': '1', 'content-type': 'audio/wav', 'x-file-name': encodeURIComponent(name) }, body: bytes })).json(); await settled(f); return made; };
const entries = async f => (await f.get('/audio-production/library')).body;
const quiet = () => wavOf([['quiet', 0.5], ['tone', 4], ['quiet', 0.5]], 24000, 0.03); // far below speech level

test('a library file can be renamed and given a note, and says where it is used', async t => {
  const f = await app(t, { recognizer });
  const made = await send(f, wavOf([['tone', 2]]));
  const done = await put(f, `/library/${made.id}`, { name: 'Opening take 1.wav', note: 'Best of the three.' });
  assert.equal(done.status, 200);
  assert.equal(done.body.name, 'Opening take 1.wav');
  assert.equal(done.body.note, 'Best of the three.');
  assert.deepEqual(done.body.usedIn, { projects: 0, narrations: [] });
  assert.equal((await put(f, `/library/${made.id}`, { name: '   ' })).status, 400);
  assert.equal((await put(f, `/library/${made.id}`, { name: 'x'.repeat(201) })).status, 400);
  assert.equal((await put(f, `/library/${made.id}`, { note: 'n'.repeat(501) })).status, 400);
  assert.equal((await put(f, `/library/${made.id}`, { note: null })).body.note, null, 'a note can be cleared');
  assert.equal((await put(f, `/library/${made.id}`, {})).status, 400, 'something must change');
  assert.equal((await put(f, '/library/11111111-1111-4111-8111-111111111111', { name: 'x' })).status, 404);
});

test('an enhanced copy is louder and measured, keeps the original untouched and says what was done', async t => {
  const f = await app(t, { recognizer });
  const bytes = quiet(), made = await send(f, bytes);
  const started = await f.post(`/audio-production/library/${made.id}/enhance`, { preset: 'clean' });
  assert.equal(started.status, 202, JSON.stringify(started.body));
  await settled(f);
  const job = (await f.state()).jobs.find(j => j.id === started.body.jobId);
  assert.equal(job.state, 'completed'); assert.equal(job.name, 'Enhancing audio'); assert.equal(job.done, job.total);
  const all = await entries(f), copy = all.find(e => e.role === 'enhanced');
  assert.ok(copy, 'the enhanced copy is in the library');
  assert.equal(copy.enhancement.sourceId, made.id);
  assert.equal(copy.enhancement.preset, 'clean');
  assert.ok(copy.enhancement.before.lufs < -30, `the original is very quiet, measured ${copy.enhancement.before.lufs}`);
  assert.ok(Math.abs(copy.enhancement.after.lufs - -16) < 1.5, `the copy is brought to about -16 LUFS, measured ${copy.enhancement.after.lufs}`);
  assert.ok(copy.enhancement.after.truePeak <= -1, 'it never clips');
  assert.match(copy.enhancement.steps.join(' '), /rumble/i);
  assert.ok(Math.abs(copy.duration - 5) < 0.2);
  assert.equal(copy.synthetic, false, 'an enhanced recording of a person is not marked synthetic');
  const original = Buffer.from(await (await fetch(f.url() + `/api/audio-production/library/${made.id}/file`)).arrayBuffer());
  assert.equal(createHash('sha256').update(original).digest('hex'), createHash('sha256').update(bytes).digest('hex'), 'the original is unchanged');
  assert.equal((await f.post(`/audio-production/library/${made.id}/enhance`, { preset: 'clean' })).status, 409, 'the same enhancement is not made twice');
  assert.equal((await f.post(`/audio-production/library/${made.id}/enhance`, { preset: 'loudness' })).status, 202, 'another preset is');
  await settled(f);
});

test('enhancement refuses what it cannot do and says why', async t => {
  const f = await app(t, { recognizer });
  const made = await send(f, quiet());
  assert.equal((await f.post(`/audio-production/library/${made.id}/enhance`, { preset: 'magic' })).status, 400);
  assert.equal((await f.post(`/audio-production/library/${made.id}/enhance`, {})).status, 400);
  assert.equal((await f.post('/audio-production/library/11111111-1111-4111-8111-111111111111/enhance', { preset: 'clean' })).status, 404);
  assert.equal((await f.post(`/audio-production/library/${made.id}/enhance`, { preset: 'loudness' })).status, 202);
  assert.equal((await f.post(`/audio-production/library/${made.id}/enhance`, { preset: 'clean' })).status, 409, 'one enhancement of a file at a time');
  await settled(f);
  const copy = (await entries(f)).find(e => e.role === 'enhanced');
  const again = await f.post(`/audio-production/library/${copy.id}/enhance`, { preset: 'clean' });
  assert.equal(again.status, 409);
  assert.match(again.body.error, /original/i);
  assert.equal((await f.post(`/audio-production/library/${made.id}/enhance/cancel`, {})).status, 409, 'nothing to cancel');
});

test('an enhanced copy of an AI voice stays marked as synthetic, and goes when its original goes', { skip: NO_SHELL }, async t => {
  const root = await mkdtemp(join(tmpdir(), 'enhance-')); t.after(() => rm(root, { recursive: true, force: true }));
  const fake = await fakeEngine(root);
  const f = await app(t, { recognizer, engine: { readMachine: async () => ({ pressure: 1, swapMb: 100 }), pollMs: 20 } });
  assert.equal((await put(f, '/engines/zonos3', { dir: fake.dir })).status, 200);
  const made = await send(f, wavOf([['quiet', 1], ['tone', 7], ['quiet', 1]]));
  assert.equal((await f.post('/audio-production/engines/zonos3/check', { referenceId: made.id })).status, 202);
  await settled(f);
  const clip = (await entries(f)).find(e => e.role === 'generated');
  assert.equal(clip.synthetic, true);
  assert.equal((await f.post(`/audio-production/library/${clip.id}/enhance`, { preset: 'smooth' })).status, 202);
  await settled(f);
  const copy = (await entries(f)).find(e => e.role === 'enhanced');
  assert.equal(copy.synthetic, true, 'processing does not turn synthetic speech into a recording');
  assert.equal((await fetch(f.url() + `/api/audio-production/library/${clip.id}`, { method: 'DELETE', headers: { 'x-wanderer': '1' } })).status, 200);
  assert.equal((await entries(f)).some(e => e.role === 'enhanced'), false, 'the copy is removed with its original');
});

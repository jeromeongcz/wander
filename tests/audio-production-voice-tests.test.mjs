import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { app, until } from './helpers/app-fixtures.mjs';
import { wavOf } from './helpers/synthetic-recording.mjs';
import { fakeEngine, NO_SHELL } from './helpers/fake-engine.mjs';

const recognizer = { status: async () => ({ engine: { found: false }, model: { installed: false }, languages: [], download: { state: 'idle' } }) };
const calm = async () => ({ pressure: 1, swapMb: 100 });
const consent = { confirmed: true, statement: 'This is my own voice.' };
const put = (f, path, body) => fetch(f.url() + '/api/audio-production' + path, { method: 'PUT', headers: { 'x-wanderer': '1', 'content-type': 'application/json' }, body: JSON.stringify(body) }).then(async r => ({ status: r.status, body: await r.json() }));
const send = (f, bytes, name = 'voice.wav') => fetch(f.url() + '/api/audio-production/library', { method: 'POST', headers: { 'x-wanderer': '1', 'content-type': 'audio/wav', 'x-file-name': encodeURIComponent(name) }, body: bytes }).then(r => r.json());
const settled = f => until(async () => (await f.state()).jobs.every(j => j.state !== 'running'), 'work did not finish', 20000);
const clips = async f => (await f.get('/audio-production/library')).body.filter(e => e.role === 'generated');
const version = async (f, versionId) => (await f.get('/audio-production/profiles')).body.flatMap(p => p.versions).find(v => v.id === versionId);

/** An app with a ready (stand-in) engine, a reference sample, a profile and a draft version made from that sample. */
async function setup(t, { engine = true } = {}) {
  const root = await mkdtemp(join(tmpdir(), 'voice-tests-')); t.after(() => rm(root, { recursive: true, force: true }));
  const fake = await fakeEngine(root);
  const f = await app(t, { recognizer, engine: { readMachine: calm, pollMs: 20 } });
  if (engine) assert.equal((await put(f, '/engines/zonos3', { dir: fake.dir })).status, 200);
  const made = await send(f, wavOf([['quiet', 1], ['tone', 7], ['quiet', 1]]));
  await settled(f);
  const sample = (await f.post(`/audio-production/library/${made.id}/samples`, { start: 1, end: 7 })).body;
  const profile = (await f.post('/audio-production/profiles', { name: 'Me', language: 'en' })).body;
  const v = (await f.post(`/audio-production/profiles/${profile.id}/versions`, { engine: 'zonos3-mini', sourceAssetIds: [sample.id], consent })).body;
  return { f, fake, sample, profile, version: v };
}
const runTests = async (f, versionId, sentences) => {
  const started = await f.post(`/audio-production/versions/${versionId}/tests`, sentences ? { sentences } : {});
  assert.equal(started.status, 202, JSON.stringify(started.body));
  const job = await until(async () => (await f.state()).jobs.find(j => j.id === started.body.jobId && j.state !== 'running'), 'the test did not finish', 20000);
  return { ...started.body, job };
};
const review = (f, clipId, body) => f.post(`/audio-production/clips/${clipId}/review`, body);

test('a voice version is tested with several sentences in one job, and each clip is traceable to the version and batch', { skip: NO_SHELL }, async t => {
  const { f, sample, version: v } = await setup(t);
  const sentences = ['The tide came in slowly.', 'Please call me at six thirty.', 'Where did the old lighthouse go?'];
  const run = await runTests(f, v.id, sentences);
  assert.equal(run.job.state, 'completed');
  assert.equal(run.job.name, 'Testing voice');
  assert.equal(run.job.scope, 'global');
  assert.equal(run.job.done, run.job.total);
  const made = await clips(f);
  assert.equal(made.length, 3);
  assert.deepEqual(made.map(c => c.generation.text).sort(), [...sentences].sort());
  for (const c of made) {
    assert.equal(c.generation.versionId, v.id);
    assert.equal(c.generation.batchId, run.batchId);
    assert.equal(c.generation.referenceId, sample.id);
    assert.equal(c.generation.review, null, 'nothing is reviewed until a person listens');
  }
  const after = await version(f, v.id);
  assert.equal(after.state, 'tested');
  assert.equal(after.tests.clips, 3);
  assert.equal(after.tests.reviewed, 0);
});

test('a test needs a reference sample, an English profile, sensible sentences and a ready engine', async t => {
  const { f, version: v, profile } = await setup(t);
  const url = `/audio-production/versions/${v.id}/tests`;
  assert.equal((await f.post(url, { sentences: [] })).status, 400);
  assert.equal((await f.post(url, { sentences: ['a', 'b', 'c', 'd', 'e', 'f', 'g'] })).status, 400);
  assert.equal((await f.post(url, { sentences: ['x'.repeat(401)] })).status, 400);
  assert.equal((await f.post(url, { sentences: ['   '] })).status, 400);
  const bare = (await f.post(`/audio-production/profiles/${profile.id}/versions`, { engine: 'zonos3-mini', sourceAssetIds: [], consent })).body;
  const noRef = await f.post(`/audio-production/versions/${bare.id}/tests`, {});
  assert.equal(noRef.status, 409);
  assert.match(noRef.body.error, /reference sample/i);
  const fil = (await f.post('/audio-production/profiles', { name: 'Tagalog', language: 'fil' })).body;
  const sample = (await f.get('/audio-production/library')).body.find(e => e.role === 'sample');
  const other = (await f.post(`/audio-production/profiles/${fil.id}/versions`, { engine: 'zonos3-mini', sourceAssetIds: [sample.id], consent })).body;
  const notChecked = await f.post(`/audio-production/versions/${other.id}/tests`, {});
  assert.equal(notChecked.status, 400);
  assert.match(notChecked.body.error, /only English/i);
  assert.equal((await f.post('/audio-production/versions/11111111-1111-4111-8111-111111111111/tests', {})).status, 404);
  const off = await setup(t, { engine: false });
  assert.equal((await off.f.post(`/audio-production/versions/${off.version.id}/tests`, {})).status, 409);
});

test('reviews score naturalness and similarity from 1 to 5, belong to version tests, and can be changed', { skip: NO_SHELL }, async t => {
  const { f, version: v } = await setup(t);
  await runTests(f, v.id, ['One sentence here.']);
  const [clip] = await clips(f);
  assert.equal((await review(f, clip.id, { naturalness: 6, similarity: 3 })).status, 400);
  assert.equal((await review(f, clip.id, { naturalness: 3 })).status, 400);
  assert.equal((await review(f, clip.id, { naturalness: 2.5, similarity: 3 })).status, 400);
  assert.equal((await review(f, clip.id, { naturalness: 4, similarity: 3, note: 'n'.repeat(501) })).status, 400);
  const saved = await review(f, clip.id, { naturalness: 4, similarity: 3, note: 'A little metallic.' });
  assert.equal(saved.status, 200);
  assert.deepEqual({ ...saved.body.generation.review, reviewedAt: typeof saved.body.generation.review.reviewedAt }, { naturalness: 4, similarity: 3, note: 'A little metallic.', reviewedAt: 'number' });
  assert.equal((await review(f, clip.id, { naturalness: 5, similarity: 5 })).body.generation.review.naturalness, 5, 'a review can be redone');
  assert.equal((await review(f, '11111111-1111-4111-8111-111111111111', { naturalness: 3, similarity: 3 })).status, 404);
  const original = (await f.get('/audio-production/library')).body.find(e => e.role === 'original');
  assert.equal((await review(f, original.id, { naturalness: 3, similarity: 3 })).status, 400, 'only version test clips are reviewed');
  assert.equal((await f.post('/audio-production/engines/zonos3/check', { referenceId: original.id })).status, 202);
  await settled(f);
  const check = (await clips(f)).find(c => !c.generation.versionId);
  assert.equal((await review(f, check.id, { naturalness: 3, similarity: 3 })).status, 400, 'a self-check clip belongs to no voice');
});

test('a version is approved only after it was tested and enough clips were reviewed well, unless the person explains why not', { skip: NO_SHELL }, async t => {
  const { f, version: v } = await setup(t);
  const approve = body => f.post(`/audio-production/versions/${v.id}/approve`, body);
  const untested = await approve({});
  assert.equal(untested.status, 409);
  assert.match(untested.body.error, /test the voice/i);
  await runTests(f, v.id, ['First.', 'Second one here.', 'Third sentence now.']);
  const unreviewed = await approve({});
  assert.equal(unreviewed.status, 409);
  assert.match(unreviewed.body.error, /listen to and rate at least 3/i);
  const [a, b, c] = await clips(f);
  await review(f, a.id, { naturalness: 4, similarity: 4 });
  await review(f, b.id, { naturalness: 4, similarity: 3 });
  assert.equal((await approve({})).status, 409, 'two of three is not enough');
  await review(f, c.id, { naturalness: 1, similarity: 4, note: 'Glitch at the end.' });
  const harsh = await approve({});
  assert.equal(harsh.status, 409);
  assert.match(harsh.body.error, /rated 1/i);
  assert.equal((await approve({ override: true })).status, 400, 'an override needs a reason');
  assert.equal((await approve({ override: true, reason: 'short' })).status, 400);
  await review(f, c.id, { naturalness: 4, similarity: 4 });
  const tests = (await version(f, v.id)).tests;
  assert.equal(tests.ready, true);
  assert.ok(Math.abs(tests.naturalness - 4) < 0.01 && Math.abs(tests.similarity - 3.67) < 0.01);
  const done = await approve({});
  assert.equal(done.status, 200);
  assert.equal(done.body.state, 'approved');
  assert.equal(done.body.approvalNote, null);
});

test('averages below the bar need an explained override, which is recorded with the approval', { skip: NO_SHELL }, async t => {
  const { f, version: v } = await setup(t);
  await runTests(f, v.id, ['First.', 'Second one here.', 'Third sentence now.']);
  for (const c of await clips(f)) await review(f, c.id, { naturalness: 2, similarity: 3 });
  const approve = body => f.post(`/audio-production/versions/${v.id}/approve`, body);
  const refused = await approve({});
  assert.equal(refused.status, 409);
  assert.match(refused.body.error, /average/i);
  const forced = await approve({ override: true, reason: 'Good enough for rough drafts.' });
  assert.equal(forced.status, 200);
  assert.match(forced.body.approvalNote, /Good enough for rough drafts\./);
  assert.equal(forced.body.state, 'approved');
});

test('a test that stops part-way keeps the finished clips and says how many were done; an archived voice cannot be tested', { skip: NO_SHELL }, async t => {
  const { f, version: v, profile } = await setup(t);
  const run = await runTests(f, v.id, ['Fine one.', 'MODE:crash second', 'Never reached.']);
  assert.equal(run.job.state, 'failed');
  assert.match(run.job.detail, /1 of 3/);
  assert.equal((await clips(f)).length, 1);
  assert.equal((await version(f, v.id)).state, 'draft', 'an unfinished test does not mark the voice as tested');
  await f.post(`/audio-production/profiles/${profile.id}/archive`);
  assert.equal((await f.post(`/audio-production/versions/${v.id}/tests`, {})).status, 409);
});

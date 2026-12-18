import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { app, until } from './helpers/app-fixtures.mjs';
import { wavOf } from './helpers/synthetic-recording.mjs';
import { fakeEngine, NO_SHELL } from './helpers/fake-engine.mjs';
import { splitNarration } from '../app/server/audio-production/narration.mjs';

const recognizer = { status: async () => ({ engine: { found: false }, model: { installed: false }, languages: [], download: { state: 'idle' } }) };
const consent = { confirmed: true, statement: 'This is my own voice.' };
const settled = f => until(async () => (await f.state()).jobs.every(j => j.state !== 'running'), 'work did not finish', 40000);
const put = (f, path, body) => fetch(f.url() + '/api/audio-production' + path, { method: 'PUT', headers: { 'x-wanderer': '1', 'content-type': 'application/json' }, body: JSON.stringify(body) }).then(async r => ({ status: r.status, body: await r.json() }));
const one = async (f, id) => (await f.get('/audio-production/narrations')).body.find(n => n.id === id);
const generated = async f => (await f.get('/audio-production/library')).body.filter(e => e.role === 'generated');
const SCRIPT = 'Narrator: The door opened.\nAnna: Who is there?\nBen: Only me.\nAnna: Come in, then.';

/** An app with a ready engine and two approved voices that have different reference samples. */
async function setup(t) {
  const root = await mkdtemp(join(tmpdir(), 'dialogue-')); t.after(() => rm(root, { recursive: true, force: true }));
  const fake = await fakeEngine(root);
  const f = await app(t, { recognizer, engine: { readMachine: async () => ({ pressure: 1, swapMb: 100 }), pollMs: 20 } });
  assert.equal((await put(f, '/engines/zonos3', { dir: fake.dir })).status, 200);
  const made = await (await fetch(f.url() + '/api/audio-production/library', { method: 'POST', headers: { 'x-wanderer': '1', 'content-type': 'audio/wav', 'x-file-name': 'voices.wav' }, body: wavOf([['quiet', 1], ['tone', 6], ['quiet', 1], ['tone', 6], ['quiet', 1]]) })).json();
  await settled(f);
  const voice = async (name, start, end) => {
    const sample = (await f.post(`/audio-production/library/${made.id}/samples`, { start, end })).body;
    const profile = (await f.post('/audio-production/profiles', { name, language: 'en' })).body;
    const version = (await f.post(`/audio-production/profiles/${profile.id}/versions`, { engine: 'zonos3-mini', sourceAssetIds: [sample.id], consent })).body;
    assert.equal((await f.post(`/audio-production/versions/${version.id}/approve`, { override: true, reason: 'Approved for dialogue tests.' })).status, 200);
    return { sample, version };
  };
  return { f, a: await voice('Voice A', 1, 7), b: await voice('Voice B', 8, 14) };
}
const create = (f, versionId, extra = {}) => f.post('/audio-production/narrations', { title: 'Scene', versionId, text: SCRIPT, dialogue: true, ...extra });
const generate = async (f, id, body = {}) => {
  const started = await f.post(`/audio-production/narrations/${id}/generate`, body);
  assert.equal(started.status, 202, JSON.stringify(started.body));
  const job = await until(async () => (await f.state()).jobs.find(j => j.id === started.body.jobId && j.state !== 'running'), 'the dialogue did not finish', 40000);
  // A person listens and approves; these tests approve whatever was spoken.
  if (job.state === 'completed' && (await one(f, id)).segments.some(s => s.pendingClipId)) assert.equal((await f.post(`/audio-production/narrations/${id}/approve`, {})).status, 200);
  return job;
};

test('a script with speakers is split by speaker, and a plain narration is never read as dialogue', () => {
  const parts = splitNarration(SCRIPT, { dialogue: true });
  assert.deepEqual(parts.map(p => [p.speaker, p.text]), [['Narrator', 'The door opened.'], ['Anna', 'Who is there?'], ['Ben', 'Only me.'], ['Anna', 'Come in, then.']]);
  assert.deepEqual(splitNarration('Anna: Hello there. How are you?\nAnd again.\n\nBen: Fine.', { dialogue: true }).map(p => [p.speaker, p.text]),
    [['Anna', 'Hello there.'], ['Anna', 'How are you?'], ['Anna', 'And again.'], ['Ben', 'Fine.']], 'a line without a name continues the last speaker');
  assert.deepEqual(splitNarration('No name here.', { dialogue: true }).map(p => p.speaker), ['Narrator']);
  assert.deepEqual(splitNarration('Note: this is not a speaker.').map(p => [p.speaker, p.text]), [[null, 'Note: this is not a speaker.']]);
});

test('each speaker uses the voice chosen for them, and the whole scene is joined with a longer pause at each change of speaker', { skip: NO_SHELL }, async t => {
  const { f, a, b } = await setup(t);
  const made = await create(f, a.version.id, { voices: { Anna: b.version.id } });
  assert.equal(made.status, 201, JSON.stringify(made.body));
  assert.deepEqual(made.body.speakers.map(s => [s.name, s.versionId === b.version.id ? 'B' : 'A', s.sentences]), [['Narrator', 'A', 1], ['Anna', 'B', 2], ['Ben', 'A', 1]]);
  const job = await generate(f, made.body.id);
  assert.equal(job.state, 'completed', job.detail);
  const n = await one(f, made.body.id), clips = await generated(f);
  const refOf = seg => clips.find(c => c.id === seg.clipId).generation.metrics.ref;
  assert.ok(refOf(n.segments[0]).endsWith(a.sample.id) && refOf(n.segments[2]).endsWith(a.sample.id), 'Narrator and Ben use voice A');
  assert.ok(refOf(n.segments[1]).endsWith(b.sample.id) && refOf(n.segments[3]).endsWith(b.sample.id), 'Anna uses voice B');
  const final = clips.find(c => c.id === n.finalId);
  assert.ok(Math.abs(final.duration - (4 * 2 + 3 * 0.6)) < 0.25, `four 2 s lines and three 0.6 s turn pauses, got ${final.duration}`);
  assert.equal(n.state, 'ready');
});

test('changing one speaker\'s voice keeps their approved lines and marks them, and those lines can be spoken again on their own', { skip: NO_SHELL }, async t => {
  const { f, a, b } = await setup(t);
  const made = (await create(f, a.version.id)).body;
  await generate(f, made.id);
  const before = await one(f, made.id);
  const changed = await put(f, `/narrations/${made.id}`, { voices: { Anna: b.version.id } });
  assert.equal(changed.status, 200, JSON.stringify(changed.body));
  assert.deepEqual(changed.body.segments.map(s => s.state), ['ready', 'ready', 'ready', 'ready']);
  assert.deepEqual(changed.body.segments.map(s => s.voiceChanged), [false, true, false, true]);
  assert.equal(changed.body.state, 'ready');
  await generate(f, made.id, { segmentIds: changed.body.segments.filter(s => s.voiceChanged).map(s => s.id) });
  const after = await one(f, made.id);
  assert.equal(after.segments[0].clipId, before.segments[0].clipId);
  assert.equal(after.segments[2].clipId, before.segments[2].clipId);
  assert.notEqual(after.segments[1].clipId, before.segments[1].clipId);
  assert.equal(after.state, 'ready');
});

test('speakers need approved voices, a sensible number of them, and dialogue cannot be switched on by accident', async t => {
  const { f, a } = await setup(t);
  const draftProfile = (await f.post('/audio-production/profiles', { name: 'Draft', language: 'en' })).body;
  const draft = (await f.post(`/audio-production/profiles/${draftProfile.id}/versions`, { engine: 'zonos3-mini', sourceAssetIds: [a.sample.id], consent })).body;
  const unapproved = await create(f, a.version.id, { voices: { Anna: draft.id } });
  assert.equal(unapproved.status, 409);
  assert.match(unapproved.body.error, /approved/i);
  assert.equal((await create(f, a.version.id, { voices: { Anna: '11111111-1111-4111-8111-111111111111' } })).status, 404);
  assert.equal((await create(f, a.version.id, { voices: { Zed: a.version.id } })).status, 400, 'a voice for a speaker who is not in the script');
  const many = Array.from({ length: 8 }, (_, i) => `Speaker${i}: Line ${i}.`).join('\n');
  const tooMany = await create(f, a.version.id, { text: many });
  assert.equal(tooMany.status, 400);
  assert.match(tooMany.body.error, /6 speakers/);
  const plain = await f.post('/audio-production/narrations', { title: 'Plain', versionId: a.version.id, text: 'Note: this is plain narration.' });
  assert.equal(plain.body.dialogue, false);
  assert.deepEqual(plain.body.speakers, []);
});

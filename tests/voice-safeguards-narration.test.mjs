import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { app, until } from './helpers/app-fixtures.mjs';
import { wavOf } from './helpers/synthetic-recording.mjs';
import { fakeEngine, NO_SHELL } from './helpers/fake-engine.mjs';

// D1 for Narration Studio: what has been approved stays until the person approves something else. Nothing is deleted by regenerating or editing.
const recognizer = { status: async () => ({ engine: { found: false }, model: { installed: false }, languages: [], download: { state: 'idle' } }) };
const consent = { confirmed: true, statement: 'This is my own voice.' };
const settled = f => until(async () => (await f.state()).jobs.every(j => j.state !== 'running'), 'work did not finish', 30000);
const call = (f, method, path, body) => fetch(f.url() + '/api/audio-production' + path, { method, headers: { 'x-wanderer': '1', 'content-type': 'application/json' }, body: body ? JSON.stringify(body) : undefined }).then(async r => ({ status: r.status, body: await r.json() }));
const TEXT = 'The tide came in.\n\nThe gulls woke.';

async function setup(t) {
  const root = await mkdtemp(join(tmpdir(), 'safe-narration-')); t.after(() => rm(root, { recursive: true, force: true }));
  const fake = await fakeEngine(root);
  const f = await app(t, { recognizer, engine: { readMachine: async () => ({ pressure: 1, swapMb: 100 }), pollMs: 20 } });
  assert.equal((await call(f, 'PUT', '/engines/zonos3', { dir: fake.dir })).status, 200);
  const voice = async (name, amplitude) => {
    const made = await (await fetch(f.url() + '/api/audio-production/library', { method: 'POST', headers: { 'x-wanderer': '1', 'content-type': 'audio/wav', 'x-file-name': name + '.wav' }, body: wavOf([['quiet', 1], ['tone', 7], ['quiet', 1]], 24000, amplitude) })).json();
    await settled(f);
    const sample = (await f.post(`/audio-production/library/${made.id}/samples`, { start: 1, end: 7 })).body;
    const profile = (await f.post('/audio-production/profiles', { name, language: 'en' })).body;
    const version = (await f.post(`/audio-production/profiles/${profile.id}/versions`, { engine: 'zonos3-mini', sourceAssetIds: [sample.id], consent })).body;
    assert.equal((await f.post(`/audio-production/versions/${version.id}/approve`, { override: true, reason: 'Approved for safeguard tests.' })).status, 200);
    return version;
  };
  const version = await voice('Me', .5);
  const made = (await f.post('/audio-production/narrations', { title: 'Opening', versionId: version.id, text: TEXT })).body;
  const get = async () => (await f.get('/audio-production/narrations')).body.find(n => n.id === made.id);
  const speak = async (body = {}) => {
    const started = await f.post(`/audio-production/narrations/${made.id}/generate`, body);
    assert.equal(started.status, 202, JSON.stringify(started.body));
    return until(async () => (await f.state()).jobs.find(j => j.id === started.body.jobId && j.state !== 'running'), 'the narration did not finish', 30000);
  };
  const act = async (what, body = {}) => { const r = await call(f, 'POST', `/narrations/${made.id}/${what}`, body); assert.equal(r.status, 200, JSON.stringify(r.body)); return r.body; };
  const put = async body => { const r = await call(f, 'PUT', `/narrations/${made.id}`, body); assert.equal(r.status, 200, JSON.stringify(r.body)); return r.body; };
  const bytes = id => readFile(join(f.dir, 'media', id));
  return { f, fake, id: made.id, get, speak, act, put, bytes, voice, version };
}
const ready = async s => { assert.equal((await s.speak()).state, 'completed'); return s.act('approve'); };
const skip = { skip: NO_SHELL };

test('first takes wait for approval, and there is no narration clip until they are approved', skip, async t => {
  const s = await setup(t);
  assert.equal((await s.speak()).state, 'completed');
  let n = await s.get();
  assert.deepEqual(n.segments.map(x => [x.state, !!x.clipId, !!x.pendingClipId]), [['waiting', false, true], ['waiting', false, true]]);
  assert.equal(n.finalId, null);
  assert.equal(n.state, 'draft');
  n = await s.act('approve');
  assert.deepEqual(n.segments.map(x => [x.state, !!x.clipId, !!x.pendingClipId]), [['ready', true, false], ['ready', true, false]]);
  assert.ok(n.finalId);
  assert.equal(n.state, 'ready');
});

test('speaking a sentence again keeps the approved clip and the narration until the new one is approved', skip, async t => {
  const s = await setup(t);
  const before = await ready(s), first = before.segments[0], audio = await s.bytes(first.clipId), final = await s.bytes(before.finalId);
  assert.equal((await s.speak({ segmentIds: [first.id], seed: 99 })).state, 'completed');
  let n = await s.get();
  assert.equal(n.segments[0].clipId, first.clipId);
  assert.ok(n.segments[0].pendingClipId);
  assert.equal(n.finalId, before.finalId);
  assert.deepEqual(await s.bytes(first.clipId), audio);
  assert.deepEqual(await s.bytes(before.finalId), final);
  const waiting = n.segments[0].pendingClipId;
  n = await s.act('approve', { segmentIds: [first.id] });
  assert.equal(n.segments[0].clipId, waiting);
  assert.notEqual(n.finalId, before.finalId);
  assert.ok(n.history.some(h => h.clipId === first.clipId), 'the previous clip is in history');
  assert.deepEqual(await s.bytes(first.clipId), audio);
});

test('a rejected clip goes to history and can be restored', skip, async t => {
  const s = await setup(t);
  const before = await ready(s), first = before.segments[0];
  await s.speak({ segmentIds: [first.id], seed: 99 });
  const waiting = (await s.get()).segments[0].pendingClipId;
  let n = await s.act('reject', { segmentIds: [first.id] });
  assert.equal(n.segments[0].clipId, first.clipId);
  assert.equal(n.segments[0].pendingClipId, null);
  const take = n.history.find(h => h.clipId === waiting);
  assert.equal(take.rejected, true);
  n = await s.act('restore', { takeId: take.id });
  assert.equal(n.segments[0].clipId, waiting);
  assert.ok(n.history.some(h => h.clipId === first.clipId));
});

test('editing the text deletes no clip, and putting the words back makes the old take restorable', skip, async t => {
  const s = await setup(t);
  const before = await ready(s), second = before.segments[1];
  let n = await s.put({ text: 'The tide came in.\n\nThe gulls slept on.' });
  assert.deepEqual(n.segments.map(x => x.state), ['ready', 'empty']);
  assert.ok((await s.bytes(second.clipId)).length > 44);
  let take = n.history.find(h => h.clipId === second.clipId);
  assert.equal(take.restorable, false);
  assert.ok(n.history.some(h => h.clipId === before.finalId), 'the old joined narration is kept too');
  n = await s.put({ text: TEXT });
  take = n.history.find(h => h.clipId === second.clipId);
  assert.equal(take.restorable, true);
  n = await s.act('restore', { takeId: take.id });
  assert.equal(n.state, 'ready');
});

test('changing the voice deletes no clip and leaves the approved sentences in place', skip, async t => {
  const s = await setup(t);
  const before = await ready(s), other = await s.voice('Other', .3);
  const n = await s.put({ versionId: other.id });
  assert.deepEqual(n.segments.map(x => x.clipId), before.segments.map(x => x.clipId));
  assert.equal(n.finalId, before.finalId);
  assert.ok(n.segments.every(x => x.voiceChanged), 'each sentence says it was spoken in the earlier voice');
});

test('changing the language deletes no clip, and switching back makes them restorable', skip, async t => {
  const s = await setup(t);
  const before = await ready(s);
  let n = await s.put({ language: 'tl' });
  assert.deepEqual(n.segments.map(x => x.state), ['empty', 'empty']);
  for (const clip of [...before.segments.map(x => x.clipId), before.finalId]) assert.ok((await s.bytes(clip)).length > 44);
  assert.ok(n.history.filter(h => h.text).every(h => !h.restorable));
  n = await s.put({ language: 'en' });
  for (const seg of before.segments) n = await s.act('restore', { takeId: n.history.find(h => h.clipId === seg.clipId).id });
  assert.equal(n.state, 'ready');
});

test('a failed regeneration leaves the approved audio byte for byte', skip, async t => {
  const s = await setup(t);
  const before = await ready(s), audio = await s.bytes(before.finalId);
  await s.fake.force('crash');
  assert.equal((await s.speak({ segmentIds: [before.segments[0].id] })).state, 'failed');
  const n = await s.get();
  assert.equal(n.finalId, before.finalId);
  assert.equal(n.segments[0].clipId, before.segments[0].clipId);
  assert.deepEqual(await s.bytes(n.finalId), audio);
});

test('a cancelled regeneration leaves the approved audio byte for byte', skip, async t => {
  const s = await setup(t);
  const before = await ready(s), audio = await s.bytes(before.finalId);
  await s.fake.force('slow');
  const started = await s.f.post(`/audio-production/narrations/${s.id}/generate`, { segmentIds: [before.segments[0].id] });
  assert.equal(started.status, 202);
  assert.equal((await s.f.post('/audio-production/engines/zonos3/cancel', {})).status, 200);
  await settled(s.f);
  const n = await s.get();
  assert.equal(n.finalId, before.finalId);
  assert.deepEqual(await s.bytes(n.finalId), audio);
});

test('a restart in the middle of regeneration leaves the approved audio byte for byte', skip, async t => {
  const s = await setup(t);
  const before = await ready(s), audio = await s.bytes(before.finalId);
  await s.fake.force('slow');
  assert.equal((await s.f.post(`/audio-production/narrations/${s.id}/generate`, { segmentIds: [before.segments[0].id] })).status, 202);
  await s.f.stop(); await s.f.restart();
  const n = await s.get();
  assert.equal(n.finalId, before.finalId);
  assert.equal(n.segments[0].clipId, before.segments[0].clipId);
  assert.deepEqual(await s.bytes(n.finalId), audio);
});

test('deleting the narration removes its waiting and earlier clips too', skip, async t => {
  const s = await setup(t);
  const before = await ready(s);
  await s.speak({ segmentIds: [before.segments[0].id], seed: 5 });
  await s.act('approve');
  await s.speak({ segmentIds: [before.segments[0].id], seed: 6 });
  assert.equal((await call(s.f, 'DELETE', `/narrations/${s.id}`)).status, 200);
  assert.deepEqual((await s.f.get('/audio-production/library')).body.filter(e => e.role === 'generated'), []);
});

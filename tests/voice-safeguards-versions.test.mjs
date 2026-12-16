import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { app, until } from './helpers/app-fixtures.mjs';
import { wavOf } from './helpers/synthetic-recording.mjs';
import { fakeEngine, NO_SHELL } from './helpers/fake-engine.mjs';

// D2: the exact voice version something chose keeps working. D3: nothing in use can be deleted from under it.
const recognizer = { status: async () => ({ engine: { found: false }, model: { installed: false }, languages: [], download: { state: 'idle' } }) };
const consent = { confirmed: true, statement: 'This is my own voice.' };
const settled = f => until(async () => (await f.state()).jobs.every(j => j.state !== 'running'), 'work did not finish', 30000);
const call = (f, method, path, body) => fetch(f.url() + '/api/audio-production' + path, { method, headers: { 'x-wanderer': '1', 'content-type': 'application/json' }, body: body ? JSON.stringify(body) : undefined }).then(async r => ({ status: r.status, body: await r.json() }));
const skip = { skip: NO_SHELL };

async function setup(t) {
  const root = await mkdtemp(join(tmpdir(), 'safe-versions-')); t.after(() => rm(root, { recursive: true, force: true }));
  const fake = await fakeEngine(root);
  const f = await app(t, { recognizer, engine: { readMachine: async () => ({ pressure: 1, swapMb: 100 }), pollMs: 20 } });
  assert.equal((await call(f, 'PUT', '/engines/zonos3', { dir: fake.dir })).status, 200);
  let amplitude = .2;
  const sample = async () => {
    const made = await (await fetch(f.url() + '/api/audio-production/library', { method: 'POST', headers: { 'x-wanderer': '1', 'content-type': 'audio/wav', 'x-file-name': 'voice.wav' }, body: wavOf([['quiet', 1], ['tone', 7], ['quiet', 1]], 24000, amplitude += .05) })).json();
    await settled(f);
    return (await f.post(`/audio-production/library/${made.id}/samples`, { start: 1, end: 7 })).body;
  };
  const profile = (await f.post('/audio-production/profiles', { name: 'Jerome', language: 'en' })).body;
  const version = async (approve = true) => {
    const s = await sample();
    const v = (await f.post(`/audio-production/profiles/${profile.id}/versions`, { engine: 'zonos3-mini', sourceAssetIds: [s.id], consent })).body;
    if (approve) assert.equal((await f.post(`/audio-production/versions/${v.id}/approve`, { override: true, reason: 'Approved for safeguard tests.' })).status, 200);
    return { ...v, sampleId: s.id };
  };
  const v1 = await version();
  const narrate = async (versionId = v1.id, text = 'The tide came in.', extra = {}) => f.post('/audio-production/narrations', { title: 'Opening', versionId, text, ...extra });
  const speak = async (id, body = {}) => {
    const started = await f.post(`/audio-production/narrations/${id}/generate`, body);
    if (started.status !== 202) return started;
    const job = await until(async () => (await f.state()).jobs.find(j => j.id === started.body.jobId && j.state !== 'running'), 'the narration did not finish', 30000);
    return { ...started, job };
  };
  const get = async id => (await f.get('/audio-production/narrations')).body.find(n => n.id === id);
  const sql = async work => { await f.stop(); const db = new DatabaseSync(join(f.dir, 'wanderer.sqlite')); db.exec('PRAGMA foreign_keys=OFF'); try { work(db); } finally { db.close(); } await f.restart(); };
  const project = async title => (await f.post('/projects', { title, kind: 'Folklore', format: '16:9' })).body.id;
  return { f, fake, profile, v1, version, narrate, speak, get, sql, project };
}

test('after a newer version is approved, a narration that chose the older one still speaks in it', skip, async t => {
  const s = await setup(t);
  const n = (await s.narrate()).body;
  const v2 = await s.version();
  const spoken = await s.speak(n.id);
  assert.equal(spoken.status, 202, JSON.stringify(spoken.body));
  assert.equal(spoken.job.state, 'completed');
  const after = await s.get(n.id);
  assert.equal(after.versionId, s.v1.id);
  const clip = (await s.f.get('/audio-production/library')).body.find(e => e.id === after.segments[0].pendingClipId);
  assert.equal(clip.generation.referenceId, s.v1.sampleId);
  assert.notEqual(clip.generation.referenceId, v2.sampleId);
});

test('approving a newer version changes no narration and no project', skip, async t => {
  const s = await setup(t);
  const n = (await s.narrate()).body, project = await s.project('Harbor Town');
  await s.sql(db => db.prepare("INSERT INTO sequence_voices VALUES (?,'@narrator',?)").run(project, 'clone:' + s.v1.id));
  await s.version();
  assert.equal((await s.get(n.id)).versionId, s.v1.id);
  const db = new DatabaseSync(join(s.f.dir, 'wanderer.sqlite'));
  assert.equal(db.prepare('SELECT voice FROM sequence_voices WHERE project_id=?').get(project).voice, 'clone:' + s.v1.id);
  db.close();
});

test('an older approved version cannot be newly chosen', skip, async t => {
  const s = await setup(t);
  await s.version();
  assert.equal((await s.narrate(s.v1.id)).status, 409);
});

test('an archived voice cannot be newly chosen, and what already uses it keeps speaking', skip, async t => {
  const s = await setup(t);
  const n = (await s.narrate()).body;
  assert.equal((await s.f.post(`/audio-production/profiles/${s.profile.id}/archive`)).status, 200);
  assert.equal((await s.narrate()).status, 409);
  assert.equal((await s.speak(n.id)).status, 202);
  await settled(s.f);
});

test('revoking permission needs a confirmation and is shown on the version', skip, async t => {
  const s = await setup(t);
  assert.equal((await call(s.f, 'POST', `/profiles/${s.profile.id}/revoke`, {})).status, 400);
  const done = await call(s.f, 'POST', `/profiles/${s.profile.id}/revoke`, { confirm: true });
  assert.equal(done.status, 200);
  assert.ok(done.body.versions.every(v => v.revokedAt));
});

test('a revoked voice makes no new audio anywhere, and audio already approved is untouched', skip, async t => {
  const s = await setup(t);
  const draft = await s.version(false);
  const n = (await s.narrate()).body;
  assert.equal((await s.speak(n.id)).job.state, 'completed');
  assert.equal((await s.f.post(`/audio-production/narrations/${n.id}/approve`, {})).status, 200);
  const before = await s.get(n.id), bytes = await s.f.file(`/audio-production/library/${before.finalId}/file`);
  assert.equal((await call(s.f, 'POST', `/profiles/${s.profile.id}/revoke`, { confirm: true })).status, 200);
  const again = await s.speak(n.id, { segmentIds: [before.segments[0].id] });
  assert.equal(again.status, 409);
  assert.match(again.body.error, /revoked/i);
  assert.equal((await s.narrate()).status, 409, 'it cannot be newly chosen');
  assert.equal((await s.f.post(`/audio-production/versions/${draft.id}/tests`, {})).status, 409, 'it cannot be tested');
  assert.equal((await s.f.post(`/audio-production/versions/${draft.id}/approve`, { override: true, reason: 'Trying to approve it anyway.' })).status, 409, 'it cannot be approved');
  assert.equal((await call(s.f, 'POST', '/engines/zonos3/check', { referenceId: s.v1.sampleId })).status, 409, 'its sample cannot be spoken through the engine test');
  assert.deepEqual(await s.f.file(`/audio-production/library/${before.finalId}/file`), bytes);
});

test('revoking while audio is being made in that voice stops the job', skip, async t => {
  const s = await setup(t);
  const n = (await s.narrate()).body;
  await s.fake.force('slow');
  const started = await s.f.post(`/audio-production/narrations/${n.id}/generate`, {});
  assert.equal(started.status, 202);
  assert.equal((await call(s.f, 'POST', `/profiles/${s.profile.id}/revoke`, { confirm: true })).status, 200);
  const job = await until(async () => (await s.f.state()).jobs.find(j => j.id === started.body.jobId && j.state !== 'running'), 'the job was not stopped', 20000);
  assert.equal(job.state, 'cancelled');
});

test('a spoken clip records the voice, the exact version, the reference, the engine and the language', skip, async t => {
  const s = await setup(t);
  const n = (await s.narrate()).body;
  await s.speak(n.id);
  const clip = (await s.f.get('/audio-production/library')).body.find(e => e.role === 'generated');
  assert.equal(clip.generation.engine, 'zonos3-mini');
  assert.equal(clip.generation.language, 'en');
  assert.equal(clip.generation.referenceId, s.v1.sampleId);
  assert.deepEqual([clip.generation.settings.voiceVersionId, clip.generation.settings.voiceName, clip.generation.settings.voiceVersion], [s.v1.id, 'Jerome', 1]);
});

// ---- D3 ----
const blockedBy = async (s, kind, where) => {
  const listed = await s.f.get(`/audio-production/profiles/${s.profile.id}/dependencies`);
  assert.equal(listed.status, 200);
  const found = listed.body.items.find(i => i.kind === kind);
  assert.ok(found, `no ${kind} in ${JSON.stringify(listed.body.items)}`);
  if (where) assert.equal(found.where, where);
  const refused = await call(s.f, 'DELETE', `/profiles/${s.profile.id}`);
  assert.equal(refused.status, 409);
  assert.deepEqual(refused.body.dependencies, listed.body.items, 'what is shown is what blocks');
  assert.equal((await s.f.get('/audio-production/profiles')).body.length, 1);
};
const take = (s, table, project, extra = {}) => db => {
  const meta = JSON.stringify({ spec: { voice: 'clone:' + s.v1.id }, ...extra });
  if (table === 'sequence_audio_history') db.prepare(`INSERT INTO ${table} VALUES ('h1',?,'cue','k','a1',1,?,1)`).run(project, meta);
  else db.prepare(`INSERT INTO ${table} VALUES (?,'cue','k','a1',1,?,1)`).run(project, meta);
};

test('deleting a voice is blocked by a video that uses it as narrator', skip, async t => {
  const s = await setup(t), p = await s.project('Harbor Town');
  await s.sql(db => db.prepare("INSERT INTO sequence_voices VALUES (?,'@narrator',?)").run(p, 'clone:' + s.v1.id));
  await blockedBy(s, 'narrator', 'Harbor Town');
});
test('deleting a voice is blocked by a character who speaks in it', skip, async t => {
  const s = await setup(t), p = await s.project('Night Market');
  await s.sql(db => db.prepare("INSERT INTO sequence_voices VALUES (?,'leo',?)").run(p, 'clone:' + s.v1.id));
  await blockedBy(s, 'character', 'Night Market');
});
for (const [name, table, kind, extra] of [['an approved take', 'sequence_audio', 'approved-take'], ['a take waiting for approval', 'sequence_audio_pending', 'waiting-take'], ['an earlier take', 'sequence_audio_history', 'earlier-take'], ['a rejected take', 'sequence_audio_history', 'earlier-take', { rejected: true }]])
  test(`deleting a voice is blocked by ${name} in a video`, skip, async t => {
    const s = await setup(t), p = await s.project('Harbor Town');
    await s.sql(take(s, table, p, extra));
    await blockedBy(s, kind, 'Harbor Town');
  });
test('deleting a voice is blocked by a narration that uses it', skip, async t => {
  const s = await setup(t);
  await s.narrate();
  await blockedBy(s, 'narration', 'Opening');
});
test('deleting a voice is blocked by a dialogue speaker who uses it', skip, async t => {
  const s = await setup(t);
  const other = (await s.f.post('/audio-production/profiles', { name: 'Other', language: 'en' })).body;
  const os = await s.version();
  const n = (await s.narrate(os.id, 'Anna: Who is there?', { dialogue: true })).body;
  await s.sql(db => { db.prepare("UPDATE narrations SET version_id='elsewhere' WHERE id=?").run(n.id); db.prepare("INSERT INTO narration_voices VALUES (?,'Anna',?)").run(n.id, s.v1.id); });
  assert.ok(other.id);
  const listed = await s.f.get(`/audio-production/profiles/${s.profile.id}/dependencies`);
  assert.ok(listed.body.items.some(i => i.kind === 'narration' && i.where === 'Opening'));
});
test('deleting a voice is blocked by earlier narration audio spoken in it, even after the narration changed voice', skip, async t => {
  const s = await setup(t);
  const n = (await s.narrate()).body;
  await s.speak(n.id);
  assert.equal((await s.f.post(`/audio-production/narrations/${n.id}/approve`, {})).status, 200);
  await s.sql(db => db.prepare("UPDATE narrations SET version_id='elsewhere' WHERE id=?").run(n.id));
  await blockedBy(s, 'narration-audio', 'Opening');
});
test('deleting a voice is blocked while a job is speaking in it', skip, async t => {
  const s = await setup(t);
  const draft = await s.version(false);
  await s.fake.force('slow');
  assert.equal((await s.f.post(`/audio-production/versions/${draft.id}/tests`, {})).status, 202);
  const listed = await s.f.get(`/audio-production/profiles/${s.profile.id}/dependencies`);
  assert.ok(listed.body.items.some(i => i.kind === 'job'));
  assert.equal((await call(s.f, 'DELETE', `/profiles/${s.profile.id}`)).status, 409);
  assert.equal((await call(s.f, 'POST', '/engines/zonos3/cancel', {})).status, 200);
  await settled(s.f);
});
test('a voice nothing uses can be deleted, and its test clips keep the id of the version that made them', skip, async t => {
  const s = await setup(t);
  const draft = await s.version(false);
  assert.equal((await s.f.post(`/audio-production/versions/${draft.id}/tests`, { sentences: ['One.'] })).status, 202);
  await settled(s.f);
  assert.deepEqual((await s.f.get(`/audio-production/profiles/${s.profile.id}/dependencies`)).body.items, []);
  assert.equal((await call(s.f, 'DELETE', `/profiles/${s.profile.id}`)).status, 200);
  const clip = (await s.f.get('/audio-production/library')).body.find(e => e.role === 'generated');
  assert.equal(clip.generation.versionId, draft.id);
});

test('a clip that a narration plays, is waiting on or keeps in history cannot be deleted from the library', skip, async t => {
  const s = await setup(t);
  const n = (await s.narrate()).body;
  await s.speak(n.id);
  let now = await s.get(n.id);
  const waiting = now.segments[0].pendingClipId;
  let refused = await call(s.f, 'DELETE', `/library/${waiting}`);
  assert.equal(refused.status, 409);
  assert.match(refused.body.error, /Opening/);
  assert.equal((await s.f.post(`/audio-production/narrations/${n.id}/approve`, {})).status, 200);
  now = await s.get(n.id);
  for (const id of [now.segments[0].clipId, now.finalId]) assert.equal((await call(s.f, 'DELETE', `/library/${id}`)).status, 409);
  await s.speak(n.id, { segmentIds: [now.segments[0].id] });
  assert.equal((await s.f.post(`/audio-production/narrations/${n.id}/reject`, {})).status, 200);
  const rejected = (await s.get(n.id)).history.find(h => h.rejected);
  assert.equal((await call(s.f, 'DELETE', `/library/${rejected.clipId}`)).status, 409);
});
test('a reference recording of a voice cannot be deleted', skip, async t => {
  const s = await setup(t);
  assert.equal((await call(s.f, 'DELETE', `/library/${s.v1.sampleId}`)).status, 409);
});

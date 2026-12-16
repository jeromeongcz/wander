import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { app, until, job } from './helpers/app-fixtures.mjs';
import { wavOf } from './helpers/synthetic-recording.mjs';
import { fakeEngine, NO_SHELL } from './helpers/fake-engine.mjs';
import { sequenceControlFixture } from './helpers/sequence-control-fixture.mjs';
import { synthAmbience } from '../app/server/audio/engine.mjs';

// A workspace from before the voice safeguards: the same data, without the tables and columns this update adds.
const recognizer = { status: async () => ({ engine: { found: false }, model: { installed: false }, languages: [], download: { state: 'idle' } }) };
function makeOld(file) {
  const db = new DatabaseSync(file);
  db.exec('DROP TABLE IF EXISTS sequence_audio_held; DROP TABLE IF EXISTS narration_takes;');
  for (const c of ['pending_clip_id', 'pending_seed', 'clip_version', 'pending_version']) db.exec(`ALTER TABLE narration_segments DROP COLUMN ${c}`);
  db.exec('ALTER TABLE voice_profile_versions DROP COLUMN revoked_at');
  db.close();
}
const copyName = 'wanderer.sqlite.before-voice-safeguards';

test('a new workspace needs no safety copy', async t => {
  const f = await app(t, { recognizer });
  assert.equal(existsSync(join(f.dir, copyName)), false);
});

test('scene recordings from before the update stay approved and keep playing through a voice change, and the database is copied first', async t => {
  const f = await app(t, { recognizer }), s = await sequenceControlFixture(f, { shotLengths: [4, 3, 3, 2], duration: 12, audio: true });
  const sceneId = (await f.state()).scenes.find(x => x.project_id === s.id).id;
  const cue = async () => (await f.get(s.scope)).body.audio.find(a => a.kind === 'narration');
  const id = (await cue()).id;
  assert.equal((await fetch(f.url() + '/api/scenes/' + sceneId + '/sound/import/effect', { method: 'POST', headers: { 'x-wanderer': '1', 'content-type': 'audio/wav', 'x-file-name': 'take' }, body: synthAmbience(1) })).status, 201);
  const sourceId = (await f.state()).assets.find(a => a.mime === 'audio/wav' && a.scene_id === sceneId).id;
  const started = await f.post(s.scope + '/audio', { sourceId, sequenceId: id });
  assert.equal(started.status, 202);
  await until(async () => (await job(f, started.body.id))?.state === 'completed', 'take did not finish', 60000);
  const before = (await cue()).assetId;
  await f.stop();
  makeOld(join(f.dir, 'wanderer.sqlite'));
  await f.restart();
  assert.ok(existsSync(join(f.dir, copyName)), 'a copy of the database was saved');
  const copy = new DatabaseSync(join(f.dir, copyName));
  assert.equal(copy.prepare("SELECT count(*) AS n FROM sqlite_master WHERE name='sequence_audio_held'").get().n, 0, 'the copy is from before the update');
  copy.close();
  assert.equal((await f.post(s.scope + '/voice', { sequenceId: id, voice: 'cmu_us_kal' })).status, 200);
  assert.equal((await cue()).assetId, before, 'still playing, although the sheet was not opened before the voice was changed');
  const first = await readFile(join(f.dir, copyName));
  await f.stop(); await f.restart();
  assert.deepEqual(await readFile(join(f.dir, copyName)), first, 'the copy is made once');
  assert.equal((await cue()).assetId, before);
});

test('narration sentences from before the update count as approved, in the voice they were spoken in', { skip: NO_SHELL }, async t => {
  const root = await mkdtemp(join(tmpdir(), 'safe-migration-')); t.after(() => rm(root, { recursive: true, force: true }));
  const fake = await fakeEngine(root);
  const f = await app(t, { recognizer, engine: { readMachine: async () => ({ pressure: 1, swapMb: 100 }), pollMs: 20 } });
  const settled = () => until(async () => (await f.state()).jobs.every(j => j.state !== 'running'), 'work did not finish', 30000);
  assert.equal((await fetch(f.url() + '/api/audio-production/engines/zonos3', { method: 'PUT', headers: { 'x-wanderer': '1', 'content-type': 'application/json' }, body: JSON.stringify({ dir: fake.dir }) })).status, 200);
  const made = await (await fetch(f.url() + '/api/audio-production/library', { method: 'POST', headers: { 'x-wanderer': '1', 'content-type': 'audio/wav', 'x-file-name': 'voice.wav' }, body: wavOf([['quiet', 1], ['tone', 7], ['quiet', 1]]) })).json();
  await settled();
  const sample = (await f.post(`/audio-production/library/${made.id}/samples`, { start: 1, end: 7 })).body;
  const profile = (await f.post('/audio-production/profiles', { name: 'Me', language: 'en' })).body;
  const version = (await f.post(`/audio-production/profiles/${profile.id}/versions`, { engine: 'zonos3-mini', sourceAssetIds: [sample.id], consent: { confirmed: true, statement: 'My voice.' } })).body;
  assert.equal((await f.post(`/audio-production/versions/${version.id}/approve`, { override: true, reason: 'Approved for migration tests.' })).status, 200);
  const n = (await f.post('/audio-production/narrations', { title: 'Opening', versionId: version.id, text: 'The tide came in.' })).body;
  assert.equal((await f.post(`/audio-production/narrations/${n.id}/generate`, {})).status, 202);
  await settled();
  assert.equal((await f.post(`/audio-production/narrations/${n.id}/approve`, {})).status, 200);
  const before = (await f.get('/audio-production/narrations')).body[0];
  await f.stop();
  makeOld(join(f.dir, 'wanderer.sqlite'));
  await f.restart();
  const after = (await f.get('/audio-production/narrations')).body[0];
  assert.equal(after.state, 'ready');
  assert.equal(after.finalId, before.finalId);
  assert.deepEqual(after.segments.map(x => [x.state, x.clipId, x.voiceChanged]), before.segments.map(x => ['ready', x.clipId, false]));
  const listed = await f.get(`/audio-production/profiles/${profile.id}/dependencies`);
  assert.ok(listed.body.items.some(i => i.kind === 'narration-audio'), 'the migrated sentence knows which voice spoke it');
  assert.equal((await f.get('/audio-production/profiles')).body[0].versions[0].revokedAt, null, 'nothing is revoked by the update');
});

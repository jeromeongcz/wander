import test from 'node:test';
import assert from 'node:assert/strict';
import { app } from './helpers/app-fixtures.mjs';

const recognizer = { status: async () => ({ engine: { name: 'whisper.cpp', found: true }, model: { installed: true, name: 'small' }, languages: ['English', 'Filipino'], download: { state: 'idle' }, ready: true }) };
const consent = { confirmed: true, statement: 'This is my own voice and I may use it.' };

test('the overview lists no profiles at first, and reports the local resources without starting anything', async t => {
  const f = await app(t, { recognizer });
  const { status, body } = await f.get('/audio-production');
  assert.equal(status, 200);
  assert.deepEqual(body.profiles, { draft: 0, approved: 0, archived: 0 });
  assert.equal(body.globalAssets, 0);
  assert.equal(body.globalJobs, 0);
  const speech = body.resources.find(r => r.id === 'speech-recognition');
  assert.equal(speech.state, 'ready');
  const engines = body.resources.find(r => r.id === 'voice-engines');
  assert.equal(engines.state, 'none', 'no voice-cloning engine is connected in this phase');
  assert.match(engines.detail, /no voice-cloning engine is connected/i);
});

test('a voice profile can be created, listed and archived, and names are checked', async t => {
  const f = await app(t, { recognizer });
  assert.equal((await f.post('/audio-production/profiles', { name: '  ', language: 'en' })).status, 400);
  assert.equal((await f.post('/audio-production/profiles', { name: 'x'.repeat(81), language: 'en' })).status, 400);
  assert.equal((await f.post('/audio-production/profiles', { name: 'My voice', language: 'not a code!' })).status, 400);
  const made = await f.post('/audio-production/profiles', { name: ' My voice ', language: 'en' });
  assert.equal(made.status, 201);
  assert.equal(made.body.name, 'My voice');
  assert.equal(made.body.state, 'draft');
  const list = await f.get('/audio-production/profiles');
  assert.deepEqual(list.body.map(p => p.id), [made.body.id]);
  assert.equal((await f.post(`/audio-production/profiles/${made.body.id}/archive`)).status, 200);
  assert.equal((await f.get('/audio-production')).body.profiles.archived, 1);
  assert.equal((await f.post('/audio-production/profiles/11111111-1111-4111-8111-111111111111/archive')).status, 404);
});

test('a version needs an explicit consent confirmation, which is stored with a time and record version', async t => {
  const f = await app(t, { recognizer });
  const { body: profile } = await f.post('/audio-production/profiles', { name: 'My voice', language: 'en' });
  const url = `/audio-production/profiles/${profile.id}/versions`;
  assert.equal((await f.post(url, { engine: 'zonos3-mini', sourceAssetIds: [] })).status, 400, 'no consent');
  assert.equal((await f.post(url, { engine: 'zonos3-mini', sourceAssetIds: [], consent: { confirmed: false, statement: 'x' } })).status, 400, 'not confirmed');
  assert.equal((await f.post(url, { engine: 'zonos3-mini', sourceAssetIds: [], consent: { confirmed: true, statement: '   ' } })).status, 400, 'empty statement');
  const before = Date.now();
  const made = await f.post(url, { engine: 'zonos3-mini', engineVersion: '77a3bafd', sourceAssetIds: [], consent });
  assert.equal(made.status, 201);
  assert.equal(made.body.version, 1);
  assert.equal(made.body.state, 'draft');
  assert.equal(made.body.consent.recordVersion, 1);
  assert.equal(made.body.consent.statement, consent.statement);
  assert.ok(made.body.consent.confirmedAt >= before, 'the server stamps the time, not the browser');
  const second = await f.post(url, { engine: 'zonos3-mini', sourceAssetIds: [], consent });
  assert.equal(second.body.version, 2);
  const listed = (await f.get('/audio-production/profiles')).body[0];
  assert.equal(listed.versions.length, 2);
  assert.equal(listed.versions[0].version, 2, 'newest first');
});

test('source files must exist and be owned by the library, not by a scene', async t => {
  const f = await app(t, { recognizer });
  const { body: profile } = await f.post('/audio-production/profiles', { name: 'My voice', language: 'en' });
  const url = `/audio-production/profiles/${profile.id}/versions`;
  const missing = await f.post(url, { engine: 'zonos3-mini', sourceAssetIds: ['22222222-2222-4222-8222-222222222222'], consent });
  assert.equal(missing.status, 400);
  assert.match(missing.body.error ?? missing.body.message ?? '', /source/i);
});

test('only a draft or tested version with a consent record can be approved, once', async t => {
  const f = await app(t, { recognizer });
  const { body: profile } = await f.post('/audio-production/profiles', { name: 'My voice', language: 'en' });
  const { body: version } = await f.post(`/audio-production/profiles/${profile.id}/versions`, { engine: 'zonos3-mini', sourceAssetIds: [], consent });
  assert.equal((await f.post(`/audio-production/versions/${version.id}/approve`)).status, 409, 'an untested voice is not approved without a reason');
  const approved = await f.post(`/audio-production/versions/${version.id}/approve`, { override: true, reason: 'Approved without testing for this test.' });
  assert.equal(approved.status, 200);
  assert.equal(approved.body.state, 'approved');
  assert.ok(approved.body.approvedAt);
  assert.equal((await f.get('/audio-production')).body.profiles.approved, 1);
  assert.equal((await f.post(`/audio-production/versions/${version.id}/approve`, { override: true, reason: 'Approving it a second time.' })).status, 409, 'already approved');
});

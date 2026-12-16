import test from 'node:test';
import assert from 'node:assert/strict';
import { app } from './helpers/app-fixtures.mjs';
import { wavOf } from './helpers/synthetic-recording.mjs';

const recognizer = { status: async () => ({ engine: { found: false }, model: { installed: false }, languages: [], download: { state: 'idle' } }) };
const consent = { confirmed: true, statement: 'This is my own voice.' };
const H = { 'x-wanderer': '1', 'content-type': 'application/json' };
const call = (f, method, path, body) => fetch(f.url() + '/api/audio-production' + path, { method, headers: H, body: body ? JSON.stringify(body) : undefined }).then(async r => ({ status: r.status, body: await r.json().catch(() => null) }));
const send = (f, bytes) => fetch(f.url() + '/api/audio-production/library', { method: 'POST', headers: { 'x-wanderer': '1', 'content-type': 'audio/wav', 'x-file-name': 'voice.wav' }, body: bytes }).then(r => r.json());
const settled = async f => { for (let i = 0; i < 300 && (await f.state()).jobs.some(j => j.state === 'running'); i++) await new Promise(r => setTimeout(r, 100)); };

async function voice(f, name = 'My voice', amplitude = .5) {
  const made = await send(f, wavOf([['quiet', 1], ['tone', 7], ['quiet', 1]], 24000, amplitude)); await settled(f);
  const sample = (await f.post(`/audio-production/library/${made.id}/samples`, { start: 1, end: 7 })).body;
  const profile = (await f.post('/audio-production/profiles', { name, language: 'en' })).body;
  const version = (await f.post(`/audio-production/profiles/${profile.id}/versions`, { engine: 'zonos3-mini', sourceAssetIds: [sample.id], consent })).body;
  return { made, sample, profile, version };
}

test('a voice profile can be renamed, and the name is checked like a new one', async t => {
  const f = await app(t, { recognizer });
  const { profile } = await voice(f);
  assert.equal((await call(f, 'PUT', `/profiles/${profile.id}`, { name: '  ' })).status, 400);
  assert.equal((await call(f, 'PUT', `/profiles/${profile.id}`, { name: 'x'.repeat(81) })).status, 400);
  const done = await call(f, 'PUT', `/profiles/${profile.id}`, { name: ' Narrator ' });
  assert.equal(done.status, 200); assert.equal(done.body.name, 'Narrator');
  assert.equal(done.body.versions.length, 1, 'renaming keeps the versions and their consent');
  assert.equal((await call(f, 'PUT', '/profiles/11111111-1111-4111-8111-111111111111', { name: 'x' })).status, 404);
});

test('an archived profile can be restored, to approved when it has an approved version and to draft when not', async t => {
  const f = await app(t, { recognizer });
  const a = await voice(f, 'Draft one'), b = await voice(f, 'Approved one', .3);
  assert.equal((await f.post(`/audio-production/versions/${b.version.id}/approve`, { override: true, reason: 'Approved for the restore test.' })).status, 200);
  for (const p of [a.profile, b.profile]) await f.post(`/audio-production/profiles/${p.id}/archive`);
  assert.equal((await call(f, 'POST', `/profiles/${a.profile.id}/restore`)).body.state, 'draft');
  assert.equal((await call(f, 'POST', `/profiles/${b.profile.id}/restore`)).body.state, 'approved');
  assert.equal((await call(f, 'POST', `/profiles/${a.profile.id}/restore`)).status, 409, 'only an archived profile can be restored');
});

test('deleting a profile removes it and its versions but keeps every recording and sample in the library', async t => {
  const f = await app(t, { recognizer });
  const { profile, made, sample } = await voice(f);
  const gone = await call(f, 'DELETE', `/profiles/${profile.id}`);
  assert.equal(gone.status, 200);
  assert.deepEqual((await f.get('/audio-production/profiles')).body, []);
  assert.equal((await f.get('/audio-production')).body.profiles.draft, 0);
  const ids = (await f.get('/audio-production/library')).body.map(e => e.id);
  assert.ok(ids.includes(made.id) && ids.includes(sample.id), 'the recording and the sample stay');
  assert.equal((await call(f, 'DELETE', `/profiles/${profile.id}`)).status, 404);
  // The sample is no longer used by a voice, so it can be removed on its own.
  assert.equal((await call(f, 'DELETE', `/library/${sample.id}`)).status, 200);
});

test('a profile used by a narration cannot be deleted until the narration is, and the reply names it', async t => {
  const f = await app(t, { recognizer });
  const { profile, version } = await voice(f);
  assert.equal((await f.post(`/audio-production/versions/${version.id}/approve`, { override: true, reason: 'Approved for narration tests.' })).status, 200);
  const made = await f.post('/audio-production/narrations', { title: 'Opening', versionId: version.id, text: 'The tide came in.' });
  assert.equal(made.status, 201);
  const blocked = await call(f, 'DELETE', `/profiles/${profile.id}`);
  assert.equal(blocked.status, 409);
  assert.match(blocked.body.error ?? blocked.body.message ?? JSON.stringify(blocked.body), /Opening/);
  assert.equal((await f.get('/audio-production/profiles')).body.length, 1, 'nothing was removed');
  assert.equal((await call(f, 'DELETE', `/narrations/${made.body.id}`)).status, 200);
  assert.equal((await call(f, 'DELETE', `/profiles/${profile.id}`)).status, 200);
});

test('a library file can be downloaded with its own name, and plain playback is unchanged', async t => {
  const f = await app(t, { recognizer });
  const made = await send(f, wavOf([['tone', 2]])); await settled(f);
  const entry = (await f.get('/audio-production/library')).body.find(e => e.id === made.id);
  const download = await fetch(`${f.url()}/api/audio-production/library/${made.id}/file?download=1`);
  assert.equal(download.status, 200);
  assert.match(download.headers.get('content-disposition'), /^attachment; filename\*=UTF-8''voice\.wav/);
  assert.equal(entry.name, 'voice.wav');
  const play = await fetch(`${f.url()}/api/audio-production/library/${made.id}/file`);
  assert.equal(play.headers.get('content-disposition'), null);
  assert.equal(Buffer.from(await download.arrayBuffer()).length, Buffer.from(await play.arrayBuffer()).length);
});

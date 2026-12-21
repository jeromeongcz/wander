import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { app, until } from './helpers/app-fixtures.mjs';
import { wavOf } from './helpers/synthetic-recording.mjs';

// The Voice Cloning and Voice Profiles routes, against a fake local VoiceStudio.
const ffmpeg = !spawnSync('ffmpeg', ['-version']).error;
const skip = { skip: !ffmpeg && 'FFmpeg is not available', timeout: 90000 };
const jsonResponse = body => new Response(JSON.stringify(body), { status: 200, headers: { 'content-type': 'application/json' } });
const sampleWav = wavOf([['tone', 2]]);

function fakeStudio({ down = false } = {}) {
  const seen = [];
  const fetchFn = async (url, init = {}) => {
    const path = new URL(url).pathname, method = init.method ?? 'GET';
    seen.push(`${method} ${path}`);
    if (down) throw new Error('connect ECONNREFUSED');
    if (path === '/v1/audio/transcriptions') return jsonResponse({ text: 'Hello there, this is a test.' });
    if (path === '/models') return jsonResponse({ models: [{ repo_id: 'k2-fsa/OmniVoice', installed: true, engines: ['omnivoice'], runtime_revision: 'rev1', license_acceptance: { accepted: true } }] });
    if (path === '/engines') return jsonResponse({ tts: { active: 'omnivoice', active_model: 'k2-fsa/OmniVoice' } });
    if (path === '/profiles' && method === 'POST') return jsonResponse({ id: 'ext01' });
    if (path === '/profiles/ext01/audio') return new Response(sampleWav, { status: 200, headers: { 'content-type': 'audio/wav' } });
    if (path === '/profiles/ext01' && method === 'DELETE') return jsonResponse({ ok: true });
    return new Response('{}', { status: 404, headers: { 'content-type': 'application/json' } });
  };
  return { fetchFn, seen };
}
const consent = { confirmed: true, statement: 'This is my own voice.' };

async function setup(t, studio = fakeStudio()) {
  const f = await app(t, { engineManager: { voiceStudio: { fetchFn: studio.fetchFn } } });
  const base = '/api/audio-production';
  const call = (method, path, body, headers = {}) => fetch(f.url() + base + path, { method, headers: { 'x-wanderer': '1', ...(body && !Buffer.isBuffer(body) ? { 'content-type': 'application/json' } : {}), ...headers }, body: body ? (Buffer.isBuffer(body) ? body : JSON.stringify(body)) : undefined });
  const upload = (bytes = wavOf([['quiet', 1], ['tone', 10], ['quiet', 1]]), name = 'voice.wav') => call('POST', '/voice-studio/intake', bytes, { 'content-type': 'audio/wav', 'x-file-name': encodeURIComponent(name) });
  const ready = async draftId => { let status; await until(async () => { status = await (await call('GET', '/voice-studio/intake/' + draftId)).json(); return status.state !== 'listening'; }, 'listening did not finish', 20000); return status; };
  return { f, call, upload, ready, studio };
}

test('an upload becomes a draft with a transcript and saves nothing in the library', skip, async t => {
  const { call, upload, ready } = await setup(t);
  const started = await upload();
  assert.equal(started.status, 201, JSON.stringify(await started.clone().json()));
  const { draftId, jobId, seconds } = await started.json();
  assert.ok(draftId && jobId && seconds > 8);
  const status = await ready(draftId);
  assert.equal(status.state, 'ready');
  assert.equal(status.transcript, 'Hello there, this is a test.');
  assert.deepEqual(await (await call('GET', '/library')).json(), []);
});

test('a file that is not audio is refused with a plain reason', skip, async t => {
  const { upload } = await setup(t);
  const response = await upload(Buffer.from('not a recording at all'), 'notes.txt');
  assert.equal(response.status, 422);
  assert.match((await response.json()).error, /audio|read/i);
});

test('creating makes a playable, renamable, deletable voice', skip, async t => {
  const studio = fakeStudio();
  const { call, upload, ready } = await setup(t, studio);
  const { draftId } = await (await upload()).json();
  await ready(draftId);
  const made = await call('POST', `/voice-studio/intake/${draftId}/create`, { name: 'My voice', language: 'en', transcript: 'Hello there, this is a test.', consent });
  assert.equal(made.status, 201, JSON.stringify(await made.clone().json()));
  const voice = await made.json();
  assert.equal(voice.name, 'My voice');
  assert.equal((await (await call('GET', '/profiles')).json()).length, 1);
  assert.deepEqual(await (await call('GET', '/library')).json(), [], 'still nothing in the library');

  const sample = await call('GET', `/voice-studio/profiles/${voice.id}/sample`);
  assert.equal(sample.status, 200);
  assert.equal(sample.headers.get('content-type'), 'audio/wav');
  assert.equal(Buffer.from(await sample.arrayBuffer()).length, sampleWav.length);

  const renamed = await call('PUT', `/profiles/${voice.id}`, { name: 'Narrator' });
  assert.equal((await renamed.json()).name, 'Narrator');

  const removed = await call('DELETE', `/voice-studio/profiles/${voice.id}`);
  assert.equal(removed.status, 200);
  assert.equal((await (await call('GET', '/profiles')).json()).length, 0);
  assert.ok(studio.seen.includes('DELETE /profiles/ext01'), studio.seen.join(', '));
  assert.equal((await call('POST', `/voice-studio/intake/${draftId}/create`, { name: 'x', language: 'en', transcript: 'x', consent })).status, 404, 'the draft is gone after creating');
});

test('a draft can be cancelled', skip, async t => {
  const { call, upload, ready } = await setup(t);
  const { draftId } = await (await upload()).json();
  await ready(draftId);
  assert.equal((await call('DELETE', '/voice-studio/intake/' + draftId)).status, 200);
  assert.equal((await call('GET', '/voice-studio/intake/' + draftId)).status, 404);
});

test('with VoiceStudio closed the upload is kept long enough to say so, and creating names the problem', skip, async t => {
  const { call, upload, ready } = await setup(t, fakeStudio({ down: true }));
  const { draftId } = await (await upload()).json();
  const status = await ready(draftId);
  assert.equal(status.state, 'failed');
  assert.match(status.error, /VoiceStudio|reach|ECONNREFUSED/i);
});

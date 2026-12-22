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
const calm = async () => ({ pressure: 1, swapMb: 100 });
const consent = { confirmed: true, statement: 'This is my own voice.' };
const send = (f, bytes) => fetch(f.url() + '/api/audio-production/library', { method: 'POST', headers: { 'x-wanderer': '1', 'content-type': 'audio/wav', 'x-file-name': 'voice.wav' }, body: bytes }).then(r => r.json());
const settled = f => until(async () => (await f.state()).jobs.every(j => j.state !== 'running'), 'work did not finish', 30000);
const del = (f, path) => fetch(f.url() + '/api/audio-production' + path, { method: 'DELETE', headers: { 'x-wanderer': '1' } }).then(async r => ({ status: r.status, body: await r.json().catch(() => null) }));
const put = (f, path, body) => fetch(f.url() + '/api/audio-production' + path, { method: 'PUT', headers: { 'x-wanderer': '1', 'content-type': 'application/json' }, body: JSON.stringify(body) }).then(async r => ({ status: r.status, body: await r.json() }));
const one = async (f, id) => (await f.get('/audio-production/narrations')).body.find(n => n.id === id);
const generated = async f => (await f.get('/audio-production/library')).body.filter(e => e.role === 'generated');

/** An app with a ready (stand-in) engine and an approved voice version. */
async function setup(t, { approve = true, engine = true } = {}) {
  const root = await mkdtemp(join(tmpdir(), 'narration-')); t.after(() => rm(root, { recursive: true, force: true }));
  const fake = await fakeEngine(root);
  const f = await app(t, { recognizer, engine: { readMachine: calm, pollMs: 20 } });
  if (engine) assert.equal((await put(f, '/engines/zonos3', { dir: fake.dir })).status, 200);
  const made = await send(f, wavOf([['quiet', 1], ['tone', 7], ['quiet', 1]]));
  await settled(f);
  const sample = (await f.post(`/audio-production/library/${made.id}/samples`, { start: 1, end: 7 })).body;
  const profile = (await f.post('/audio-production/profiles', { name: 'Me', language: 'en' })).body;
  const version = (await f.post(`/audio-production/profiles/${profile.id}/versions`, { engine: 'zonos3-mini', sourceAssetIds: [sample.id], consent })).body;
  if (approve) assert.equal((await f.post(`/audio-production/versions/${version.id}/approve`, { override: true, reason: 'Approved for narration tests.' })).status, 200);
  return { f, version, sample };
}
const create = (f, versionId, text = 'The tide came in.\n\nThe gulls woke. Then the village did.', title = 'Opening') => f.post('/audio-production/narrations', { title, versionId, text });
const generate = async (f, id, body = {}) => {
  const started = await f.post(`/audio-production/narrations/${id}/generate`, body);
  assert.equal(started.status, 202, JSON.stringify(started.body));
  const job = await until(async () => (await f.state()).jobs.find(j => j.id === started.body.jobId && j.state !== 'running'), 'the narration did not finish', 30000);
  // A person listens and approves; these tests approve whatever was spoken.
  if (job.state === 'completed' && (await one(f, id)).segments.some(s => s.pendingClipId)) assert.equal((await f.post(`/audio-production/narrations/${id}/approve`, {})).status, 200);
  return job;
};

test('text is split into sentences that keep their paragraph breaks and never pass the length the engine takes', () => {
  assert.deepEqual(splitNarration('One. Two!\n\nThree?').map(s => [s.text, s.paragraph]), [['One.', 0], ['Two!', 0], ['Three?', 1]]);
  assert.deepEqual(splitNarration('  \n\n  '), []);
  const long = Array.from({ length: 80 }, (_, i) => `word${i}`).join(' ') + '.';
  const parts = splitNarration(long);
  assert.ok(parts.length > 1 && parts.every(p => p.text.length <= 300), 'a very long sentence is cut at spaces');
  assert.equal(parts.map(p => p.text).join(' '), long);
  assert.deepEqual(splitNarration('Mr. Cruz arrived at 3.5 miles. Done.').map(s => s.text), ['Mr. Cruz arrived at 3.5 miles.', 'Done.']);
});

test('a narration needs an approved voice, a title and sensible text', async t => {
  const { f, version } = await setup(t);
  assert.equal((await create(f, version.id, '   ')).status, 400);
  assert.equal((await create(f, version.id, 'x. '.repeat(3000))).status, 400);
  assert.equal((await create(f, version.id, 'Fine.', '')).status, 400);
  assert.equal((await create(f, '11111111-1111-4111-8111-111111111111')).status, 404);
  const draft = await setup(t, { approve: false });
  const refused = await create(draft.f, draft.version.id);
  assert.equal(refused.status, 409);
  assert.match(refused.body.error, /approved/i);
  const ok = await create(f, version.id);
  assert.equal(ok.status, 201);
  assert.equal(ok.body.segments.length, 3);
  assert.deepEqual(ok.body.segments.map(s => s.state), ['empty', 'empty', 'empty']);
  assert.equal(ok.body.state, 'draft');
});

test('generating speaks every sentence in one job and joins them into one narration clip', { skip: NO_SHELL }, async t => {
  const { f, version } = await setup(t);
  const made = (await create(f, version.id)).body;
  const job = await generate(f, made.id);
  assert.equal(job.state, 'completed');
  assert.equal(job.name, 'Narrating');
  assert.equal(job.done, job.total);
  const n = await one(f, made.id);
  assert.equal(n.state, 'ready');
  assert.deepEqual(n.segments.map(s => s.state), ['ready', 'ready', 'ready']);
  const library = await generated(f);
  const final = library.find(e => e.id === n.finalId);
  assert.ok(final, 'the joined clip is in the library');
  assert.equal(final.generation.versionId, null, 'narration clips are not voice test clips');
  assert.ok(final.duration > 6 && final.duration < 8.5, `3 two-second sentences with pauses, got ${final.duration}`);
  assert.equal(library.length, 4, 'three sentences and the joined clip');
  assert.equal((await f.file(`/audio-production/library/${final.id}/file`)).subarray(0, 4).toString(), 'RIFF');
});

test('an approved VoiceStudio version generates narration with its pinned external model', async t => {
  const repoId = 'OpenMOSS-Team/MOSS-TTS-Nano-100M', modelEngine = 'moss_tts_nano', externalProfileId = 'profile_123';
  const referenceTranscript = 'Hello from my reference voice.';
  const bytes = wavOf([['tone', 0.3]]);
  const fetchFn = async (url, init = {}) => {
    const path = new URL(url).pathname;
    const json = value => new Response(JSON.stringify(value), { headers: { 'content-type': 'application/json' } });
    if (path === '/health') return json({ status: 'ok' });
    if (path === '/models') return json({ models: [{ repo_id: repoId, installed: true, engines: [modelEngine] }] });
    if (path === '/engines') return json({ tts: { active: modelEngine, active_model: repoId } });
    if (path === '/profiles') return json([{ id: externalProfileId, name: 'External Voice', ref_text: referenceTranscript }]);
    if (path === '/v1/audio/speech' && init.method === 'POST') return new Response(bytes, { headers: { 'content-type': 'audio/wav' } });
    return new Response('{}', { status: 404, headers: { 'content-type': 'application/json' } });
  };
  const f = await app(t, { recognizer, engineManager: { voiceStudio: { fetchFn } } });
  const reference = await send(f, wavOf([['quiet', 1], ['tone', 7], ['quiet', 1]]));
  await settled(f);
  const profile = (await f.post('/audio-production/profiles', { name: 'External Voice', language: 'en' })).body;
  const version = await f.post(`/audio-production/profiles/${profile.id}/versions`, { engine: 'voicestudio', engineVersion: 'external',
    modelId: repoId, modelVersion: 'revision-1', externalProfileId, settings: { modelEngine, profileName: 'External Voice', transcript: referenceTranscript },
    sourceAssetIds: [reference.id], consent });
  assert.equal(version.status, 201, JSON.stringify(version.body));
  assert.equal((await f.post(`/audio-production/versions/${version.body.id}/approve`, { override: true, reason: 'Approved for VoiceStudio routing test.' })).status, 200);
  const narration = await f.post('/audio-production/narrations', { title: 'External narration', versionId: version.body.id, text: 'Hello there.' });
  assert.equal(narration.status, 201, JSON.stringify(narration.body));
  const started = await f.post(`/audio-production/narrations/${narration.body.id}/generate`, {});
  assert.equal(started.status, 202, JSON.stringify(started.body));
  const job = await until(async () => (await f.state()).jobs.find(item => item.id === started.body.jobId && item.state !== 'running'), 'VoiceStudio narration did not finish');
  assert.equal(job.name, 'Narrating with VoiceStudio');
  assert.equal(job.state, 'completed', job.detail);
  const updated = (await f.get('/audio-production/narrations')).body.find(item => item.id === narration.body.id);
  assert.ok(updated.segments[0].pendingClipId, 'the generated recording enters the pending-take workflow');
  const clip = (await generated(f)).find(item => item.id === updated.segments[0].pendingClipId);
  assert.equal(clip.generation.engine, 'voicestudio');
  assert.equal(clip.generation.settings.modelId, repoId);
});

test('changing one sentence speaks only that sentence again and joins the narration again', { skip: NO_SHELL }, async t => {
  const { f, version } = await setup(t);
  const made = (await create(f, version.id)).body;
  await generate(f, made.id);
  const before = await one(f, made.id), firstClip = before.segments[0].clipId;
  const edited = await put(f, `/narrations/${made.id}`, { text: 'The tide came in.\n\nThe gulls woke up early. Then the village did.' });
  assert.equal(edited.status, 200);
  assert.deepEqual(edited.body.segments.map(s => s.state), ['ready', 'empty', 'ready'], 'unchanged sentences keep their audio');
  assert.equal(edited.body.state, 'draft', 'the joined clip is out of date');
  await generate(f, made.id);
  const after = await one(f, made.id);
  assert.equal(after.segments[0].clipId, firstClip, 'the unchanged sentence was not spoken again');
  assert.notEqual(after.segments[1].clipId, before.segments[1].clipId);
  assert.equal(after.state, 'ready');
  assert.equal((await generated(f)).length, 6, 'the replaced clip and the old joined clip are kept as history');
  assert.equal(after.history.length, 2);
});

test('one sentence can be spoken again with another seed while the rest is kept', { skip: NO_SHELL }, async t => {
  const { f, version } = await setup(t);
  const made = (await create(f, version.id)).body;
  await generate(f, made.id);
  const before = await one(f, made.id);
  const again = await generate(f, made.id, { segmentIds: [before.segments[1].id], seed: 99 });
  assert.equal(again.state, 'completed');
  const after = await one(f, made.id);
  assert.equal(after.segments[0].clipId, before.segments[0].clipId);
  assert.equal(after.segments[2].clipId, before.segments[2].clipId);
  assert.notEqual(after.segments[1].clipId, before.segments[1].clipId);
  const clip = (await generated(f)).find(e => e.id === after.segments[1].clipId);
  assert.equal(clip.generation.seed, 99);
  assert.equal((await f.post(`/audio-production/narrations/${made.id}/generate`, { segmentIds: ['11111111-1111-4111-8111-111111111111'] })).status, 400);
  assert.equal((await f.post(`/audio-production/narrations/${made.id}/generate`, { seed: -1 })).status, 400);
});

test('a failure keeps the finished sentences and the next try only speaks the rest', { skip: NO_SHELL }, async t => {
  const { f, version } = await setup(t);
  const made = (await create(f, version.id, 'First one here.\n\nMODE:crash second one.\n\nThird one here.')).body;
  const job = await generate(f, made.id);
  assert.equal(job.state, 'failed');
  assert.match(job.detail, /1 of 3/);
  const partial = await one(f, made.id);
  assert.deepEqual(partial.segments.map(s => s.state), ['waiting', 'empty', 'empty']);
  assert.equal(partial.state, 'draft');
  assert.equal(partial.finalId, null);
  await put(f, `/narrations/${made.id}`, { text: 'First one here.\n\nSecond one fixed.\n\nThird one here.' });
  assert.equal((await generate(f, made.id)).state, 'completed');
  const done = await one(f, made.id);
  assert.equal(done.state, 'ready');
  assert.equal(done.segments[0].clipId, partial.segments[0].pendingClipId);
});

test('only one voice job runs at a time, and the engine must be ready', { skip: NO_SHELL }, async t => {
  const { f, version } = await setup(t);
  const made = (await create(f, version.id, 'MODE:slow one.\n\nTwo.')).body;
  const started = await f.post(`/audio-production/narrations/${made.id}/generate`, {});
  assert.equal(started.status, 202);
  const second = await f.post(`/audio-production/narrations/${made.id}/generate`, {});
  assert.equal(second.status, 409);
  assert.equal((await f.post('/audio-production/engines/zonos3/cancel', {})).status, 200);
  await settled(f);
  assert.equal((await one(f, made.id)).state, 'draft');
  const off = await setup(t, { engine: false });
  const n = (await create(off.f, off.version.id)).body;
  assert.equal((await off.f.post(`/audio-production/narrations/${n.id}/generate`, {})).status, 409);
});

test('deleting a narration removes its sentences and joined clip, not the voice or its reference', async t => {
  const { f, version, sample } = await setup(t);
  const made = (await create(f, version.id)).body;
  await generate(f, made.id);
  assert.equal((await del(f, `/narrations/${made.id}`)).status, 200);
  assert.equal((await f.get('/audio-production/narrations')).body.length, 0);
  assert.equal((await generated(f)).length, 0);
  assert.ok((await f.get('/audio-production/library')).body.some(e => e.id === sample.id), 'the reference sample stays');
  assert.equal((await del(f, `/narrations/${made.id}`)).status, 404);
});

test('a narration can be spoken in Tagalog, and its sentences and joined clip are recorded as Tagalog', { skip: NO_SHELL }, async t => {
  const { f, version } = await setup(t);
  const made = await f.post('/audio-production/narrations', { title: 'Kapehan', versionId: version.id, language: 'tl', text: 'Nakaupo si Mia sa isang sulok ng kapehan habang naghihintay. Darating si Leo na may dalang dalawang kape.' });
  assert.equal(made.status, 201);
  assert.equal(made.body.language, 'tl');
  assert.equal((await f.post(`/audio-production/narrations/${made.body.id}/generate`, {})).status, 202);
  await settled(f);
  assert.equal((await f.post(`/audio-production/narrations/${made.body.id}/approve`, {})).status, 200);
  const done = await one(f, made.body.id);
  assert.equal(done.state, 'ready');
  const clips = await generated(f);
  assert.equal(clips.length, 3, 'two sentences and the joined clip');
  assert.ok(clips.every(c => c.generation.language === 'tl'));
});

test('a narration is English unless said otherwise, only English and Tagalog are accepted, and changing the language means speaking again', { skip: NO_SHELL }, async t => {
  const { f, version } = await setup(t);
  assert.equal((await f.post('/audio-production/narrations', { title: 'X', versionId: version.id, language: 'ceb', text: 'Maayong buntag.' })).status, 400);
  const made = await create(f, version.id);
  assert.equal(made.body.language, 'en');
  assert.equal((await f.post(`/audio-production/narrations/${made.body.id}/generate`, {})).status, 202);
  await settled(f);
  assert.equal((await f.post(`/audio-production/narrations/${made.body.id}/approve`, {})).status, 200);
  assert.equal((await one(f, made.body.id)).state, 'ready');
  assert.equal((await put(f, `/narrations/${made.body.id}`, { language: 'fr' })).status, 400);
  const changed = await put(f, `/narrations/${made.body.id}`, { language: 'tl' });
  assert.equal(changed.status, 200);
  assert.equal(changed.body.language, 'tl');
  assert.ok(changed.body.segments.every(s => s.state === 'empty'), 'audio spoken as English is not kept for Tagalog');
  assert.equal(changed.body.finalId, null);
});

test('a voice made in Voice Cloning, which keeps no recording, narrates, joins and can be downloaded', async t => {
  const repoId = 'k2-fsa/OmniVoice', modelEngine = 'omnivoice', externalProfileId = 'ext_1', transcript = 'Hello from my voice.';
  const bytes = wavOf([['tone', 0.4]]);
  const json = value => new Response(JSON.stringify(value), { headers: { 'content-type': 'application/json' } });
  const fetchFn = async (url, init = {}) => {
    const path = new URL(url).pathname;
    if (path === '/health') return json({ status: 'ok' });
    if (path === '/models') return json({ models: [{ repo_id: repoId, installed: true, engines: [modelEngine] }] });
    if (path === '/engines') return json({ tts: { active: modelEngine, active_model: repoId } });
    if (path === '/profiles') return json([{ id: externalProfileId, name: 'Narrator', ref_text: transcript }]);
    if (path === '/v1/audio/speech' && init.method === 'POST') return new Response(bytes, { headers: { 'content-type': 'audio/wav' } });
    return new Response('{}', { status: 404, headers: { 'content-type': 'application/json' } });
  };
  const f = await app(t, { recognizer, engineManager: { voiceStudio: { fetchFn } } });
  const profile = (await f.post('/audio-production/profiles', { name: 'Narrator', language: 'en' })).body;
  const version = await f.post(`/audio-production/profiles/${profile.id}/versions`, { engine: 'voicestudio', engineVersion: 'external',
    modelId: repoId, modelVersion: 'revision-1', externalProfileId, settings: { modelEngine, profileName: 'Narrator', transcript }, sourceAssetIds: [], consent });
  assert.equal(version.status, 201, JSON.stringify(version.body));
  assert.equal((await f.post(`/audio-production/versions/${version.body.id}/approve`, { override: true, reason: 'Added from a recording; not listened to yet.' })).status, 200);
  // Two sentences that come back as the very same audio must both be kept.
  const narration = await f.post('/audio-production/narrations', { title: 'Opening', versionId: version.body.id, text: 'The tide came in. The gulls woke.' });
  assert.equal(narration.status, 201, JSON.stringify(narration.body));
  const started = await f.post(`/audio-production/narrations/${narration.body.id}/generate`, {});
  assert.equal(started.status, 202, JSON.stringify(started.body));
  const job = await until(async () => (await f.state()).jobs.find(item => item.id === started.body.jobId && item.state !== 'running'), 'the narration did not finish');
  assert.equal(job.state, 'completed', job.detail);
  assert.equal((await f.post(`/audio-production/narrations/${narration.body.id}/approve`, {})).status, 200);
  const done = (await f.get('/audio-production/narrations')).body.find(item => item.id === narration.body.id);
  assert.ok(done.finalId, 'the sentences are joined into one narration');
  const file = await fetch(f.url() + `/api/audio-production/library/${done.finalId}/file`);
  assert.equal(file.status, 200);
  assert.ok((await file.arrayBuffer()).byteLength > 1000);
});

test('a Tagalog voice made in Voice Cloning can narrate in Tagalog', async t => {
  const repoId = 'k2-fsa/OmniVoice', modelEngine = 'omnivoice', externalProfileId = 'ext_tl', transcript = 'Magandang umaga.';
  const bytes = wavOf([['tone', 0.4]]), asked = [];
  const json = value => new Response(JSON.stringify(value), { headers: { 'content-type': 'application/json' } });
  const fetchFn = async (url, init = {}) => {
    const path = new URL(url).pathname;
    if (path === '/health') return json({ status: 'ok' });
    if (path === '/models') return json({ models: [{ repo_id: repoId, installed: true, engines: [modelEngine] }] });
    if (path === '/engines') return json({ tts: { active: modelEngine, active_model: repoId } });
    if (path === '/profiles') return json([{ id: externalProfileId, name: 'Pedro', ref_text: transcript }]);
    if (path === '/v1/audio/speech' && init.method === 'POST') { asked.push(JSON.parse(init.body)); return new Response(bytes, { headers: { 'content-type': 'audio/wav' } }); }
    return new Response('{}', { status: 404, headers: { 'content-type': 'application/json' } });
  };
  const f = await app(t, { recognizer, engineManager: { voiceStudio: { fetchFn } } });
  const profile = (await f.post('/audio-production/profiles', { name: 'Pedro', language: 'tl' })).body;
  const version = await f.post(`/audio-production/profiles/${profile.id}/versions`, { engine: 'voicestudio', engineVersion: 'external',
    modelId: repoId, modelVersion: 'revision-1', externalProfileId, settings: { modelEngine, profileName: 'Pedro', transcript }, sourceAssetIds: [], consent });
  assert.equal(version.status, 201, JSON.stringify(version.body));
  assert.equal((await f.post(`/audio-production/versions/${version.body.id}/approve`, { override: true, reason: 'Added from a recording; not listened to yet.' })).status, 200);
  const narration = await f.post('/audio-production/narrations', { title: 'Horror', versionId: version.body.id, text: 'Madilim ang gabi.', language: 'tl' });
  assert.equal(narration.status, 201, JSON.stringify(narration.body));
  const started = await f.post(`/audio-production/narrations/${narration.body.id}/generate`, {});
  assert.equal(started.status, 202, JSON.stringify(started.body));
  const job = await until(async () => (await f.state()).jobs.find(item => item.id === started.body.jobId && item.state !== 'running'), 'the narration did not finish');
  assert.equal(job.state, 'completed', job.detail);
  assert.equal(asked[0].language, 'Tagalog');
});

test('a narration spoken through VoiceStudio can be cancelled, keeps what was finished, and can be started again', async t => {
  const repoId = 'k2-fsa/OmniVoice', modelEngine = 'omnivoice', externalProfileId = 'ext_c', transcript = 'Hello from my voice.';
  const bytes = wavOf([['tone', 0.4]]);
  let calls = 0;
  const json = value => new Response(JSON.stringify(value), { headers: { 'content-type': 'application/json' } });
  const fetchFn = (url, init = {}) => {
    const path = new URL(url).pathname;
    if (path === '/health') return json({ status: 'ok' });
    if (path === '/models') return json({ models: [{ repo_id: repoId, installed: true, engines: [modelEngine] }] });
    if (path === '/engines') return json({ tts: { active: modelEngine, active_model: repoId } });
    if (path === '/profiles') return json([{ id: externalProfileId, name: 'Narrator', ref_text: transcript }]);
    if (path === '/v1/audio/speech' && init.method === 'POST') {
      // The first sentence is spoken at once; the second never finishes unless it is cancelled.
      if (++calls === 1) return new Response(bytes, { headers: { 'content-type': 'audio/wav' } });
      return new Promise((_, reject) => init.signal.addEventListener('abort', () => reject(Object.assign(new Error('aborted'), { name: 'AbortError' })), { once: true }));
    }
    return new Response('{}', { status: 404, headers: { 'content-type': 'application/json' } });
  };
  const f = await app(t, { recognizer, engineManager: { voiceStudio: { fetchFn } } });
  const profile = (await f.post('/audio-production/profiles', { name: 'Narrator', language: 'en' })).body;
  const version = await f.post(`/audio-production/profiles/${profile.id}/versions`, { engine: 'voicestudio', engineVersion: 'external',
    modelId: repoId, modelVersion: 'revision-1', externalProfileId, settings: { modelEngine, profileName: 'Narrator', transcript }, sourceAssetIds: [], consent });
  await f.post(`/audio-production/versions/${version.body.id}/approve`, { override: true, reason: 'Added from a recording; not listened to yet.' });
  const narration = (await f.post('/audio-production/narrations', { title: 'Opening', versionId: version.body.id, text: 'The tide came in. The gulls woke.' })).body;
  const started = await f.post(`/audio-production/narrations/${narration.id}/generate`, {});
  assert.equal(started.status, 202, JSON.stringify(started.body));
  await until(async () => calls >= 2 || null, 'the second sentence did not start');
  const cancel = await f.post(`/audio-production/narrations/${narration.id}/cancel`, {});
  assert.equal(cancel.status, 200, JSON.stringify(cancel.body));
  const job = await until(async () => (await f.state()).jobs.find(item => item.id === started.body.jobId && item.state !== 'running'), 'the job did not stop');
  assert.equal(job.state, 'cancelled');
  const after = (await f.get('/audio-production/narrations')).body.find(item => item.id === narration.id);
  assert.equal(after.generating, false);
  assert.ok(after.segments[0].pendingClipId, 'the finished sentence was kept');
  assert.equal(after.segments[1].pendingClipId, null);
  const again = await f.post(`/audio-production/narrations/${narration.id}/generate`, {});
  assert.equal(again.status, 202, 'it can be started again');
  await until(async () => calls >= 3 || null, 'the second try did not start');
  await f.post(`/audio-production/narrations/${narration.id}/cancel`, {});
  await until(async () => (await f.state()).jobs.find(item => item.id === again.body.jobId && item.state !== 'running'), 'the second job did not stop');
});

test('Narrate this while a narration is being spoken waits in line and runs when the first one ends', async t => {
  const repoId = 'k2-fsa/OmniVoice', modelEngine = 'omnivoice', externalProfileId = 'ext_q', transcript = 'Hello from my voice.';
  const bytes = wavOf([['tone', 0.4]]);
  let calls = 0, release;
  const json = value => new Response(JSON.stringify(value), { headers: { 'content-type': 'application/json' } });
  const fetchFn = (url, init = {}) => {
    const path = new URL(url).pathname;
    if (path === '/health') return json({ status: 'ok' });
    if (path === '/models') return json({ models: [{ repo_id: repoId, installed: true, engines: [modelEngine] }] });
    if (path === '/engines') return json({ tts: { active: modelEngine, active_model: repoId } });
    if (path === '/profiles') return json([{ id: externalProfileId, name: 'Narrator', ref_text: transcript }]);
    if (path === '/v1/audio/speech' && init.method === 'POST') {
      // The second sentence waits until the test lets it finish.
      if (++calls === 2) return new Promise(resolve => { release = () => resolve(new Response(bytes, { headers: { 'content-type': 'audio/wav' } })); });
      return new Response(bytes, { headers: { 'content-type': 'audio/wav' } });
    }
    return new Response('{}', { status: 404, headers: { 'content-type': 'application/json' } });
  };
  const f = await app(t, { recognizer, engineManager: { voiceStudio: { fetchFn } } });
  const profile = (await f.post('/audio-production/profiles', { name: 'Narrator', language: 'en' })).body;
  const version = await f.post(`/audio-production/profiles/${profile.id}/versions`, { engine: 'voicestudio', engineVersion: 'external',
    modelId: repoId, modelVersion: 'revision-1', externalProfileId, settings: { modelEngine, profileName: 'Narrator', transcript }, sourceAssetIds: [], consent });
  await f.post(`/audio-production/versions/${version.body.id}/approve`, { override: true, reason: 'Added from a recording; not listened to yet.' });
  const narration = (await f.post('/audio-production/narrations', { title: 'Opening', versionId: version.body.id, text: 'The tide came in. The gulls woke.' })).body;
  const started = await f.post(`/audio-production/narrations/${narration.id}/generate`, {});
  assert.equal(started.status, 202, JSON.stringify(started.body));
  await until(async () => calls >= 2 || null, 'the second sentence did not start');
  const queued = await f.post(`/audio-production/narrations/${narration.id}/generate`, { segmentIds: [narration.segments[0].id] });
  assert.equal(queued.status, 202, JSON.stringify(queued.body));
  assert.equal(queued.body.queued, 1);
  assert.equal((await f.get('/audio-production/narrations')).body.find(item => item.id === narration.id).queued, 1);
  release();
  await until(async () => calls >= 3 || null, 'the queued sentence did not start after the first job');
  await until(async () => (await f.get('/audio-production/narrations')).body.find(item => item.id === narration.id && !item.generating && item.queued === 0), 'the queue did not empty');
});

test('the time a sentence takes is the middle of what recent sentences took, or a measured default for the engine', async () => {
  const { secondsPerSentence } = await import('../app/server/audio-production/narration.mjs');
  assert.equal(secondsPerSentence('voxcpm2', [442.58, 360.08, 174.14]), 360);
  assert.equal(secondsPerSentence('voxcpm2', []), 370);
  assert.equal(secondsPerSentence('voicestudio', []), 330);
  assert.equal(secondsPerSentence('zonos3-mini', [null, 'x']), 60);
});

test('a sentence left waiting in line when the server stopped is spoken after it starts again', async t => {
  const repoId = 'k2-fsa/OmniVoice', modelEngine = 'omnivoice', externalProfileId = 'ext_r', transcript = 'Hello from my voice.';
  const bytes = wavOf([['tone', 0.4]]);
  let calls = 0;
  const json = value => new Response(JSON.stringify(value), { headers: { 'content-type': 'application/json' } });
  const fetchFn = (url, init = {}) => {
    const path = new URL(url).pathname;
    if (path === '/health') return json({ status: 'ok' });
    if (path === '/models') return json({ models: [{ repo_id: repoId, installed: true, engines: [modelEngine] }] });
    if (path === '/engines') return json({ tts: { active: modelEngine, active_model: repoId } });
    if (path === '/profiles') return json([{ id: externalProfileId, name: 'Narrator', ref_text: transcript }]);
    if (path === '/v1/audio/speech' && init.method === 'POST') { calls++; return new Response(bytes, { headers: { 'content-type': 'audio/wav' } }); }
    return new Response('{}', { status: 404, headers: { 'content-type': 'application/json' } });
  };
  const f = await app(t, { recognizer, engineManager: { voiceStudio: { fetchFn } } });
  const profile = (await f.post('/audio-production/profiles', { name: 'Narrator', language: 'en' })).body;
  const version = await f.post(`/audio-production/profiles/${profile.id}/versions`, { engine: 'voicestudio', engineVersion: 'external',
    modelId: repoId, modelVersion: 'revision-1', externalProfileId, settings: { modelEngine, profileName: 'Narrator', transcript }, sourceAssetIds: [], consent });
  await f.post(`/audio-production/versions/${version.body.id}/approve`, { override: true, reason: 'Added from a recording; not listened to yet.' });
  const narration = (await f.post('/audio-production/narrations', { title: 'Opening', versionId: version.body.id, text: 'The tide came in.' })).body;
  // The server stops with a request still waiting in line, as a restart in the middle of a run would leave it.
  await f.stop();
  const { DatabaseSync } = await import('node:sqlite');
  const db = new DatabaseSync(join(f.dir, 'wanderer.sqlite'));
  db.prepare('INSERT INTO narration_queue(narration_id, segment_ids, seed, created) VALUES (?,?,?,?)').run(narration.id, JSON.stringify([narration.segments[0].id]), null, Date.now());
  db.close();
  await f.restart();
  await until(async () => (await f.get('/audio-production/narrations')).body.find(item => item.id === narration.id && item.segments[0].pendingClipId && !item.generating && item.queued === 0), 'the waiting sentence was not spoken after the restart', 20000);
  assert.equal(calls, 1);
});

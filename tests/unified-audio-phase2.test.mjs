import test from 'node:test';
import assert from 'node:assert/strict';
import { app, until } from './helpers/app-fixtures.mjs';
import { DatabaseSync } from 'node:sqlite';
import { join } from 'node:path';
import { createVoiceStudioConnection } from '../app/server/audio-production/engines/voicestudio/connection.mjs';
import { wavOf } from './helpers/synthetic-recording.mjs';

function voiceStudioMock() {
  const state = { installed: false, actions: [] };
  const model = { repo_id: 'OpenMOSS-Team/MOSS-TTS-Nano-100M', name: 'MOSS TTS Nano', supported: true, incomplete: false,
    revision: 'a'.repeat(40), size_bytes: 1024, license_info: { license: 'apache-2.0', commercial_use: false, review_status: 'unreviewed' }, license_dependencies: [] };
  const fetchFn = async (url, init = {}) => {
    const path = new URL(url).pathname;
    const json = value => new Response(JSON.stringify(value), { status: 200, headers: { 'content-type': 'application/json' } });
    if (path === '/health') return json({ status: 'ok' });
    if (path === '/engines') return json({ tts: { active: 'other-engine', active_model: 'another/repository' } });
    if (path === '/v1/models') return json({ data: state.installed ? [{ id: 'moss_tts_nano' }] : [] });
    if (path === '/v1/audio/voices') return json({ voices: [] });
    if (path === '/models') return json({ models: [{ ...model, engines: ['moss_tts_nano'], installed: state.installed, size_on_disk_bytes: state.installed ? 1000 : 0 }] });
    if (path === '/models/install/status') return json({ jobs: [] });
    if (path === '/models/install' && init.method === 'POST') { state.installed = true; state.actions.push(JSON.parse(init.body)); return json({ accepted: true }); }
    if (path === '/models/OpenMOSS-Team/MOSS-TTS-Nano-100M' && init.method === 'DELETE') { state.installed = false; state.actions.push('removed'); return json({ removed: true }); }
    return new Response(JSON.stringify({ detail: 'unexpected request' }), { status: 404, headers: { 'content-type': 'application/json' } });
  };
  return { state, fetchFn };
}

test('VoiceStudio model lifecycle requires a fresh plan, confirms the catalog identity, and retains the catalog entry on removal', async t => {
  const mock = voiceStudioMock();
  const f = await app(t, { engineManager: { voiceStudio: { fetchFn: mock.fetchFn } } });
  const plan = await f.post('/audio-production/voicestudio/models/plan', { repoId: 'OpenMOSS-Team/MOSS-TTS-Nano-100M', action: 'install' });
  assert.equal(plan.status, 200);
  assert.equal(plan.body.version, 'a'.repeat(40));
  assert.equal(plan.body.downloadBytes, 1024);
  assert.equal(plan.body.license.review_status, 'unreviewed');
  assert.match(plan.body.consequence, /will not activate/i);
  const stale = await f.post('/audio-production/voicestudio/models', { ...plan.body, planId: '0'.repeat(64), confirm: true });
  assert.equal(stale.status, 409);
  const unacknowledged = await f.post('/audio-production/voicestudio/models', { ...plan.body, confirm: true });
  assert.equal(unacknowledged.status, 400);
  const started = await f.post('/audio-production/voicestudio/models', { ...plan.body, confirm: true, licenseAcknowledged: true });
  assert.equal(started.status, 202);
  await until(async () => (await f.state()).jobs.some(j => j.id === started.body.jobId && j.state === 'completed'), 'VoiceStudio install did not complete');
  assert.equal(mock.state.installed, true);
  const installed = await f.get('/audio-production/catalog');
  assert.equal(installed.body.externalDiscovery.catalog.models[0].installed, true);
  assert.ok(installed.body.entries.some(row => row.id === 'voicestudio-local'));

  const removalPlan = await f.post('/audio-production/voicestudio/models/plan', { repoId: 'OpenMOSS-Team/MOSS-TTS-Nano-100M', action: 'remove' });
  assert.equal(removalPlan.status, 200);
  assert.match(removalPlan.body.consequence, /voice versions.*remain stored/i);
  const removal = await f.post('/audio-production/voicestudio/models', { ...removalPlan.body, confirm: true });
  assert.equal(removal.status, 202);
  await until(async () => (await f.state()).jobs.some(j => j.id === removal.body.jobId && j.state === 'completed'), 'VoiceStudio removal did not complete');
  assert.equal(mock.state.installed, false);
  const retained = await f.get('/audio-production/catalog');
  assert.equal(retained.body.externalDiscovery.catalog.models[0].repo_id, 'OpenMOSS-Team/MOSS-TTS-Nano-100M');
  assert.equal(retained.body.externalDiscovery.catalog.models[0].installed, false);
});

test('VoiceStudio model operations reject remote requests even with a valid body', async t => {
  const mock = voiceStudioMock(), f = await app(t, { engineManager: { voiceStudio: { fetchFn: mock.fetchFn } } });
  const r = await fetch(f.url() + '/api/audio-production/voicestudio/models/plan', { method: 'POST', headers: { origin: 'https://studio.example-tailnet.ts.net', host: 'studio.example-tailnet.ts.net', 'content-type': 'application/json' }, body: JSON.stringify({ repoId: 'OpenMOSS-Team/MOSS-TTS-Nano-100M', action: 'install' }) });
  assert.equal(r.status, 403);
  assert.deepEqual(mock.state.actions, []);
});

test('VoiceStudio generation requires the pinned installed model to be the active exact model', async () => {
  const repoId = 'OpenMOSS-Team/MOSS-TTS-Nano-100M';
  let activeModel = repoId;
  const fetchFn = async url => {
    const path = new URL(url).pathname;
    const body = path === '/models' ? { models: [{ repo_id: repoId, installed: true, engines: ['moss_tts_nano'] }] }
      : path === '/engines' ? { tts: { active: 'moss_tts_nano', active_model: activeModel } } : {};
    return new Response(JSON.stringify(body), { headers: { 'content-type': 'application/json' } });
  };
  const client = createVoiceStudioConnection({ fetchFn });
  assert.equal((await client.assertModelActive({ repoId, engineId: 'moss_tts_nano' })).repoId, repoId);
  activeModel = 'someone/else';
  await assert.rejects(client.assertModelActive({ repoId, engineId: 'moss_tts_nano' }), /will not switch VoiceStudio settings/);
});

test('VoiceStudio profile creation sends the authorized reference and transcript, and speech bytes are bounded audio', async () => {
  const seen = [];
  const fetchFn = async (url, init = {}) => {
    const path = new URL(url).pathname; seen.push({ path, init });
    if (path === '/profiles' && init.method === 'POST') {
      assert.ok(init.body instanceof FormData);
      assert.equal(init.body.get('name'), 'Authorized Voice');
      assert.equal(init.body.get('ref_text'), 'Hello from the reference.');
      assert.equal(init.body.get('engine'), 'moss_tts_nano');
      assert.equal(init.body.get('kind'), 'clone');
      return new Response(JSON.stringify({ id: 'profile_123', name: 'Authorized Voice', ref_text: 'Hello from the reference.' }), { headers: { 'content-type': 'application/json' } });
    }
    if (path === '/profiles') return new Response(JSON.stringify([{ id: 'profile_123', name: 'Authorized Voice', ref_text: 'Hello from the reference.' }]), { headers: { 'content-type': 'application/json' } });
    if (path === '/v1/audio/speech') return new Response(Buffer.from('RIFFsynthetic-wav'), { headers: { 'content-type': 'audio/wav' } });
    return new Response('{}', { status: 404, headers: { 'content-type': 'application/json' } });
  };
  const client = createVoiceStudioConnection({ fetchFn });
  const profile = await client.createProfile({ name: 'Authorized Voice', audio: Buffer.from('reference bytes'), filename: 'sample.wav', transcript: 'Hello from the reference.', engine: 'moss_tts_nano' });
  assert.equal(profile.id, 'profile_123');
  await client.assertProfileMatches({ id: profile.id, name: 'Authorized Voice', transcript: 'Hello from the reference.' });
  const output = await client.speak({ model: 'moss_tts_nano', input: 'Hello.', voice: profile.id, response_format: 'wav' });
  assert.equal(output.contentType, 'audio/wav');
  assert.deepEqual(output.bytes, Buffer.from('RIFFsynthetic-wav'));
  assert.deepEqual(seen.map(item => item.path), ['/profiles', '/profiles', '/v1/audio/speech']);
  await assert.rejects(client.assertProfileMatches({ id: profile.id, name: 'Different identity', transcript: 'Hello from the reference.' }), /same reference profile/);
});

test('voice-version provenance fields migrate additively and are returned without mutating prior data', async t => {
  const f = await app(t);
  const profile = (await f.post('/audio-production/profiles', { name: 'Pinned Voice', language: 'en' })).body;
  const db = new DatabaseSync(join(f.dir, 'wanderer.sqlite'));
  try { db.prepare(`INSERT INTO voice_profile_versions(id,profile_id,version,state,engine,engine_version,model_id,model_version,external_profile_id,settings,source_asset_ids,created) VALUES (?,?,1,'draft','voicestudio','external','model/repo','revision-1','external-profile','{}','[]',?)`).run('00000000-0000-4000-8000-000000000001', profile.id, Date.now()); }
  finally { db.close(); }
  const voices = await f.get('/audio-production/profiles');
  const version = voices.body.find(v => v.id === profile.id).versions[0];
  assert.equal(version.modelId, 'model/repo');
  assert.equal(version.modelVersion, 'revision-1');
  assert.equal(version.externalProfileId, 'external-profile');
});

test('a VoiceStudio clone step serializes concurrent requests before checking the remote model', async t => {
  const repoId = 'OpenMOSS-Team/MOSS-TTS-Nano-100M', modelEngine = 'moss_tts_nano';
  let enterModelCheck, releaseModelCheck, profileCreates = 0;
  const modelCheckEntered = new Promise(resolve => { enterModelCheck = resolve; });
  const modelCheckGate = new Promise(resolve => { releaseModelCheck = resolve; });
  let firstModelCheck = true;
  const fetchFn = async (url, init = {}) => {
    const path = new URL(url).pathname;
    const json = value => new Response(JSON.stringify(value), { headers: { 'content-type': 'application/json' } });
    if (path === '/models') {
      if (firstModelCheck) { firstModelCheck = false; enterModelCheck(); await modelCheckGate; }
      return json({ models: [{ repo_id: repoId, installed: true, engines: [modelEngine] }] });
    }
    if (path === '/engines') return json({ tts: { active: modelEngine, active_model: repoId } });
    if (path === '/profiles' && init.method === 'POST') { profileCreates++; return json({ id: 'profile_123' }); }
    return json({ status: 'ok' });
  };
  const f = await app(t, { engineManager: { voiceStudio: { fetchFn } } });
  const recording = await fetch(f.url() + '/api/audio-production/library', { method: 'POST',
    headers: { 'x-wanderer': '1', 'content-type': 'audio/wav', 'x-file-name': 'reference.wav' }, body: wavOf([['quiet', 1], ['tone', 7], ['quiet', 1]]) }).then(r => r.json());
  await until(async () => (await f.state()).jobs.every(job => job.state !== 'running'), 'reference audio analysis did not finish');
  const clone = (await f.post('/audio-production/clones', {})).body;
  const chosen = await fetch(f.url() + `/api/audio-production/clones/${clone.id}`, { method: 'PUT', headers: { 'x-wanderer': '1', 'content-type': 'application/json' }, body: JSON.stringify({ recordingId: recording.id }) });
  assert.equal(chosen.status, 200);
  const body = { start: 1, end: 7, name: 'External Voice', consent: { confirmed: true, statement: 'I have permission to use this voice.' },
    engine: 'voicestudio', modelId: repoId, modelEngine, modelVersion: 'revision-1', transcript: 'Hello there.', language: 'en' };
  const first = f.post(`/audio-production/clones/${clone.id}/sample`, body);
  await modelCheckEntered;
  const second = f.post(`/audio-production/clones/${clone.id}/sample`, body);
  await new Promise(resolve => setTimeout(resolve, 30));
  releaseModelCheck();
  const [a, b] = await Promise.all([first, second]);
  assert.deepEqual([a.status, b.status].sort(), [201, 409]);
  assert.equal(profileCreates, 1, 'only one external VoiceStudio profile was created');
  assert.equal((await f.get('/audio-production/profiles')).body[0].versions.length, 1, 'no duplicate orphaned voice version was left behind');
});

test('an engine that runs in its own process and reports no active model is accepted only when the pinned model is the one model that engine can use', async () => {
  const repoId = 'openbmb/VoxCPM2';
  let models = [{ repo_id: repoId, installed: true, engines: ['voxcpm2'] }];
  const fetchFn = async url => {
    const path = new URL(url).pathname;
    const body = path === '/models' ? { models } : path === '/engines' ? { tts: { active: 'voxcpm2', active_model: null } } : {};
    return new Response(JSON.stringify(body), { headers: { 'content-type': 'application/json' } });
  };
  const client = createVoiceStudioConnection({ fetchFn });
  assert.equal((await client.assertModelActive({ repoId, engineId: 'voxcpm2' })).repoId, repoId);
  models = [...models, { repo_id: 'other/VoxCPM2-variant', installed: true, engines: ['voxcpm2'] }];
  await assert.rejects(client.assertModelActive({ repoId, engineId: 'voxcpm2' }), /will not switch VoiceStudio settings/, 'two models could be the one in use, so it is not guessed');
});

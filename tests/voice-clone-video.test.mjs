import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { app, until, job } from './helpers/app-fixtures.mjs';
import { sequenceControlFixture } from './helpers/sequence-control-fixture.mjs';
import { synthAmbience } from '../app/server/audio/engine.mjs';
import { wavOf } from './helpers/synthetic-recording.mjs';
import { fakeEngine, NO_SHELL } from './helpers/fake-engine.mjs';

// A cloned voice as a video's narrator: choose it, generate for a shot, scene or project, and approve what comes back.
const recognizer = { status: async () => ({ engine: { found: false }, model: { installed: false }, languages: [], download: { state: 'idle' } }) };
const consent = { confirmed: true, statement: 'This is my own voice.' };
const skip = { skip: NO_SHELL, timeout: 180000 };

async function setup(t, { connect = true } = {}) {
  const root = await mkdtemp(join(tmpdir(), 'clone-video-')); t.after(() => rm(root, { recursive: true, force: true }));
  const fake = await fakeEngine(root);
  const f = await app(t, { recognizer, engine: { readMachine: async () => ({ pressure: 1, swapMb: 100 }), pollMs: 20 } });
  const call = (method, path, body) => fetch(f.url() + '/api/audio-production' + path, { method, headers: { 'x-wanderer': '1', 'content-type': 'application/json' }, body: body ? JSON.stringify(body) : undefined }).then(async r => ({ status: r.status, body: await r.json() }));
  const engine = async on => assert.equal((await call('PUT', '/engines/zonos3', { dir: on ? fake.dir : null })).status, 200);
  await engine(connect);
  let take = 0;
  const settled = () => until(async () => (await f.state()).jobs.every(j => j.state !== 'running'), 'work did not finish', 60000);
  const voice = async (name = 'Jerome', { approve = true, profileId = null } = {}) => {
    take++;
    const up = await (await fetch(f.url() + '/api/audio-production/library', { method: 'POST', headers: { 'x-wanderer': '1', 'content-type': 'audio/wav', 'x-file-name': `v${take}.wav` }, body: wavOf([['quiet', 1], ['tone', 7 + take / 10], ['quiet', 1]]) })).json();
    await settled();
    const sample = (await f.post(`/audio-production/library/${up.id}/samples`, { start: 1, end: 7 })).body;
    const id = profileId ?? (await f.post('/audio-production/profiles', { name, language: 'en' })).body.id;
    const v = (await f.post(`/audio-production/profiles/${id}/versions`, { engine: 'zonos3-mini', sourceAssetIds: [sample.id], consent })).body;
    if (approve) assert.equal((await f.post(`/audio-production/versions/${v.id}/approve`, { override: true, reason: 'Approved for video tests.' })).status, 200);
    return { profileId: id, id: v.id, key: 'clone:' + v.id, sampleId: sample.id };
  };
  const s = await sequenceControlFixture(f, { shotLengths: [4, 3, 3, 2], duration: 12, audio: true });
  const sceneRow = (await f.state()).scenes.find(x => x.project_id === s.id);
  const sheet = async () => (await f.get(s.scope)).body;
  const lines = async () => (await sheet()).audio.filter(a => a.kind === 'narration');
  const cue = async id => (await lines()).find(a => a.id === id);
  const choose = async (key, id) => f.post(s.scope + '/voice', { sequenceId: id ?? (await lines())[0].id, voice: key });
  const run = async (body, expected = 'completed') => {
    const r = await f.post(s.scope + '/audio', body);
    assert.equal(r.status, 202, JSON.stringify(r.body));
    await until(async () => (await job(f, r.body.id))?.state !== 'running', 'audio job did not finish', 90000);
    const done = await job(f, r.body.id);
    assert.equal(done.state, expected, done.detail);
    return done;
  };
  const upload = async id => {
    const known = new Set((await f.state()).assets.map(a => a.id));
    take++;
    assert.equal((await fetch(f.url() + '/api/scenes/' + sceneRow.id + '/sound/import/effect', { method: 'POST', headers: { 'x-wanderer': '1', 'content-type': 'audio/wav', 'x-file-name': 'take' + take }, body: synthAmbience(1 + take / 1000) })).status, 201);
    const sourceId = (await f.state()).assets.find(a => !known.has(a.id) && a.mime === 'audio/wav' && a.scene_id === sceneRow.id).id;
    await run({ sourceId, sequenceId: id });
    return (await cue(id)).assetId;
  };
  const approve = async id => { const c = await cue(id); assert.equal((await f.post(s.scope + '/audio-accept', { sequenceId: id, assetId: c.pending.assetId })).status, 200); };
  return { f, fake, call, engine, settled, voice, s, sheet, lines, cue, choose, run, upload, approve };
}
async function narrated(t) {
  const x = await setup(t), me = await x.voice();
  assert.equal((await x.choose(me.key)).status, 200);
  const all = await x.lines();
  assert.ok(new Set(all.map(l => l.shotId)).size >= 2, 'the fixture has narration in more than one shot');
  return { ...x, me, all };
}

test('an approved cloned voice is offered as a narrator voice, by name', skip, async t => {
  const x = await setup(t), me = await x.voice('Jerome');
  const option = (await x.sheet()).voiceOptions.find(o => o.id === me.key);
  assert.deepEqual([option?.label, option?.quality], ['Jerome', 'clone']);
});

test('unfinished, archived and revoked voices are not offered and cannot be chosen', skip, async t => {
  const x = await setup(t);
  const draft = await x.voice('Draft', { approve: false }), archived = await x.voice('Archived'), revoked = await x.voice('Revoked');
  assert.equal((await x.f.post(`/audio-production/profiles/${archived.profileId}/archive`)).status, 200);
  assert.equal((await x.call('POST', `/profiles/${revoked.profileId}/revoke`, { confirm: true })).status, 200);
  const offered = (await x.sheet()).voiceOptions.filter(o => o.quality === 'clone');
  assert.deepEqual(offered, []);
  for (const v of [draft, archived, revoked]) assert.equal((await x.choose(v.key)).status, 409);
  assert.equal((await x.choose('clone:nothing')).status, 404);
});

test('generating for the whole project speaks every line in the cloned voice with one engine load', skip, async t => {
  const x = await narrated(t);
  await x.run({ cloned: true });
  assert.deepEqual(x.fake.loads(), [x.all.length]);
  for (const l of await x.lines()) {
    assert.ok(l.pending, 'waiting for approval');
    assert.equal(l.hasAudio, false, 'and not in the video yet');
    assert.equal(l.pending.voiceName, 'Jerome');
  }
});

test('generating for one shot speaks only that shot', skip, async t => {
  const x = await narrated(t), shotId = x.all[0].shotId;
  await x.run({ cloned: true, shotId });
  for (const l of await x.lines()) assert.equal(!!l.pending, l.shotId === shotId, l.id);
});

test('generating for a scene speaks that scene, and a scene without lines makes no job', skip, async t => {
  const x = await narrated(t);
  assert.equal((await x.f.post(x.s.scope + '/audio', { cloned: true, sceneId: 'no-such-scene' })).status, 409);
  await x.run({ cloned: true, sceneId: x.s.sceneId });
  assert.ok((await x.lines()).every(l => l.pending));
});

test('missing only leaves lines that already have approved audio alone', skip, async t => {
  const x = await narrated(t), first = x.all[0].id;
  await x.upload(first);
  await x.run({ cloned: true, missingOnly: true });
  for (const l of await x.lines()) assert.equal(!!l.pending, l.id !== first, l.id);
  assert.deepEqual(x.fake.loads(), [x.all.length - 1]);
});

test('without missing only, a line that plays another recording gets a take to compare', skip, async t => {
  const x = await narrated(t), first = x.all[0].id;
  const playing = await x.upload(first);
  await x.run({ cloned: true });
  const after = await x.cue(first);
  assert.equal(after.assetId, playing);
  assert.ok(after.pending);
});

test('a line already approved in this voice, or waiting for review, is not spoken again', skip, async t => {
  const x = await narrated(t), shotId = x.all[0].shotId;
  await x.run({ cloned: true, shotId });
  const firstShot = (await x.lines()).filter(l => l.shotId === shotId);
  await x.approve(firstShot[0].id);
  await x.run({ cloned: true });
  assert.deepEqual(x.fake.loads(), [firstShot.length, x.all.length - firstShot.length]);
  assert.equal((await x.cue(firstShot[0].id)).pending, null);
});

test('with no cloned narrator there is nothing to generate', skip, async t => {
  const x = await setup(t);
  const r = await x.f.post(x.s.scope + '/audio', { cloned: true });
  assert.equal(r.status, 409);
  assert.match(r.body.error, /cloned voice/i);
});

test('without the voice engine nothing is started', skip, async t => {
  const x = await narrated(t);
  await x.engine(false);
  const before = (await x.f.state()).jobs.length;
  const r = await x.f.post(x.s.scope + '/audio', { cloned: true });
  assert.equal(r.status, 409);
  assert.match(r.body.error, /ZONOS3-Mini|voice engine/);
  assert.equal((await x.f.state()).jobs.length, before);
});

test('cancelling stops the job, keeps approved audio and frees the engine', skip, async t => {
  const x = await narrated(t), first = x.all[0].id;
  const playing = await x.upload(first), bytes = await readFile(join(x.f.dir, 'media', playing));
  await x.fake.force('slow');
  const started = await x.f.post(x.s.scope + '/audio', { cloned: true });
  assert.equal(started.status, 202);
  await until(async () => x.fake.loads().length === 1, 'the engine did not start', 20000);
  assert.equal((await x.f.post(`/jobs/${started.body.id}/cancel`)).status, 202);
  await until(async () => (await job(x.f, started.body.id)).state === 'cancelled', 'the job was not cancelled', 20000);
  assert.deepEqual(await readFile(join(x.f.dir, 'media', (await x.cue(first)).assetId)), bytes);
  await x.fake.force('');
  await x.run({ cloned: true });
});

test('an engine failure fails the job with the reason and changes nothing', skip, async t => {
  const x = await narrated(t);
  await x.fake.force('crash');
  const done = await x.run({ cloned: true }, 'failed');
  assert.match(done.detail, /model file is broken/);
  assert.ok((await x.lines()).every(l => !l.pending && !l.hasAudio));
});

test('a take longer than its line is flagged and kept at its full length', skip, async t => {
  const x = await narrated(t);
  await x.fake.force('seconds:20');
  await x.run({ cloned: true });
  for (const l of await x.lines()) {
    assert.equal(l.pending.overlong, true);
    assert.ok(Math.abs(l.pending.duration - 20) < .2, String(l.pending.duration));
  }
});

test('a video keeps speaking in the version it chose after a newer version is approved', skip, async t => {
  const x = await narrated(t);
  await x.voice('Jerome', { profileId: x.me.profileId });
  assert.equal((await x.lines())[0].voice, x.me.key);
  assert.equal((await x.lines())[0].clone.state, 'historical');
  await x.run({ cloned: true });
  assert.ok((await x.lines()).every(l => l.pending?.voiceName === 'Jerome'));
  const uses = (await x.f.get(`/audio-production/profiles/${x.me.profileId}/dependencies`)).body.items;
  assert.ok(uses.some(i => i.kind === 'waiting-take'));
});

test('approved audio keeps playing after permission is revoked, and is marked', skip, async t => {
  const x = await narrated(t), first = x.all[0].id;
  await x.run({ cloned: true });
  await x.approve(first);
  const before = await x.cue(first);
  assert.equal(before.consentRevoked, false);
  assert.equal((await x.call('POST', `/profiles/${x.me.profileId}/revoke`, { confirm: true })).status, 200);
  const after = await x.cue(first);
  assert.deepEqual([after.hasAudio, after.assetId, after.consentRevoked, after.clone.state], [true, before.assetId, true, 'revoked']);
  const again = await x.f.post(x.s.scope + '/audio', { sequenceId: first, replaceSpeech: true });
  assert.equal(again.status, 409);
  assert.match(again.body.error, /revoked|waiting/i);
});

test('the voice cannot be deleted while a video is being narrated in it', skip, async t => {
  const x = await narrated(t);
  await x.fake.force('slow');
  const started = await x.f.post(x.s.scope + '/audio', { cloned: true });
  assert.equal(started.status, 202);
  await until(async () => x.fake.loads().length === 1, 'the engine did not start', 20000);
  const uses = (await x.f.get(`/audio-production/profiles/${x.me.profileId}/dependencies`)).body.items;
  assert.ok(uses.some(i => i.kind === 'job'));
  assert.equal((await x.call('POST', `/profiles/${x.me.profileId}/revoke`, { confirm: true })).status, 200);
  await until(async () => (await job(x.f, started.body.id)).state !== 'running', 'revoking did not stop the job', 20000);
});

test('the sheet says which voice made the recording a line plays', skip, async t => {
  const x = await narrated(t), first = x.all[0].id;
  await x.upload(first);
  assert.equal((await x.cue(first)).voiceName, 'Uploaded recording');
  await x.run({ cloned: true });
  await x.approve(first);
  assert.equal((await x.cue(first)).voiceName, 'Jerome');
});

test('regenerating speaks lines that already play this voice again, and they wait for approval', skip, async t => {
  const x = await narrated(t);
  await x.run({ cloned: true });
  for (const l of x.all) await x.approve(l.id);
  const before = (await x.lines()).map(l => l.assetId);
  await x.run({ cloned: true, regenerate: true });
  assert.deepEqual(x.fake.loads(), [x.all.length, x.all.length]);
  const after = await x.lines();
  assert.deepEqual(after.map(l => l.assetId), before, 'what the video plays is unchanged until approval');
  assert.ok(after.every(l => l.pending));
});

test('regenerating one shot leaves the other shots alone', skip, async t => {
  const x = await narrated(t), shotId = x.all[0].shotId;
  await x.run({ cloned: true });
  for (const l of x.all) await x.approve(l.id);
  await x.run({ cloned: true, regenerate: true, shotId });
  for (const l of await x.lines()) assert.equal(!!l.pending, l.shotId === shotId, l.id);
});

test('regenerating skips lines that are still waiting for review', skip, async t => {
  const x = await narrated(t), shotId = x.all[0].shotId;
  await x.run({ cloned: true });
  const waiting = (await x.lines()).filter(l => l.shotId !== shotId);
  for (const l of await x.lines()) if (l.shotId === shotId) await x.approve(l.id);
  await x.run({ cloned: true, regenerate: true });
  assert.deepEqual(x.fake.loads(), [x.all.length, x.all.length - waiting.length]);
});

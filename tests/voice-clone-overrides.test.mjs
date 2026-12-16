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

// Different voices for a project, scene, shot or line, and moving a video to a newer version of a voice.
const recognizer = { status: async () => ({ engine: { found: false }, model: { installed: false }, languages: [], download: { state: 'idle' } }) };
const consent = { confirmed: true, statement: 'This is my own voice.' };
const skip = { skip: NO_SHELL, timeout: 180000 };

async function setup(t, { connect = true, language = null } = {}) {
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
  const s = await sequenceControlFixture(f, { shotLengths: [4, 3, 3, 2], duration: 12, audio: true, language });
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


/** A video with four narration lines, one in each shot, and three approved voices to give them. */
async function cast(t) {
  const x = await setup(t);
  const narrator = await x.voice('Narrator'), a = await x.voice('Ana'), b = await x.voice('Ben');
  assert.equal((await x.choose(narrator.key)).status, 200);
  const all = await x.lines();
  assert.ok(all.length >= 3);
  const over = (scope, voice, line = all[0]) => x.f.post(x.s.scope + '/voice-override', { scope, sequenceId: line.id, voice });
  const voices = async () => Object.fromEntries((await x.lines()).map(l => [l.id, l.voice]));
  return { ...x, narrator, a, b, all, over, voices };
}

test('with no override a line speaks in the narrator voice', skip, async t => {
  const x = await cast(t);
  assert.ok((await x.lines()).every(l => l.voice === x.narrator.key && l.voiceFrom === 'narrator'));
});

test('a shot voice changes that shot only', skip, async t => {
  const x = await cast(t);
  assert.equal((await x.over('shot', x.a.key)).status, 200);
  for (const l of await x.lines()) assert.deepEqual([l.voice, l.voiceFrom], l.shotId === x.all[0].shotId ? [x.a.key, 'shot'] : [x.narrator.key, 'narrator']);
  assert.ok((await x.lines()).every(l => l.baseVoice === x.narrator.key && l.baseClone.name === 'Narrator'), 'the narrator itself is unchanged');
});

test('a line beats its shot, a shot beats its scene, and a scene beats the narrator', skip, async t => {
  const x = await cast(t), c = await x.voice('Cora');
  assert.equal((await x.over('scene', x.a.key)).status, 200);
  assert.ok((await x.lines()).every(l => l.voice === x.a.key && l.voiceFrom === 'scene'));
  assert.equal((await x.over('shot', x.b.key)).status, 200);
  assert.equal((await x.cue(x.all[0].id)).voiceFrom, 'shot');
  assert.equal((await x.cue(x.all.at(-1).id)).voice, x.a.key);
  assert.equal((await x.over('cue', c.key)).status, 200);
  assert.deepEqual([(await x.cue(x.all[0].id)).voice, (await x.cue(x.all[0].id)).voiceFrom], [c.key, 'cue']);
});

test('clearing an override falls back to the next one', skip, async t => {
  const x = await cast(t);
  await x.over('scene', x.a.key); await x.over('cue', x.b.key);
  assert.equal((await x.over('cue', null)).status, 200);
  assert.equal((await x.cue(x.all[0].id)).voice, x.a.key);
  assert.equal((await x.over('scene', null)).status, 200);
  assert.equal((await x.cue(x.all[0].id)).voice, x.narrator.key);
});

test('the project default is used by a line whose narrator or character has no voice', skip, async t => {
  const x = await setup(t), me = await x.voice('Ana'), other = await x.voice('Ben');
  const first = (await x.lines())[0];
  assert.equal(first.voiceFrom, 'default');
  assert.equal((await x.f.post(x.s.scope + '/voice-override', { scope: 'project', sequenceId: first.id, voice: me.key })).status, 200);
  assert.ok((await x.lines()).every(l => l.voice === me.key && l.voiceFrom === 'project'));
  assert.equal((await x.choose(other.key)).status, 200);
  assert.ok((await x.lines()).every(l => l.voice === other.key && l.voiceFrom === 'narrator'), 'the narrator voice comes before the project default');
});

test('an override changes no approved line', skip, async t => {
  const x = await cast(t);
  await x.run({ cloned: true });
  for (const l of x.all) await x.approve(l.id);
  const before = (await x.lines()).map(l => l.assetId);
  await x.over('scene', x.a.key);
  assert.deepEqual((await x.lines()).map(l => l.assetId), before);
});

test('lines in different voices are spoken in one engine load, each in its own voice', skip, async t => {
  const x = await cast(t);
  await x.over('shot', x.a.key);
  await x.run({ cloned: true });
  assert.deepEqual(x.fake.loads(), [x.all.length]);
  for (const l of await x.lines()) assert.equal(l.pending.voiceName, l.shotId === x.all[0].shotId ? 'Ana' : 'Narrator');
});

test('an override cannot take a revoked, unknown or unavailable voice', skip, async t => {
  const x = await cast(t);
  assert.equal((await x.call('POST', `/profiles/${x.a.profileId}/revoke`, { confirm: true })).status, 200);
  assert.equal((await x.over('shot', x.a.key)).status, 409);
  assert.equal((await x.over('shot', 'clone:nothing')).status, 404);
  assert.equal((await x.over('shot', 'mac:NotInstalledAnywhere')).status, 400);
  assert.equal((await x.over('planet', x.b.key)).status, 400);
});

test('a voice used only by an override cannot be deleted, and says where it is used', skip, async t => {
  const x = await cast(t);
  assert.equal((await x.over('shot', x.a.key)).status, 200);
  const uses = (await x.f.get(`/audio-production/profiles/${x.a.profileId}/dependencies`)).body.items;
  assert.deepEqual(uses.map(i => i.kind), ['shot-voice']);
  assert.equal(uses[0].where, 'Sequence controls');
  assert.equal((await x.call('DELETE', `/profiles/${x.a.profileId}`)).status, 409);
});

test('a video on the newest version is offered no upgrade', skip, async t => {
  const x = await cast(t);
  assert.deepEqual((await x.sheet()).voiceUpgrades, []);
});

test('a newer approved version is offered as an upgrade, and nothing changes until it is taken', skip, async t => {
  const x = await cast(t);
  const v2 = await x.voice('Narrator', { profileId: x.narrator.profileId });
  const offers = (await x.sheet()).voiceUpgrades;
  assert.deepEqual(offers.map(o => [o.name, o.from, o.to]), [['Narrator', x.narrator.id, v2.id]]);
  assert.deepEqual([offers[0].fromSampleId, offers[0].toSampleId], [x.narrator.sampleId, v2.sampleId]);
  assert.ok((await x.lines()).every(l => l.voice === x.narrator.key));
});

test('upgrading moves the narrator and every override in that version, and changes no approved line', skip, async t => {
  const x = await cast(t);
  await x.over('shot', x.a.key);
  await x.over('cue', x.narrator.key, x.all.at(-1));
  await x.run({ cloned: true });
  for (const l of x.all) await x.approve(l.id);
  const before = (await x.lines()).map(l => l.assetId);
  const v2 = await x.voice('Narrator', { profileId: x.narrator.profileId });
  assert.equal((await x.f.post(x.s.scope + '/voice-upgrade', { from: x.narrator.id })).status, 200);
  const after = await x.lines();
  assert.deepEqual(after.map(l => l.assetId), before);
  assert.ok(after.every(l => !l.pending));
  assert.deepEqual(after.map(l => l.voice), x.all.map(l => l.shotId === x.all[0].shotId ? x.a.key : v2.key));
  assert.deepEqual([after.at(-1).voice, after.at(-1).voiceFrom], [v2.key, 'cue']);
  assert.deepEqual((await x.sheet()).voiceUpgrades, []);
});

test('upgrading waits until the lines made with the older version have been reviewed', skip, async t => {
  const x = await cast(t);
  await x.run({ cloned: true });
  await x.voice('Narrator', { profileId: x.narrator.profileId });
  const r = await x.f.post(x.s.scope + '/voice-upgrade', { from: x.narrator.id });
  assert.equal(r.status, 409);
  assert.match(r.body.error, /waiting for review/);
  assert.ok((await x.lines()).every(l => l.pending), 'the lines are still there to review');
});

test('there is no upgrade to a revoked version or from a version the video does not use', skip, async t => {
  const x = await cast(t);
  assert.equal((await x.f.post(x.s.scope + '/voice-upgrade', { from: x.b.id })).status, 409);
  await x.voice('Narrator', { profileId: x.narrator.profileId });
  assert.equal((await x.call('POST', `/profiles/${x.narrator.profileId}/revoke`, { confirm: true })).status, 200);
  assert.deepEqual((await x.sheet()).voiceUpgrades, []);
  assert.equal((await x.f.post(x.s.scope + '/voice-upgrade', { from: x.narrator.id })).status, 409);
});

test('an English video sends its lines to the engine as English', skip, async t => {
  const x = await cast(t);
  await x.run({ cloned: true });
  assert.deepEqual([...new Set(x.fake.languages())], ['en_us']);
});

test('a Filipino video is offered cloned voices, marked experimental', skip, async t => {
  const x = await setup(t, { language: 'Filipino' }), me = await x.voice('Jerome');
  assert.deepEqual((await x.sheet()).voiceOptions, [{ id: me.key, label: 'Jerome', quality: 'clone', experimental: true }]);
});

test('a Filipino video is narrated in a cloned voice as Tagalog', skip, async t => {
  const x = await setup(t, { language: 'Filipino' }), me = await x.voice('Jerome');
  assert.equal((await x.choose(me.key)).status, 200);
  await x.run({ cloned: true });
  assert.deepEqual([...new Set(x.fake.languages())], ['tl']);
  assert.ok((await x.lines()).every(l => l.pending?.voiceName === 'Jerome' && l.engine === 'ZONOS3-Mini'));
});

test('a Filipino video cannot be given an English system voice', skip, async t => {
  const x = await setup(t, { language: 'Filipino' });
  assert.equal((await x.choose('cmu_us_slt')).status, 400);
});

for (const language of ['Cebuano', 'Taglish'])
  test(`a ${language} video is offered no cloned voices`, skip, async t => {
    const x = await setup(t, { language }), me = await x.voice('Jerome');
    assert.deepEqual((await x.sheet()).voiceOptions, []);
    assert.equal((await x.choose(me.key)).status, 400);
  });

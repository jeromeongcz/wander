import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Readable } from 'node:stream';
import { createStore } from '../app/server/store.mjs';
import { createVoiceProfiles } from '../app/server/audio-production/profiles.mjs';
import { createVoiceStudioIntake } from '../app/server/audio-production/voice-studio-intake.mjs';
import { wavOf } from './helpers/synthetic-recording.mjs';

// Creating a voice from a reviewed sample: VoiceStudio gets the sample, WanderHub keeps a record, and no file is saved.
const consent = { confirmed: true, statement: 'This is my own voice.' };
const body = { name: 'My voice', language: 'en', transcript: 'Hello there, this is my edited transcript.', consent };

async function setup(t, { studio = {}, uses = () => [] } = {}) {
  const dir = await mkdtemp(join(tmpdir(), 'vs-create-'));
  const store = createStore(join(dir, 'test.sqlite'));
  t.after(async () => { store.close?.(); await rm(dir, { recursive: true, force: true }); });
  const profiles = createVoiceProfiles({ store, dependencies: () => uses() });
  const calls = { created: [], deleted: [] };
  const voiceStudio = {
    transcribe: async () => ({ text: 'heard text' }),
    createProfile: async args => { calls.created.push(args); return { id: 'ext' + calls.created.length }; },
    deleteProfile: async id => { calls.deleted.push(id); return {}; },
    assertModelActive: async () => ({ activeModel: 'k2-fsa/OmniVoice' }),
    modelCatalog: async () => ({ models: [{ repo_id: 'k2-fsa/OmniVoice', installed: true, engines: ['omnivoice'], runtime_revision: 'rev123', license_acceptance: { accepted: true } }] }),
    engineStatus: async () => ({ tts: { active: 'omnivoice', active_model: 'k2-fsa/OmniVoice' } }),
    ...studio,
  };
  const intake = createVoiceStudioIntake({ voiceStudio, profiles, tmpRoot: dir });
  const draft = async () => (await intake.prepare(Readable.from([wavOf([['quiet', 1], ['tone', 10], ['quiet', 1]])]), { name: 'v.wav', size: 500_000 })).draftId;
  const rows = sql => store.all(sql);
  return { intake, profiles, calls, draft, rows, dir, voiceStudio, store };
}

test('create makes a VoiceStudio profile, an approved WanderHub voice and saves no file', async t => {
  const { intake, profiles, calls, draft, rows } = await setup(t);
  const made = await intake.create(await draft(), body);
  assert.equal(calls.created.length, 1);
  assert.ok(Buffer.isBuffer(calls.created[0].audio));
  assert.equal(calls.created[0].transcript, body.transcript);
  assert.equal(calls.created[0].engine, 'omnivoice');
  const listed = profiles.list().find(p => p.id === made.id);
  assert.equal(listed.name, 'My voice');
  assert.equal(listed.language, 'en');
  const version = profiles.forGeneration(rows('SELECT id FROM voice_profile_versions')[0].id);
  assert.equal(version.engine, 'voicestudio');
  assert.equal(version.externalProfileId, 'ext1');
  assert.equal(version.settings.transcript, body.transcript);
  assert.equal(version.settings.modelEngine, 'omnivoice');
  assert.equal(version.modelVersion, 'rev123');
  assert.equal(rows("SELECT count(*) AS n FROM assets")[0].n, 0, 'no library asset');
  assert.equal(rows("SELECT state FROM voice_profile_versions")[0].state, 'approved');
});

test('create refuses without permission, with an empty transcript, a bad name or an unknown draft', async t => {
  const { intake, draft, calls } = await setup(t);
  const id = await draft();
  await assert.rejects(intake.create(id, { ...body, consent: { confirmed: false, statement: 'x' } }), e => e.status === 400);
  await assert.rejects(intake.create(id, { ...body, transcript: '   ' }), e => e.status === 400);
  await assert.rejects(intake.create(id, { ...body, name: ' ' }), e => e.status === 400);
  await assert.rejects(intake.create(id, { ...body, language: 'xx' }), e => e.status === 400);
  await assert.rejects(intake.create('missing', body), e => e.status === 404 && /upload it again/i.test(e.message));
  assert.equal(calls.created.length, 0);
});

test('create undoes the VoiceStudio profile when the WanderHub record fails and keeps the draft', async t => {
  const { intake, profiles, calls, draft } = await setup(t);
  const id = await draft();
  const original = profiles.addVersion;
  profiles.addVersion = () => { throw new Error('disk full'); };
  await assert.rejects(intake.create(id, body), /disk full/);
  assert.deepEqual(calls.deleted, ['ext1']);
  assert.equal(profiles.list().length, 0, 'no half-made voice');
  profiles.addVersion = original;
  assert.ok(intake.sample(id), 'the draft can be retried');
  await intake.create(id, body);
  assert.equal(profiles.list().length, 1);
});

test('create refuses when the OmniVoice model is missing or its licence is not accepted', async t => {
  const missing = await setup(t, { studio: { modelCatalog: async () => ({ models: [] }) } });
  await assert.rejects(missing.intake.create(await missing.draft(), body), e => e.status === 409);
  const unaccepted = await setup(t, { studio: { modelCatalog: async () => ({ models: [{ repo_id: 'k2-fsa/OmniVoice', installed: true, engines: ['omnivoice'], runtime_revision: 'r', license_acceptance: { accepted: false } }] }) } });
  await assert.rejects(unaccepted.intake.create(await unaccepted.draft(), body), /licen[cs]e/i);
  assert.equal(missing.calls.created.length + unaccepted.calls.created.length, 0);
});

test('creating the same draft twice makes one voice', async t => {
  const { intake, profiles, draft } = await setup(t);
  const id = await draft();
  await intake.create(id, body);
  await assert.rejects(intake.create(id, body), e => e.status === 404);
  assert.equal(profiles.list().length, 1);
});

test('rename changes the WanderHub name only', async t => {
  const { intake, profiles, calls, draft } = await setup(t);
  const made = await intake.create(await draft(), body);
  assert.equal((await intake.rename(made.id, { name: 'Narrator' })).name, 'Narrator');
  assert.equal(profiles.list()[0].name, 'Narrator');
  assert.deepEqual(calls.deleted, []);
});

test('delete removes the voice and its VoiceStudio profile, and is refused while a video uses it', async t => {
  let used = [{ where: 'Beach story' }];
  const { intake, profiles, calls, draft } = await setup(t, { uses: () => used });
  const made = await intake.create(await draft(), body);
  await assert.rejects(intake.remove(made.id), e => e.status === 409 && /Beach story/.test(e.message));
  assert.equal(profiles.list().length, 1);
  assert.deepEqual(calls.deleted, []);
  used = [];
  const done = await intake.remove(made.id);
  assert.equal(done.removed, made.id);
  assert.equal(profiles.list().length, 0);
  assert.deepEqual(calls.deleted, ['ext1']);
});

test('delete still removes the WanderHub voice when VoiceStudio is closed and says so', async t => {
  const { intake, profiles, draft, voiceStudio } = await setup(t);
  const made = await intake.create(await draft(), body);
  voiceStudio.deleteProfile = async () => { throw new Error('VoiceStudio request timed out.'); };
  const done = await intake.remove(made.id);
  assert.equal(profiles.list().length, 0);
  assert.match(done.note, /VoiceStudio/);
});

test('a voice made here passes the voice router and speaks', async t => {
  const { intake, profiles, draft, voiceStudio } = await setup(t);
  const made = await intake.create(await draft(), body);
  const versionId = profiles.list().find(p => p.id === made.id).versions[0].id;
  const spoken = [];
  voiceStudio.assertProfileMatches = async args => { spoken.push(['match', args]); return args; };
  voiceStudio.speak = async request => { spoken.push(['speak', request]); return { bytes: wavOf([['tone', 1]]), contentType: 'audio/wav' }; };
  const { createVoiceRouter } = await import('../app/server/audio-production/engines/voice-router.mjs');
  const router = createVoiceRouter({ local: {}, profiles, studio: voiceStudio, probeAudio: async () => ({ format: { duration: 1 } }) });
  const voice = await router.validate(versionId);
  assert.equal(voice.engine, 'voicestudio');
  assert.deepEqual(spoken[0][1], { id: 'ext1', name: 'My voice', transcript: body.transcript });
  const lines = [];
  await router.speakLines({ lines: [{ versionId, text: 'Kumusta ka?', language: 'tl' }], onLine: (i, r) => lines.push(r) });
  assert.equal(spoken.at(-1)[1].voice, 'ext1');
  assert.equal(spoken.at(-1)[1].language, 'Tagalog');
  assert.equal(lines[0].provenance.engine, 'voicestudio');
});

test('create stores the traits that were chosen, not the guess', async t => {
  const { intake, profiles, draft } = await setup(t);
  const made = await intake.create(await draft(), { ...body, gender: 'male', ageGroup: 'child' });
  assert.equal(made.gender, 'male'); assert.equal(made.ageGroup, 'child');
  assert.equal(profiles.list()[0].ageGroup, 'child');
  const plain = await intake.create(await draft(), { ...body, name: 'Plain' });
  assert.equal(plain.gender, null); assert.equal(plain.ageGroup, null);
});

test('create refuses traits it does not know', async t => {
  const { intake, calls, draft } = await setup(t);
  await assert.rejects(intake.create(await draft(), { ...body, gender: 'robot' }), e => e.status === 400);
  assert.equal(calls.created.length, 0, 'nothing was made in VoiceStudio');
});

// A transcript much longer than the sample makes the clone speak far too fast and unclearly, so it is refused before anything is made.
test('a transcript far longer than the sample is refused, and a fitting one is accepted', async t => {
  const { intake, calls, draft } = await setup(t);
  const id = await draft();
  const long = Array.from({ length: 120 }, (_, i) => 'salita' + i).join(' ');
  await assert.rejects(intake.create(id, { ...body, transcript: long }), e => e.status === 400 && /longer than the sample/i.test(e.message));
  assert.equal(calls.created.length, 0, 'nothing was made in VoiceStudio');
  const made = await intake.create(id, body);
  assert.ok(made.id, 'the draft is still there and a fitting transcript works');
});

test('the status of a sample says how many words fit', async t => {
  const { intake, draft } = await setup(t);
  const status = intake.status(await draft());
  assert.ok(status.maxWords > 0 && status.maxWords < status.seconds * 6, JSON.stringify(status));
});

// VoxCPM2 needs a reference recording, so choosing it saves the cleaned sample in the audio library (VoiceStudio keeps its own copy).
function voxSetup(t, { state = 'ready', uploadFails = false, store = null } = {}) {
  const saved = [], removed = [];
  const library = {
    upload: async ({ name, size, stream, contentType }) => {
      if (uploadFails) throw new Error('library full');
      const chunks = []; for await (const c of stream) chunks.push(c);
      saved.push({ name, size, contentType, bytes: Buffer.concat(chunks).length }); const id = 'asset' + saved.length;
      store?.run("INSERT INTO assets(id,scene_id,project_id,name,mime,bytes,created,owner) VALUES (?,NULL,NULL,?,?,?,?,'global')", id, name, contentType, 1, 1); return { id };
    },
    remove: async id => { removed.push(id); return {}; },
  };
  return { saved, removed, library, vox: { status: async () => ({ state }) } };
}

test('choosing VoxCPM2 saves the sample in the library and makes a VoxCPM2 voice without touching VoiceStudio', async t => {
  const { profiles, calls, dir, rows, voiceStudio, store } = await setup(t);
  const extra = voxSetup(t, { store });
  const { createVoiceStudioIntake } = await import('../app/server/audio-production/voice-studio-intake.mjs');
  const intake = createVoiceStudioIntake({ voiceStudio, profiles, tmpRoot: dir, library: extra.library, vox: extra.vox });
  const draftId = (await intake.prepare(Readable.from([wavOf([['quiet', 1], ['tone', 10], ['quiet', 1]])]), { name: 'v.wav', size: 500_000 })).draftId;
  const made = await intake.create(draftId, { ...body, engine: 'voxcpm2' });
  assert.equal(extra.saved.length, 1);
  assert.ok(extra.saved[0].bytes > 1000);
  assert.equal(extra.saved[0].contentType, 'audio/wav');
  assert.equal(calls.created.length, 0);
  const version = profiles.list().find(p => p.id === made.id).versions[0];
  assert.equal(version.engine, 'voxcpm2');
  assert.deepEqual(version.sourceAssetIds, ['asset1']);
  assert.equal(version.state, 'approved');
  assert.equal(rows('SELECT 1 FROM voice_profiles').length, 1);
});

test('VoxCPM2 is refused when it is not installed, and nothing is saved', async t => {
  const extra = voxSetup(t, { state: 'setup' });
  const { profiles, draft, dir, voiceStudio, rows } = await setup(t);
  const { createVoiceStudioIntake } = await import('../app/server/audio-production/voice-studio-intake.mjs');
  const intake = createVoiceStudioIntake({ voiceStudio, profiles, tmpRoot: dir, library: extra.library, vox: extra.vox });
  const draftId = (await intake.prepare(Readable.from([wavOf([['quiet', 1], ['tone', 10], ['quiet', 1]])]), { name: 'v.wav', size: 500_000 })).draftId;
  await assert.rejects(() => intake.create(draftId, { ...body, engine: 'voxcpm2' }), /VoxCPM2/);
  assert.equal(extra.saved.length, 0);
  assert.equal(rows('SELECT 1 FROM voice_profiles').length, 0);
});

test('an unknown engine is refused, and a failed library save leaves no voice behind', async t => {
  const extra = voxSetup(t, { uploadFails: true });
  const { profiles, dir, voiceStudio, rows } = await setup(t);
  const { createVoiceStudioIntake } = await import('../app/server/audio-production/voice-studio-intake.mjs');
  const intake = createVoiceStudioIntake({ voiceStudio, profiles, tmpRoot: dir, library: extra.library, vox: extra.vox });
  const draftId = (await intake.prepare(Readable.from([wavOf([['quiet', 1], ['tone', 10], ['quiet', 1]])]), { name: 'v.wav', size: 500_000 })).draftId;
  await assert.rejects(() => intake.create(draftId, { ...body, engine: 'other' }), /engine/i);
  await assert.rejects(() => intake.create(draftId, { ...body, engine: 'voxcpm2' }), /library full/);
  assert.equal(rows('SELECT 1 FROM voice_profiles').length, 0);
});

test('deleting a VoxCPM2 voice also deletes its saved sample', async t => {
  const { profiles, dir, voiceStudio, store } = await setup(t);
  const extra = voxSetup(t, { store });
  const { createVoiceStudioIntake } = await import('../app/server/audio-production/voice-studio-intake.mjs');
  const intake = createVoiceStudioIntake({ voiceStudio, profiles, tmpRoot: dir, library: extra.library, vox: extra.vox });
  const draftId = (await intake.prepare(Readable.from([wavOf([['quiet', 1], ['tone', 10], ['quiet', 1]])]), { name: 'v.wav', size: 500_000 })).draftId;
  const made = await intake.create(draftId, { ...body, engine: 'voxcpm2' });
  await intake.remove(made.id);
  assert.deepEqual(extra.removed, ['asset1']);
});

test('the engines that can be chosen are listed with a reason when one is not ready', async t => {
  const extra = voxSetup(t, { state: 'setup' });
  const { profiles, dir, voiceStudio } = await setup(t);
  const { createVoiceStudioIntake } = await import('../app/server/audio-production/voice-studio-intake.mjs');
  const intake = createVoiceStudioIntake({ voiceStudio, profiles, tmpRoot: dir, library: extra.library, vox: extra.vox });
  const engines = await intake.engines();
  assert.deepEqual(engines.map(e => [e.id, e.ready]), [['voicestudio', true], ['voxcpm2', false]]);
  assert.match(engines[1].reason, /install/i);
});

test('a recording that already made a VoxCPM2 voice gets a plain explanation, not the library message', async t => {
  const { profiles, dir, voiceStudio, store } = await setup(t);
  const extra = voxSetup(t, { store });
  extra.library.upload = async () => { throw Object.assign(new Error('This exact file is already in the library as “x voice sample.wav”.'), { status: 409 }); };
  const { createVoiceStudioIntake } = await import('../app/server/audio-production/voice-studio-intake.mjs');
  const intake = createVoiceStudioIntake({ voiceStudio, profiles, tmpRoot: dir, library: extra.library, vox: extra.vox });
  const draftId = (await intake.prepare(Readable.from([wavOf([['quiet', 1], ['tone', 10], ['quiet', 1]])]), { name: 'v.wav', size: 500_000 })).draftId;
  await assert.rejects(() => intake.create(draftId, { ...body, engine: 'voxcpm2' }), error => error.status === 409 && /voice made from this same recording already exists/.test(error.message) && /Voice Profiles/.test(error.message));
});

test('the VoiceStudio entry names the engine VoiceStudio is using right now, and says when it cannot be reached', async t => {
  const extra = voxSetup(t, { state: 'setup' });
  const { profiles, dir, voiceStudio } = await setup(t);
  const { createVoiceStudioIntake } = await import('../app/server/audio-production/voice-studio-intake.mjs');
  const named = async studio => (await createVoiceStudioIntake({ voiceStudio: studio, profiles, tmpRoot: dir, library: extra.library, vox: extra.vox }).engines())[0];
  assert.equal((await named(voiceStudio)).name, 'VoiceStudio (OmniVoice)');
  assert.equal((await named({ ...voiceStudio, engineStatus: async () => ({ tts: { active: 'voxcpm2', active_model: null } }) })).name, 'VoiceStudio (VoxCPM2)');
  const down = await named({ ...voiceStudio, engineStatus: async () => { throw new Error('refused'); } });
  assert.equal(down.ready, false);
  assert.match(down.reason, /open/i);
});

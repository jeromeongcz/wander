import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createStore } from '../app/server/store.mjs';
import { createVoiceProfiles } from '../app/server/audio-production/profiles.mjs';

// A voice can say who it belongs to: a gender and an age group, both optional.
async function setup(t) {
  const dir = await mkdtemp(join(tmpdir(), 'traits-'));
  const file = join(dir, 'test.sqlite'), store = createStore(file);
  t.after(async () => { store.close?.(); await rm(dir, { recursive: true, force: true }); });
  return { store, file, profiles: createVoiceProfiles({ store }) };
}

test('a new profile has no traits', async t => {
  const { profiles } = await setup(t);
  const made = profiles.create({ name: 'Ana', language: 'en' });
  assert.equal(made.gender, null);
  assert.equal(made.ageGroup, null);
});

test('a profile can be created with traits', async t => {
  const { profiles } = await setup(t);
  const made = profiles.create({ name: 'Ana', language: 'en', gender: 'female', ageGroup: 'adult' });
  assert.equal(made.gender, 'female'); assert.equal(made.ageGroup, 'adult');
});

test('update sets and clears gender and age group', async t => {
  const { profiles } = await setup(t);
  const { id } = profiles.create({ name: 'Ana', language: 'en' });
  let done = profiles.update(id, { gender: 'male', ageGroup: 'child' });
  assert.equal(done.gender, 'male'); assert.equal(done.ageGroup, 'child');
  done = profiles.update(id, { gender: null });
  assert.equal(done.gender, null); assert.equal(done.ageGroup, 'child', 'a field that is not sent is kept');
  assert.equal(profiles.list()[0].ageGroup, 'child');
});

test('update rejects other values', async t => {
  const { profiles } = await setup(t);
  const { id } = profiles.create({ name: 'Ana', language: 'en' });
  assert.throws(() => profiles.update(id, { gender: 'robot' }), e => e.status === 400);
  assert.throws(() => profiles.update(id, { ageGroup: 'teen' }), e => e.status === 400);
  assert.throws(() => profiles.create({ name: 'Bo', language: 'en', gender: 'x' }), e => e.status === 400);
});

test('update with only a name keeps the traits, and rename still works', async t => {
  const { profiles } = await setup(t);
  const { id } = profiles.create({ name: 'Ana', language: 'en', gender: 'female', ageGroup: 'adult' });
  const done = profiles.update(id, { name: 'Narrator' });
  assert.equal(done.name, 'Narrator'); assert.equal(done.gender, 'female');
  assert.equal(profiles.rename(id, { name: 'Storyteller' }).gender, 'female');
  assert.throws(() => profiles.update(id, { name: '   ' }), e => e.status === 400);
});

test('an older database gains the columns and keeps its profiles', async t => {
  const { store, file, profiles } = await setup(t);
  const { id } = profiles.create({ name: 'Old', language: 'en' });
  const again = createVoiceProfiles({ store });
  assert.equal(again.list().find(p => p.id === id).name, 'Old');
  assert.equal(again.list()[0].gender, null);
  assert.ok(file);
});

test('a Filipino video is offered approved Tagalog profiles too, an English video only English ones', async t => {
  const { store, profiles } = await setup(t);
  const add = (id, name, language) => {
    store.run("INSERT INTO voice_profiles(id,name,language,state,created,updated) VALUES (?,?,?,'approved',1,1)", id, name, language);
    store.run("INSERT INTO voice_profile_versions(id,profile_id,version,state,engine,engine_version,source_asset_ids,consent_confirmed_at,consent_statement,consent_record_version,created,approved_at,model_id,model_version) VALUES (?,?,1,'approved','voxcpm2','v','[]',1,'mine',1,1,1,'m','1')", 'v-' + id, id);
  };
  add('p-en', 'Ana', 'en'); add('p-tl', 'Rolando', 'tl');
  assert.deepEqual(profiles.offered().map(v => v.name), ['Ana']);
  assert.deepEqual(profiles.offered('en').map(v => v.name), ['Ana']);
  assert.deepEqual(profiles.offered('tl').map(v => v.name), ['Ana', 'Rolando']);
  assert.deepEqual(profiles.offered('tl').map(v => v.profileId), ['p-en', 'p-tl'], 'each version says which profile it belongs to, so the engine choices can be grouped');
});

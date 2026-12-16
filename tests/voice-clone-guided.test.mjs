import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { app, until } from './helpers/app-fixtures.mjs';
import { wavOf } from './helpers/synthetic-recording.mjs';
import { fakeEngine, NO_SHELL } from './helpers/fake-engine.mjs';

// The guided clone: upload, sample, test, approve. The step is what the server says it is, so leaving and coming back resumes there.
const recognizer = { status: async () => ({ engine: { found: false }, model: { installed: false }, languages: [], download: { state: 'idle' } }) };
const consent = { confirmed: true, statement: 'This is my own voice.' };
const skip = { skip: NO_SHELL, timeout: 120000 };

async function setup(t) {
  const root = await mkdtemp(join(tmpdir(), 'guided-')); t.after(() => rm(root, { recursive: true, force: true }));
  const fake = await fakeEngine(root);
  const f = await app(t, { recognizer, engine: { readMachine: async () => ({ pressure: 1, swapMb: 100 }), pollMs: 20 } });
  const call = (method, path, body) => fetch(f.url() + '/api/audio-production' + path, { method, headers: { 'x-wanderer': '1', 'content-type': 'application/json' }, body: body ? JSON.stringify(body) : undefined }).then(async r => ({ status: r.status, body: await r.json() }));
  assert.equal((await call('PUT', '/engines/zonos3', { dir: fake.dir })).status, 200);
  const settled = () => until(async () => (await f.state()).jobs.every(j => j.state !== 'running'), 'work did not finish', 40000);
  let take = 0;
  const upload = async (format = 'wav') => {
    take++;
    let bytes = wavOf([['quiet', 1], ['tone', 7 + take / 10], ['quiet', 1.2], ['tone', 8], ['quiet', 1]]), mime = 'audio/wav';
    if (format !== 'wav') {
      const from = join(root, `in-${take}.wav`), to = join(root, `out-${take}.${format}`);
      (await import('node:fs')).writeFileSync(from, bytes);
      execFileSync('ffmpeg', format === 'mp3' ? ['-v', 'error', '-i', from, to] : ['-v', 'error', '-f', 'lavfi', '-i', 'color=c=black:s=64x64:r=5', '-i', from, '-shortest', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-c:a', 'aac', to]);
      bytes = readFileSync(to); mime = format === 'mp3' ? 'audio/mpeg' : 'video/mp4';
    }
    const r = await fetch(f.url() + '/api/audio-production/library', { method: 'POST', headers: { 'x-wanderer': '1', 'content-type': mime, 'x-file-name': `voice-${take}.${format}` }, body: bytes });
    const body = await r.json(); assert.equal(r.status, 201, JSON.stringify(body));
    await settled(); return body;
  };
  const start = async (body = {}) => call('POST', '/clones', body);
  const clone = async id => (await call('GET', '/clones')).body.find(c => c.id === id);
  const atSample = async (format = 'wav') => {
    const made = (await start()).body, file = await upload(format);
    const chosen = await call('PUT', `/clones/${made.id}`, { recordingId: file.id });
    assert.equal(chosen.status, 200, JSON.stringify(chosen.body)); return { ...chosen.body, file };
  };
  const atTest = async (name = 'Jerome') => {
    const s = await atSample();
    const r = await call('POST', `/clones/${s.id}/sample`, { start: 1, end: 7, name, consent });
    assert.equal(r.status, 201, JSON.stringify(r.body)); return r.body;
  };
  const speak = async id => { const r = await call('POST', `/clones/${id}/test`, {}); assert.equal(r.status, 202, JSON.stringify(r.body)); await settled(); return clone(id); };
  const atApprove = async name => speak((await atTest(name)).id);
  const library = async () => (await f.get('/audio-production/library')).body;
  const profiles = async () => (await f.get('/audio-production/profiles')).body;
  return { f, fake, call, settled, upload, start, clone, atSample, atTest, atApprove, speak, library, profiles };
}

test('a new clone starts at Upload and no voice exists yet', skip, async t => {
  const s = await setup(t);
  const made = await s.start();
  assert.equal(made.status, 201);
  assert.equal(made.body.step, 'upload');
  assert.deepEqual(await s.profiles(), []);
});

for (const format of ['wav', 'mp3', 'mp4'])
  test(`${format} goes from upload to an approved voice`, skip, async t => {
    const s = await setup(t);
    const at = await s.atSample(format);
    assert.equal(at.step, 'sample');
    const audio = (await s.library()).find(e => e.id === at.audio.id);
    assert.equal(audio.kind, 'audio');
    assert.equal(audio.role, format === 'mp4' ? 'extracted' : 'original');
    const tested = await s.call('POST', `/clones/${at.id}/sample`, { start: 1, end: 7, name: 'Jerome', consent });
    assert.equal(tested.body.step, 'test');
    const heard = await s.speak(at.id);
    assert.equal(heard.step, 'approve');
    assert.equal(heard.clips.length, 3);
    const done = await s.call('POST', `/clones/${at.id}/approve`, {});
    assert.equal(done.status, 200, JSON.stringify(done.body));
    assert.equal(done.body.state, 'approved');
    assert.match(done.body.versions[0].approvalNote, /listening/);
    assert.equal(await s.clone(at.id), undefined, 'the finished clone is no longer a draft');
  });

test('nothing is made or spoken before permission is confirmed', skip, async t => {
  const s = await setup(t);
  const at = await s.atSample();
  for (const given of [undefined, { confirmed: false, statement: 'x' }]) {
    assert.equal((await s.call('POST', `/clones/${at.id}/sample`, { start: 1, end: 7, name: 'Jerome', consent: given })).status, 400);
  }
  assert.equal((await s.call('POST', `/clones/${at.id}/test`, {})).status, 409);
  assert.deepEqual(await s.profiles(), []);
  const files = await s.library();
  assert.ok(!files.some(e => e.role === 'generated' || e.role === 'sample'));
});

test('a part that is too short, or a missing name, leaves nothing behind', skip, async t => {
  const s = await setup(t);
  const at = await s.atSample();
  assert.equal((await s.call('POST', `/clones/${at.id}/sample`, { start: 1, end: 2, name: 'Jerome', consent })).status, 400);
  assert.equal((await s.call('POST', `/clones/${at.id}/sample`, { start: 1, end: 7, name: '  ', consent })).status, 400);
  assert.deepEqual(await s.profiles(), []);
  assert.equal((await s.clone(at.id)).step, 'sample');
});

test('a part that was already saved as a sample is used as it is', skip, async t => {
  const s = await setup(t);
  const at = await s.atSample();
  const saved = (await s.f.post(`/audio-production/library/${at.file.id}/samples`, { start: 1, end: 7 })).body;
  const r = await s.call('POST', `/clones/${at.id}/sample`, { start: 1, end: 7, name: 'Jerome', consent });
  assert.equal(r.status, 201, JSON.stringify(r.body));
  assert.equal(r.body.sample.id, saved.id);
  assert.equal((await s.library()).filter(e => e.role === 'sample').length, 1);
});

test('closing WanderHub at any step and opening it again resumes at that step', skip, async t => {
  const s = await setup(t);
  const reopen = async () => { await s.f.stop(); await s.f.restart(); };
  const id = (await s.start()).body.id;
  await reopen(); assert.equal((await s.clone(id)).step, 'upload');
  const file = await s.upload();
  await s.call('PUT', `/clones/${id}`, { recordingId: file.id });
  await reopen(); assert.equal((await s.clone(id)).step, 'sample');
  await s.call('POST', `/clones/${id}/sample`, { start: 1, end: 7, name: 'Jerome', consent });
  await reopen(); assert.equal((await s.clone(id)).step, 'test');
  await s.speak(id);
  await reopen();
  const last = await s.clone(id);
  assert.equal(last.step, 'approve');
  assert.equal(last.clips.length, 3);
});

test('an unfinished voice cannot be chosen for a narration', skip, async t => {
  const s = await setup(t);
  const c = await s.atApprove();
  assert.equal((await s.f.post('/audio-production/narrations', { title: 'Too early', versionId: c.versionId, text: 'Hello.' })).status, 409);
  assert.equal((await s.profiles())[0].state, 'draft');
});

test('a voice cannot be approved before its clone has been spoken', skip, async t => {
  const s = await setup(t);
  const c = await s.atTest();
  assert.equal((await s.call('POST', `/clones/${c.id}/approve`, {})).status, 409);
});

test('a test that fails stays at Test with nothing to approve', skip, async t => {
  const s = await setup(t);
  const c = await s.atTest();
  await s.fake.force('crash');
  const after = await s.speak(c.id);
  assert.equal(after.step, 'test');
  assert.equal((await s.call('POST', `/clones/${c.id}/approve`, {})).status, 409);
});

test('a voice cannot be approved while it is still speaking', skip, async t => {
  const s = await setup(t);
  const c = await s.atApprove();
  await s.fake.force('slow');
  assert.equal((await s.call('POST', `/clones/${c.id}/test`, {})).status, 202);
  assert.equal((await s.call('POST', `/clones/${c.id}/approve`, {})).status, 409);
  assert.equal((await s.call('POST', '/engines/zonos3/cancel', {})).status, 200);
  await s.settled();
  assert.equal((await s.clone(c.id)).step, 'approve', 'the clips heard before are still there');
});

test('generating again shows the new clips only', skip, async t => {
  const s = await setup(t);
  const first = await s.atApprove();
  const again = await s.speak(first.id);
  assert.equal(again.clips.length, 3);
  assert.ok(again.clips.every(c => !first.clips.some(o => o.id === c.id)));
});

test('a clip rated as a clear fault stops one-click approval', skip, async t => {
  const s = await setup(t);
  const c = await s.atApprove();
  assert.equal((await s.f.post(`/audio-production/clips/${c.clips[0].id}/review`, { naturalness: 1, similarity: 4 })).status, 200);
  const r = await s.call('POST', `/clones/${c.id}/approve`, {});
  assert.equal(r.status, 409);
  assert.match(r.body.error, /rated 1/);
});

test('the ordinary approval of a version still asks for ratings', skip, async t => {
  const s = await setup(t);
  const c = await s.atApprove();
  assert.equal((await s.f.post(`/audio-production/versions/${c.versionId}/approve`, { heard: true })).status, 409);
});

test('trying another sample goes back to Sample and drops the unapproved version', skip, async t => {
  const s = await setup(t);
  const c = await s.atApprove();
  const back = await s.call('POST', `/clones/${c.id}/back`, {});
  assert.equal(back.status, 200);
  assert.equal(back.body.step, 'sample');
  assert.equal((await s.profiles())[0].versions.length, 0);
  const next = await s.call('POST', `/clones/${c.id}/sample`, { start: 9.5, end: 15.5, name: 'Jerome', consent });
  assert.equal(next.body.step, 'test');
  assert.equal((await s.profiles()).length, 1, 'the same voice, not a second one');
});

test('discarding a new clone removes the unfinished voice and keeps the recording and sample', skip, async t => {
  const s = await setup(t);
  const c = await s.atApprove();
  assert.equal((await s.call('DELETE', `/clones/${c.id}`)).status, 200);
  assert.deepEqual(await s.profiles(), []);
  assert.deepEqual((await s.call('GET', '/clones')).body, []);
  const roles = (await s.library()).map(e => e.role);
  assert.ok(roles.includes('original') && roles.includes('sample'));
});

test('discarding while the voice is speaking is refused', skip, async t => {
  const s = await setup(t);
  const c = await s.atTest();
  await s.fake.force('slow');
  assert.equal((await s.call('POST', `/clones/${c.id}/test`, {})).status, 202);
  assert.equal((await s.call('DELETE', `/clones/${c.id}`)).status, 409);
  assert.equal((await s.profiles()).length, 1);
  assert.equal((await s.call('POST', '/engines/zonos3/cancel', {})).status, 200);
  await s.settled();
});

test('improving an approved voice makes its next version, and the old one stays usable', skip, async t => {
  const s = await setup(t);
  const c = await s.atApprove();
  const voice = (await s.call('POST', `/clones/${c.id}/approve`, {})).body;
  const improve = await s.start({ profileId: voice.id });
  assert.equal(improve.status, 201);
  assert.equal(improve.body.step, 'upload');
  assert.equal(improve.body.name, 'Jerome');
  assert.equal(improve.body.improving, true);
  const file = await s.upload();
  await s.call('PUT', `/clones/${improve.body.id}`, { recordingId: file.id });
  await s.call('POST', `/clones/${improve.body.id}/sample`, { start: 1, end: 7, consent });
  await s.speak(improve.body.id);
  const done = await s.call('POST', `/clones/${improve.body.id}/approve`, {});
  assert.deepEqual(done.body.versions.map(v => [v.version, v.state]), [[2, 'approved'], [1, 'retired']]);
});

test('discarding an improvement leaves the approved voice exactly as it was', skip, async t => {
  const s = await setup(t);
  const c = await s.atApprove();
  const voice = (await s.call('POST', `/clones/${c.id}/approve`, {})).body;
  const improve = (await s.start({ profileId: voice.id })).body;
  const file = await s.upload();
  await s.call('PUT', `/clones/${improve.id}`, { recordingId: file.id });
  await s.call('POST', `/clones/${improve.id}/sample`, { start: 1, end: 7, consent });
  assert.equal((await s.call('DELETE', `/clones/${improve.id}`)).status, 200);
  const [after] = await s.profiles();
  assert.equal(after.state, 'approved');
  assert.deepEqual(after.versions.map(v => [v.id, v.state]), voice.versions.map(v => [v.id, v.state]));
});

test('asking to continue the same voice twice gives the same clone', skip, async t => {
  const s = await setup(t);
  const profile = (await s.f.post('/audio-production/profiles', { name: 'Old', language: 'en' })).body;
  const a = await s.start({ profileId: profile.id }), b = await s.start({ profileId: profile.id });
  assert.equal(a.body.id, b.body.id);
  assert.equal((await s.call('GET', '/clones')).body.length, 1);
});

test('a voice made before this update resumes at Test, and discarding does not delete it', skip, async t => {
  const s = await setup(t);
  const file = await s.upload();
  const sample = (await s.f.post(`/audio-production/library/${file.id}/samples`, { start: 1, end: 7 })).body;
  const profile = (await s.f.post('/audio-production/profiles', { name: 'Old', language: 'en' })).body;
  const version = (await s.f.post(`/audio-production/profiles/${profile.id}/versions`, { engine: 'zonos3-mini', sourceAssetIds: [sample.id], consent })).body;
  const c = (await s.start({ profileId: profile.id })).body;
  assert.equal(c.step, 'test');
  assert.equal(c.versionId, version.id);
  assert.equal(c.improving, false);
  assert.equal((await s.call('DELETE', `/clones/${c.id}`)).status, 200);
  assert.equal((await s.profiles())[0].versions.length, 1);
});

test('an archived or revoked voice cannot be continued or improved', skip, async t => {
  const s = await setup(t);
  const a = (await s.f.post('/audio-production/profiles', { name: 'A', language: 'en' })).body;
  await s.f.post(`/audio-production/profiles/${a.id}/archive`);
  assert.equal((await s.start({ profileId: a.id })).status, 409);
  const c = await s.atApprove();
  const voice = (await s.call('POST', `/clones/${c.id}/approve`, {})).body;
  assert.equal((await s.call('POST', `/profiles/${voice.id}/revoke`, { confirm: true })).status, 200);
  assert.equal((await s.start({ profileId: voice.id })).status, 409);
});

test('if the recording is deleted before a sample is taken, the clone goes back to Upload', skip, async t => {
  const s = await setup(t);
  const at = await s.atSample();
  assert.equal((await s.call('DELETE', `/library/${at.file.id}`)).status, 200);
  assert.equal((await s.clone(at.id)).step, 'upload');
});

test('if the unfinished voice is deleted from Voice Details, its clone goes with it', skip, async t => {
  const s = await setup(t);
  const c = await s.atTest();
  assert.equal((await s.call('DELETE', `/profiles/${c.profileId}`)).status, 200);
  assert.deepEqual((await s.call('GET', '/clones')).body, []);
});

test('only a recording or a video can be chosen, not a generated clip', skip, async t => {
  const s = await setup(t);
  const c = await s.atApprove();
  const other = (await s.start()).body;
  assert.equal((await s.call('PUT', `/clones/${other.id}`, { recordingId: c.clips[0].id })).status, 400);
});

test('the recording cannot be swapped once a voice is being tested from it', skip, async t => {
  const s = await setup(t);
  const c = await s.atTest();
  const file = await s.upload();
  assert.equal((await s.call('PUT', `/clones/${c.id}`, { recordingId: file.id })).status, 409);
});

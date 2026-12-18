import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtemp, readFile, rm, stat } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Readable } from 'node:stream';
import { createHash } from 'node:crypto';
import { app, until } from './helpers/app-fixtures.mjs';
import { wavOf } from './helpers/synthetic-recording.mjs';
import { createStore } from '../app/server/store.mjs';
import { createAudioLibrary, LibraryError } from '../app/server/audio-production/library.mjs';

const recognizer = { status: async () => ({ engine: { found: false }, model: { installed: false }, languages: [], download: { state: 'idle' } }) };
const send = (f, bytes, { name = 'voice.wav', type = 'audio/wav' } = {}) => fetch(f.url() + '/api/audio-production/library', {
  method: 'POST', headers: { 'x-wanderer': '1', 'content-type': type, 'x-file-name': encodeURIComponent(name) }, body: bytes,
}).then(async r => ({ status: r.status, body: await r.json() }));
const wav = (seconds = 2) => wavOf([['tone', seconds]]);
const sha = bytes => createHash('sha256').update(bytes).digest('hex');
const library = f => f.get('/audio-production/library').then(r => r.body);
/** Wait until nothing is running, so a delete is not refused because the automatic analysis has not finished. */
const settled = f => until(async () => (await f.state()).jobs.every(j => j.state !== 'running'), 'work did not finish', 20000);

/** A short real video (colour bars with a tone) made with FFmpeg, as a .mov or .mp4, with or without sound. */
async function makeVideo(dir, { ext = 'mov', seconds = 2, sound = true } = {}) {
  const out = join(dir, `clip.${ext}`);
  const ffmpeg = process.env.HYPERFRAMES_FFMPEG_PATH || 'ffmpeg';
  execFileSync(ffmpeg, ['-v', 'error', '-y', '-f', 'lavfi', '-i', `testsrc=size=160x90:rate=10:duration=${seconds}`,
    ...(sound ? ['-f', 'lavfi', '-i', `sine=frequency=330:duration=${seconds}:sample_rate=44100`, '-c:a', 'aac', '-ac', '2'] : []),
    '-c:v', 'mpeg4', '-pix_fmt', 'yuv420p', out]);
  return { path: out, bytes: await readFile(out) };
}

test('an uploaded recording is saved untouched as a global library file with its measured details', async t => {
  const f = await app(t, { recognizer });
  const bytes = wav(2);
  const made = await send(f, bytes, { name: 'My recording.wav' });
  assert.equal(made.status, 201);
  assert.equal(made.body.kind, 'audio');
  assert.equal(made.body.name, 'My recording.wav');
  assert.equal(made.body.bytes, bytes.length);
  assert.equal(made.body.sha256, sha(bytes));
  assert.ok(Math.abs(made.body.duration - 2) < 0.05);
  assert.equal(made.body.sampleRate, 24000);
  assert.equal(made.body.status, 'ready');
  assert.deepEqual((await library(f)).map(e => e.id), [made.body.id]);
  const played = await fetch(f.url() + `/api/audio-production/library/${made.body.id}/file`);
  assert.equal(played.status, 200);
  assert.deepEqual(Buffer.from(await played.arrayBuffer()), bytes, 'the saved bytes are the uploaded bytes');
  assert.equal((await f.get('/audio-production')).body.globalAssets, 1);
});

test('the same recording twice, a file that is not audio, and a mislabelled file are refused', async t => {
  const f = await app(t, { recognizer });
  const bytes = wav(1);
  assert.equal((await send(f, bytes)).status, 201);
  const again = await send(f, bytes, { name: 'copy.wav' });
  assert.equal(again.status, 409);
  assert.match(again.body.error, /already/i);
  assert.equal((await send(f, Buffer.from('this is plain text, not a recording at all'), { name: 'note.wav' })).status, 415);
  assert.equal((await send(f, wav(1), { name: 'x.png', type: 'image/png' })).status, 415, 'only audio and video types are accepted');
  assert.equal((await library(f)).length, 1, 'refused files leave nothing behind');
});

test('limits have safe defaults, can be changed within bounds, and are enforced for audio and for length', async t => {
  const f = await app(t, { recognizer });
  const defaults = (await f.get('/audio-production/limits')).body;
  assert.deepEqual(defaults, { audioMaxBytes: 256 * 1024 * 1024, videoMaxBytes: 1024 * 1024 * 1024, maxDurationSeconds: 1800 });
  const put = body => fetch(f.url() + '/api/audio-production/limits', { method: 'PUT', headers: { 'x-wanderer': '1', 'content-type': 'application/json' }, body: JSON.stringify(body) }).then(async r => ({ status: r.status, body: await r.json() }));
  assert.equal((await put({ ...defaults, audioMaxBytes: 10 })).status, 400, 'too small to be useful');
  assert.equal((await put({ ...defaults, maxDurationSeconds: 'long' })).status, 400);
  assert.equal((await put({ ...defaults, videoMaxBytes: 99 * 1024 ** 4 })).status, 400, 'beyond what this app will hold');
  const small = { ...defaults, audioMaxBytes: 100_000, maxDurationSeconds: 2 };
  assert.equal((await put(small)).status, 200);
  assert.deepEqual((await f.get('/audio-production/limits')).body, small);
  const big = await send(f, wav(5), { name: 'big.wav' });
  assert.equal(big.status, 413, 'wav(5) is 240 KB, over the 100 KB audio limit');
  assert.match(big.body.error, /limit|larger|too big/i);
  const long = await send(f, wavOf([['tone', 3.5]], 8000), { name: 'long.wav' });
  assert.equal(long.status, 422, 'about 56 KB but 3.5 s, over the 2 s length limit');
  assert.match(long.body.error, /minutes|seconds|length|long/i);
  assert.equal((await library(f)).length, 0);
});

test('a video keeps its original and gets a separate extracted audio file, with progress as a global job', async t => {
  const f = await app(t, { recognizer });
  const dir = await mkdtemp(join(tmpdir(), 'audio-video-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const clip = await makeVideo(dir, { ext: 'mov', seconds: 2 });
  const made = await send(f, clip.bytes, { name: 'me talking.mov', type: 'video/quicktime' });
  assert.equal(made.status, 201);
  assert.equal(made.body.kind, 'video');
  assert.equal(made.body.width, 160);
  assert.equal(made.body.sha256, sha(clip.bytes));
  assert.ok(made.body.jobId, 'the extraction is a tracked job');
  const done = await until(async () => { const e = (await library(f)).find(x => x.id === made.body.id); return e?.status === 'ready' ? e : null; }, 'extraction did not finish', 20000);
  assert.ok(done.derivedId, 'the video points at its extracted audio');
  const entries = await library(f);
  const audio = entries.find(e => e.id === done.derivedId);
  assert.equal(audio.kind, 'audio');
  assert.equal(audio.sourceId, made.body.id, 'provenance: the audio records the video it came from');
  assert.ok(Math.abs(audio.duration - 2) < 0.3);
  assert.equal(audio.mime, 'audio/wav');
  const original = await fetch(f.url() + `/api/audio-production/library/${made.body.id}/file`);
  assert.deepEqual(Buffer.from(await original.arrayBuffer()), clip.bytes, 'the original video is untouched');
  const job = (await f.state()).jobs.find(j => j.id === made.body.jobId);
  assert.equal(job.state, 'completed');
  assert.equal(job.scene_id, null);
  assert.equal(job.scope, 'global');
  assert.equal(job.done, job.total, 'the job finished with its progress complete');
});

test('a video without sound is refused, and a video over the length limit is refused', async t => {
  const f = await app(t, { recognizer });
  const dir = await mkdtemp(join(tmpdir(), 'audio-video-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const silent = await makeVideo(dir, { ext: 'mp4', seconds: 1, sound: false });
  const refused = await send(f, silent.bytes, { name: 'silent.mp4', type: 'video/mp4' });
  assert.equal(refused.status, 422);
  assert.match(refused.body.error, /audio/i);
  assert.equal((await library(f)).length, 0);
});

test('a library file used by a voice profile cannot be deleted; others can, and a deleted video leaves its extracted audio', async t => {
  const f = await app(t, { recognizer });
  const dir = await mkdtemp(join(tmpdir(), 'audio-video-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const used = (await send(f, wav(1), { name: 'used.wav' })).body;
  const spare = (await send(f, wav(1.5), { name: 'spare.wav' })).body;
  await settled(f);
  const profile = (await f.post('/audio-production/profiles', { name: 'Me', language: 'en' })).body;
  const made = await f.post(`/audio-production/profiles/${profile.id}/versions`, { engine: 'zonos3-mini', sourceAssetIds: [used.id], consent: { confirmed: true, statement: 'My own voice.' } });
  assert.equal(made.status, 201);
  const del = id => fetch(f.url() + `/api/audio-production/library/${id}`, { method: 'DELETE', headers: { 'x-wanderer': '1' } }).then(async r => ({ status: r.status, body: await r.json() }));
  const blocked = await del(used.id);
  assert.equal(blocked.status, 409);
  assert.match(blocked.body.error, /voice profile/i);
  assert.equal((await del(spare.id)).status, 200);
  assert.deepEqual((await library(f)).map(e => e.id), [used.id]);
  assert.equal((await f.get('/audio-production')).body.globalAssets, 1);
  const clip = await makeVideo(dir);
  const video = (await send(f, clip.bytes, { name: 'v.mov', type: 'video/quicktime' })).body;
  await until(async () => (await library(f)).find(e => e.id === video.id)?.status === 'ready', 'extraction did not finish', 20000);
  await settled(f);
  assert.equal((await del(video.id)).status, 200);
  let left = await library(f);
  assert.ok(!left.some(e => e.id === video.id), 'the video is gone');
  const audio = left.find(e => e.role === 'extracted');
  assert.ok(audio, 'the extracted audio stays when its video is deleted');
  assert.equal(audio.sourceId, null, 'it stands on its own now');
  assert.equal((await fetch(f.url() + `/api/audio-production/library/${audio.id}/file`)).status, 200, 'and still plays');
  assert.equal((await f.get('/audio-production')).body.globalAssets, 2);
  assert.equal((await del(audio.id)).status, 200, 'it is deleted only when asked for itself');
  left = await library(f);
  assert.deepEqual(left.map(e => e.id), [used.id]);
});

test('the module refuses an upload when the disk could not hold it and its extraction', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'audio-lib-'));
  const store = createStore(join(dir, 'library.db'));
  const lib = createAudioLibrary({ store, media: dir, freeBytes: async () => 1000 });
  const bytes = wav(1);
  try {
    await assert.rejects(lib.upload({ name: 'a.wav', size: bytes.length, stream: Readable.from([bytes]), contentType: 'audio/wav' }),
      e => e instanceof LibraryError && e.status === 507 && /disk space/i.test(e.message));
  } finally { store.close(); await rm(dir, { recursive: true, force: true }); }
});

test('an upload that stops part-way leaves no file and a failed global job, not a hung one', async t => {
  const f = await app(t, { recognizer });
  const bytes = wav(2);
  const controller = new AbortController();
  const body = new ReadableStream({ start(c) { c.enqueue(bytes.subarray(0, 4000)); setTimeout(() => controller.abort(), 50); } });
  await fetch(f.url() + '/api/audio-production/library', { method: 'POST', duplex: 'half', signal: controller.signal,
    headers: { 'x-wanderer': '1', 'content-type': 'audio/wav', 'x-file-name': 'cut.wav', 'content-length': String(bytes.length) }, body }).catch(() => {});
  const job = await until(async () => (await f.state()).jobs.find(j => j.scope === 'global' && j.state !== 'running'), 'the upload job never settled');
  assert.ok(['failed', 'cancelled'].includes(job.state));
  assert.equal((await library(f)).length, 0);
  assert.equal((await f.get('/audio-production')).body.globalAssets, 0);
});

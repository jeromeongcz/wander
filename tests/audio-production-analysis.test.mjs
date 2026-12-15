import test from 'node:test';
import assert from 'node:assert/strict';
import { app, until } from './helpers/app-fixtures.mjs';
import { wavOf } from './helpers/synthetic-recording.mjs';
import { frameStats, assess, findSamples } from '../app/server/audio-production/analysis.mjs';

const RATE = 16000;
/** Mono PCM from parts [kind, seconds, amplitude]: 'tone' (220 Hz), 'quiet' (zeros), 'noise' (steady hiss). Deterministic. */
function pcmOf(parts, { clip = false, floor = 0 } = {}) {
  const total = parts.reduce((n, [, s]) => n + Math.round(s * RATE), 0), out = new Int16Array(total);
  let at = 0, seed = 12345;
  const rand = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 2 ** 32 * 2 - 1; };
  for (const [kind, seconds, amplitude = 0.5] of parts) {
    const n = Math.round(seconds * RATE);
    for (let i = 0; i < n; i++) {
      let v = kind === 'tone' ? Math.sin(2 * Math.PI * 220 * i / RATE) * amplitude : kind === 'noise' ? rand() * amplitude : 0;
      v += floor * rand();
      if (clip) v *= 3;
      out[at + i] = Math.max(-32768, Math.min(32767, Math.round(v * 32767)));
    }
    at += n;
  }
  return out;
}
const analyse = (parts, extra = {}, options) => {
  const pcm = pcmOf(parts, options), duration = pcm.length / RATE;
  return { duration, ...assess(frameStats(pcm, RATE), { duration, sampleRate: 44100, peakDb: -3, clipping: false, ...extra }) };
};
const speech = (seconds, pause = 1) => { const out = []; for (let t = 0; t < seconds; t += 6 + pause) out.push(['tone', 6, 0.4], ['quiet', pause]); return out; };

test('loud passages become segments, with silence between them left out', () => {
  const r = analyse([['quiet', 1], ['tone', 3, 0.4], ['quiet', 2], ['tone', 4, 0.4], ['quiet', 1]]);
  assert.equal(r.segments.length, 2);
  assert.ok(Math.abs(r.segments[0].start - 1) < 0.15 && Math.abs(r.segments[0].end - 4) < 0.15);
  assert.ok(Math.abs(r.speechSeconds - 7) < 0.4);
});

test('clean speech-like audio is good and offers non-overlapping samples of 5 to 25 seconds inside the sound', () => {
  const pcm = pcmOf(speech(60)), duration = pcm.length / RATE;
  const stats = frameStats(pcm, RATE), r = assess(stats, { duration, sampleRate: 44100, peakDb: -6, clipping: false });
  assert.equal(r.quality, 'good');
  assert.deepEqual(r.warnings, []);
  const samples = findSamples(stats, r.segments, { duration });
  assert.ok(samples.length >= 2 && samples.length <= 8);
  for (const s of samples) { assert.ok(s.end - s.start >= 5 && s.end - s.start <= 25, `${s.start}-${s.end}`); assert.ok(s.score > 0 && s.score <= 1); }
  const sorted = [...samples].sort((a, b) => a.start - b.start);
  for (let i = 1; i < sorted.length; i++) assert.ok(sorted[i].start >= sorted[i - 1].end, 'samples do not overlap');
});

test('clipping, a very quiet recording, hiss over the voice, a low sample rate and too little sound each give their own warning', () => {
  const codes = r => r.warnings.map(w => w.code);
  assert.ok(codes(analyse(speech(40), { peakDb: 0, clipping: true })).includes('clipping'));
  assert.ok(codes(analyse(speech(40).map(([k, s, a]) => [k, s, a && 0.004]))).includes('quiet'));
  const hissy = []; for (let i = 0; i < 6; i++) hissy.push(['tone', 5, 0.3], ['noise', 1.5, 0.08]);
  const noisy = analyse(hissy, {}, { floor: 0.04 });
  assert.ok(codes(noisy).includes('noisy'), JSON.stringify(noisy.warnings));
  assert.ok(codes(analyse(speech(40), { sampleRate: 8000 })).includes('low-rate'));
  const short = analyse([['quiet', 1], ['tone', 3, 0.4], ['quiet', 1]]);
  assert.ok(codes(short).includes('short-speech'));
  assert.equal(short.quality, 'poor');
});

test('silence has no sound to use; continuous sound cannot measure noise but is still split into usable samples', () => {
  const none = analyse([['quiet', 20]]);
  assert.equal(none.quality, 'poor');
  assert.ok(none.warnings.some(w => w.code === 'no-speech'));
  assert.deepEqual(findSamples(frameStats(pcmOf([['quiet', 20]]), RATE), none.segments, { duration: 20 }), []);
  const pcm = pcmOf([['tone', 60, 0.4]]), stats = frameStats(pcm, RATE), r = assess(stats, { duration: 60, sampleRate: 44100, peakDb: -6, clipping: false });
  assert.equal(r.snrDb, null, 'no pauses, so no noise reading');
  const samples = findSamples(stats, r.segments, { duration: 60 });
  assert.ok(samples.length >= 2);
  for (const s of samples) assert.ok(s.end - s.start <= 25);
});

test('samples avoid the clipped part of a recording', () => {
  const parts = [['tone', 8, 0.4], ['quiet', 1], ['tone', 8, 0.4], ['quiet', 1], ['tone', 8, 0.4]];
  const pcm = pcmOf(parts);
  for (let i = 9 * RATE; i < 17 * RATE; i++) pcm[i] = pcm[i] >= 0 ? 32767 : -32768; // the middle passage is flat-topped
  const stats = frameStats(pcm, RATE), r = assess(stats, { duration: 26, sampleRate: 44100, peakDb: 0, clipping: true });
  const samples = findSamples(stats, r.segments, { duration: 26 });
  assert.ok(samples.length >= 1);
  for (const s of samples) assert.ok(s.end <= 9.2 || s.start >= 16.8, `${s.start}-${s.end} overlaps the clipped passage`);
});

// ---------- through the app, with real FFmpeg ----------
const recognizer = { status: async () => ({ engine: { found: false }, model: { installed: false }, languages: [], download: { state: 'idle' } }) };
const send = (f, bytes, name = 'voice.wav') => fetch(f.url() + '/api/audio-production/library', { method: 'POST', headers: { 'x-wanderer': '1', 'content-type': 'audio/wav', 'x-file-name': encodeURIComponent(name) }, body: bytes })
  .then(async r => ({ status: r.status, body: await r.json() }));
const entry = async (f, id) => (await f.get('/audio-production/library')).body.find(e => e.id === id);
const voiceWav = () => wavOf([['quiet', 1], ['tone', 7], ['quiet', 1.2], ['tone', 9], ['quiet', 1.2], ['tone', 8], ['quiet', 1]]);

test('an uploaded recording is analysed automatically as a global job and reports quality, segments and sample candidates', async t => {
  const f = await app(t, { recognizer });
  const made = (await send(f, voiceWav())).body;
  const done = await until(async () => { const e = await entry(f, made.id); return e?.analysis?.status === 'ready' ? e : null; }, 'analysis did not finish', 20000);
  assert.ok(['good', 'usable'].includes(done.analysis.result.quality), done.analysis.result.quality);
  assert.equal(done.analysis.result.segments.length, 3);
  assert.ok(done.analysis.result.candidates.length >= 1);
  assert.ok(done.analysis.result.peaks.length > 100, 'a waveform outline is included');
  assert.equal(typeof done.analysis.result.speechSeconds, 'number');
  const job = (await f.state()).jobs.find(j => j.name === 'Analysing recording');
  assert.equal(job.state, 'completed');
  assert.equal(job.scope, 'global');
  assert.equal(job.done, job.total);
});

test('a chosen window is cut into a reference sample that records where it came from, and goes with its recording', async t => {
  const f = await app(t, { recognizer });
  const made = (await send(f, voiceWav())).body;
  await until(async () => (await entry(f, made.id))?.analysis?.status === 'ready', 'analysis did not finish', 20000);
  const url = `/audio-production/library/${made.id}/samples`;
  assert.equal((await f.post(url, { start: 2, end: 3 })).status, 400, 'too short to clone from');
  assert.equal((await f.post(url, { start: 2, end: 100 })).status, 400, 'beyond the recording');
  assert.equal((await f.post(url, { start: 8, end: 4 })).status, 400);
  const sample = await f.post(url, { start: 1.1, end: 8.1 });
  assert.equal(sample.status, 201);
  assert.equal(sample.body.role, 'sample');
  assert.equal(sample.body.sourceId, made.id);
  assert.deepEqual(sample.body.window, { start: 1.1, end: 8.1 });
  assert.ok(Math.abs(sample.body.duration - 7) < 0.1);
  assert.equal(sample.body.mime, 'audio/wav');
  const source = await entry(f, made.id);
  assert.deepEqual(source.samples.map(s => s.id), [sample.body.id]);
  assert.equal((await (await fetch(f.url() + `/api/audio-production/library/${sample.body.id}/file`)).arrayBuffer()).byteLength > 1000, true);
  // The recording itself is unchanged by sampling.
  assert.equal(source.sha256, made.sha256);
  // A sample can be a voice profile source, and then it and its recording are protected.
  const profile = (await f.post('/audio-production/profiles', { name: 'Me', language: 'en' })).body;
  assert.equal((await f.post(`/audio-production/profiles/${profile.id}/versions`, { engine: 'zonos3-mini', sourceAssetIds: [sample.body.id], consent: { confirmed: true, statement: 'My own voice.' } })).status, 201);
  const del = id => fetch(f.url() + `/api/audio-production/library/${id}`, { method: 'DELETE', headers: { 'x-wanderer': '1' } }).then(r => r.status);
  assert.equal(await del(made.id), 409);
  assert.equal(await del(sample.body.id), 409);
});

test('re-analysing replaces the result, and deleting an unused recording removes its samples', async t => {
  const f = await app(t, { recognizer });
  const made = (await send(f, voiceWav())).body;
  await until(async () => (await entry(f, made.id))?.analysis?.status === 'ready', 'first analysis did not finish', 20000);
  const sample = (await f.post(`/audio-production/library/${made.id}/samples`, { start: 1.1, end: 8.1 })).body;
  assert.equal((await f.post(`/audio-production/library/${made.id}/analyse`)).status, 202);
  await until(async () => (await f.state()).jobs.filter(j => j.name === 'Analysing recording' && j.state === 'completed').length === 2, 'the second analysis did not finish', 20000);
  const del = id => fetch(f.url() + `/api/audio-production/library/${id}`, { method: 'DELETE', headers: { 'x-wanderer': '1' } }).then(r => r.status);
  assert.equal(await del(made.id), 200);
  assert.deepEqual((await f.get('/audio-production/library')).body, []);
  assert.equal((await f.get('/audio-production')).body.globalAssets, 0);
  assert.ok(sample.id);
});

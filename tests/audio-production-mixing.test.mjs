import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { app, until } from './helpers/app-fixtures.mjs';
import { wavOf } from './helpers/synthetic-recording.mjs';
import { fakeEngine, NO_SHELL } from './helpers/fake-engine.mjs';

const recognizer = { status: async () => ({ engine: { found: false }, model: { installed: false }, languages: [], download: { state: 'idle' } }) };
const rights = { confirmed: true, statement: 'I made this music and may use it.' };
const settled = f => until(async () => (await f.state()).jobs.every(j => j.state !== 'running'), 'work did not finish', 40000);
const put = (f, path, body) => fetch(f.url() + '/api/audio-production' + path, { method: 'PUT', headers: { 'x-wanderer': '1', 'content-type': 'application/json' }, body: JSON.stringify(body) }).then(async r => ({ status: r.status, body: await r.json() }));
const send = async (f, bytes, name) => { const made = await (await fetch(f.url() + '/api/audio-production/library', { method: 'POST', headers: { 'x-wanderer': '1', 'content-type': 'audio/wav', 'x-file-name': encodeURIComponent(name) }, body: bytes })).json(); await settled(f); return made; };
const entries = async f => (await f.get('/audio-production/library')).body;
const mix = (f, body) => f.post('/audio-production/mixes', { rights, ...body });
/** Energy of one pitch in a stretch of a 16-bit stereo or mono WAV (Goertzel), to tell the music from the voice. */
function energy(wav, hz, from, to) {
  const channels = wav.readUInt16LE(22), rate = wav.readUInt32LE(24), start = Math.floor(from * rate), end = Math.floor(to * rate);
  const k = 2 * Math.cos(2 * Math.PI * hz / rate); let s1 = 0, s2 = 0;
  for (let i = start; i < end; i++) { const x = wav.readInt16LE(44 + i * channels * 2) / 32768, s0 = x + k * s1 - s2; s2 = s1; s1 = s0; }
  return (s1 * s1 + s2 * s2 - k * s1 * s2) / (end - start) ** 2;
}
const fileOf = async (f, id) => Buffer.from(await (await fetch(f.url() + `/api/audio-production/library/${id}/file`)).arrayBuffer());
// A 220 Hz voice for the first 2 s and then quiet, over steady 330 Hz music that is shorter than the mix.
const voice = () => wavOf([['tone', 2], ['quiet', 2]], 24000, 0.3);
const music = () => wavOf([[330, 3]], 24000, 0.3);

test('a voice and a music bed are mixed into a new file at a speech level, and the originals stay as they were', async t => {
  const f = await app(t, { recognizer });
  const v = await send(f, voice(), 'voice.wav'), m = await send(f, music(), 'bed.wav');
  const started = await mix(f, { voiceId: v.id, musicId: m.id });
  assert.equal(started.status, 202, JSON.stringify(started.body));
  await settled(f);
  const job = (await f.state()).jobs.find(j => j.id === started.body.jobId);
  assert.equal(job.state, 'completed', job.detail); assert.equal(job.name, 'Mixing audio'); assert.equal(job.done, job.total);
  const copy = (await entries(f)).find(e => e.role === 'mix');
  assert.ok(copy, 'the mix is in the library');
  assert.equal(copy.mix.voiceId, v.id); assert.equal(copy.mix.musicId, m.id);
  assert.deepEqual({ musicDb: copy.mix.settings.musicDb, duck: copy.mix.settings.duck }, { musicDb: -20, duck: true });
  assert.equal(copy.mix.rights.statement, rights.statement);
  assert.ok(copy.mix.rights.confirmedAt > 0, 'the permission is saved with a time');
  assert.ok(Math.abs(copy.duration - 6) < 0.3, `the voice (4 s) and a 2 s tail, got ${copy.duration}`);
  assert.ok(Math.abs(copy.mix.loudness.lufs - -16) < 1.5, `brought to about -16 LUFS, measured ${copy.mix.loudness.lufs}`);
  assert.ok(copy.mix.loudness.truePeak <= -1, 'never clips');
  assert.equal(copy.channels, 2);
  assert.equal(copy.synthetic, false);
  assert.equal((await fileOf(f, v.id)).equals(voice()), true, 'the voice file is unchanged');
  assert.equal((await fileOf(f, m.id)).equals(music()), true, 'the music file is unchanged');
});

test('the music is lowered while the voice speaks and comes back up after, and loops when it is shorter', async t => {
  const f = await app(t, { recognizer });
  const v = await send(f, voice(), 'voice.wav'), m = await send(f, music(), 'bed.wav');
  assert.equal((await mix(f, { voiceId: v.id, musicId: m.id, duck: true, musicDb: -12, fadeIn: 0, fadeOut: 0 })).status, 202); await settled(f);
  assert.equal((await mix(f, { voiceId: v.id, musicId: m.id, duck: false, musicDb: -12, fadeIn: 0, fadeOut: 0 })).status, 202); await settled(f);
  const [ducked, flat] = await Promise.all((await entries(f)).filter(e => e.role === 'mix').sort((a, b) => b.created - a.created).map(e => fileOf(f, e.id))).then(([second, first]) => [first, second]);
  const during = w => energy(w, 330, 0.5, 1.8), after = w => energy(w, 330, 2.4, 3.6), tail = w => energy(w, 330, 4.2, 5.4);
  assert.ok(during(ducked) < after(ducked) * 0.5, 'with ducking the music is clearly quieter while the voice speaks');
  assert.ok(during(flat) > after(flat) * 0.6, 'without ducking it stays at one level');
  assert.ok(tail(ducked) > 0, 'the 3 s music loops to cover the 6 s mix');
  assert.ok(energy(ducked, 220, 0.5, 1.8) > energy(ducked, 220, 2.4, 3.6) * 20, 'the voice is on top while it speaks');
});

test('a mix needs a voice, music, a confirmation of the music rights and sensible settings', async t => {
  const f = await app(t, { recognizer });
  const v = await send(f, voice(), 'voice.wav'), m = await send(f, music(), 'bed.wav');
  const unknown = '11111111-1111-4111-8111-111111111111';
  assert.equal((await f.post('/audio-production/mixes', { voiceId: v.id, musicId: m.id })).status, 400, 'no rights confirmation');
  assert.equal((await f.post('/audio-production/mixes', { voiceId: v.id, musicId: m.id, rights: { confirmed: false, statement: 'x'.repeat(20) } })).status, 400);
  assert.equal((await f.post('/audio-production/mixes', { voiceId: v.id, musicId: m.id, rights: { confirmed: true, statement: 'ok' } })).status, 400, 'a statement of some substance');
  assert.equal((await mix(f, { voiceId: unknown, musicId: m.id })).status, 404);
  assert.equal((await mix(f, { voiceId: v.id, musicId: unknown })).status, 404);
  assert.equal((await mix(f, { voiceId: v.id, musicId: v.id })).status, 400, 'the voice and the music are different files');
  assert.equal((await mix(f, { voiceId: v.id, musicId: m.id, musicDb: 5 })).status, 400);
  assert.equal((await mix(f, { voiceId: v.id, musicId: m.id, musicDb: -50 })).status, 400);
  assert.equal((await mix(f, { voiceId: v.id, musicId: m.id, fadeIn: 11 })).status, 400);
  assert.equal((await mix(f, { voiceId: v.id, musicId: m.id, tail: 6 })).status, 400);
  assert.equal((await mix(f, { voiceId: v.id, musicId: m.id, duck: 'yes' })).status, 400);
  assert.equal((await entries(f)).some(e => e.role === 'mix'), false, 'nothing was made by the refusals');
  assert.equal((await f.post('/audio-production/mixes/cancel', {})).status, 409, 'nothing to cancel');
  assert.equal((await mix(f, { voiceId: v.id, musicId: m.id })).status, 202);
  assert.equal((await mix(f, { voiceId: v.id, musicId: m.id, musicDb: -24 })).status, 409, 'one mix at a time');
  await settled(f);
});

test('a mix of an AI voice stays marked as synthetic, and goes when its voice goes', { skip: NO_SHELL }, async t => {
  const root = await mkdtemp(join(tmpdir(), 'mixing-')); t.after(() => rm(root, { recursive: true, force: true }));
  const fake = await fakeEngine(root);
  const f = await app(t, { recognizer, engine: { readMachine: async () => ({ pressure: 1, swapMb: 100 }), pollMs: 20 } });
  assert.equal((await put(f, '/engines/zonos3', { dir: fake.dir })).status, 200);
  const ref = await send(f, wavOf([['quiet', 1], ['tone', 7], ['quiet', 1]]), 'ref.wav'), m = await send(f, music(), 'bed.wav');
  assert.equal((await f.post('/audio-production/engines/zonos3/check', { referenceId: ref.id })).status, 202); await settled(f);
  const clip = (await entries(f)).find(e => e.role === 'generated');
  assert.equal((await mix(f, { voiceId: clip.id, musicId: m.id })).status, 202); await settled(f);
  const copy = (await entries(f)).find(e => e.role === 'mix');
  assert.equal(copy.synthetic, true, 'mixing does not turn synthetic speech into a recording');
  assert.equal((await fetch(f.url() + `/api/audio-production/library/${clip.id}`, { method: 'DELETE', headers: { 'x-wanderer': '1' } })).status, 200);
  assert.equal((await entries(f)).some(e => e.role === 'mix'), false, 'the mix is removed with its voice');
  assert.equal((await entries(f)).some(e => e.id === m.id), true, 'the music stays');
});

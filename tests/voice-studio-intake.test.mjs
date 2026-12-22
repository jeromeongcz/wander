import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtemp, mkdir, readdir, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Readable } from 'node:stream';
import { pickWindow, createVoiceStudioIntake } from '../app/server/audio-production/voice-studio-intake.mjs';
import { wavOf } from './helpers/synthetic-recording.mjs';

// The upload is turned into one short sample in memory; nothing from it stays on disk.
const ffmpeg = !spawnSync('ffmpeg', ['-version']).error;
const skip = { skip: !ffmpeg && 'FFmpeg is not available', timeout: 60000 };
const said = [];
const studio = { transcribe: async ({ audio, language }) => { said.push({ bytes: audio.length, language }); return { text: 'Hello there, this is a test.' }; } };

async function setup(t, options = {}) {
  const tmpRoot = await mkdtemp(join(tmpdir(), 'intake-test-'));
  t.after(() => rm(tmpRoot, { recursive: true, force: true }));
  const clock = { at: 1_000_000 };
  const intake = createVoiceStudioIntake({ voiceStudio: studio, tmpRoot, now: () => clock.at, ...options });
  const left = async () => (await readdir(tmpRoot)).filter(name => name.startsWith('voice-studio-intake-'));
  return { intake, tmpRoot, clock, left };
}
const speech = seconds => Readable.from([wavOf([['quiet', 1], ['tone', seconds], ['quiet', 1]])]);

test('pickWindow takes the longest speech run and caps it at 18 s', () => {
  assert.deepEqual(pickWindow([{ start: 0, end: 1 }, { start: 31, end: 32 }], 32), { start: 1, length: 18 });
  assert.deepEqual(pickWindow([{ start: 7, end: 8 }, { start: 15, end: 16 }], 20), { start: 0, length: 7 }, 'the first 7 s run is the longest of 7, 7 and 4');
  assert.equal(pickWindow([{ start: 5, end: 6 }, { start: 10.5, end: 12 }], 15), null, 'runs of 5, 4.5 and 3 s are all under 6 s');
});

test('pickWindow counts a silence that never ends as running to the end of the file', () => {
  assert.deepEqual(pickWindow([{ start: 8, end: null }], 20), { start: 0, length: 8 });
});

test('prepare keeps nothing on disk and holds only a short sample', skip, async t => {
  const { intake, left } = await setup(t);
  const draft = await intake.prepare(speech(20), { name: 'voice.wav', size: 960_000 });
  assert.equal(draft.transcript, 'Hello there, this is a test.');
  assert.ok(draft.seconds > 17 && draft.seconds <= 18.1, String(draft.seconds));
  assert.deepEqual(await left(), []);
  const sample = intake.sample(draft.draftId);
  assert.ok(Buffer.isBuffer(sample) && sample.length < 1_200_000 && sample.length > 100_000);
  assert.equal(sample.toString('ascii', 0, 4), 'RIFF');
});

test('prepare removes its temp folder when the file has no audio', skip, async t => {
  const { intake, tmpRoot, left } = await setup(t);
  const file = join(tmpRoot, 'silent.mp4');
  const made = spawnSync('ffmpeg', ['-v', 'error', '-y', '-f', 'lavfi', '-i', 'color=c=black:s=64x64:r=5:d=3', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', file]);
  assert.equal(made.status, 0, String(made.stderr));
  await assert.rejects(intake.prepare(Readable.from([await readFile(file)]), { name: 'silent.mp4', size: 5000 }), /no audio/i);
  assert.deepEqual(await left(), []);
});

test('prepare removes its temp folder when transcription fails and creates no draft', skip, async t => {
  const failing = { transcribe: async () => { throw new Error('VoiceStudio is not running.'); } };
  const { intake, left } = await setup(t, { voiceStudio: failing });
  await assert.rejects(intake.prepare(speech(10), { name: 'v.wav', size: 480_000 }), /not running/);
  assert.deepEqual(await left(), []);
});

test('prepare refuses a file over the size limit and one with under 6 s of speech', skip, async t => {
  const { intake, left } = await setup(t, { maxBytes: 1000 });
  await assert.rejects(intake.prepare(speech(10), { name: 'big.wav', size: 480_000 }), error => error.status === 413);
  const small = await setup(t);
  await assert.rejects(small.intake.prepare(speech(4), { name: 'short.wav', size: 200_000 }), /6 seconds/);
  assert.deepEqual(await left(), []); assert.deepEqual(await small.left(), []);
});

test('drafts expire after the time limit', skip, async t => {
  const { intake, clock } = await setup(t, { ttlMs: 60_000 });
  const draft = await intake.prepare(speech(8), { name: 'v.wav', size: 400_000 });
  assert.ok(intake.sample(draft.draftId));
  clock.at += 61_000;
  assert.equal(intake.sample(draft.draftId), null);
});

test('discard drops a draft and sweep removes a leftover intake folder', async t => {
  const { intake, tmpRoot, left } = await setup(t);
  await mkdir(join(tmpRoot, 'voice-studio-intake-crashed'));
  await mkdir(join(tmpRoot, 'something-else'));
  await intake.sweep();
  assert.deepEqual(await left(), []);
  assert.ok((await readdir(tmpRoot)).includes('something-else'), 'other folders are left alone');
  assert.equal(intake.sample('nothing'), null);
  assert.doesNotThrow(() => intake.discard('nothing'));
});

test('a draft carries a guess of the speaker from the sample pitch', skip, async t => {
  const { intake } = await setup(t);
  const draft = await intake.prepare(speech(10), { name: 'v.wav', size: 500_000, wait: false });
  await intake.whenReady(draft.draftId);
  const status = intake.status(draft.draftId);
  assert.deepEqual(status.guess, { gender: 'female', ageGroup: 'adult' }, 'the test tone is 220 Hz');
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { guessTraits } from '../app/server/audio-production/voice-traits.mjs';
import { wavOf } from './helpers/synthetic-recording.mjs';

// A rule-of-thumb guess from speaking pitch: low is an adult man, middle an adult woman, very high a child.
const voiced = hz => wavOf([['quiet', 0.3], [hz, 6], ['quiet', 0.3]]);
const none = { gender: null, ageGroup: null, pitchHz: null };

test('a low voice is guessed as an adult man', () => {
  const guess = guessTraits(voiced(120));
  assert.equal(guess.gender, 'male'); assert.equal(guess.ageGroup, 'adult');
  assert.ok(Math.abs(guess.pitchHz - 120) < 4, String(guess.pitchHz));
});

test('a middle voice is guessed as an adult woman', () => {
  const guess = guessTraits(voiced(210));
  assert.equal(guess.gender, 'female'); assert.equal(guess.ageGroup, 'adult');
});

test('a very high voice is guessed as a child, with no gender', () => {
  const guess = guessTraits(voiced(320));
  assert.equal(guess.gender, null); assert.equal(guess.ageGroup, 'child');
});

test('silence and noise give no guess', () => {
  assert.deepEqual(guessTraits(wavOf([['quiet', 5]])), none);
  const head = wavOf([['quiet', 0.01]]).subarray(0, 44), noise = randomBytes(24000 * 2 * 5);
  head.writeUInt32LE(noise.length, 40); head.writeUInt32LE(36 + noise.length, 4);
  assert.deepEqual(guessTraits(Buffer.concat([head, noise])), none);
});

test('something that is not a mono 16-bit WAV gives no guess and does not throw', () => {
  assert.deepEqual(guessTraits(Buffer.from('not audio')), none);
  const stereo = Buffer.from(voiced(120)); stereo.writeUInt16LE(2, 22);
  assert.deepEqual(guessTraits(stereo), none);
  assert.deepEqual(guessTraits(Buffer.alloc(0)), none);
});

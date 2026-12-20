import test from 'node:test';
import assert from 'node:assert/strict';
import { sequenceVoiceBudget } from '../app/server/audio-production/engines/sequence-voice-budget.mjs';

test('sequence voice budgets account for CPU startup, text length and multiple lines', () => {
  const short = [{ text: 'Hello.' }];
  const long = [{ text: 'A longer sentence. '.repeat(20) }];
  assert.ok(sequenceVoiceBudget('voxcpm2', short) > 10 * 60_000);
  assert.ok(sequenceVoiceBudget('voxcpm2', long) > sequenceVoiceBudget('voxcpm2', short));
  assert.ok(sequenceVoiceBudget('voxcpm2', [...short, ...short]) > sequenceVoiceBudget('voxcpm2', short));
  assert.ok(Number.isFinite(sequenceVoiceBudget('voxcpm2', [{ text: 'x'.repeat(100000) }])));
});

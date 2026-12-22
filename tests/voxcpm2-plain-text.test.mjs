import test from 'node:test';
import assert from 'node:assert/strict';
import { plainText } from '../app/server/audio-production/engines/voxcpm2.mjs';

test('curly quotes, the ellipsis character and long dashes become plain characters before VoxCPM2 reads them', () => {
  assert.equal(plainText('“Bumalik ka na pala…”'), '"Bumalik ka na pala..."');
  assert.equal(plainText('It’s ‘fine’ – really — truly.'), "It's 'fine' - really - truly.");
  assert.equal(plainText('  Two   spaces\n and a break '), 'Two spaces and a break');
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { narrativePrompt } from '../app/server/creative/staged.mjs';
import { configDefault } from '../app/shared/creative.ts';

const p = { title: 'Remittance', title_custom: 1, premise: 'Two siblings argue at home', kind: 'Original short story', format: '16:9' };
const config = { ...configDefault, duration: 60, sceneCount: 3, details: { research: 'automatic', fields: {} } };

test('the story prompt asks for separate named areas when the whole story happens in one place', () => {
  const prompt = narrativePrompt(p, config, null, null);
  assert.match(prompt, /one place|one location/i);
  assert.match(prompt, /separate (named )?areas/i);
  assert.match(prompt, /same (look|lighting|style)/i);
});

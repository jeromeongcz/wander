import test from 'node:test';
import assert from 'node:assert/strict';
import { compileNarrative, narrativeSchema, narrativePrompt, narratorOf } from '../app/server/creative/staged.mjs';
import { configDefault } from '../app/shared/creative.ts';

// The story plan says who is telling the story: a he or a she, an adult or a child.
const p = { title: 'Elevator', title_custom: 1, premise: 'A worker encounters an impossible floor', kind: 'Original short story', format: '9:16' };
const config = { ...configDefault, duration: 60, sceneCount: 1, details: { research: 'automatic', fields: { 'Production plan format': 'Sequences' } } };
const story = {
  title: 'Elevator', logline: 'A worker enters an impossible elevator', storyArc: 'He discovers the abandoned office and escapes.',
  script: [{ key: 'Setup', value: 'After work' }, { key: 'Meaningful ending', value: 'He escapes' }],
  characters: [{ name: 'Mateo', description: 'Young office worker', appearance: { age: '28 years old', hair: 'Short black hair', clothing: 'White office shirt', physicalDescription: 'Lean build, oval face' } }],
  environments: [{ name: 'Tower', description: 'Office tower' }], props: [{ name: 'Phone', description: 'Black smartphone' }],
  scenes: [{ title: 'After Hours', seconds: 60, beat: 'Mateo walks into the elevator', narration: 'The shift is over.', dialogue: [], characters: ['Mateo'], environment: 'Tower', sourceIds: [] }],
};

test('the schema asks for the narrator and only allows the known values', () => {
  const narrator = narrativeSchema.properties.narrator;
  assert.ok(narrativeSchema.required.includes('narrator'));
  assert.deepEqual(narrator.properties.gender.enum, ['male', 'female', 'unspecified']);
  assert.deepEqual(narrator.properties.ageGroup.enum, ['adult', 'child', 'unspecified']);
});

test('the prompt tells the AI to decide the narrator from the story', () => {
  const prompt = narrativePrompt(p, config, null, null);
  assert.match(prompt, /narrator/i);
  assert.match(prompt, /unspecified/);
});

test('the narrator the plan returns is saved in the draft', () => {
  const draft = compileNarrative({ ...story, narrator: { gender: 'female', ageGroup: 'adult' } }, null, p, config, 'fixture');
  assert.deepEqual(draft.narrator, { gender: 'female', ageGroup: 'adult' });
  assert.deepEqual(narratorOf(draft), { gender: 'female', ageGroup: 'adult' });
});

test('a plan with no narrator, or an unknown value, is accepted as unspecified', () => {
  const none = compileNarrative(story, null, p, config, 'fixture');
  assert.deepEqual(narratorOf(none), { gender: null, ageGroup: null });
  const odd = compileNarrative({ ...story, narrator: { gender: 'robot', ageGroup: 'child' } }, null, p, config, 'fixture');
  assert.deepEqual(narratorOf(odd), { gender: null, ageGroup: 'child' });
  assert.deepEqual(narratorOf(null), { gender: null, ageGroup: null });
  assert.deepEqual(narratorOf({ narrator: { gender: 'unspecified', ageGroup: 'unspecified' } }), { gender: null, ageGroup: null });
});

test('planning the story again keeps the narrator when the new answer has none', () => {
  const first = compileNarrative({ ...story, narrator: { gender: 'male', ageGroup: 'adult' } }, null, p, config, 'fixture');
  const again = compileNarrative(story, first, p, config, 'fixture');
  assert.deepEqual(narratorOf(again), { gender: 'male', ageGroup: 'adult' });
});

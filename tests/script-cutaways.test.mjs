import test from 'node:test';
import assert from 'node:assert/strict';
import { compileNarrative, cutawayContext, cutawayPrompt, cutawaySchema, compileCutaways } from '../app/server/creative/staged.mjs';
import { configDefault } from '../app/shared/creative.ts';

const p = { title: 'T', title_custom: 1, premise: 'x', kind: 'Original short story', format: '16:9' };
const config = { ...configDefault, duration: 60, sceneCount: 0, details: { research: 'automatic', fields: { 'Production plan format': 'Sequences' } } };
const scene = (title, seconds, over = {}) => ({ title, seconds, beat: title + ' beat', narration: title + ' narration.', dialogue: [], characters: ['Mara'], environment: 'Home', sourceIds: [], ...over });
const story = { title: 'T', logline: 'L', storyArc: 'A', script: [{ key: 'Setup', value: 's' }, { key: 'Meaningful ending', value: 'e' }],
  characters: [{ name: 'Mara', description: 'd', appearance: { age: '30', hair: 'h', clothing: 'c', physicalDescription: 'p' } }],
  environments: [{ name: 'Home', description: 'A small home.' }], props: [], continuity: 'Genre: drama.',
  scenes: [scene('One', 20), scene('Two', 20), scene('Three', 20)] };
const draft = compileNarrative(JSON.stringify(story), null, p, config, 'ns');
const cutaway = (title, after, seconds = 6, over = {}) => ({ title, after, seconds, beat: title + ' beat', narration: title + ' narration.', dialogue: [], characters: [], environment: 'Office', sourceIds: [], ...over });
const answer = scenes => JSON.stringify({ environments: [{ name: 'Office', description: 'A busy office.' }], props: [], scenes });

test('cutaways can be added to a saved script of two or more scenes, 1 to 6 of them', () => {
  assert.ok(cutawayContext(draft, 2));
  assert.equal(cutawayContext(draft, 0), null);
  assert.equal(cutawayContext(draft, 7), null);
  assert.equal(cutawayContext({ ...draft, scenes: draft.scenes.slice(0, 1) }, 2), null);
});

test('the cutaway prompt keeps the story, asks for short scenes in other places, and the schema carries where each goes', () => {
  const prompt = cutawayPrompt(draft, p, config, 2);
  assert.match(prompt, /exactly 2 short cutaway scenes/i);
  assert.match(prompt, /5 to 8 seconds/);
  assert.match(prompt, /different place/i);
  assert.match(prompt, /Do not rewrite/i);
  assert.ok('after' in cutawaySchema.properties.scenes.items.properties);
});

test('cutaways are inserted after the scenes they follow, existing words stay, and the total length is kept', () => {
  const next = compileCutaways(answer([cutaway('Abroad', 1), cutaway('Street', 2, 8)]), draft, p, config, 'ns2', 2);
  assert.deepEqual(next.scenes.map(s => s.title), ['One', 'Abroad', 'Two', 'Street', 'Three']);
  assert.equal(next.scenes.reduce((n, s) => n + s.seconds, 0), 60);
  assert.equal(next.scenes.find(s => s.title === 'Abroad').environment, 'Office');
  assert.ok(next.environments.some(e => e.name === 'Office'));
  for (const old of draft.scenes) { const kept = next.scenes.find(s => s.title === old.title); assert.equal(kept.narration, old.narration); assert.equal(kept.beat, old.beat); }
  assert.ok(Math.max(...draft.scenes.map(s => s.seconds)) >= Math.max(...next.scenes.filter(s => !/Abroad|Street/.test(s.title)).map(s => s.seconds)));
});

test('a cutaway never has dialogue or new speakers, and the wrong count or an unknown place is refused', () => {
  const next = compileCutaways(answer([cutaway('Abroad', 1, 6, { dialogue: [{ speaker: 'Mara', line: 'Hi' }], characters: ['Stranger'] })]), draft, p, config, 'ns3', 1);
  const added = next.scenes.find(s => s.title === 'Abroad');
  assert.deepEqual(added.dialogue, []);
  assert.deepEqual(added.characters, []);
  assert.throws(() => compileCutaways(answer([cutaway('A', 1)]), draft, p, config, 'ns4', 2), /exactly 2/);
  assert.throws(() => compileCutaways(answer([cutaway('A', 1, 6, { environment: 'Nowhere' })]), draft, p, config, 'ns5', 1), /environment/i);
});

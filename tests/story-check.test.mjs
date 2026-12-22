import test from 'node:test';
import assert from 'node:assert/strict';
import { storyCheck } from '../app/shared/story-check.ts';
import { compileNarrative, narrativeSchema, narrativePrompt } from '../app/server/creative/staged.mjs';
import { configDefault } from '../app/shared/creative.ts';

const scene = (title, over = {}) => ({ title, seconds: 20, beat: 'They talk.', narration: '', dialogue: [], characters: ['Mara', 'Nico'], environment: 'Home', ...over });
const draft = (scenes, over = {}) => ({ title: 'T', logline: '', storyArc: '', characters: [{ name: 'Mara' }, { name: 'Nico' }], environments: [{ name: 'Home' }], props: [], continuity: 'Tuition is 40,000.', scenes, ...over });
const ids = list => list.map(f => f.id);

test('scenes that repeat the same place and people are flagged with their numbers', () => {
  const found = storyCheck(draft([scene('A', { characters: ['Mara'] }), scene('B'), scene('C'), scene('D'), scene('E')]), { language: 'English' });
  const alike = found.find(f => f.id === 'alike');
  assert.ok(alike, 'alike scenes found');
  assert.match(alike.text, /Scenes 2.4|Scenes 2.5/);
});

test('a story with several scenes and one environment is asked to split it into areas', () => {
  assert.ok(ids(storyCheck(draft([scene('A'), scene('B'), scene('C'), scene('D')]), { language: 'English' })).includes('one-place'));
  assert.ok(!ids(storyCheck(draft([scene('A')]), { language: 'English' })).includes('one-place'));
});

test('a prop that no scene mentions, and a character who never appears, are flagged', () => {
  const found = storyCheck(draft([scene('A', { beat: 'Mara finds the notice.' })], { props: [{ name: 'Enrollment notice' }, { name: 'Bank slips' }], characters: [{ name: 'Mara' }, { name: 'Nico' }, { name: 'Lita' }] }), { language: 'English' });
  const unused = found.filter(f => f.id === 'unused-prop');
  assert.equal(unused.length, 1);
  assert.match(unused[0].text, /Bank slips/);
  assert.match(found.find(f => f.id === 'unused-character').text, /Lita/);
});

test('a Filipino story written in English suggests the Filipino language, and missing fixed facts are noted', () => {
  const found = storyCheck(draft([scene('A')], { logline: 'An OFW sister comes home.', continuity: '' }), { language: 'English' });
  assert.ok(ids(found).includes('language'));
  assert.ok(ids(found).includes('no-facts'));
  assert.ok(!ids(storyCheck(draft([scene('A')], { logline: 'An OFW sister comes home.' }), { language: 'Filipino' })).includes('language'));
});

test('the story step asks for fixed facts and saves them on the draft', () => {
  assert.ok('continuity' in narrativeSchema.properties);
  assert.match(narrativePrompt({ title: 'T', title_custom: 1, premise: 'x', kind: 'Original short story', format: '16:9' }, { ...configDefault, duration: 20, sceneCount: 1, details: { research: 'automatic', fields: {} } }, null, null), /fixed facts/i);
  const p = { title: 'T', title_custom: 1, premise: 'x', kind: 'Original short story', format: '16:9' };
  const config = { ...configDefault, duration: 20, sceneCount: 1, details: { research: 'automatic', fields: { 'Production plan format': 'Sequences' } } };
  const story = { title: 'T', logline: 'L', storyArc: 'A', script: [{ key: 'Setup', value: 's' }, { key: 'Meaningful ending', value: 'e' }], characters: [{ name: 'Mara', description: 'd', appearance: { age: '30', hair: 'h', clothing: 'c', physicalDescription: 'p' } }], environments: [{ name: 'Home', description: 'h' }], props: [], continuity: 'Genre: family drama. Loan: 40,000.',
    scenes: [{ title: 'S', seconds: 20, beat: 'b', narration: 'n', dialogue: [], characters: ['Mara'], environment: 'Home', sourceIds: [] }] };
  assert.equal(compileNarrative(JSON.stringify(story), null, p, config, 'ns').draft?.continuity ?? compileNarrative(JSON.stringify(story), null, p, config, 'ns').continuity, 'Genre: family drama. Loan: 40,000.');
});

test('Cutaway scenes is a story preference and the story step is told how to use it', async () => {
  const { briefGroups } = await import('../app/shared/creative-v2.ts');
  assert.ok(briefGroups.Story.includes('Cutaway scenes'));
  const p = { title: 'T', title_custom: 1, premise: 'x', kind: 'Original short story', format: '16:9' };
  const config = { ...configDefault, duration: 60, sceneCount: 3, details: { research: 'automatic', fields: { 'Cutaway scenes': '4' } } };
  const prompt = narrativePrompt(p, config, null, null);
  assert.match(prompt, /cutaway/i);
  assert.match(prompt, /different (place|location)s?/i);
  assert.match(prompt, /"Cutaway scenes":"4"/);
});

test('cutaways: asked for but missing, too many, or carrying dialogue are flagged', () => {
  const main = n => scene(`M${n}`);
  const cut = (n, over = {}) => scene(`C${n}`, { seconds: 6, environment: 'Office', characters: [], ...over });
  const base = (scenes, extra = {}) => draft(scenes, { environments: [{ name: 'Home' }, { name: 'Office' }], ...extra });
  const none = storyCheck(base([main(1), main(2), main(3), main(4)]), { language: 'English', cutaways: '3' });
  assert.ok(ids(none).includes('no-cutaways'));
  assert.ok(!ids(storyCheck(base([main(1), main(2)]), { language: 'English', cutaways: 'none' })).includes('no-cutaways'));
  const heavy = storyCheck(base([main(1), cut(1), cut(2), cut(3), cut(4), cut(5), main(2)].map(s => ({ ...s }))), { language: 'English', cutaways: '5' });
  assert.ok(ids(heavy).includes('too-many-cutaways'));
  const talking = storyCheck(base([main(1), cut(1, { dialogue: [{ speaker: 'Mara', line: 'Hello' }] }), main(2), main(3)]), { language: 'English', cutaways: '1' });
  assert.ok(ids(talking).includes('cutaway-dialogue'));
});

test('flat scene lengths and looks that are not approved yet are noted', () => {
  const flat = [18, 20, 22, 20, 23, 22, 21].map((n, i) => scene('S' + i, { seconds: n }));
  assert.ok(ids(storyCheck(draft(flat), { language: 'English' })).includes('flat-pacing'));
  const varied = [8, 20, 40, 15, 30, 12, 25].map((n, i) => scene('V' + i, { seconds: n }));
  assert.ok(!ids(storyCheck(draft(varied), { language: 'English' })).includes('flat-pacing'));
  const open = storyCheck(draft([scene('A')], { characters: [{ name: 'Mara', identity: { approved: false, locked: false } }], environments: [{ name: 'Home', identity: { approved: true } }] }), { language: 'English' });
  assert.match(open.find(f => f.id === 'identity').text, /1 look/);
  assert.ok(!ids(storyCheck(draft([scene('A')], { characters: [{ name: 'Mara', identity: { approved: true } }] }), { language: 'English' })).includes('identity'));
});

test('the popup after a new script offers Add cutaways when the story stays in one place or looks alike, and stays quiet when nothing is found', async () => {
  const { suggestionsFor } = await import('../app/shared/story-check.ts');
  const quiet = suggestionsFor([]);
  assert.equal(quiet.show, false);
  const found = storyCheck(draft([scene('A'), scene('B'), scene('C'), scene('D')]), { language: 'English' });
  const some = suggestionsFor(found);
  assert.equal(some.show, true);
  assert.equal(some.canAddCutaways, true);
  assert.equal(suggestionsFor([{ id: 'no-facts', level: 'note', text: 'x' }]).canAddCutaways, false);
});

test('the popup offers a button for each finding it can act on', async () => {
  const { suggestionsFor } = await import('../app/shared/story-check.ts');
  const f = id => ({ id, level: 'note', text: 'x' });
  assert.deepEqual(suggestionsFor([f('language'), f('identity'), f('no-cutaways')]).actions, ['cutaways', 'language', 'identity'].sort((a, b) => ['cutaways', 'language', 'identity'].indexOf(a) - ['cutaways', 'language', 'identity'].indexOf(b)));
  assert.deepEqual(suggestionsFor([f('no-facts')]).actions, []);
});

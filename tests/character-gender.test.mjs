import test from 'node:test';
import assert from 'node:assert/strict';
import { characterGender } from '../app/shared/gender.mjs';
import { compileNarrative, narrativePrompt } from '../app/server/creative/staged.mjs';
import { storyLook } from '../app/shared/stick/hints.mjs';
import { validatePlan } from '../app/server/creative/schema.mjs';
import { configDefault } from '../app/shared/creative.ts';

const p = { title: 'T', premise: 'P', kind: 'story', format: '9:16' };
const config = { ...configDefault, duration: 60, sceneCount: 1, details: { research: 'automatic', fields: { 'Production plan format': 'Sequences' } } };

const is = (expected, rows) => { for (const [name, description, fields] of rows) assert.equal(characterGender({ name, description, identity: { fields: fields ?? {} } }), expected, name + ': ' + description); };

test('the people somebody is related to do not decide their gender', () => {
  is(null, [
    ['Marco', 'Anak ni Nanay at tagapagsalaysay ng kanyang alaala.'], ['Nico', 'Anak nina Nanay at Tatay.'], ['Nico', 'Apo nina Lola Rosa, Lolo Ben at Tita Baby.'],
    ['Jun', 'Kaibigan ng kanyang nanay.'], ['Jun', 'Umuwi kay Nanay pagkatapos ng trabaho.'], ['Sam', 'Child of Lola Rosa.'], ['Sam', "Lola Rosa's neighbor."], ['Sam', 'Works for Mr. Cruz.']
  ]);
  is('male', [['Marco', 'Lalaking anak ni Nanay.'], ['Ben', 'Son of his mother and grandmother.'], ['Ben', 'Lives with his mother, aunt and sister.'], ['Ben', "Lola Rosa's grandson, a boy of ten."],
    ['Romy', 'Ama ng dalawang batang babae.'], ['Romy', 'Father of a girl.'], ['Kuya Nico', 'Ang kuya nina Ate Mila at Ate Bea.']]);
  is('female', [['Mila', 'Dalagang anak ni Tatay.'], ['Ana', 'Mother of a boy.'], ['Ana', 'Takes care of her father, brother and son.'], ['Mila', 'Ina ng dalawang batang lalaki.']]);
});

test('what somebody is to others still says their gender', () => {
  is('female', [['Nanay', 'Ina ni Marco.'], ['Aling Nena', 'Babaeng kapitbahay na lumapit kay Marco.'], ['Lola Rosa', ''], ['Nanay ni Marco', ''], ['Mara', "Nico's older sister."], ['Lita', 'His older sister.'], ['Rosa', 'My mother.'], ['Rosa', 'Their mother, a cook.'],
    ['Mila', 'Ina nina Nico at Ben, babaeng matapang.'], ['X', 'A friend.', { 'Physical appearance': 'The face of a young woman.' }]]);
  is('male', [['Tatay', 'Ama ni Mila.'], ['Ben', "Ana’s seven-year-old son."], ['Ben', 'Her husband.'], ['Lolo Ben', 'Asawa ni Lola Rosa.'], ['Ben', 'Isang lalaki na nakatira sa bayan.']]);
});

test('a son described only by his mother is not drawn with a woman’s hair', () => {
  const marco = { name: 'Marco', description: 'Anak ni Nanay.', identity: { fields: { Age: '30 taong gulang', Hair: 'Maikli, itim at makintab.', Clothing: 'Puting polo at itim na pantalon.' } } };
  assert.equal(storyLook(marco).fem, false);
  assert.notEqual(storyLook(marco).cut, 'bob');
});

test('the script AI is asked to say who is a man, woman, boy or girl', () => assert.match(narrativePrompt(p, config, null, null), /description that this is a man, woman, boy or girl/));

test('a new character is read this way and stays so when saved; one from before is read as it was', () => {
  const story = {
    title: 'T', logline: 'L', storyArc: 'A', script: [{ key: 'Setup', value: 'S' }, { key: 'Meaningful ending', value: 'E' }],
    characters: [{ name: 'Marco', description: 'Anak ni Nanay.', appearance: { age: '30 years old', hair: 'Short black hair', clothing: 'White polo', physicalDescription: 'Lean build' } }],
    environments: [{ name: 'Bahay', description: 'Isang bahay' }], props: [], scenes: [{ title: 'Uwi', seconds: 60, beat: 'B', narration: 'Umuwi ako.', dialogue: [], characters: ['Marco'], environment: 'Bahay', sourceIds: [] }]
  };
  const plan = compileNarrative(story, null, p, config, 'n'), saved = validatePlan(structuredClone(plan), config, p.kind, false, { production: true, workInProgress: true, namespace: 'n' });
  assert.equal(saved.characters[0].identity.ownGender, true);
  assert.equal(characterGender(saved.characters[0]), null);
  const before = structuredClone(plan); delete before.characters[0].identity.ownGender;
  assert.equal(characterGender(before.characters[0]), 'female');
  const whole = structuredClone(before); whole.characters[0].identity.id = 'marco';
  const planned = baseline => validatePlan(structuredClone(whole), config, p.kind, true, { production: true, workInProgress: true, namespace: 'n', baseline, ai: true }).characters[0].identity.ownGender;
  assert.equal(planned(null), true, 'a whole new plan by the AI');
  assert.equal(planned(before), undefined);
  const again = compileNarrative(story, before, p, config, 'n');
  assert.equal('ownGender' in again.characters[0].identity, false, 'planning an older story again keeps its people');
});

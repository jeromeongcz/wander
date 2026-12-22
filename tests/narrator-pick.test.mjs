import test from 'node:test';
import assert from 'node:assert/strict';
import { rankNarrators, pickNarrator, systemVoiceGender } from '../app/server/sequence/narrator-pick.mjs';

const clone = (id, gender, ageGroup, updated = 1) => ({ id, gender, ageGroup, updated });
const sys = (id, gender) => ({ id, gender });
const woman = { gender: 'female', ageGroup: 'adult' };

test('an exact gender and age match wins', () => {
  const cloned = [clone('clone:a', 'male', 'adult'), clone('clone:b', 'female', 'adult'), clone('clone:c', 'female', 'child')];
  assert.equal(pickNarrator(woman, { cloned, system: [sys('win:Zira', 'female')] }), 'clone:b');
});

test('the same gender comes second, but never a child for an adult narrator', () => {
  const cloned = [clone('clone:kid', 'female', 'child', 9), clone('clone:any', 'female', null, 1)];
  assert.deepEqual(rankNarrators(woman, { cloned, system: [] }), ['clone:any']);
});

test('several exact matches pick the most recently updated, the same every time', () => {
  const cloned = [clone('clone:old', 'female', 'adult', 1), clone('clone:new', 'female', 'adult', 5), clone('clone:tie', 'female', 'adult', 5)];
  assert.deepEqual(rankNarrators(woman, { cloned, system: [] }), ['clone:new', 'clone:tie', 'clone:old']);
});

test('a system voice of the same gender is the last choice', () => {
  const system = [sys('win:David', 'male'), sys('win:Zira', 'female')];
  assert.equal(pickNarrator(woman, { cloned: [clone('clone:a', 'male', 'adult')], system }), 'win:Zira');
});

test('a child narrator is only matched with a child voice', () => {
  const child = { gender: null, ageGroup: 'child' };
  const cloned = [clone('clone:a', 'female', 'adult'), clone('clone:k', null, 'child')];
  assert.deepEqual(rankNarrators(child, { cloned, system: [sys('win:Zira', 'female')] }), ['clone:k']);
});

test('a narrator that is not specified, or nothing to choose from, picks nothing', () => {
  assert.equal(pickNarrator({ gender: null, ageGroup: null }, { cloned: [clone('clone:a', 'male', 'adult')], system: [] }), null);
  assert.equal(pickNarrator(woman, { cloned: [], system: [] }), null);
  assert.equal(pickNarrator(null, { cloned: [], system: [] }), null);
});

test('system voices are told apart by name, and unknown names have no gender', () => {
  assert.equal(systemVoiceGender('win:Microsoft David Desktop'), 'male');
  assert.equal(systemVoiceGender('win:Microsoft Zira Desktop'), 'female');
  assert.equal(systemVoiceGender('mac:Samantha'), 'female');
  assert.equal(systemVoiceGender('cmu_us_slt'), 'female');
  assert.equal(systemVoiceGender('cmu_us_kal'), 'male');
  assert.equal(systemVoiceGender('win:Something Else'), null);
});

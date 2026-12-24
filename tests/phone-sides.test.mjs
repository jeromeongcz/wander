import test from 'node:test';
import assert from 'node:assert/strict';
import { phoneSide, hasScreen } from '../app/shared/stick/phone-sides.mjs';
import { buildStage } from '../app/shared/stick/build.mjs';
import { validateStage, stageSchema } from '../app/shared/stick/stage.mjs';

const rect = (color, points, glow = false) => ({ type: 'rect', color, points, width: .02, glow });
const phone = { id: 'p', name: 'Lumang telepono', category: 'object', shapes: [rect('#4b342a', [-1.3, 0, 1.3, 5]), rect('#222222', [-1.35, 3, -1.3, 3.5]), rect('#173d5c', [-1.1, .5, 1.1, 4.5], true),
  { type: 'text', color: '#ffffff', points: [-.8, 2, .8, 2.5], width: .02, glow: false, text: 'Anak ko' }] };
const gift = { id: 'g', name: 'Regalo', category: 'object', shapes: [rect('#2244aa', [-1.3, 0, 1.3, 2.5]), rect('#ccaa33', [-.2, 0, .2, 2.5])] };

test('the back and the dark screen show no call, keep the size and the colour of the phone, and leave its design alone', () => {
  const before = JSON.stringify(phone);
  for (const side of ['off', 'back']) {
    const made = phoneSide(phone, side);
    assert.ok(!made.shapes.some(s => s.text || s.glow), side);
    assert.equal(made.shapes[0].color, '#4b342a');
    assert.equal(phoneSide(phone, side), made, 'made once');
  }
  assert.ok(!phoneSide(phone, 'back').shapes.some(s => s.color === '#173d5c'));
  assert.equal(phoneSide(phone, 'front'), phone);
  assert.equal(phoneSide(phone, undefined), phone);
  assert.equal(JSON.stringify(phone), before);
});

test('a thing without a screen stays as it is', () => { assert.equal(hasScreen(gift), false); assert.equal(phoneSide(gift, 'back'), gift); assert.equal(hasScreen(phone), true); });

const stage = side => ({ environment: 'room', effect: 'none', camera: 'static', shot: 'medium', focus: 'm', time: 'day', actors: [{ id: 'm', x: 0, face: 1, scale: 1, color: '#ffffff' }], objects: [], comic: [],
  actions: [], props: [{ model: 'p', x: 0, y: .5, scale: .3, front: true, holder: 'm', ...(side ? { side } : {}) }] });
test('a shot keeps the side it asks for and draws it; one that asks for none is drawn as before', () => {
  const facts = { characterIds: ['m'], seconds: 3, title: 'T' };
  assert.equal(validateStage(stage('back'), facts).props[0].side, 'back');
  assert.equal('side' in validateStage(stage(), facts).props[0], false);
  assert.match(JSON.stringify(stageSchema), /"side"/);
  const designs = { characters: [], models: [phone], movements: [], effects: [], cast: ['m'] };
  const drawn = side => JSON.stringify(buildStage(stage(side), designs, 'Storytime Stickman', 0, 3, [], 360, 640).nodes);
  assert.equal(drawn(), drawn('front'));
  assert.equal(new Set([drawn(), drawn('off'), drawn('back')]).size, 3);
});

test('putting a phone down still works when it shows its back', () => {
  const s = stage('back'); s.props[0] = { ...s.props[0], holder: undefined }; s.actions = [{ subject: 'm', kind: 'pickup', start: 0, duration: 1, object: 'p' }];
  assert.ok(buildStage(s, { characters: [], models: [phone], movements: [], effects: [], cast: ['m'] }, 'Storytime Stickman', .9, 3, [], 360, 640).nodes.length);
});

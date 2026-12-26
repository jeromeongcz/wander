import test from 'node:test';
import assert from 'node:assert/strict';
import { phoneSide, hasScreen, callerOf, onePhone } from '../app/shared/stick/phone-sides.mjs';
import { buildStage, styles } from '../app/shared/stick/build.mjs';
import { actorPose } from '../app/shared/stick/motion.mjs';
import { rigPose } from '../app/shared/stick/rig.mjs';
import { cinemaBody } from '../app/shared/stick/art/cinematic.mjs';
import { timeBody } from '../app/shared/stick/art/storytime.mjs';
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

const people = { characters: [], models: [phone], movements: [], effects: [], cast: ['m'] }, talk = { subject: 'm', kind: 'talk', start: 0, duration: 3 };
const drawn = (s, style = 'Cinematic Cartoon', models = [phone]) => JSON.stringify(buildStage(s, { ...people, models }, style, 1.5, 3, undefined, 360, 640).nodes);
test('on a call the phone is at the ear, in every style; a silent look at it is not a call', () => {
  assert.equal(callerOf({ model: 'p', side: 'back', holder: 'm' }, [talk]), 'm');
  assert.equal(callerOf({ model: 'p', side: 'back', holder: 'm' }, []), undefined);
  assert.equal(callerOf({ model: 'p', side: 'ear', holder: 'm' }, []), 'm', 'somebody who only listens');
  for (const side of [undefined, 'front', 'off']) assert.equal(callerOf({ model: 'p', side, holder: 'm' }, [talk]), undefined);
  assert.equal(validateStage(stage('ear'), { characterIds: ['m'], seconds: 3, title: 'T' }).props[0].side, 'ear');
  for (const style of styles) assert.equal(drawn({ ...stage('back'), actions: [talk] }, style), drawn({ ...stage('ear'), actions: [talk] }, style), style);
  assert.notEqual(drawn(stage('back')), drawn(stage('ear')));
});

test('the hand with the phone is beside the head, on the side of the ear that shows, for tall and lying people', () => {
  for (const face of [1, -1]) for (const body of [undefined, cinemaBody({ build: 1 }), timeBody]) {
    const actor = { id: 'm', x: 0, face, scale: 1 }, base = actorPose(actor, { duration: 3, actors: [actor], actions: [], cues: [] }, 1), side = -face;
    const rig = rigPose({ ...base, body, headSize: body === timeBody || !body ? 1 : .75, call: { side, k: 1 } }), hand = (side < 0 ? rig.left : rig.right).hand;
    assert.ok(side * (hand[0] - rig.head[0]) > .5 && Math.abs(hand[1] - rig.head[1]) < .6, JSON.stringify([face, hand, rig.head]));
  }
});

test('a phone that is picked up goes to the ear after that, and comes down before it is put away', () => {
  const s = stage('ear'); delete s.props[0].holder;
  s.actions = [{ subject: 'm', kind: 'pickup', start: 0, duration: 1, object: 'p' }, { subject: 'm', kind: 'putdown', start: 3, duration: 1, object: 'p' }];
  const at = t => JSON.stringify(buildStage(s, people, 'Storytime Stickman', t, 5, [], 360, 640).nodes);
  // Only the phone at an ear has a camera lens this size.
  const atEar = t => at(t).includes('"rx":0.034,');
  assert.deepEqual([.9, 2, 3.9].map(atEar), [false, true, false]);
});

test('a design that draws several phones is one phone in the hand, each person with a colour of their own', () => {
  const many = { id: 'p', name: 'Mga cellphone', category: 'object', shapes: [rect('#243b6b', [-2.3, 0, -.8, 3]), rect('#d9532b', [.5, 0, 2.4, 3]), rect('#10182c', [-2, 2.2, -1.3, 2.8])] };
  assert.equal(onePhone(many, 0).shapes[0].color, '#243b6b'); assert.equal(onePhone(many, 1).shapes[0].color, '#d9532b'); assert.equal(onePhone(many, 2), onePhone(many, 0));
  assert.equal(hasScreen(onePhone(many)), true); assert.equal(onePhone(phone), phone); assert.equal(onePhone(gift), gift);
  const held = drawn(stage('back'), 'Bold Line Stickman', [many]), s = stage('off'); delete s.props[0].holder;
  assert.ok(!held.includes('#d9532b')); assert.ok(drawn(s, 'Bold Line Stickman', [many]).includes('#d9532b'), 'on the table they are all there');
});

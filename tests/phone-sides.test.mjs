import test from 'node:test';
import assert from 'node:assert/strict';
import { phoneSide, hasScreen, callerOf, onePhone, onVideo } from '../app/shared/stick/phone-sides.mjs';
import { buildStage, styles } from '../app/shared/stick/build.mjs';
import { actorPose } from '../app/shared/stick/motion.mjs';
import { rigPose } from '../app/shared/stick/rig.mjs';
import { cinemaBody } from '../app/shared/stick/art/cinematic.mjs';
import { timeBody } from '../app/shared/stick/art/storytime.mjs';
import { validateStage, stageSchema, STREET_Z } from '../app/shared/stick/stage.mjs';
import { stageCamera } from '../app/shared/stick3d/stage-camera.mjs';
import { WORLD_SCALE } from '../app/shared/stick3d/layout.mjs';
import { cleanModels } from '../app/shared/stick/models.mjs';
import { readyThings } from '../app/shared/stick/ready-things.mjs';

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
  const held = drawn(stage('back'), 'plain', [many]), s = stage('off'); delete s.props[0].holder;
  assert.ok(!held.includes('#d9532b')); assert.ok(drawn(s, 'plain', [many]).includes('#d9532b'), 'on the table they are all there');
});

test('the own cellphone shows what is asked for on its screen; any other phone shows its front', () => {
  const [own] = cleanModels([{ id: 'p', ...readyThings.find(x => x.name === 'Cellphone') }]);
  for (const side of ['back', 'messages', 'video', 'voice', 'dialer']) { assert.equal(phoneSide(own, side).shapes, own.sides[side].shapes); assert.equal(phoneSide(phone, 'messages'), phone); }
  assert.ok(hasScreen(own) && phoneSide(own, 'off').shapes.length < 40, 'a dark screen shows nothing');
});

test('a video call shows the people of the story: who was called large, who holds the phone small', () => {
  const here = [{ id: 'm' }], cast = ['m', 'f', 'l'];
  assert.deepEqual(onVideo({ holder: 'm', caller: 'l' }, here, cast), { them: 'l', me: 'm' });
  assert.deepEqual(onVideo({ holder: 'm' }, here, cast), { them: 'f', me: 'm' });
  assert.deepEqual(onVideo({ holder: 'm', caller: 'm' }, here, cast), { them: 'f', me: 'm' });
  assert.deepEqual(onVideo({ caller: 'nobody' }, [], cast), { them: 'm', me: 'f' });
  assert.deepEqual(onVideo({}, [], []), {});
  const raw = { ...stage('video'), actions: [{ subject: 'l', kind: 'cry', start: 0, duration: 3 }] }; raw.props[0].caller = 'l';
  const facts = { characterIds: ['m'], seconds: 3, title: 'T' }, kept = validateStage(raw, facts);
  assert.deepEqual([kept.props[0].caller, kept.actions[0].subject], ['l', 'l']);
  assert.throws(() => validateStage({ ...raw, actions: [{ subject: 'l', kind: 'jump', start: 0, duration: 1 }] }, facts), /unknown character/);
  assert.throws(() => validateStage({ ...raw, props: [] }, facts), /unknown character/);
  const windows = nodes => nodes.flatMap(n => n.kind === 'window' ? [n] : windows(n.children ?? []));
  for (const style of styles) {
    const models = cleanModels([{ id: 'p', ...readyThings.find(x => x.name === 'Cellphone') }]), designs = { characters: [], models, movements: [], effects: [], cast };
    const drawn = (t, cues = []) => windows(buildStage(kept, designs, style, t, 3, cues, 640, 480).nodes);
    assert.equal(drawn(1).length, 2, style); assert.ok(drawn(1).every(w => w.nodes.length && w.view.h > 0));
    const line = [{ speakerId: 'l', start: 0, duration: 3 }], lips = [.5, .7, .9, 1.1].map(t => JSON.stringify(drawn(t, line)[0].nodes));
    assert.ok(lips.some((x, i) => x !== JSON.stringify(drawn([.5, .7, .9, 1.1][i])[0].nodes)), 'the lips move in ' + style);
  }
});

test('in the 3D world a phone alone in the shot is whole and in the middle of the picture', () => {
  const models = cleanModels([{ id: 'p', ...readyThings.find(x => x.name === 'Cellphone') }]), designs = { characters: [], models, movements: [], effects: [], cast: ['m', 'l'] };
  const [prop] = stage('video').props, alone = { ...stage('video'), actors: [], actions: [], props: [{ ...prop, x: 2, front: true, holder: undefined }] };
  const ys = models[0].shapes.flatMap(s => s.points.filter((_, i) => i % 2)), size = WORLD_SCALE * prop.scale;
  for (const aspect of [16 / 9, 9 / 16]) {
    const cam = stageCamera({ stage: alone, designs, style: styles[0], speech: [] }, [], 3, 1, aspect), half = Math.tan(cam.fov * Math.PI / 360) * (cam.position[2] - STREET_Z - .4);
    assert.ok(cam.position[0] === cam.target[0] && Math.abs(cam.position[0] - 2 * WORLD_SCALE) < .1, 'straight in front of it');
    assert.ok((Math.max(...ys) - Math.min(...ys)) * size < 2 * half, 'nothing is cut off');
  }
});

test('a named phone instance is picked up and brought to the ear',()=>{
  const phone={model:'phone',instance:'handset',side:'ear'};
  assert.equal(callerOf(phone,[{kind:'pickup',subject:'ben',object:'handset'}]),'ben');
  assert.equal(callerOf(phone,[{kind:'pickup',subject:'ben',object:'other'}]),undefined);
});

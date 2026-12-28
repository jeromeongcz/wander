import test from 'node:test';
import assert from 'node:assert/strict';
import { buildStage, placeOf, styles } from '../app/shared/stick/build.mjs';
import { flatten } from '../app/shared/stick/paint.mjs';
import { bedsOf, standsOf, viewOf } from '../app/shared/stick/views.mjs';
import { cleanDesigns } from '../app/shared/stick/designs.mjs';
import { withoutBed } from '../app/shared/stick/bed.mjs';
import { worldPoint } from '../app/shared/stick/rig.mjs';
import { cutoutsFor } from '../app/shared/stick3d/world.mjs';

const rect = (color, points) => ({ type: 'rect', color, points, width: .02, glow: false });
const wall = rect('#b5764e', [-20, 0, 20, 18]), chest = rect('#7a4a26', [-1.2, .3, -.3, 1.1]);
const room = { id: 'r', name: 'Kuwarto', category: 'place', parts: [], seats: [], shapes: [wall, rect('#4a2c14', [-5.6, 0, -5.3, 2.7]), rect('#f0e6d0', [-5.2, .9, -1.8, 1.4]), rect('#4a6fa0', [-4.2, .85, -1.75, 1.65]), { type: 'ellipse', color: '#ffffff', points: [-4.75, 1.65, .55, .25], width: .02, glow: false }, chest] };
const actor = (id, x, o = {}) => ({ id, x, face: 1, scale: 1, color: '#c0392b', ...o }), lie = { subject: 'a', kind: 'lie', start: 0, duration: .6 };
const stage = (actors, actions = [lie]) => ({ environment: 'room', place: 'r', effect: 'none', camera: 'static', shot: 'wide', time: 'day', actors, actions, props: [], objects: [], comic: [] });
const nodes = (s, style, t = 2) => buildStage(s, { characters: [], models: [room], movements: [], effects: [], cast: ['a', 'b'] }, style, t, 4, [], 360, 640).nodes;

test('the bed a room was designed with steps aside for whoever lies down, and nothing else does', () => {
  assert.deepEqual(withoutBed(room).shapes, [wall, chest]);
  assert.equal(withoutBed(room), withoutBed(room), 'worked out once');
  const plain = { ...room, shapes: [wall, chest, rect('#f4f0e6', [-3, .6, 3, 1.2])] };
  assert.equal(withoutBed(plain), plain, 'a pale bench without a pillow is no bed');
  const designs = { models: [room] };
  assert.equal(placeOf(stage([], []), designs, 'Cinematic Cartoon').shapes.length, 6);
  assert.equal(placeOf(stage([]), designs, 'Cinematic Cartoon').shapes.length, 2);
});

test('whoever holds the hand of somebody in bed is behind it, others and small children are in front, from the first moment to the last', () => {
  // The added person is what the picture has more; the bed starts at a depth of 1.25.
  const hold = { subject: 'b', kind: 'holdhands', with: 'a', start: .8, duration: 3 };
  const ahead = (b, t, more = []) => { const depth = s => flatten(nodes(s, 'plain', t)).filter(n => n.z > 1.8 && n.z < 3).length; return depth(stage([actor('a', 0), b], [lie, ...more])) > depth(stage([actor('a', 0)])); };
  for (const t of [.1, 2]) {
    assert.equal(ahead(actor('b', 1.2), t, [hold]), false); assert.equal(ahead(actor('b', 2.9), t), true); assert.equal(ahead(actor('b', 1.2, { scale: .5 }), t, [hold]), true);
  }
});

test('a bed is drawn without gaps in the numbers, in every style, both ways round', () => {
  for (const style of styles) for (const face of [1, -1]) for (const t of [0, .4, 2]) {
    const s = JSON.stringify(nodes(stage([actor('a', 0, { face }), actor('b', 1.5)]), style, t), (k, v) => { if (typeof v === 'number') assert.ok(Number.isFinite(v), style + ' ' + k); return v; });
    assert.ok(s.length);
  }
});

test('in a reference view somebody lies in the bed of the place, under its blanket, and their face stays free', () => {
  const lie = { head: [-1.4, 5.4], feet: [.5, 4.9], top: [[-2, 5], [.4, 4.7], [2.1, 5], [.1, 5.3]], cover: '#8299b8' };
  const bed = { id: 'bed', name: 'Bed', kind: 'furniture', on: 'floor', base: 3.8, lie, shapes: [rect('#a5683a', [-2.2, 3.5, 2.2, 5.6])] };
  const view = { id: 'v', name: 'Corner', aspect: .7, eye: 6.2, people: 1.2, middle: 0, walls: [], floor: [[-3, 0], [3, 0], [3, 3], [-3, 3]], items: [bed], spots: [{ id: 'near', name: 'Beside', x: -1.4, y: 2.6 }, { id: 'far', name: 'At the foot', x: 1.8, y: 2.6 }] };
  const designs = cleanDesigns({ models: [{ ...room, id: 'r', views: [view] }] }), s = { ...stage([actor('a', 0), actor('b', 1.5)]), matchView: {} };
  const saved = viewOf(s, designs);
  assert.deepEqual(saved.items[0].lie, lie); assert.deepEqual([...bedsOf(s, saved).keys()], ['a']);
  assert.equal(cleanDesigns({ models: [{ ...room, views: [{ ...view, items: [{ ...bed, lie: { ...lie, top: [[0, 0]] } }] }] }] }).models[0].views[0].items[0].lie, undefined, 'half a bed is no bed to lie in');
  const { faces } = buildStage(s, designs, 'plain', 2, 4, [], 360, 640, false, 'faces'), [a, b] = ['a', 'b'].map(id => faces.find(f => f.id === id));
  assert.ok(Math.hypot(a.x - lie.head[0], a.y - lie.head[1]) < .35, 'the head is on the pillow');
  assert.ok(b.at > 1, 'the other person does not stand before that face');
  const visit = { ...s, actions: [...s.actions, { subject: 'b', kind: 'holdhands', with: 'a', start: .5, duration: 3 }] }, by = standsOf(visit, saved, 4).get('b');
  assert.ok(by.visits && by.y <= bed.base - .1 && by.x > lie.head[0], 'a visitor stands in front of the bed, past the face');
  assert.equal(bedsOf({ ...s, matchView: { at: { a: { x: 0, y: 1 } } } }, saved).size, 0, 'moved by hand they lie where they were put');
});

test('whoever lies from the start of a shot indoors is in bed at once, and lying down later takes a moment, not the whole shot', () => {
  const lying = (start, duration, t) => buildStage(stage([actor('a', 0)], [{ ...lie, start, duration }]), { characters: [], models: [room], movements: [], effects: [], cast: ['a'] }, 'Cinematic Cartoon 3D', t, 8, [], 360, 640, true).figures[0].lying;
  assert.equal(lying(.2, 7, .1), 1);
  assert.equal(lying(2, 6, 1.9), 0); assert.equal(lying(2, 6, 3.5), 1);
});

test('a hand held in bed meets the other hand, and the visitor stands behind the bed beside the chest, whichever way the person lies', () => {
  for (const face of [1, -1]) {
    const hold = { subject: 'b', kind: 'holdhands', with: 'a', start: .5, duration: 6 }, st = stage([actor('a', 0, { face }), actor('b', 2.4 * face)], [lie, hold]), models = [room];
    const designs = { characters: [], models, movements: [], effects: [], cast: ['a', 'b'] }, figures = buildStage(st, designs, 'Cinematic Cartoon 3D', 3.5, 8, [], 360, 640, true).figures, [a, b] = figures.map(f => ({ ...JSON.parse(f.key)[0], x: f.x }));
    const at = p => worldPoint(p, [p.reach.x, p.reach.y]), [p, q] = [at(a), at(b)];
    assert.ok(Math.hypot(p[0] - q[0], p[1] - q[1]) < .002 && p[1] > 1.6, JSON.stringify([p, q]));
    assert.ok(Math.sign(b.x) === face && Math.abs(b.x) < 1.2, 'beside the chest, on the side of the feet');
    assert.equal(Math.sign(a.face), face); assert.equal(Math.sign(b.face), -face);
    const world = cutoutsFor({ style: 'Cinematic Cartoon 3D', designs, stage: st }, 8, 3.5, 720).cutouts, z = id => world.find(c => c.id === id).position[2];
    assert.ok(z('b') < z('a'), 'behind the bed');
  }
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { setDown, layTable } from '../app/shared/stick/placement.mjs';
import { cleanModels } from '../app/shared/stick/models.mjs';
import { designKey } from '../app/shared/stick/designs.mjs';
import { stickDesignSchema, stickDesignPrompt } from '../app/server/creative/stick-design.mjs';

const box = (id, name, w, h, size) => ({ id, name, category: 'object', shapes: [{ type: 'rect', color: '#223344', points: [-w / 2, 0, w / 2, h], width: .1, glow: false }], ...(size ? { size } : {}) });
const put = (model, prop = {}, where = 'room') => { const p = setDown([{ model: model.id, x: 0, y: 0, scale: 1, front: true, ...prop }], [model], where).props[0], [x1, y1, x2, y2] = model.shapes[0].points; return { ...p, w: (x2 - x1) * p.scale, h: (y2 - y1) * p.scale }; };

test('a phone with a name in any language is drawn hand-sized when its design says it is held in a hand', () => {
  for (const name of ['Lumang telepono ni Nanay', 'Gammel mobil', '電話']) {
    const p = put(box('a', name, 2.7, 4.9, 'hand'), { holder: 'marco' }, 'village');
    assert.ok(p.w <= .76 && p.h <= .96, `${name}: ${p.w} x ${p.h}`);
  }
});

test('a phone and a report are small by their name too, however tall they were designed', () => {
  for (const [name, size] of [['Telepono', 'hand'], ['Phone'], ['Unang ulat medikal', 'table'], ['Bagong ulat medikal', 'hand'], ['Medical report']]) {
    const p = put(box('a', name, 1.8, 4.6, size), { holder: 'marco' });
    assert.ok(p.w <= .76 && p.h <= .96, `${name}: ${p.w} x ${p.h}`);
  }
  assert.ok(put(box('a', 'Telepono', 1.8, 3.9, 'hand')).h <= .76, 'a phone is smaller than a sheet of paper');
  assert.equal(put(box('a', 'Mga dekorasyong papel', 3.2, 1.8, 'arms')).w, 1.6, 'paper decorations are not a sheet of paper');
});

test('things used at a table are set on one, and a big box is only made carryable', () => {
  assert.ok(put(box('a', 'Dalawang plato', 4.3, .8, 'table')).y > 1);
  const gift = put(box('a', 'Malaking regalo', 2.7, 2.6, 'arms'));
  assert.ok(gift.w <= 1.61 && gift.h <= 1.61);
  assert.equal(gift.y, 0);
});

test('whatever is held never hides a face, even when its design calls it big; furniture on the floor keeps its size', () => {
  const chair = box('a', 'Upuan', 3, 4, 'big');
  assert.ok(put(chair, { holder: 'marco' }).h <= 1.61);
  assert.equal(put(chair).scale, 1);
});

test('a planned size that is already smaller is kept', () => assert.equal(put(box('a', 'Telepono', 1, 1, 'hand'), { scale: .2 }).scale, .2));

test('designs made before keep their picture and their approval', () => {
  const old = box('a', 'Gammel mobil', 2.7, 4.9);
  assert.equal(put(old, { holder: 'marco' }).scale, 1);
  assert.equal(designKey(cleanModels([old])[0]), designKey({ id: 'a', name: 'Gammel mobil', shapes: old.shapes, category: 'object' }));
  assert.equal(cleanModels([{ ...old, size: 'enormous' }])[0].size, undefined);
  assert.equal(cleanModels([{ ...old, size: 'hand' }])[0].size, 'hand');
});

test('the painted table takes a thing planned at table height by its size too', () => {
  const plates = box('a', 'Dalawang plato', 4.3, .8, 'table');
  assert.equal(layTable([{ model: 'a', x: 0, y: .7, scale: .9, front: true }], [plates]).props[0].y, 0);
});

test('the design request asks for the real size of every object', () => {
  const item = stickDesignSchema(['a']).properties.models.items;
  assert.ok(item.required.includes('size'));
  assert.deepEqual(item.properties.size.enum, ['palm', 'hand', 'table', 'arms', 'big']);
  assert.match(stickDesignPrompt({ props: [{ id: 'a', name: 'Telepono', description: 'x' }], environments: [], characters: [] }, { ids: ['a'] }), /size is how big the thing is in real life/);
});

test('a shot of only the thing keeps it as large as planned, so its screen can be read', async () => {
  const { buildStage } = await import('../app/shared/stick/build.mjs');
  const designs = { characters: [], models: [box('a', 'Telepono', 2.2, 4.5, 'hand')], movements: [], effects: [], cast: ['m'] };
  const tall = actors => { const stage = { environment: 'room', shot: 'close', focus: actors.length ? 'm' : 'a', camera: 'static', time: 'day', actors, objects: [], actions: [], props: [{ model: 'a', x: 0, y: 0, scale: 1, front: true }] };
    return JSON.stringify(buildStage(stage, designs, 'Storytime Stickman', 0, 3, [], 360, 640, true).things.find(i => i.model === 'a').key); };
  const alone = tall([]), withSomeone = tall([{ id: 'm', x: 0, face: 1, scale: 1, color: '#ffffff' }]);
  assert.match(alone, /,1,/);
  assert.notEqual(alone, withSomeone);
});

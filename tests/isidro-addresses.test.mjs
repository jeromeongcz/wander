import assert from 'node:assert/strict';
import test from 'node:test';
import {builtInWorlds,cleanWorld} from '../app/shared/worlds/world.mjs';

test('San Isidro streets and houses have unique names that survive world validation',()=>{
  const world=builtInWorlds[0].world,roads=world.items.filter(i=>i.type==='road'),houses=world.items.filter(i=>i.type==='house');
  assert.equal(roads.length,19);assert.equal(houses.length,201);
  assert.equal(roads[0].label,'Diamond Street');assert.equal(roads[1].label,'Opal Street');
  assert.equal(new Set(roads.map(i=>i.label)).size,roads.length);
  assert.equal(new Set(houses.map(i=>i.label)).size,houses.length);
  assert.ok(houses.every(i=>i.label));
  assert.ok(houses.filter(i=>!i.story).every(i=>roads.some(r=>r.label===i.street)));
  assert.deepEqual(cleanWorld(world),world);
});

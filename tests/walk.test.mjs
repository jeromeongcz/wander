import assert from 'node:assert/strict';
import test from 'node:test';
import {builtInWorlds} from '../app/shared/worlds/world.mjs';
import {walkMap} from '../app/shared/worlds/walk.mjs';

const world=builtInWorlds[0].world,map=walkMap(world),home=world.items.find(i=>i.story);
const points=way=>way.slice(1).flatMap((q,i)=>Array.from({length:40},(_,k)=>[way[i][0]+(q[0]-way[i][0])*k/40,way[i][1]+(q[1]-way[i][1])*k/40]));
test('from the street into the bedroom goes through the doors, never a wall',()=>{
  const way=map.path([0,6.8],[home.x-7.8,home.z+.6]);assert.ok(way);
  for(const [x,z] of points(way))assert.ok(!map.blocked(x,z),`through something at ${x},${z}`);
  assert.ok(map.height(home.x,home.z)>0);
});
test('the river is crossed only on a bridge',()=>{
  const way=map.path([0,-73],[-60,-108]);assert.ok(way);
  const crossing=points(way).filter(([,z])=>z<-83&&z>-89);
  assert.ok(crossing.length&&crossing.every(([x])=>[10,54].some(b=>Math.abs(x-b)<3)),'crossed away from a bridge');
  assert.ok(map.blocked(-20,-87));
});

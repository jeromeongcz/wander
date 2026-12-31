import assert from 'node:assert/strict';
import test from 'node:test';
import {cleanWorld} from '../app/shared/worlds/world.mjs';
import {localPoint,roomViews,stageTransform} from '../app/shared/worlds/room-layout.mjs';
import {placesIn} from '../app/shared/worlds/spots.mjs';
import {walkMap} from '../app/shared/worlds/walk.mjs';
import {spotsOf} from '../app/shared/worlds/view.mjs';

test('any turned house can keep three rooms through world validation',()=>{
  const house={type:'house',x:20,z:12,turn:Math.PI/2,rooms:true,label:'Opal 1'};
  const world=cleanWorld({name:'One family',items:[house]});
  assert.equal(world.items[0].rooms,true);
  assert.deepEqual(cleanWorld(world),world);
  const places=placesIn(world);
  for(const view of roomViews){
    const room=places.find(p=>p.key===view.room);
    assert.ok(room);
    const [x,z]=localPoint(house,view.x,view.z);
    assert.ok(Math.abs(room.x-x)<1e-9&&Math.abs(room.z-z)<1e-9);
    assert.equal(room.turn,house.turn);
    assert.equal(room.room,view.room);
  }
  const kitchen=places.find(p=>p.key==='kitchen'),aligned=stageTransform(kitchen,3),c=Math.cos(aligned.angle),s=Math.sin(aligned.angle);
  assert.ok(Math.abs(kitchen.x*c+kitchen.z*s+aligned.x)<1e-9);
  assert.ok(Math.abs(-kitchen.x*s+kitchen.z*c+aligned.z-3)<1e-9);
  const fly=spotsOf(world).Kitchen,[wx,wz]=localPoint(house,-.9,1.95);
  assert.ok(Math.abs(fly[0].x-wx)<1e-9&&Math.abs(fly[0].z-wz)<1e-9);
  assert.equal(fly.length,3);
});

test('a turned house has passable doors, blocked walls and a path into its bedroom',()=>{
  const house={type:'house',x:20,z:12,turn:Math.PI/2,rooms:true},map=walkMap({items:[house]});
  assert.equal(map.blocked(...localPoint(house,1.45,2.2)),false);
  assert.equal(map.blocked(...localPoint(house,0,2.2)),true);
  assert.ok(map.path(localPoint(house,1.45,4),localPoint(house,-7.85,.95))?.length>2);
});

test('two houses with rooms have distinct room spots',()=>{
  const world={items:[{type:'house',x:0,z:0,rooms:true,label:'Opal 1'},{type:'house',x:24,z:0,turn:.4,rooms:true,label:'Ruby 2'}]};
  const places=placesIn(world);
  assert.equal(places.filter(p=>p.room).length,6);
  assert.ok(places.some(p=>p.key==='house-1-kitchen'&&p.label==='Kitchen, Ruby 2'));
  assert.ok(spotsOf(world)['Kitchen, Ruby 2']);
});

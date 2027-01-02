import test from 'node:test';
import assert from 'node:assert/strict';
import {world,at} from './world-room-scale-fixture.mjs';
import {solidVolumes} from '../app/shared/worlds/walk.mjs';
import {townStand} from '../app/shared/worlds/stage-frame.mjs';
import {WORLD_PERSON_SCALE,worldPersonScale} from '../app/shared/worlds/person-scale.mjs';
import {DINING_X,KITCHEN_CHAIR_X} from '../app/shared/worlds/room-layout.mjs';
import {townCamera} from '../app/shared/stick3d/town.mjs';

const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,`${a} != ${b}`);
test('house dimensions leave a wider table aisle and preserve the chair approach',()=>{
  const solids=solidVolumes(world),table=solids.find(v=>v.id==='opal-1/solid/10'),
    chair=solids.find(v=>v.id==='opal-1/kitchen/furniture/chair'),
    counter=solids.find(v=>v.id==='opal-1/solid/11');
  close(table.x,DINING_X);close(chair.x,KITCHEN_CHAIR_X);
  close((table.x-table.w/2)-(-2.7+.08),.68);
  close((table.z-table.d/2)-(counter.z+counter.d/2),1.16);
  close((chair.z-chair.w/2)-(table.z+table.d/2),.38);
});
test('indoor stage depth is not compressed into the old 0.85-unit strip',()=>{
  const town={at},z=10,back=townStand(town,[0,0,z-4],z),front=townStand(town,[0,0,z+4],z);
  close(front[2]-back[2],3.96);
  close(worldPersonScale({scale:1}),WORLD_PERSON_SCALE);
});
test('wide room camera is deterministic and leaves an explicit view intact',()=>{
  const cam={position:[0,2,15],target:[0,1,5],fov:40},actors=[{x:0,z:5},{x:1,z:6}],
    opts={stage:{shot:'wide',intent:'hold'},actors};
  assert.deepEqual(townCamera({at},cam,10,opts),townCamera({at},cam,10,opts));
  const directed=townCamera({at},cam,10,{...opts,stage:{...opts.stage,view3d:{angle:10}}});
  assert.deepEqual(directed.target,cam.target);
});

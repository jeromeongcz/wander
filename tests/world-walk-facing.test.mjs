import test from 'node:test';
import assert from 'node:assert/strict';
import {pathHeading,facingFor,walkingViews} from '../app/shared/worlds/walk-facing.mjs';
import {walkMap} from '../app/shared/worlds/walk.mjs';

test('walking into the scene faces away from the camera',()=>{
  const camera={position:[0,2,6],target:[0,1,0]};
  const heading=pathHeading([[0,2],[0,-2]],.5);
  assert.equal(facingFor(heading,camera).view,'back');
  assert.equal(facingFor(pathHeading([[0,-2],[0,2]],.5),camera).view,'front');
  assert.equal(facingFor(pathHeading([[-2,0],[2,0]],.5),camera).view,'side');
});
test('route facing follows the current leg and yields to a later turn',()=>{
  const town={at:{x:0,z:0}},layout={streetZ:0},stage={actions:[
    {subject:'ben',kind:'walk'},{subject:'ben',kind:'turn',start:4}]},
    nav={routes:{0:{start:1,duration:2,points:[[0,2],[0,0],[2,0]]}}},
    camera={position:[0,2,6],target:[0,1,0]};
  assert.equal(walkingViews(town,layout,stage,nav,{},camera,1.5).ben.view,'back');
  assert.equal(walkingViews(town,layout,stage,nav,{},camera,2.5).ben.view,'side');
  assert.equal(walkingViews(town,layout,stage,nav,{},camera,4.5).ben,undefined);
});
test('paths end at the exact requested point without a grid snap',()=>{
  const map=walkMap({items:[{type:'road',x:0,z:0,w:10,d:3}]});
  const start=[0,0],end=[1.11,.07],path=map.path(start,end);
  assert.deepEqual(path[0],start);
  assert.deepEqual(path.at(-1),end);
});

test('stationary characters turn toward each other across room depth',()=>{
  const town={at:{x:0,z:0}},layout={streetZ:0,actors:[{id:'A',x:0,depth:0},{id:'B',x:0,depth:2}]};
  const stage={actions:[{subject:'A',with:'B',kind:'hug',start:0,duration:2}]};
  const views=walkingViews(town,layout,stage,{routes:{}},{},{position:[0,2,6],target:[0,1,0]},1);
  assert.equal(views.A.view,'back');
  assert.ok(views.B);
});

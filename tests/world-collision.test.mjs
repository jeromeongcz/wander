import test from 'node:test';
import assert from 'node:assert/strict';
import {withinReach,sweptSeparation,timedPath,bodyConflicts,worldMotionWarnings} from '../app/shared/worlds/collision.mjs';
import {walkMap} from '../app/shared/worlds/walk.mjs';
import {layout3d} from '../app/shared/stick3d/layout.mjs';

test('reach checks height, distance and actor size',()=>{
  assert.equal(withinReach([0,0,0],[.55,.8,0]),true);
  assert.equal(withinReach([0,0,0],[2,.8,0]),false);
  assert.equal(withinReach([0,0,0],[.2,4,0]),false);
  assert.equal(withinReach([0,0,0],[.85,.8,0],.5),false);
});
test('moving bodies collide between samples and pauses count',()=>{
  assert.equal(sweptSeparation([-1,0],[1,0],[0,-1],[0,1]).distance,0);
  const a=timedPath([[-1,0],[1,0]],0,2),b=timedPath([[0,-1],[0,1]],0,2);
  assert.equal(bodyConflicts({a,b},{a:.2,b:.2},2).length,1);
  const later=timedPath([[0,-1],[0,1]],2,4);
  assert.deepEqual(bodyConflicts({a,b:later},{a:.2,b:.2},4),[]);
  const stopped=timedPath([[0,0]],0,4);
  assert.equal(bodyConflicts({a,stopped},{a:.2,stopped:.2},4).length,1);
});
test('continuous clearance checks rotated solid furniture between endpoints',()=>{
  const map=walkMap({items:[{type:'house',x:0,z:0,w:4,d:1,turn:Math.PI/4}]});
  assert.equal(map.blockedAt(0,0),true);
  assert.equal(map.clearSegment([-4,0],[4,0]),false);
  assert.equal(map.clearSegment([-4,4],[4,4]),true);
});
test('world motion preflight reports routes through solids',()=>{
  const world={items:[{type:'house',x:0,z:0,w:1,d:1}]},stage={
    actors:[{id:'a',x:0,scale:1}],actions:[{subject:'a',kind:'walk',start:0,duration:2}]};
  const layout=layout3d(stage),town={at:{x:0,z:0}},stand=()=>[-2,0,layout.streetZ];
  const nav={routes:{0:{kind:'walk',start:0,duration:2,points:[[-2,layout.streetZ],[2,layout.streetZ]]}}};
  assert.match(worldMotionWarnings(world,town,stage,layout,stand,nav,{}).join(' '),/crosses/);
});

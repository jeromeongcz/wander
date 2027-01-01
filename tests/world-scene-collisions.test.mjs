import test from 'node:test';
import assert from 'node:assert/strict';
import {sweptBoxes,sceneCollisionWarnings} from '../app/shared/worlds/scene-collisions.mjs';
import {solidVolumes} from '../app/shared/worlds/walk.mjs';
import {layout3d} from '../app/shared/stick3d/layout.mjs';
import {townStand} from '../app/shared/worlds/stage-frame.mjs';

const box=(x,z,turn=0,bottom=0,top=1,w=1,d=1)=>({x,z,turn,bottom,top,w,d});
test('sweeps catch fast crossings, rotated boxes and vertical separation',()=>{
  assert.notEqual(sweptBoxes(box(-4,0),box(4,0),box(0,0,Math.PI/4),box(0,0,Math.PI/4)),null);
  assert.equal(sweptBoxes(box(-4,0,0,2,3),box(4,0,0,2,3),box(0,0),box(0,0)),null);
  assert.equal(sweptBoxes(box(0,0,0,1,2),box(0,0,0,1,2),box(0,0),box(0,0)),null);
  assert.notEqual(sweptBoxes(box(0,0,0,2,3),box(0,0,0,0,1),box(0,0),box(0,0)),null);
  assert.equal(sweptBoxes(box(-4,3),box(4,3),box(0,0),box(0,0)),null);
});
test('world solids expose rotated named furniture and low surfaces',()=>{
  const world={items:[{id:'home',type:'house',rooms:true,x:0,z:0,turn:Math.PI/4}]};
  const volumes=solidVolumes(world),table=volumes.find(v=>v.id==='home/living/furniture/coffee-table');
  assert.ok(table);assert.equal(table.turn,Math.PI/4);assert.ok(table.top<1.2);
});
test('an unlabelled walk through a building is reported',()=>{
  const world={items:[{id:'wall',type:'house',x:0,z:0,w:1,d:1}]};
  const stage={actors:[{id:'a',x:-4,face:1,scale:1}],objects:[],actions:[{subject:'a',kind:'walk',start:0,duration:2,targetX:4}]};
  const warnings=sceneCollisionWarnings(world,{at:{x:0,z:0}},stage,layout3d(stage),townStand,{}, {},[],2);
  assert.match(warnings.join(' '),/a and house collide/);
});
test('two free-moving characters are checked between their start and end',()=>{
  const world={items:[]},stage={actors:[{id:'a',x:-2,depth:0,face:1,scale:1},{id:'b',x:2,depth:0,face:-1,scale:1}],
    objects:[],actions:[{subject:'a',kind:'walk',start:0,duration:2,targetX:2},{subject:'b',kind:'walk',start:0,duration:2,targetX:-2}]};
  assert.match(sceneCollisionWarnings(world,{at:{x:0,z:0}},stage,layout3d(stage),townStand,{}, {},[],2).join(' '),/a and b collide/);
});
test('an authored moving vehicle cannot pass through a stationary person',()=>{
  const world={items:[]},stage={actors:[{id:'a',x:0,depth:.5,face:1,scale:1}],
    objects:[{id:'car',model:'car-model',x:-5,y:0,depth:.5,scale:1,face:1,riders:[]}],
    actions:[{subject:'car',kind:'drive',start:0,duration:2,targetX:5}]};
  const models=[{id:'car-model',name:'Van',category:'land',shapes:[{type:'rect',points:[-2,0,2,2]}],parts:[]}];
  assert.match(sceneCollisionWarnings(world,{at:{x:0,z:0}},stage,layout3d(stage),townStand,{}, {},models,2).join(' '),/a and Van collide/);
});


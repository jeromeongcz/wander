import test from 'node:test';
import assert from 'node:assert/strict';
import {worldDoors,doorInterval,doorOpenings,doorAmount} from '../app/shared/worlds/doors.mjs';
import {worldRoutes} from '../app/shared/worlds/navigation.mjs';
import {layout3d} from '../app/shared/stick3d/layout.mjs';
import {townStand} from '../app/shared/worlds/stage-frame.mjs';

test('door positions follow rotated houses and crossing intervals are continuous',()=>{
  const doors=worldDoors({items:[{id:'home',type:'house',rooms:true,x:10,z:20,turn:Math.PI/2}]});
  assert.equal(doors.length,2);
  assert.ok(Math.abs(doors[0].at[0]-12.2)<1e-8);
  assert.ok(Math.abs(doors[0].at[1]-18.55)<1e-8);
  assert.deepEqual(doorInterval([-2,0],[2,0],[0,0],1),[.25,.75]);
  assert.equal(doorInterval([-2,3],[2,3],[0,0],1),null);
});
test('door opens ahead of entry, stays open in the threshold and closes after passage',()=>{
  const spans=[[1,2]];
  assert.equal(doorAmount(spans,0),0);
  assert.ok(doorAmount(spans,.75)>0);
  assert.equal(doorAmount(spans,1.5),1);
  assert.equal(doorAmount(spans,3),0);
  assert.equal(doorAmount([[1,Infinity]],20),1);
});
test('resolved world walks drive only the approached door',()=>{
  const world={items:[{id:'home',type:'house',rooms:true,x:0,z:0}]},
    at={key:'outside',x:1.45,z:4.5,y:0,turn:0},
    stage={actors:[{id:'ben',x:0,scale:1}],actions:[
      {subject:'ben',kind:'walk',start:1,duration:3,targetX:1,worldTarget:'home/door/kitchen'}]};
  const layout=layout3d(stage),nav=worldRoutes(world,{at},stage,layout,townStand);
  assert.deepEqual(nav.warnings,[]);
  const doors=doorOpenings(world,{at},stage,layout,nav,{});
  assert.ok(doors['home/door/kitchen']);
  assert.equal(doorAmount(doors['home/door/kitchen'],4),1);
  assert.equal(doors['home/door/living'],undefined);
});

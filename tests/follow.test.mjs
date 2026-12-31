import test from 'node:test';
import assert from 'node:assert/strict';
import {validateStage} from '../app/shared/stick/stage.mjs';

test('following is walking after somebody, stopping a step behind',()=>{
  const stage={environment:'village',actors:[{id:'noel',x:-1},{id:'lia',x:-4}],actions:[{subject:'noel',kind:'walk',targetX:3,start:0,duration:3},{subject:'lia',kind:'follow',with:'noel',start:1,duration:3}]};
  const [,lia]=validateStage(stage,{seconds:5,characterIds:['noel','lia'],title:'t'}).actions;
  assert.deepEqual([lia.kind,lia.targetX,lia.with],['walk',1.6,undefined]);
});

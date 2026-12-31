import test from 'node:test';
import assert from 'node:assert/strict';
import {validateStage,handKinds} from '../app/shared/stick/stage.mjs';

test('sweeping needs no thing and is work done with the hands',()=>{
  const [a]=validateStage({environment:'room',actors:[{id:'lia',x:0}],actions:[{subject:'lia',kind:'sweep',start:0,duration:3}]},{seconds:4,characterIds:['lia'],title:'t'}).actions;
  assert.equal(a.kind,'sweep');assert.ok(handKinds.includes('sweep'));
});

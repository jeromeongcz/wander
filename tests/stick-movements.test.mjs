import test from 'node:test';
import assert from 'node:assert/strict';
import {cleanMovements} from '../app/shared/stick/movements.mjs';

const move=(arms,lean=.8)=>cleanMovements([{id:'open_tin',name:'Open lunch tin',type:'human',seconds:1,
  frames:[0,1].map(at=>({at,...Object.fromEntries(['leftUpper','leftLower','rightUpper','rightLower'].map(k=>[k,arms])),lean,head:lean,crouch:0,lift:0,shift:0}))}])[0].frames[0];

test('a lean or nod never folds the body over',()=>{
  const f=move(0);
  assert.ok(f.lean<=.35&&f.head<=.35);
});
test('arms all pushed to the limit become hands working in front',()=>{
  const f=move(3.3);
  for(const k of ['leftUpper','rightUpper'])assert.ok(Math.abs(f[k])<.6,k);
  assert.ok(f.leftLower>1&&f.rightLower<-1,'the forearms come together');
});
test('a real raised-arm movement is kept',()=>{
  const cheer=cleanMovements([{id:'cheer',seconds:1,frames:[{at:0},{at:1,leftUpper:-2.9,rightUpper:2.9,leftLower:-3,rightLower:3}]}])[0];
  assert.equal(cheer.frames[1].rightUpper,2.9);
});

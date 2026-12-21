import test from 'node:test';
import assert from 'node:assert/strict';
import {effectKinds,cleanEffects,effectNodes,effectFor} from '../app/shared/stick/effects.mjs';

const view={x:0,y:2,width:12,height:7};
test('every kind draws shapes that move with time and repeat, from time alone',()=>{
  for(const kind of effectKinds){
    const design=effectFor(kind),at=t=>JSON.stringify(effectNodes(design,t,view),(_,v)=>typeof v==='number'?Math.round(v*1e6)/1e6:v);
    assert.ok(effectNodes(design,0,view).length,kind);
    assert.notEqual(at(0),at(.37),kind+' moves');
    assert.equal(at(.37),at(.37),kind+' is a function of time');
    assert.equal(at(.37),at(.37+8/design.speed),kind+' repeats');
  }
});
test('settings are clamped and unknown effects dropped',()=>{
  const [only,...rest]=cleanEffects([{id:'effect-rain',kind:'rain',color:'red',density:9,size:-1,speed:100,angle:-90,opacity:4},{id:'x',kind:'lava'},{id:'bad id',kind:'snow'}]);
  assert.deepEqual(rest,[]);
  assert.deepEqual([only.density,only.size,only.speed,only.angle,only.opacity],[1,.25,2,270,1]);
  assert.match(only.color,/^#/);
  assert.equal(effectFor('none'),null);assert.equal(effectFor('flicker'),null);
});
test('the project’s own design of an effect wins over the default',()=>{
  const designs={effects:[{id:'effect-snow',kind:'snow',density:.1,color:'#ff0000'}]};
  assert.equal(effectFor('snow',designs).color,'#ff0000');
  assert.ok(effectNodes(effectFor('snow',designs),0,view).length<effectNodes(effectFor('snow'),0,view).length);
});

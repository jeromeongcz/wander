import test from 'node:test';
import assert from 'node:assert/strict';
import {contactOnPlane,contactTargets,plateAtHand,rimOffset} from '../app/shared/worlds/contact.mjs';
import {WORLD_SCALE as S} from '../app/shared/stick3d/layout.mjs';
import {rigPose,standard} from '../app/shared/stick/rig.mjs';

const actor={id:'ben',x:0,z:0},camera=[0,2,6];
test('a world point projects onto the same camera ray as the hand',()=>{
  const point=[.3,1,.5],at=contactOnPlane(point,actor,camera);
  assert.ok(Math.abs(at[0]*S-.3*6/5.5)<1e-8);
  assert.ok(Math.abs(at[1]*S-(2+(1-2)*6/5.5))<1e-8);
  assert.equal(contactOnPlane([1,1,6],actor,camera),null);
});
test('plate contact is aimed only during the authored reach',()=>{
  const town={placement:{bindings:{p:{x:.3,y:1,z:.2,providedId:'plate'}},destinations:{p:{x:1,y:1,z:0}}}};
  const stage={actions:[{kind:'pickup',subject:'ben',object:'p',start:0,duration:1},{kind:'putdown',subject:'ben',object:'p',start:2,duration:1}]};
  assert.deepEqual(contactTargets(town,stage,[actor],camera,0,1.5),{});
  const target=contactTargets(town,stage,[actor],camera,0,.4).ben.right;
  assert.equal(target.weight,1);
  assert.ok(target.point.every(Number.isFinite));
  assert.equal(contactTargets(town,stage,[actor],camera,0,2.46).ben.right.weight,1);
});
test('plate center follows the rendered hand, with a rim offset',()=>{
  const p=plateAtHand([1,2],actor,camera);
  assert.deepEqual(p,[S+rimOffset,2*S+.025,0]);
});
test('contact preserves the lengths of both arm segments',()=>{
  const pose={actor:{scale:1},t:0,x:0,face:1,feet:[{x:-.2,y:.17},{x:.2,y:.17}],stride:0,gait:0,
    gesture:{wave:0,point:0,shrug:0,talk:0,nod:0},sitting:0,worldContact:{right:{point:[1,1],weight:.7}}};
  const {right:r}=rigPose(pose),len=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
  assert.ok(Math.abs(len(r.shoulder,r.elbow)-standard.arm[0])<1e-8);
  assert.ok(Math.abs(len(r.elbow,r.hand)-standard.arm[1])<1e-8);
});

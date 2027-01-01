import test from 'node:test';
import assert from 'node:assert/strict';
import {contactOnPlane,contactTargets,plateAtHand,gripOffset,objectGrips} from '../app/shared/worlds/contact.mjs';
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
  assert.ok(Math.abs(p[0]-(S+.08))<1e-8);
  assert.equal(p[1],2*S+.025);assert.equal(p[2],0);
});
test('contact preserves the lengths of both arm segments',()=>{
  const pose={actor:{scale:1},t:0,x:0,face:1,feet:[{x:-.2,y:.17},{x:.2,y:.17}],stride:0,gait:0,
    gesture:{wave:0,point:0,shrug:0,talk:0,nod:0},sitting:0,worldContact:{right:{point:[1,1],weight:.7}}};
  const {right:r}=rigPose(pose),len=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
  assert.ok(Math.abs(len(r.shoulder,r.elbow)-standard.arm[0])<1e-8);
  assert.ok(Math.abs(len(r.elbow,r.hand)-standard.arm[1])<1e-8);
});

test('object grips use the shape and distinguish handles and two-handed objects',()=>{
  const stage={props:[{model:'cup',instance:'c',scale:1},{model:'bag',instance:'b',scale:1},{model:'book',instance:'k',scale:1}]};
  const models=[{id:'cup',name:'Cup',shapes:[{type:'rect',points:[-.2,0,.2,.5]}]},
    {id:'bag',name:'Bag',shapes:[{type:'rect',points:[-.3,0,.3,.8]}]},
    {id:'book',name:'Book',shapes:[{type:'rect',points:[-.7,0,.7,.2]}]}];
  const grips=objectGrips(stage,models);
  assert.equal(grips.c.kind,'around');
  assert.equal(grips.b.kind,'handle');
  assert.equal(grips.k.both,true);
  assert.ok(gripOffset(grips.k,-1)[0]<gripOffset(grips.k,1)[0]);
});

test('a drawn cup follows its chosen hand and lands on the destination',async()=>{
  const {townCutouts}=await import('../app/shared/stick3d/town.mjs');
  const grip={kind:'around',box:[-.2,0,.2,.5],both:false},
    placement={bindings:{c:{x:1,y:.84,z:0}},destinations:{c:{x:2,y:.88,z:-1}}};
  const town={at:{key:'kitchen',room:'kitchen',half:2,doors:[]},placement},stage={props:[{model:'cup',instance:'c'}],actions:[
    {subject:'ben',kind:'pickup',object:'c',start:0,duration:1},
    {subject:'ben',kind:'putdown',object:'c',targetAnchor:'dest',start:1,duration:1}]};
  const cut=[{id:'prop0',thing:'cup',of:'ben',position:[0,0,0],grip,staticPicture:{key:'cup',picture:{}}}],
    actors=[{id:'ben',x:0,z:2}],hands={ben:{left:[0,2],right:[0,3]}};
  const at=t=>townCutouts(town,cut,{models:[{id:'cup',name:'Cup'}]},stage,2,t,actors,hands,actors,camera,[],{c:-1})[0];
  assert.equal(at(1).key,'cup');
  assert.ok(Math.abs(at(1).position[1]-(2-.225)*S)<1e-8);
  assert.deepEqual(at(2).position,[2,.88,1]);
});

test('a wide carried object is centered between both hands',async()=>{
  const {objectAtHands}=await import('../app/shared/worlds/contact.mjs');
  const grip={kind:'sides',box:[-.6,0,.6,.4],both:true};
  const left={left:[-1,2],right:[1,2]},right={left:[-2,3],right:[2,3]};
  const a=objectAtHands(left,actor,camera,grip),b=objectAtHands(right,actor,camera,grip);
  assert.equal(a[0],0);assert.equal(b[0],0);assert.ok(b[1]>a[1]);
  assert.equal(objectAtHands({left:left.left},actor,camera,grip),null);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import {actorPose} from '../app/shared/stick/motion.mjs';
import {rigPose} from '../app/shared/stick/rig.mjs';
import {worldFloor,walkMap} from '../app/shared/worlds/walk.mjs';
import {localPoint} from '../app/shared/worlds/room-layout.mjs';

const actor={id:'ben',x:0,face:1,scale:1,seed:1};
const scene={actions:[{subject:'ben',kind:'walk',start:0,duration:3,targetX:5}],cues:[],duration:3};
function pose(t,depth){
  const a={...actor,walkDepth:depth};
  return rigPose({...actorPose(a,scene,t),actor:a});
}
test('depth walking keeps knees on their own tracks and alternates foot lift',()=>{
  let lifted=0;
  for(let t=.1;t<2.9;t+=.04){
    const p=pose(t,1);
    assert.ok(Math.abs(p.kneeL[0]-p.hipL[0])<.04);
    assert.ok(Math.abs(p.kneeR[0]-p.hipR[0])<.04);
    assert.ok(p.ankL[0]<p.ankR[0]);
    if(Math.abs(p.ankL[1]-p.ankR[1])>.08)lifted++;
  }
  assert.ok(lifted>5);
});
test('side walking retains the original sagittal stride',()=>{
  const a=pose(.7,0),b=pose(.7,1);
  assert.ok(Math.abs(a.ankL[0]-a.ankR[0])>Math.abs(b.ankL[0]-b.ankR[0]));
});
test('forward and backward depth walks project the feet in opposite directions',()=>{
  const a={...actor,walkDepth:1,walkToward:1},b={...actor,walkDepth:1,walkToward:-1};
  const at=q=>rigPose({...actorPose(q,scene,.7),actor:q});
  const front=at(a),back=at(b);
  assert.ok(Math.abs(front.p1.y-back.p1.y)+Math.abs(front.p2.y-back.p2.y)>.01);
});
test('the porch and steps use their actual floor heights on rotated houses',()=>{
  const house={id:'home',type:'house',rooms:true,x:4,z:8,turn:Math.PI/2},world={items:[house]};
  const floor=(x,z)=>worldFloor(world,...localPoint(house,x,z));
  assert.equal(floor(1.45,1.8),.2);
  assert.equal(floor(1.45,3.2),.25);
  assert.equal(floor(1.45,3.8),.155);
  assert.equal(floor(1.45,4.1),.06);
  assert.equal(floor(1.45,4.5),0);
  assert.equal(walkMap(world).height(...localPoint(house,1.45,3.2)),.25);
});

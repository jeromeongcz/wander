import assert from 'node:assert/strict';
import {test} from 'node:test';
import {actorPose} from '../app/shared/stick/motion.mjs';
import {rigPose} from '../app/shared/stick/rig.mjs';
import {cameraPose} from '../app/shared/stick/camera.mjs';
import {artTreatment,defaultTreatment} from '../app/shared/stick/treatment.mjs';
import {cleanCharacters,cleanModels} from '../app/shared/stick/models.mjs';

const actor={id:'a',x:-2,scale:1,seed:1,color:'#d5a64e'};
const scene={duration:4,actors:[actor],cues:[],camera:'track',actions:[{subject:'a',kind:'walk',start:0,duration:3,targetX:2}]};

test('a walk ends on target with planted feet',()=>{
  const end=actorPose(actor,scene,3.5);
  assert.equal(end.x,2);assert.ok(end.feet.every(f=>f.y===.17));
});
test('the same time gives the same pose, joints and camera',()=>{
  assert.deepEqual(rigPose(actorPose(actor,scene,1.2)),rigPose(actorPose(actor,scene,1.2)));
  assert.deepEqual(cameraPose(scene,1.2,1280,720),cameraPose(scene,1.2,1280,720));
});
test('styles are keyed by the names the project stores',()=>{
  assert.equal(artTreatment('Bold Line Stickman','actor'),defaultTreatment);
  for(const name of ['Minimal Line Stickman','Hand-Drawn Stickman','Graphic Novel Stickman','Monochrome Stickman'])
    assert.notEqual(artTreatment(name,'actor'),defaultTreatment,name);
});
test('invalid AI shapes are dropped',()=>{
  assert.deepEqual(cleanModels([{id:'m',shapes:[{type:'code',color:'red',points:[]}]}]),[]);
  assert.deepEqual(cleanCharacters([{id:'c',head:[],torso:[]}]),[]);
});

test('a close shot on a wide prop keeps all of it in a portrait frame',()=>{
  const prop={id:'p',lo:-1.4,hi:1.4,top:2.2,at:()=>({x:0,margin:1.4})};
  const framed={duration:4,actors:[actor],objects:[prop],cues:[],camera:'static',shot:'close',focus:'p',actions:[]};
  for(const [w,h] of [[360,640],[768,432]]){
    const view=cameraPose(framed,1,w,h);
    assert.ok(view.visibleWidth>=2*1.4,`prop is cut off in ${w}x${h}: ${view.visibleWidth} wide for a 2.8 wide prop`);
  }
});

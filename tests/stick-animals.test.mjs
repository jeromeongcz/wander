import assert from 'node:assert/strict';
import {test} from 'node:test';
import {actorPose} from '../app/shared/stick/motion.mjs';
import {cameraPose} from '../app/shared/stick/camera.mjs';
import {buildStage,styles} from '../app/shared/stick/build.mjs';

const actor={id:'a',x:-2,scale:1,seed:1,color:'#d5a64e',head:[1.05,1.75]};
const scene=actions=>({duration:6,actors:[actor],cues:[],camera:'static',actions:actions.map(a=>({subject:'a',...a}))});
const shape={type:'ellipse',color:'#ff0000',points:[0,0,1,.5],width:.1};
const design=type=>({id:'a',type,skin:'#e8b991',footColor:'#3a3038',browColor:'#2a2028',eyes:{x:.36,y:0,size:.14},mouth:{y:-.42,width:.2},limbs:Object.fromEntries(['upperArm','forearm','thigh','shin'].map(k=>[k,{color:'#e8b991',width:.13}])),hairBack:[shape],head:[shape],hairFront:[shape],torso:[shape]});
const draw=(type,actions,t)=>JSON.stringify(buildStage({environment:'village',effect:'none',camera:'static',actors:[actor],actions:actions.map(a=>({subject:'a',...a})),props:[]},{characters:[design(type)],models:[],movements:[],effects:[]},styles[0],t,6,[],1280,720).nodes);

test('a bird takes off, keeps flapping, and only comes down when told to land',()=>{
  const fly={kind:'fly',start:0,duration:4,targetX:2,height:3};
  assert.ok(actorPose(actor,scene([fly]),2).altitude>0);
  assert.notEqual(actorPose(actor,scene([fly]),2).flap,actorPose(actor,scene([fly]),2.1).flap);
  assert.equal(actorPose(actor,scene([fly]),5).altitude,3);
  assert.notEqual(actorPose(actor,scene([fly]),5).flap,0);
  const landed=actorPose(actor,scene([{...fly,land:true}]),5);
  assert.equal(landed.altitude,0);assert.equal(landed.flap,0);assert.equal(landed.x,2);
});
test('a jump leaves the ground and returns to it',()=>{
  const s=scene([{kind:'jump',start:0,duration:1,height:1}]);
  assert.ok(actorPose(actor,s,.5).altitude>.9);assert.equal(actorPose(actor,s,1.5).altitude,0);
});
test('sit and lie lower the body until the animal stands',()=>{
  const s=scene([{kind:'lie',start:0,duration:1},{kind:'stand',start:3,duration:1}]);
  assert.equal(actorPose(actor,s,2).lying,1);assert.equal(actorPose(actor,s,5).lying,0);
  for(const type of ['quadruped','bird'])for(const kind of ['sit','lie'])
    assert.notEqual(draw(type,[{kind,start:0,duration:1}],2),draw(type,[],2),type+kind);
});
test('flight and jumps change the drawing, but not for fish or legless animals',()=>{
  const jump=[{kind:'jump',start:0,duration:2,height:1}];
  assert.notEqual(draw('quadruped',jump,1),draw('quadruped',[],1));
  for(const type of ['fish','legless'])assert.equal(draw(type,jump,1),draw(type,[],1),type);
});
test('the camera keeps a high flier in frame',()=>{
  const view=cameraPose(scene([{kind:'fly',start:0,duration:4,targetX:6,height:4}]),4,1280,720);
  assert.ok(view.y+360/view.zoom>5);assert.ok(Math.abs(6-view.x)<=640/view.zoom);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import {findOpening,lidAt} from '../app/shared/stick/opening.mjs';
import {buildStage,styles} from '../app/shared/stick/build.mjs';

const tin={id:'tin',name:'Lunch tin',shapes:[{type:'rect',color:'#6f9a97',points:[-1,0,1,1.2],width:0}]};
const actors=[{id:'a',x:-.8,scale:1}],actions=[{subject:'a',kind:'custom',start:1,duration:1,movement:'open_tin'}];
const props=[{model:'tin',x:.5,y:0,scale:1,front:true}];

test('an opening movement beside a tin takes the tin in front of the one opening it',()=>{
  const found=findOpening(props,[tin],actors,actions);
  assert.equal(found.props[0].x,-.8);assert.equal(found.actor,'a');
  assert.equal(findOpening(props,[tin],actors,[{...actions[0],movement:'wave_hello'}]),null);
  assert.equal(findOpening([{...props[0],x:5}],[tin],actors,actions),null,'too far to be the one meant');
});
test('the lid is shut before, lifts during and stays open after',()=>{
  assert.equal(lidAt(actions[0],.5).open,0);
  const half=lidAt(actions[0],1.5);
  assert.ok(half.open>0&&half.open<1&&half.grip>.9);
  assert.deepEqual([lidAt(actions[0],2.8).open,lidAt(actions[0],2.8).grip],[1,0]);
});
test('both hands rise with the lid',()=>{
  const stage={environment:'room',effect:'none',camera:'static',shot:'medium',focus:'a',actors:[{id:'a',x:-.8,face:1,scale:1,color:'#d5a64e'}],
    actions:[{subject:'a',kind:'sit',start:0,duration:.5},...actions],props};
  const designs={characters:[],models:[tin],movements:[{id:'open_tin',type:'human',seconds:1,frames:[0,1].map(at=>({at,leftUpper:0,leftLower:0,rightUpper:0,rightLower:0,lean:0,head:0,crouch:0,lift:0,shift:0}))}],effects:[]};
  const drawn=t=>JSON.stringify(buildStage(stage,designs,styles[0],t,3,[],1280,720).nodes);
  assert.ok(drawn(.2).includes('#6f9a97'));
  assert.notEqual(drawn(1.3),drawn(1.8));
});

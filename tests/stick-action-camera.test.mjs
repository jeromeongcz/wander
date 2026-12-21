import test from 'node:test';
import assert from 'node:assert/strict';
import {buildStage,styles} from '../app/shared/stick/build.mjs';
import {validateStage,stageSchema} from '../app/shared/stick/stage.mjs';

const actors=[{id:'a',x:-3,face:1,scale:1,color:'#d5a64e'},{id:'b',x:3,face:-1,scale:1,color:'#c56a66'}];
const stage=action=>({environment:'village',effect:'none',camera:'static',actors,props:[],actions:[{subject:'b',kind:'wave',start:1,duration:2,...action}]});
const none={characters:[],models:[],movements:[],effects:[]};
const view=(action,t)=>buildStage(stage(action),none,styles[0],t,4,[],1280,720).view;

test('an action with its own shot size frames who is doing it, only while it runs',()=>{
  const wide=view({},2);
  assert.ok(view({shot:'close'},2).zoom>wide.zoom);
  assert.equal(view({shot:'medium'},2).x,3);
  assert.deepEqual([view({shot:'close'},.5),view({shot:'close'},3.5)],[view({},.5),view({},3.5)]);
});
test('an action camera move runs over the action, not the whole shot',()=>{
  const at=t=>view({shot:'medium',camera:'zoom'},t).zoom;
  assert.ok(at(2.9)>at(1.05)*1.08);
});
test('a saved action keeps its framing and a wrong value is refused',()=>{
  const check=action=>validateStage(stage(action),{characterIds:['a','b'],seconds:4}).actions[0];
  assert.deepEqual([check({shot:'close',camera:'pan'}).shot,check({shot:'close',camera:'pan'}).camera],['close','pan']);
  assert.throws(()=>check({shot:'huge'}),/shot/);
  assert.ok(stageSchema.properties.actions.items.properties.shot);
});

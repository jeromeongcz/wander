import assert from 'node:assert/strict';
import {test} from 'node:test';
import {validateStage} from '../app/shared/stick/stage.mjs';

const actor=id=>({id,x:0,face:1,scale:1,color:'#d5a64e'});
const stage=actions=>({environment:'room',actors:[actor('mara'),actor('lina')],actions});
const check=actions=>validateStage(stage(actions),{characterIds:['mara','lina'],seconds:8}).actions;
const act=(kind,extra)=>({subject:'mara',kind,start:0,duration:2,...extra});

test('a look at a thing or at oneself is dropped, not fatal to the shot',()=>{
  assert.deepEqual(check([act('look',{at:'lunch tin'}),act('look',{at:'mara'}),act('look',{}),act('look',{at:'lina'}),act('smile')]),[act('look',{at:'lina'}),act('smile')]);
});
test('actions that move a partner still need one',()=>{
  assert.throws(()=>check([act('hug',{with:'lunch tin'})]),/needs another character/);
});

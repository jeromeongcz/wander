import assert from 'node:assert/strict';
import test from 'node:test';
import {app} from './helpers/app-fixtures.mjs';
import {sequenceControlFixture} from './helpers/sequence-control-fixture.mjs';

test('the caption style accepts a mode and highlight and refuses unknown ones',async t=>{
  const f=await app(t),s=await sequenceControlFixture(f,{shotLengths:[4,3,3,2],duration:12,audio:true});
  const save=style=>f.post(s.scope+'/caption-style',{scope:'project',targetId:'',revision:0,style});
  for(const style of [{mode:'shout'},{mode:7},{highlight:'gold'},{highlight:'#12345'}])assert.equal((await save(style)).status,400,JSON.stringify(style));
  assert.equal((await save({mode:'karaoke',highlight:'#ffd54a'})).status,200);
  const saved=(await f.get(s.scope)).body.captions.styles.find(x=>x.scope==='project');
  assert.deepEqual([saved.style.mode,saved.style.highlight],['karaoke','#ffd54a']);
});

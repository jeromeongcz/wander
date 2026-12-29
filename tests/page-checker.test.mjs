// The checks draw with the graphics chip, and go on with the processor when it fails.
import assert from 'node:assert/strict';
import test from 'node:test';
import {createPageChecker} from '../app/server/page-checker.mjs';

const processor='--use-angle=swiftshader';
/** Stand-in browsers. `answer(name,onProcessor)` is what the page says. */
function browsers(answer,opens=()=>{}){
  const seen={opened:[],closed:0,asked:[]};
  const withPage=createPageChecker({address:()=>'http://app',launch:async args=>{
    const slow=args.includes(processor);seen.opened.push(slow?'processor':'chip');opens(slow);
    return {close:async()=>{seen.closed++;},newPage:async()=>({setDefaultTimeout(){},goto:async()=>{},waitForFunction:async()=>{},evaluate:async(_job,name)=>{seen.asked.push(name);return answer(name,slow);}})};
  }});
  return {seen,go:(work,signal=new AbortController().signal)=>withPage(signal,work)};
}
const two=async ask=>[await ask('one'),await ask('two')];

test('the graphics chip does everything while it works',async()=>{
  const {seen,go}=browsers(name=>name+'!');
  assert.deepEqual(await go(two),['one!','two!']);assert.deepEqual(seen.opened,['chip']);assert.equal(seen.closed,1);
});
for(const [what,fail] of [['breaks off',()=>{throw new Error('Target closed');}],['cannot draw',()=>({findings:[{line:'plays',text:'WebGL is unavailable, so the 3D picture cannot be drawn.'}]})]])
  test(`a chip that ${what} halfway: the same question goes to the processor, which stays`,async()=>{
    const {seen,go}=browsers((name,slow)=>name==='two'&&!slow?fail():name+(slow?' on the processor':''));
    assert.deepEqual(await go(async ask=>[...await two(ask),await ask('three')]),['one','two on the processor','three on the processor']);
    assert.deepEqual(seen.opened,['chip','processor']);assert.deepEqual(seen.asked,['one','two','two','three']);assert.equal(seen.closed,2);
  });
test('a browser that does not open with the chip opens without it',async()=>{
  const {seen,go}=browsers(name=>name,slow=>{if(!slow)throw new Error('no chip');});
  assert.deepEqual(await go(two),['one','two']);assert.deepEqual(seen.opened,['chip','processor']);
});
test('a fault that is not the chip’s is reported after one more try',async()=>{
  const {seen,go}=browsers(()=>{throw new Error('oops');});
  await assert.rejects(go(two),/oops/);assert.deepEqual(seen.asked,['one','one']);assert.equal(seen.closed,2);
});
test('a cancelled check is not asked again',async()=>{
  const cancel=new AbortController(),{seen,go}=browsers(()=>{cancel.abort();throw new Error('Target closed');});
  await assert.rejects(go(two,cancel.signal),{name:'AbortError'});assert.deepEqual(seen.opened,['chip']);assert.equal(seen.closed,1);
});

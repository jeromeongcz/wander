import test from 'node:test';
import assert from 'node:assert/strict';
import {generateLongSequencePlan} from '../app/server/creative/continuation.mjs';
import {bindMouth} from '../app/server/sequence/audio.mjs';

test('long sequence plan uses bounded continuation and exact ordered scene timing',async()=>{
  const prompts=[];
  const draft=await generateLongSequencePlan({config:{duration:150,sceneCount:10},signal:new AbortController().signal,prompt:'brief',progress(){},
    async generate(prompt,schema){
      prompts.push(prompt);
      const count=Number(/exactly (\d+) scenes/.exec(prompt)[1]);
      assert.ok(schema.properties.scenes);
      const scenes=Array.from({length:count},(_,i)=>({title:'Scene '+prompts.length+'-'+i,seconds:15}));
      return {result:prompts.length===1?{schemaVersion:2,characters:[],environments:[],scenes}:JSON.stringify({scenes}),usage:{output:20}};
    }});
  assert.equal(prompts.length,3);
  assert.equal(draft.result.scenes.length,10);
  assert.equal(draft.usage.output,60);
});
test('a broken batch never makes a second provider request',async()=>{
  let calls=0;
  await assert.rejects(generateLongSequencePlan({config:{duration:180},signal:new AbortController().signal,prompt:'brief',progress(){},
    async generate(){calls++;return {result:{scenes:[]}};}}),/incomplete scene timing/);
  assert.equal(calls,1);
});
test('recorded visemes bind only to the matching speaker and clip to audio length',()=>{
  const frames=[{}, {}, {}];
  const output=bindMouth({layers:[{kind:'mouth',subjectId:'a',frames},{kind:'mouth',subjectId:'b',frames}]},
    [{kind:'dialogue',subjectId:'a',start:.5,duration:1,visemes:[[0,.2,'X'],[.2,1.1,'F']]}]);
  assert.deepEqual(output.layers[0].mouthCues,[{start:.5,end:.7,frame:0},{start:.7,end:1.5,frame:2}]);
  assert.equal(output.layers[1].mouthCues,undefined);
});

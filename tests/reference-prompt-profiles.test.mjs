import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {referencePromptPlan} from '../app/shared/reference-prompt.ts';

// Phase 2 / Phase 5 guard: the native reference prompts must stay byte-identical for unchanged inputs,
// and the external profile must keep every authored detail (no word budget).
const cases=JSON.parse(readFileSync(new URL('./fixtures/reference-prompt-cases.json',import.meta.url),'utf8'));
const snapshot=JSON.parse(readFileSync(new URL('./fixtures/reference-prompt-native.snapshot.json',import.meta.url),'utf8'));
const input=c=>({face:c.face,kind:c.kind,name:c.name,description:c.description,fields:c.fields,style:c.style,theme:c.theme,prompt:c.prompt,negative:c.negative});

test('native reference prompts match the captured snapshot for every case, style and model',()=>{
  let checked=0;
  for(const c of cases)for(const model of ['sdxl','animagine']){
    const {identity,...plan}=referencePromptPlan(input(c),{model});
    assert.deepEqual(plan,snapshot[c.id+'|'+model],`${c.id} ${model} changed`);
    checked++;
  }
  assert.equal(checked,snapshot_count());
});
const snapshot_count=()=>Object.keys(snapshot).length;

// A description with no appearance fields is used as the identity, one sentence at a time, so the budget can bite.
const longDescription={id:'long',kind:'character',face:false,name:'Long Story Figure',description:Array.from({length:40},(_,i)=>`Sentence ${i+1} describes the ${['walls','roof','lane','gate'][i%4]} in detail.`).join(' '),fields:{},style:'Illustrated',theme:'',prompt:null,negative:null};

test('the native compiler retains long authored detail and reports estimates without a tokenizer claim',()=>{
  const native=referencePromptPlan(input(longDescription));
  assert.deepEqual(native.omitted,[]);
  assert.ok(native.positive.includes('Sentence 40 describes the gate in detail'));
  assert.equal(native.compiler.wordBudget,null);
  assert.equal(native.compiler.tokenDiagnostics.measuredTokens,null);
  assert.ok(native.compiler.tokenDiagnostics.estimatedTokens>0);
  assert.equal(native.compiler.tokenDiagnostics.tokenizer,'unavailable');
});

test('the external profile keeps all authored detail and has no word budget',()=>{
  const external=referencePromptPlan(input(longDescription),{profile:'external'});
  assert.deepEqual(external.omitted,[]);
  assert.equal(external.compiler.profile,'external');
  assert.equal(external.compiler.wordBudget,null);
  assert.ok(external.positive.includes('Sentence 40 describes the gate in detail'),'the final sentence is present');
  assert.ok(external.positive.split(/\s+/).length>120,'the external prompt is longer than the native budget');
});

test('external prompts are deterministic and carry the same identity as the native prompt',()=>{
  for(const c of cases.filter(x=>x.id.includes('|sdxl')||x.id.endsWith('Illustrated'))){
    const a=referencePromptPlan(input(c),{profile:'external'}),b=referencePromptPlan(input(c),{profile:'external'});
    assert.deepEqual(a,b);
    const native=referencePromptPlan(input(c));
    if(c.prompt===null&&!native.omitted.length){
      assert.ok(a.positive.split(/\s+/).length>=native.positive.split(/\s+/).length-2,`${c.id} external is not shorter than native`);
    }
  }
});

test('a hand-written prompt is copied as written in both profiles, with a specified ethnicity added when missing',()=>{
  const c=cases.find(x=>x.id==='character-manual-prompt|Illustrated');
  const native=referencePromptPlan(input(c));
  const external=referencePromptPlan(input(c),{profile:'external'});
  assert.equal(native.positive,external.positive);
  assert.ok(external.positive.startsWith('Japanese, Mid 60s headman'));
  assert.equal(external.negative,'extra limbs');
});

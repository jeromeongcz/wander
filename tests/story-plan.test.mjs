import test from 'node:test';
import assert from 'node:assert/strict';
import {planProblems} from '../app/shared/story-plan.mjs';
import {writeStoryPlan} from '../app/server/creative/story-plan.mjs';
import {breath,narrativePrompt} from '../app/server/creative/staged.mjs';
import {configDefault} from '../app/shared/creative.ts';

const scenes=Array.from({length:10},(_,i)=>({scene:i+1,happens:'x',feeling:'y',tension:i===7?5:2,silence:''}));
const good={shape:'mystery',scenes,secrets:[{question:'Where does he go?',truth:'t',asked:1,answered:9,clues:[{scene:2,what:'a bag'},{scene:4,what:'a receipt'}]}]};

test('a plan that earns its turns passes, and a rushed one says why',()=>{
  assert.deepEqual(planProblems(good),[]);
  const rushed=planProblems({...good,secrets:[{question:'Who is he?',truth:'t',asked:4,answered:5,clues:[]}]}).join(' ');
  for(const said of ['right after it is asked','needs two clues','Keep the biggest answer'])assert.match(rushed,new RegExp(said));
  assert.deepEqual(planProblems({shape:'quiet story',scenes,secrets:[]}),[]);
});
test('a weak plan is asked for once more, with what was wrong',async()=>{
  const asked=[],answers=[{...good,secrets:[]},good];
  const plan=await writeStoryPlan(async prompt=>{asked.push(prompt);return answers[asked.length-1];},{premise:'p'},()=>{});
  assert.equal(asked.length,2);assert.match(asked[1],/Nothing is held back/);assert.deepEqual(plan.problems,[]);
});
test('a planned story asks for room to breathe instead of filling every second',()=>{
  const p={premise:'p',kind:'Story',title:'',format:'9:16'},write=plan=>narrativePrompt(p,{...configDefault,duration:60},undefined,null,plan);
  assert.match(write(null),/fill nearly all/);assert.match(write(good),/about two thirds/);assert.doesNotMatch(write(good),/fill nearly all/);
});

test('a reaction leaves silence around the words, only when there is time',()=>{
  assert.equal(breath('react',8,5),1.5);assert.equal(breath('react',4,12),0);assert.equal(breath('confront',8,5),0);assert.equal(breath(undefined,8,5),0);
});

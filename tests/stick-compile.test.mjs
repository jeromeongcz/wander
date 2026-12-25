import assert from 'node:assert/strict';
import {test} from 'node:test';
import {compileShots} from '../app/server/sequence/assemble.mjs';
import {sequenceReadiness} from '../app/shared/sequence-readiness.ts';
import {clearFrom,drawStage} from '../app/shared/stick/draw.ts';

const stage=extra=>({environment:'village',effect:'none',camera:'static',actors:[{id:'a',x:0,face:1,scale:1,color:'#d5a64e'}],actions:[],props:[],...extra});
const shot=(id,extra)=>({id,title:id,seconds:2,fields:{},camera:'static',sequences:[],stage:stage(extra)});
const draft={scenes:[{production:{id:'sc',shots:[shot('one'),shot('two',{transition:'Fade'})]}}],stickDesigns:{characters:[{id:'a'},{id:'unused'}],models:[{id:'unused'}],movements:[],effects:[]}};

test('a shot drawn by the stage needs no pictures and carries what it draws',()=>{
  const [one,two]=compileShots(draft,{sequences:[]},[],{style:'Minimal Line Stickman'});
  assert.equal(one.stick.style,'Minimal Line Stickman');assert.equal(one.stick.previous,undefined);
  assert.deepEqual(one.stick.designs.characters.map(c=>c.id),['a']);assert.deepEqual(one.stick.designs.models,[]);
  assert.equal(two.stick.previous.stage.transition,undefined);assert.equal(two.stick.previous.seconds,2);
  assert.deepEqual(sequenceReadiness(draft.scenes[0].production.shots[0],'standard'),[]);
});
test('a chosen head shape reaches the shots its person is in, and other projects compile as before',()=>{
  const made=(heads,style)=>compileShots({...draft,characters:[{name:'A',identity:{id:'a',fields:{}}}],stickDesigns:{...draft.stickDesigns,...(heads?{heads}:{})}},{sequences:[]},[],{style})[0].stick.designs;
  assert.deepEqual(made({a:'oval',unused:'long'},'Cinematic Cartoon').heads,{a:'oval'});
  assert.ok(!('heads' in made(null,'Cinematic Cartoon')));assert.ok(!('heads' in made({a:'oval'},'Bold Line Stickman')));
});
test('without WebGL the shot fails with a clear error, never a black picture',t=>{
  globalThis.document={createElement:()=>({getContext:()=>null,addEventListener(){},removeEventListener(){},style:{}})};
  t.after(()=>{delete globalThis.document});
  const [one]=compileShots({...draft,stickDesigns:undefined},{sequences:[]},[],{});
  assert.throws(()=>drawStage({},640,360,one,0),/WebGL/);
});
test('a preview at rest shows a shot after its transition, not the black start of a fade',()=>{
  const at=(transition,seconds=5)=>clearFrom({seconds,stick:{stage:{transition}}});
  assert.equal(at('Fade'),.6);assert.equal(at('Dip to black',.9),.3);assert.equal(at('Cut'),0);assert.equal(at(undefined),0);assert.equal(clearFrom({seconds:5}),0);
});

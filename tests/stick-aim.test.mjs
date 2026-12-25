// The camera looks at the person the plan names, and a feeling stays on the face until the next one.
import assert from 'node:assert/strict';
import test from 'node:test';
import {aimAtNamed} from '../app/shared/stick/aim.mjs';
import {actorPose} from '../app/shared/stick/motion.mjs';
import {compileShots} from '../app/server/sequence/assemble.mjs';

const cast={n:'Nico',m:'Nanay Mercy',p:'Pinsan ni Nico',b:'Ben'},names=new Map(Object.entries(cast)),actors=Object.keys(cast).map((id,i)=>({id,x:i,face:1,scale:1,color:'#d5a64e'}));
const focus=(text,extra)=>aimAtNamed({actors,focus:text,...extra},names).focus;

test('a name, a part of a name or a phrase around it becomes the ID of that person',()=>{
  assert.deepEqual(['Ben','mukha ni Mercy','NANAY MERCY','Pinsan ni Nico','Nico'].map(text=>focus(text)),['b','m','m','p','n']);
  assert.equal(aimAtNamed({actors,over:'Ben'},names).over,'b');
});
test('an ID, a prop, several people or nobody is left as it is',()=>{
  for(const text of ['b','Ben at Nanay Mercy','ang bakanteng upuan','Benita'])assert.equal(focus(text),text);
  assert.equal(focus('baso-ni-ben',{props:[{model:'baso-ni-ben'}]}),'baso-ni-ben');
  assert.equal(focus('Ben',{actors:actors.slice(0,2)}),'Ben','not on screen');
});
test('a saved close shot of the wrong person is put right, and one that already shows the right person compiles as before',()=>{
  const compile=stage=>compileShots({characters:Object.entries(cast).map(([id,name])=>({name,identity:{id,fields:{}}})),scenes:[{production:{id:'s',shots:[{id:'q',title:'q',seconds:2,fields:{},camera:'static',sequences:[],stage}]}}]},{sequences:[]},[],{style:'Storytime Stickman'})[0].stick.stage;
  const stage={environment:'village',effect:'none',camera:'static',actors,actions:[],props:[],shot:'close'};
  assert.equal(compile({...stage,focus:'mukha ni Mercy'}).focus,'m');
  for(const same of [{focus:'Nico'},{focus:'Ben',shot:'medium'},{focus:'b'}])assert.deepEqual(compile({...stage,...same}),{...stage,...same});
});
test('a feeling stays, weaker, until the next one; a laugh passes',()=>{
  const feel=(actions,t)=>actorPose(actors[0],{duration:8,actors,cues:[],actions:actions.map(([kind,start,duration])=>({subject:'n',kind,start,duration}))},t).gesture;
  const sad=t=>feel([['sad',1,1],['smile',5,1]],t);
  assert.equal(sad(.9).sad,0);assert.ok(sad(1.5).sad>.95);assert.ok(sad(4).sad>.5&&sad(4).sad<.7);assert.equal(sad(5.5).sad,0);assert.ok(sad(7.9).smile>.5);
  assert.equal(feel([['laugh',1,1]],4).laugh,0);assert.equal(feel([['smile',1,1],['surprised',3,1]],6).smile,0,'the smile does not come back');
  for(let t=0,last=sad(0).sad;t<8;t+=1/30){const now=sad(t).sad;assert.ok(Math.abs(now-last)<.35,`jump at ${t}`);last=now;}
});

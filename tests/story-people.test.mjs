// People read from the story's own words, on the same skeleton, and a finished plan can switch to it as it is.
import assert from 'node:assert/strict';
import test from 'node:test';
import {storyLook,storyPeople} from '../app/shared/stick/hints.mjs';
import {buildStage,cinematic,storytime,styles} from '../app/shared/stick/build.mjs';
import {stickProject} from './helpers/stick-project.mjs';

const who=(name,fields,description='')=>({name,description,identity:{id:name.toLowerCase().replace(/\W/g,''),fields}});
const mara=who('Mara',{Age:'early 30s','Physical appearance':'Slim build, pale circular face','Facial characteristics':'Round face, warm beige skin, no facial hair, small mole beside her left eye.',Hair:'Straight black hair tied in a low bun.',Clothing:'Vivid teal blouse, dark blue trousers, black sandals.'},"Nico's older sister");
const lita=who('Aunt Lita',{Age:'late 50s','Physical appearance':'Stocky build',Hair:'Short gray and black hair.',Clothing:'Vivid purple house dress and flat brown slippers.'});
test('a person is read from the story: hair, clothes, colours, skin, age and build',()=>{
  const m=storyLook(mara);
  assert.deepEqual([m.fem,m.cut,m.top,m.lower,m.topColor,m.lowerColor,m.mole,m.beard,m.moustache,m.old],[true,'bun','blouse','trousers','#12998f','#2b4170',true,false,false,false]);
  const l=storyLook(lita);assert.deepEqual([l.old,l.cut,l.top,l.lower,l.topColor],[true,'curly','dress','dress','#8347a8']);assert.ok(l.build>m.build);
  const d=storyLook(who('Lolo Ben',{Age:'70',Hair:'Bald',Clothing:'White barong, black trousers','Facial characteristics':'brown skin, gray moustache, glasses'}));
  assert.deepEqual([d.fem,d.old,d.cut,d.glasses,d.moustache,d.long],[false,true,'bald',true,true,true]);
  const kid=storyLook(who('Jun',{Age:'9',Clothing:'Red cap, yellow t-shirt, blue shorts'},'a boy'));assert.deepEqual([kid.child,kid.cut,kid.lower],[true,'cap','shorts']);
});
test('people the story hardly describes still differ, and never fail',()=>{
  const looks=[0,1,2,3].map(i=>storyLook({name:'X'+i},i));assert.equal(new Set(looks.map(l=>l.hair+l.lowerColor)).size,4);
  assert.doesNotThrow(()=>storyLook(undefined));assert.deepEqual(storyPeople(undefined),{});
});
const actor=(id,x=0,o={})=>({id,x,face:1,scale:1,color:'#d5a64e',...o}),people=storyPeople([mara,lita]);
const draw=(stage,style=cinematic,over={},t=1)=>buildStage({environment:'stage',effect:'none',camera:'static',actors:[actor('mara')],actions:[],props:[],objects:[],comic:[],...stage},{characters:[],models:[],movements:[],effects:[],cast:['mara','auntlita'],people,...over},style,t,6,[],600,600).nodes;
const colors=n=>new Set(JSON.stringify(n).match(/#[0-9a-f]{6}/gi));
test('the figure wears what the story says; a picked hairstyle or an AI design changes only its part; animals stay animals',()=>{
  const c=colors(draw({}));for(const want of ['#12998f','#2b4170','#e6b88f','#1d1a22'])assert.ok(c.has(want),want);assert.ok(!c.has('#d5a64e'),'the plan colour is only for someone undescribed');
  assert.ok(colors(draw({actors:[actor('nobody')]})).has('#d5a64e'));
  assert.notDeepEqual(draw({},cinematic,{looks:{mara:1}}),draw({}));
  const design={id:'mara',type:'human',skin:'#8a5a3c',footColor:'#112233',browColor:'#000000',eyes:{x:.3,y:0,size:.1},mouth:{y:-.4,width:.2},limbs:{},hairBack:[],hairFront:[],head:[],torso:[{type:'rect',color:'#445566',points:[0,0,1,1],width:.1}]};
  const d=colors(draw({},cinematic,{characters:[design]}));assert.ok(d.has('#445566')&&d.has('#8a5a3c')&&d.has('#1d1a22'));
  const neck={type:'rect',color:'#8a5a3c',points:[0,0,1,1],width:.1};
  assert.ok(colors(draw({},cinematic,{characters:[{...design,torso:[neck,...design.torso]}]})).has('#445566'),'a bare neck drawn first is not the top');
  assert.notDeepEqual([...colors(draw({},cinematic,{characters:[{...design,type:'quadruped',hairBack:[],limbs:{thigh:{color:'#777777',width:.1},shin:{color:'#777777',width:.1}}}]}))],[...d]);
});
test('an approved plan switches style and 3D world without planning or recording anything again',async t=>{
  const f=await stickProject(t),path=`/projects/${f.id}/sequences`,before=await f.doc();
  assert.ok(before.approved&&before.staging.complete);
  await f.ok(path+'/artwork-style',{renderingStyle:storytime});await f.ok(path+'/artwork-style',{world3d:'Sculpted Line 3D'});
  const after=await f.doc(),sheet=await f.ok(path);
  assert.ok(after.approved&&after.staging.complete&&after.staging.scenes.every(s=>s.approved),JSON.stringify(after.staging));
  assert.deepEqual([sheet.renderingStyle,sheet.world3d],[storytime,'Sculpted Line 3D']);assert.deepEqual(after.draft.scenes,before.draft.scenes);
  const shot=(await f.ok(path+'/preview',{shotId:after.draft.scenes[0].production.shots[0].id,visualOnly:true})).shots[0];
  assert.equal(shot.stick.style,storytime);assert.equal(shot.stick.designs.people[f.who].hair,'#1d1a22');
  await f.ok(path+'/artwork-style',{world3d:null});assert.equal((await f.ok(path)).world3d,null);
  for(const bad of [{renderingStyle:'Oil'},{world3d:'nope'}])assert.equal((await f.call(path+'/artwork-style',bad)).status,400);
  assert.ok(styles.includes(storytime));
});

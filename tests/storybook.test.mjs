// Storybook Cartoon: people read from the story's own words, on the same skeleton, and a finished plan can switch to it as it is.
import assert from 'node:assert/strict';
import test from 'node:test';
import {storyLook,storyPeople} from '../app/shared/stick/hints.mjs';
import {grow,storyBody} from '../app/shared/stick/art/storybook.mjs';
import {buildStage,storybook,styles} from '../app/shared/stick/build.mjs';
import {actorPose} from '../app/shared/stick/motion.mjs';
import {rigPose} from '../app/shared/stick/rig.mjs';
import {cutoutsFor} from '../app/shared/stick3d/world.mjs';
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
const draw=(stage,style=storybook,over={},t=1)=>buildStage({environment:'stage',effect:'none',camera:'static',actors:[actor('mara')],actions:[],props:[],objects:[],comic:[],...stage},{characters:[],models:[],movements:[],effects:[],cast:['mara','auntlita'],people,...over},style,t,6,[],600,600).nodes;
const flat=n=>n.flatMap(x=>x.kind==='group'?flat(x.children):[x]),colors=n=>new Set(flat(n).map(x=>x.color));
test('the figure wears what the story says; a picked hairstyle or an AI design changes only its part; animals stay animals',()=>{
  const c=colors(draw({}));for(const want of ['#12998f','#2b4170','#e6b88f','#1d1a22'])assert.ok(c.has(want),want);assert.ok(!c.has('#d5a64e'),'the plan colour is only for someone undescribed');
  assert.ok(colors(draw({actors:[actor('nobody')]})).has('#d5a64e'));
  assert.notDeepEqual(draw({},storybook,{looks:{mara:1}}),draw({}));
  const design={id:'mara',type:'human',skin:'#8a5a3c',footColor:'#112233',browColor:'#000000',eyes:{x:.3,y:0,size:.1},mouth:{y:-.4,width:.2},limbs:{},hairBack:[],hairFront:[],head:[],torso:[{type:'rect',color:'#445566',points:[0,0,1,1],width:.1}]};
  const d=colors(draw({},storybook,{characters:[design]}));assert.ok(d.has('#445566')&&d.has('#8a5a3c')&&d.has('#1d1a22'));
  const neck={type:'rect',color:'#8a5a3c',points:[0,0,1,1],width:.1};
  assert.ok(colors(draw({},storybook,{characters:[{...design,torso:[neck,...design.torso]}]})).has('#445566'),'a bare neck drawn first is not the top');
  assert.notDeepEqual([...colors(draw({},storybook,{characters:[{...design,type:'quadruped',hairBack:[],limbs:{thigh:{color:'#777777',width:.1},shin:{color:'#777777',width:.1}}}]}))],[...d]);
});
test('every action, feeling and view draws finite shapes, in 2D and as a 3D cut-out',()=>{
  const kinds=['walk','run','wave','point','shrug','nod','talk','sit','smile','sad','fear','angry','surprised','cry','laugh','think','confused','tired','worried'];
  for(const id of ['mara','auntlita'])for(const kind of kinds)for(const t of [0,.4,1.3,2.9]){
    const nodes=flat(draw({actors:[actor(id)],actions:[{subject:id,kind,start:0,duration:3,targetX:2}]},storybook,{},t));
    for(const n of nodes)for(const v of [n.x,n.y,n.z,n.rx,n.ry,...(n.points??[]).flat(),...(n.a??[]),...(n.b??[])])if(v!==undefined)assert.ok(Number.isFinite(v),`${id} ${kind} ${t}`);
    assert.ok(nodes.length<330,`${nodes.length} shapes`);
  }
  assert.doesNotThrow(()=>draw({actors:[actor('mara',0,{view:'back'})]}));
  assert.equal(cutoutsFor({style:storybook,designs:{characters:[],models:[],movements:[],effects:[],people},stage:{environment:'room',effect:'none',camera:'static',actors:[actor('mara')],actions:[],props:[]}},4,1,720).cutouts.length,1);
});
test('its proportions reach the skeleton: feet on the ground, limbs their own length, and other styles as before',()=>{
  const s={actions:[],cues:[],duration:4},pose=body=>rigPose({...actorPose({...actor('a'),seed:1},s,1),...(body?{body}:{})}),b=storyBody(storyLook(mara)),r=pose(b),d=(p,q)=>Math.hypot(p[0]-q[0],p[1]-q[1]);
  assert.ok(Math.abs(d(r.right.shoulder,r.right.elbow)-b.arm[0])<1e-9&&Math.abs(d(r.hipL,r.kneeL)-b.leg[0])<.02&&Math.abs(r.ankL[1]-.17)<1e-9);
  assert.ok(r.head[1]>3.6);assert.ok(Math.abs(pose().head[1]-3.35)<.1);
});
test('the ink edge goes round a shape evenly, whichever way it was drawn',()=>{
  const square=[[0,0],[1,0],[1,1],[0,1]];
  for(const p of [square,[...square].reverse()]){const g=grow(p,.1),xs=g.map(q=>q[0]);assert.ok(Math.abs(Math.min(...xs)+.1)<.03&&Math.abs(Math.max(...xs)-1.1)<.03);}
});
test('an approved plan switches style and 3D world without planning or recording anything again',async t=>{
  const f=await stickProject(t),path=`/projects/${f.id}/sequences`,before=await f.doc();
  assert.ok(before.approved&&before.staging.complete);
  await f.ok(path+'/artwork-style',{renderingStyle:storybook});await f.ok(path+'/artwork-style',{world3d:'Sculpted Line 3D'});
  const after=await f.doc(),sheet=await f.ok(path);
  assert.ok(after.approved&&after.staging.complete&&after.staging.scenes.every(s=>s.approved),JSON.stringify(after.staging));
  assert.deepEqual([sheet.renderingStyle,sheet.world3d],[storybook,'Sculpted Line 3D']);assert.deepEqual(after.draft.scenes,before.draft.scenes);
  const shot=(await f.ok(path+'/preview',{shotId:after.draft.scenes[0].production.shots[0].id,visualOnly:true})).shots[0];
  assert.equal(shot.stick.style,storybook);assert.equal(shot.stick.designs.people[f.who].hair,'#1d1a22');
  await f.ok(path+'/artwork-style',{world3d:null});assert.equal((await f.ok(path)).world3d,null);
  for(const bad of [{renderingStyle:'Oil'},{world3d:'nope'}])assert.equal((await f.call(path+'/artwork-style',bad)).status,400);
  assert.ok(styles.includes(storybook));
});

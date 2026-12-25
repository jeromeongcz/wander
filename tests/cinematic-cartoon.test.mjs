// Cinematic Cartoon: people with real hands and film light, in the painted rooms of Storytime Stickman.
import assert from 'node:assert/strict';
import test from 'node:test';
import {buildStage,cinematic,drawsPeople,isPainted,storytime,styles} from '../app/shared/stick/build.mjs';
import {needsPaint} from '../app/shared/stick/paint.mjs';
import {actionKinds} from '../app/shared/stick/stage.mjs';
import {storyLook} from '../app/shared/stick/hints.mjs';
import {cuts} from '../app/shared/stick/art/cuts.mjs';
import {captionsOfStyle} from '../app/shared/caption-look.ts';
import {resolveRenderingStyle} from '../app/shared/rendering-styles.ts';
import {namesAnotherStyle} from '../app/server/creative/follow-selection.mjs';

const actors=[{id:'a',x:-1.4,face:1,scale:1,color:'#12998f'},{id:'b',x:1.4,face:-1,scale:1,color:'#f07b24'}];
const stage=(extra={})=>({environment:'room',effect:'none',camera:'static',shot:'medium',actors,actions:[],props:[],objects:[],comic:[],...extra});
const designs={characters:[],models:[],movements:[],effects:[],cast:['a','b']};
const build=(s,t=1,d=designs,style=cinematic)=>buildStage(s,d,style,t,8,[],720,1280);
// Items may be left out (null); a number that is not one, or words like NaN inside a path, may not.
const broken=v=>typeof v==='number'?!Number.isFinite(v):typeof v==='string'?/NaN|undefined|Infinity/.test(v):Array.isArray(v)?v.some(broken):!!v&&typeof v==='object'&&Object.values(v).some(broken);
const cup={model:'cup',x:0,y:0,scale:1,front:true,motion:'none'};
const person=look=>({...designs,people:{a:{...storyLook({name:'A'}),topColor:'#12998f',...look}}});

test('it is a painted style with people of its own',()=>{
  assert.ok(styles.includes(cinematic)&&drawsPeople(cinematic)&&isPainted(cinematic)&&isPainted(storytime));assert.equal(isPainted('Bold Line Stickman'),false);
  assert.ok(needsPaint(build(stage()).nodes));
  assert.notEqual(JSON.stringify(build(stage()).nodes),JSON.stringify(build(stage(),1,designs,storytime).nodes));
  assert.deepEqual(captionsOfStyle(cinematic),captionsOfStyle(storytime));
  assert.ok(resolveRenderingStyle(cinematic).positive);
  assert.ok(namesAnotherStyle('thin stick limbs',cinematic));assert.equal(namesAnotherStyle('full arms and legs',cinematic),false);
});
test('every action and feeling draws with real numbers',()=>{
  for(const kind of actionKinds.filter(k=>!['custom','drive','sail','path','fly','jump','lie'].includes(k)))for(const t of [0,.7,1.9]){
    const action={subject:'a',kind,start:0,duration:3,targetX:0,with:'b',at:'b',distance:1,object:'cup'};
    assert.ok(!broken(build(stage({actions:[action],props:[cup]}),t).nodes),kind+' at '+t);
  }
});
test('every hairstyle, age, piece of clothing and side of a person draws with real numbers',()=>{
  const kinds=[{},{child:true,fem:true,top:'dress',lower:'dress',pattern:'dots'},{old:true,glasses:true,beard:true,moustache:true,mole:true,long:true,top:'coat'},{fem:true,top:'blouse',lower:'skirt'},{child:true,lower:'shorts'}];
  for(const cut of ['bald','curly','messy','side','crew','cap','long','bob','ponytail','bun',...Object.keys(cuts)])for(const more of kinds)for(const view of [undefined,'back'])
    assert.ok(!broken(build(stage({actors:[{...actors[0],view}]}),1,person({cut,...more})).nodes),cut+JSON.stringify(more)+view);
});
test('a beard covers the jaw and is not drawn from behind',()=>{
  const drawn=(look,view)=>JSON.stringify(build(stage({actors:[{...actors[0],view}]}),1,person({cut:'crew',old:true,...look})).nodes);
  assert.notEqual(drawn({beard:true}),drawn({beard:false}));assert.equal(drawn({beard:true},'back'),drawn({beard:false},'back'));
});
test('strangers in a public place are drawn like the cast',()=>{
  const busy={...designs,strangers:{count:4,activity:'walk'}},only=style=>JSON.stringify(build(stage({environment:'village',actors:[]}),1,busy,style).nodes);
  assert.ok(!only(cinematic).includes('NaN'));assert.notEqual(only(cinematic),only(storytime));
});

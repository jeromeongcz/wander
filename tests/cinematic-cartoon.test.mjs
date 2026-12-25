// Cinematic Cartoon: people with real hands and film light, in the painted rooms of Storytime Stickman.
import assert from 'node:assert/strict';
import test from 'node:test';
import {buildStage,cinematic,drawsPeople,isPainted,storytime,styles} from '../app/shared/stick/build.mjs';
import {needsPaint} from '../app/shared/stick/paint.mjs';
import {actionKinds} from '../app/shared/stick/stage.mjs';
import {peopleOf,storyLook,storyPeople} from '../app/shared/stick/hints.mjs';
import {rigPose} from '../app/shared/stick/rig.mjs';
import {actorPose} from '../app/shared/stick/motion.mjs';
import {cinemaBody} from '../app/shared/stick/art/cinematic.mjs';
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
test('a grandfather nobody described gets a look of his own, and what the story says wins',()=>{
  const lolo=(name,fields)=>[{name,identity:{id:'a',fields}}],look=(name,fields)=>peopleOf(cinematic,lolo(name,fields)).a;
  const plain=look('Lolo Ben',{Age:'72'});assert.deepEqual([plain.beard,plain.moustache,plain.slippers,plain.top,plain.lower],[true,true,true,'blouse','trousers']);
  const told=look('Lolo Ben',{Age:'72','Facial characteristics':'clean-shaven',Clothing:'blue t-shirt, grey shorts, black shoes'});
  assert.deepEqual([told.beard,told.moustache,told.slippers,told.top,told.topColor,told.lower],[false,false,false,'tee','#3f74b8','shorts']);
  assert.equal(look('Mang Ben',{Age:'70'}).beard,false);
  for(const c of [lolo('Lola Rosa',{Age:'70'}),lolo('Ben',{Age:'30'})])assert.deepEqual(peopleOf(cinematic,c),storyPeople(c));
  assert.deepEqual(peopleOf(storytime,lolo('Lolo Ben',{Age:'72'})),storyPeople(lolo('Lolo Ben',{Age:'72'})));
});
test('the hands of somebody walking swing to opposite sides of the body, whichever way they go',()=>{
  for(const face of [1,-1]){
    const actor={...actors[0],x:0,face},scene={duration:6,actors:[actor],actions:[{subject:'a',kind:'walk',start:0,duration:6,targetX:4*face}],cues:[],camera:'static'};let widest=0;
    for(let t=1.5;t<4;t+=.05){
      const {left,right,face:f}=rigPose({...actorPose(actor,scene,t),body:cinemaBody({build:1})}),bend=a=>Math.sign((a.hand[0]-a.elbow[0])-(a.elbow[0]-a.shoulder[0])*.54/.62)*Math.sign(f);
      assert.equal(bend(left),1,'left elbow at '+t);assert.equal(bend(right),1,'right elbow at '+t);widest=Math.max(widest,Math.abs(left.hand[0]-right.hand[0]));
    }
    assert.ok(widest>1);
  }
});

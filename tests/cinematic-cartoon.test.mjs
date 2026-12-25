// Cinematic Cartoon: people with real hands and film light, in the painted rooms of Storytime Stickman.
import assert from 'node:assert/strict';
import test from 'node:test';
import {buildStage,cinematic,drawsPeople,isPainted,storytime,styles} from '../app/shared/stick/build.mjs';
import {readyHomes,readyOutdoors,readyPlaceOf,readyPlaces} from '../app/shared/stick/ready-places.mjs';
import {needsPaint} from '../app/shared/stick/paint.mjs';
import {actionKinds,validateStage} from '../app/shared/stick/stage.mjs';
import {peopleOf,storyLook,storyPeople} from '../app/shared/stick/hints.mjs';
import {rigPose} from '../app/shared/stick/rig.mjs';
import {actorPose} from '../app/shared/stick/motion.mjs';
import {cinemaBody} from '../app/shared/stick/art/cinematic.mjs';
import {cuts} from '../app/shared/stick/art/cuts.mjs';
import {captionsOfStyle} from '../app/shared/caption-look.ts';
import {resolveRenderingStyle} from '../app/shared/rendering-styles.ts';
import {stickDesignPrompt} from '../app/server/creative/stick-design.mjs';
import {narrativePrompt} from '../app/server/creative/staged.mjs';
import {configDefault} from '../app/server/creative/schema.mjs';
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
test('its own room, classroom, street and forest draw at every hour, with a chair under whoever sits',()=>{
  for(const environment of ['room','school','village','forest','stage'])for(const time of ['morning','day','sunset','night'])for(const effect of ['none','rain']){
    const drawn=build(stage({environment,time,effect})).nodes;assert.ok(!broken(drawn),environment+' '+time);
  }
  const sit={subject:'a',kind:'sit',start:0,duration:1},chairs=style=>JSON.stringify(build(stage({actions:[sit]}),3,designs,style).nodes).length-JSON.stringify(build(stage(),3,designs,style).nodes).length;
  assert.ok(chairs(cinematic)>chairs(storytime));
});
const rect=(color,...points)=>({type:'rect',color,points,width:0,glow:false}),line=(...points)=>({type:'line',color:'#123456',points,width:.05,glow:false});
const home={id:'home',name:'Home',category:'object',parts:[],seats:[],shapes:[rect('#d9b37c',-20,0,20,18),rect('#8a5a34',-20,-12,20,.1),line(-8,-1,8,-1.4),rect('#a0602f',-2,0,-.4,4.4),line(1,2,1.6,2.1),{type:'ellipse',color:'#ffe29a',points:[1,6,.4,.4],width:0,glow:true}]};
test('a place the story designed gets a real floor, panels on a bare door and soft lamp light, and other styles keep their own',()=>{
  const placed={...designs,models:[home]},s=stage({place:'home'}),text=JSON.stringify(build(s,1,placed).nodes),other=JSON.stringify(build(s,1,placed,storytime).nodes);
  assert.ok(!broken(build(s,1,placed).nodes));
  // The board line below the floor's edge goes; the small line on the wall stays.
  assert.ok(!text.includes('M-8 1 L8 1.4'));assert.ok(text.includes('M1 -2 L1.6 -2.1'));
  const bare=JSON.stringify(build(s,1,{...placed,models:[{...home,shapes:[...home.shapes,rect('#6b3c1c',-1.8,.4,-.6,2)]}]}).nodes);
  assert.ok(text.length>bare.length,'a door that has panels of its own gets no more');
  assert.notEqual(text,other);assert.deepEqual(build(s,1,placed).nodes,build(s,1,placed).nodes);
});
test('the AI is told the real sizes of a house and its door, in this style only',()=>{
  const draft={props:[],characters:[],environments:[{name:'Home',description:'x',identity:{id:'h',fields:{}}}]},ask=style=>stickDesignPrompt(draft,{ids:['place-h'],style,format:'9:16'});
  assert.match(ask(cinematic),/a door is 1\.5 to 1\.8 wide and 4\.2 to 4\.6 tall/);assert.match(ask(cinematic),/12 or more things/);assert.doesNotMatch(ask(storytime),/a door is 1\.5/);
});
test('the weather and the hour are seen: puddles outside, drops on the window inside, fireflies at night',()=>{
  const at=(extra,t=1)=>JSON.stringify(build(stage(extra),t).nodes);
  for(const environment of ['room','village'])assert.notEqual(at({environment,effect:'rain'}),at({environment}),environment);
  assert.notEqual(at({effect:'rain'}),at({effect:'rain'},1.2));
  assert.ok(at({environment:'village',time:'night'}).includes('#d8f27a'));assert.ok(!at({environment:'village',time:'day'}).includes('#d8f27a'));
  assert.equal(at({environment:'village',time:'night',life:'still',actors:[]},1),at({environment:'village',time:'night',life:'still',actors:[]},3));
});
test('a kubo is planned unless the story names another house, and weather is chosen for the scene, in this style only',()=>{
  const draft={props:[],characters:[],environments:[{name:'Home',description:'x',identity:{id:'h',fields:{}}}]},ask=style=>stickDesignPrompt(draft,{ids:['place-h'],style});
  assert.match(ask(cinematic),/bahay kubo unless/);assert.doesNotMatch(ask(storytime),/bahay kubo/);
  const story=style=>narrativePrompt({id:'p',title:'T',topic:'Isang pamilya',format:'9:16',kind:'Story'},{...configDefault,renderingStyle:style,duration:60},null,null);
  assert.match(story(cinematic),/bahay kubo/);assert.doesNotMatch(story(storytime),/bahay kubo/);
});
test('a location can use a home the app draws, which also decides indoors or outdoors, and a design of its own comes first',()=>{
  const given=(n,more={})=>({...designs,looks:{'place-h':n},...more}),drawn=(n,extra,d=given(n),style=cinematic)=>{const {nodes}=build(stage({place:'place-h',...extra}),1,d,style);assert.ok(!broken(nodes),n+JSON.stringify(extra));return JSON.stringify(nodes);};
  const seen=readyPlaces.map((_,n)=>{for(const time of ['morning','day','sunset','night'])for(const effect of ['none','rain','clouds'])drawn(n,{time,effect});return drawn(n);});
  assert.equal(new Set(seen).size,readyPlaces.length);
  // The seaside house is drawn outdoors, whatever the plan said about the shot.
  assert.equal(drawn(2,{environment:'room'}),drawn(2,{environment:'village'}));
  const own=given(2,{models:[{id:'place-h',name:'Home',category:'place',shapes:[{type:'rect',color:'#aabbcc',points:[-12,0,12,9],width:0,glow:false}],parts:[],seats:[]}]});
  assert.equal(readyPlaceOf('place-h',own),undefined);assert.notEqual(drawn(2,{},own),drawn(2));
  assert.equal(readyPlaceOf('place-h',given(2)),2);assert.notEqual(drawn(2,{},given(2),storytime),drawn(1,{},given(1),storytime));const others=styles.filter(style=>!isPainted(style));assert.equal(new Set([cinematic,...others].map(style=>drawn(2,{actors:[]},given(2),style))).size,others.length+1,'every art style draws the home in its own way');assert.equal(readyPlaceOf('place-h',given(99)),undefined);
  // One shot can show another side of the same home, and only of that home.
  assert.deepEqual([...readyHomes.flatMap(h=>h.views),...readyOutdoors].sort((a,b)=>a-b),readyPlaces.map((_,n)=>n));assert.equal(readyPlaceOf('place-h',given(readyOutdoors[0]),'kitchen'),readyOutdoors[0]);
  assert.equal(readyPlaceOf('place-h',given(16),'kitchen'),18);assert.equal(readyPlaceOf('place-h',given(16),'attic'),16);
  assert.equal(drawn(16,{homeView:'kitchen'}),drawn(18));assert.equal(validateStage({environment:'room',actors:[],homeView:'kitchen'}).homeView,'kitchen');assert.equal(validateStage({environment:'room',actors:[],homeView:'attic'}).homeView,undefined);
});

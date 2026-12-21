import test from 'node:test';
import assert from 'node:assert/strict';
import {buildStage,styles} from '../app/shared/stick/build.mjs';
import {actionKinds} from '../app/shared/stick/stage.mjs';

const none={characters:[],models:[],movements:[],effects:[]};
const drawn=(kind,style,designs=none)=>JSON.stringify(buildStage({environment:'room',effect:'none',camera:'static',shot:'close',focus:'a',
  actors:[{id:'a',x:0,face:1,scale:1,color:'#d5a64e'}],actions:kind?[{subject:'a',kind,start:0,duration:4,intensity:1}]:[],props:[]},designs,style,1,4,[],1280,720).nodes);
const count=(text,color)=>text.split(color).length-1;

test('tired and worried are expressions a shot can ask for',()=>{
  assert.ok(actionKinds.includes('tired')&&actionKinds.includes('worried'));
});
for(const style of styles)test(`${style}: tired, worried, joyful and crying faces each read differently`,()=>{
  const faces=['sad','tired','worried','laugh','cry'].map(kind=>drawn(kind,style));
  assert.equal(new Set([drawn(null,style),...faces]).size,6);
});
test('crying runs in streams down both cheeks',()=>{
  const water=text=>count(text,'#7fc4ea');
  assert.ok(water(drawn('cry',styles[0]))>=4);
});
test('a designed character gets the same faces',()=>{
  const eyes={x:.36,y:0,size:.14},designs={...none,characters:[{id:'a',type:'human',skin:'#e8b991',footColor:'#3a3038',browColor:'#2a2028',eyes,mouth:{y:-.42,width:.2},
    hairBack:[],hairFront:[],torso:[],hips:[],head:[],limbs:Object.fromEntries(['upperArm','forearm','thigh','shin'].map(part=>[part,{color:'#336699',width:.2}]))}]};
  assert.equal(new Set(['sad','tired','worried','laugh'].map(kind=>drawn(kind,styles[0],designs))).size,4);
});

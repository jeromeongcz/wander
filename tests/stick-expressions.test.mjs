import assert from 'node:assert/strict';
import {test} from 'node:test';
import {actorPose} from '../app/shared/stick/motion.mjs';
import {rigPose} from '../app/shared/stick/rig.mjs';
import {buildStage,styles} from '../app/shared/stick/build.mjs';

const actor={id:'a',x:0,face:1,scale:1,seed:1,color:'#d5a64e'};
const expressions=['smile','sad','fear','angry','surprised','cry','laugh','think','confused'];
const shape={type:'ellipse',color:'#ff0000',points:[0,0,1,.5],width:.1};
const dog={id:'a',type:'quadruped',skin:'#e8b991',footColor:'#3a3038',browColor:'#2a2028',eyes:{x:.36,y:0,size:.14},mouth:{y:-.42,width:.2},limbs:Object.fromEntries(['upperArm','forearm','thigh','shin'].map(k=>[k,{color:'#e8b991',width:.13}])),hairBack:[],head:[shape],hairFront:[],torso:[shape]};
const action=(kind,intensity=1)=>[{subject:'a',kind,start:0,duration:4,intensity}];
const draw=(style,actions,t=2,characters=[])=>JSON.stringify(buildStage({environment:'stage',effect:'none',camera:'static',actors:[actor],actions,props:[]},{characters,models:[],movements:[],effects:[]},style,t,4,[],640,360).nodes);

test('every expression looks different, in every style and on animals',()=>{
  for(const [style,characters] of [...styles.map(s=>[s,[]]),[styles[0],[dog]]]){
    const drawn=[draw(style,[],2,characters),...expressions.map(kind=>draw(style,action(kind),2,characters))];
    assert.equal(new Set(drawn).size,drawn.length,style+(characters.length?' dog':''));
  }
});
test('intensity 0 looks neutral',()=>{
  for(const kind of expressions)assert.equal(draw(styles[0],action(kind,0)),draw(styles[0],[]),kind);
});
test('tears fall and laughing shoulders bounce',()=>{
  assert.notEqual(draw(styles[0],action('cry'),2),draw(styles[0],action('cry'),2.3));
  const shoulder=t=>rigPose(actorPose(actor,{duration:4,actors:[actor],cues:[],actions:action('laugh')},t)).left.shoulder[1];
  assert.ok(Math.abs(shoulder(2)-shoulder(2.13))>.02);
});

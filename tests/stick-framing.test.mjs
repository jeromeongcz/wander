import assert from 'node:assert/strict';
import {test} from 'node:test';
import {buildStage,styles} from '../app/shared/stick/build.mjs';

const actors=[{id:'a',x:-3,face:1,scale:1,color:'#d5a64e'},{id:'b',x:3,face:-1,scale:1,color:'#c56a66'}];
const stage=extra=>({environment:'village',effect:'none',camera:'static',actors,actions:[],props:[],...extra});
const none={characters:[],models:[],movements:[],effects:[]};
const build=(extra,t=1,designs=none)=>buildStage(stage(extra),designs,styles[0],t,4,[],1280,720);
const half=view=>[640/view.zoom,360/view.zoom];

test('wide keeps everyone in frame and is the default',()=>{
  const {view}=build({});
  for(const a of actors)assert.ok(Math.abs(a.x-view.x)<half(view)[0]);
  assert.deepEqual(build({shot:'wide'}).view,view);
});
test('medium and close frame the focus, tighter each time',()=>{
  const wide=build({}).view,medium=build({shot:'medium',focus:'b'}).view,close=build({shot:'close',focus:'b'}).view;
  assert.ok(medium.zoom>wide.zoom&&close.zoom>medium.zoom);
  assert.equal(medium.x,3);assert.ok(half(close)[1]*2<3.2);assert.ok(Math.abs(3.35-close.y)<.3);
});
test('close finds an animal head, lower and to the front',()=>{
  const shape={type:'ellipse',color:'#ff0000',points:[0,0,1,.5],width:.1};
  const dog={id:'b',type:'quadruped',skin:'#e8b991',footColor:'#3a3038',browColor:'#2a2028',eyes:{x:.36,y:0,size:.14},mouth:{y:-.42,width:.2},limbs:Object.fromEntries(['upperArm','forearm','thigh','shin'].map(k=>[k,{color:'#e8b991',width:.13}])),hairBack:[],head:[shape],hairFront:[],torso:[shape]};
  const {view}=build({shot:'close',focus:'b'},1,{...none,characters:[dog]});
  assert.ok(view.y<2.5);assert.ok(view.x<3);
});
test('a walking focus stays framed, and a missing focus falls back',()=>{
  const walk={shot:'close',focus:'a',actions:[{subject:'a',kind:'walk',start:0,duration:3,targetX:2}]};
  assert.ok(build(walk,3.5).view.x===2);
  assert.equal(build({shot:'close',focus:'zzz'}).view.x,-3);
  assert.deepEqual(build({shot:'close',actors:[]}).view,build({actors:[]}).view);
});
test('over the shoulder puts the other character in the near foreground',()=>{
  const out=build({shot:'shoulder',focus:'b',over:'a'}),front=out.nodes.filter(node=>node.z>=3);
  assert.ok(front.length>0);assert.ok(out.view.zoom>build({}).view.zoom);
});
test('a medium shot of two people side by side centres the pair, not the one in focus',()=>{
  const near=[{...actors[0],x:-1.4},{...actors[1],x:1.4}];
  assert.equal(build({actors:near,shot:'medium',focus:'b'}).view.x,0);
  assert.equal(build({actors:near,shot:'close',focus:'b'}).view.x>.5,true,'a close-up still follows the focus');
});

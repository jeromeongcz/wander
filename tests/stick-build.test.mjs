import assert from 'node:assert/strict';
import {test} from 'node:test';
import {buildStage,styles} from '../app/shared/stick/build.mjs';

const designs={characters:[],models:[],movements:[],effects:[]};
const actor=(id,x)=>({id,x,face:1,scale:1,color:'#d5a64e'});
const stage={environment:'village',effect:'none',camera:'track',actors:[actor('a',-2)],actions:[{subject:'a',kind:'walk',start:0,duration:3,targetX:2}],props:[]};
const build=(s=stage,style=styles[0],d=designs,t=1)=>buildStage(s,d,style,t,4,[],1280,720);
const count=nodes=>nodes.reduce((n,node)=>n+1+(node.children?count(node.children):0),0);

test('the six styles all draw and all differ',()=>{
  assert.equal(styles.length,6);
  const drawn=styles.map(style=>build(stage,style));
  for(const out of drawn)assert.ok(out.nodes.length>0);
  assert.equal(new Set(drawn.map(out=>JSON.stringify(out))).size,6);
});
test('every environment draws, and a shot with nobody keeps a usable camera',()=>{
  for(const environment of ['village','room','forest','school','stage'])for(const style of styles){
    const {view,nodes}=build({...stage,environment,actors:[],actions:[]},style);
    assert.ok([view.x,view.y,view.zoom].every(Number.isFinite),environment+style);assert.ok(nodes.length>0);
  }
});
test('an actor with no design appears as the built-in figure',()=>{
  assert.ok(count(build().nodes)>count(build({...stage,actors:[],actions:[]}).nodes)+20);
});
test('twelve actors all stay inside the frame',()=>{
  const actors=Array.from({length:12},(_,i)=>actor('p'+i,-11+i*2));
  const {view}=build({...stage,actors,actions:[]});
  for(const a of actors)assert.ok(Math.abs(a.x-view.x)<=640/view.zoom,a.id);
});
test('equal inputs give equal drawings, out of order',()=>{
  const first=build(stage,styles[0],designs,2);build(stage,styles[3],designs,.5);
  assert.deepEqual(build(stage,styles[0],designs,2),first);
});
test('an AI character design and prop model are drawn',()=>{
  const shape={type:'ellipse',color:'#ff0000',points:[0,0,1,1],width:.1,glow:true};
  const character={id:'a',type:'human',skin:'#e8b991',footColor:'#3a3038',browColor:'#2a2028',eyes:{x:.36,y:0,size:.14},mouth:{y:-.42,width:.2},limbs:Object.fromEntries(['upperArm','forearm','thigh','shin'].map(k=>[k,{color:'#e8b991',width:.13}])),hairBack:[],head:[shape],hairFront:[],torso:[shape]};
  for(const type of ['human','quadruped','bird','fish','legless'])
    assert.match(JSON.stringify(build(stage,styles[0],{...designs,characters:[{...character,type}]}).nodes),/#ff0000/,type);
  const out=build({...stage,actors:[],actions:[],props:[{model:'m',x:0,y:0,scale:1,front:false}]},styles[0],{...designs,models:[{id:'m',shapes:[shape]}]});
  assert.match(JSON.stringify(out.nodes),/#ff0000/);
});

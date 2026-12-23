// Drawing defects found by the artwork review: each test is one picture that came out wrong.
import assert from 'node:assert/strict';
import test from 'node:test';
import {buildStage,modelView} from '../app/shared/stick/build.mjs';
import {cleanDesigns,unapprovedDesigns} from '../app/shared/stick/designs.mjs';
import {cutoutsFor} from '../app/shared/stick3d/world.mjs';
import {flat} from '../app/shared/stick3d/kit.mjs';
import {setDown,surfaceOf} from '../app/shared/stick/placement.mjs';

const e=(color,...points)=>({type:'ellipse',color,points,width:.05,glow:false}),r=(color,...points)=>({type:'rect',color,points,width:.05,glow:false});
const person=(over={})=>({id:'a',type:'human',skin:'#c08a5e',footColor:'#3a3038',browColor:'#2a2028',limbs:{upperArm:{color:'#117755',width:.13},forearm:{color:'#c08a5e',width:.13},thigh:{color:'#223344',width:.13},shin:{color:'#223344',width:.13}},
  hairBack:[e('#101010',0,0,1.1,1)],head:[e('#c08a5e',0,0,1,.95)],hairFront:[r('#101010',-1,.4,1,.9)],torso:[r('#117755',-.5,0,.5,.8)],...over});
const stage=(over={})=>({environment:'stage',effect:'none',camera:'static',actors:[{id:'a',x:0,face:1,scale:1,color:'#d5a64e'}],actions:[],props:[],objects:[],comic:[],...over});
const designs=(over={})=>({...cleanDesigns({characters:[person()],...over})});
const flatten=(nodes,z=0)=>nodes.flatMap(n=>n.kind==='group'?flatten(n.children,z+n.z):[{...n,at:z+n.z}]);
const draw=(st,d,style='Bold Line Stickman')=>flatten(buildStage(st,d,style,1,4,[],480,480).nodes);

test('a face circle a shade off the skin colour does not cover the hair',()=>{
  const same=draw(stage(),designs()),off=draw(stage(),designs({characters:[person({head:[e('#c08a5f',0,0,1,.95)]})]}));
  assert.equal(off.length,same.length);assert.ok(!off.some(n=>n.color==='#c08a5f'));
  assert.ok(draw(stage(),designs({characters:[person({head:[e('#c08a5e',0,0,1,.95),r('#aa2211',-1,.6,1,1.1)]})]})).some(n=>n.color==='#aa2211'),'a hat stays');
});
test('hands take the designed skin colour',()=>{
  const nodes=draw(stage(),designs());assert.ok(!nodes.some(n=>n.color==='#fff4de'));
});
test('a designed character is drawn in the Soft Illustrated style, not as Bold Line',()=>{
  const soft=draw(stage(),designs(),'Soft Illustrated Stickman');
  assert.ok(!soft.some(n=>n.color==='#1a1723'),'no hard black ink');
  assert.ok(soft.some(n=>n.color==='#d88e85'),'it has the soft face');
});
const slip={id:'slip',name:'Slip',category:'object',shapes:[r('#fff4de',-1,0,1,3),r('#997755',-.8,2,.8,2.05)],parts:[],seats:[]};
test('a prop is outlined the same as a reference tile and in a shot, and fine print gets no heavy outline',()=>{
  const d=designs({models:[slip]}),ink=ns=>ns.filter(n=>n.color==='#1a1723').length;
  const shot=draw(stage({actors:[],props:[{model:'slip',x:0,y:0,scale:1,front:false,motion:'none'}]}),d),tile=draw(stage({actors:[],objects:[{id:'o',model:'slip',x:0,y:0,scale:1,face:1}]}),d);
  assert.equal(ink(shot),4);assert.equal(ink(tile),4);
});
test('a prop behind people still stands in front of a detailed designed place',()=>{
  const place={id:'place-x',name:'Room',category:'object',shapes:Array.from({length:60},(_,i)=>r(i<2?'#eeddcc':'#abcdef',-20,i<1?0:-12,20,i<1?18:0)),parts:[],seats:[]};
  const nodes=draw(stage({environment:'room',place:'place-x',actors:[],props:[{model:'slip',x:0,y:3,scale:1,front:false,motion:'none'}]}),designs({models:[slip,place]}));
  assert.ok(Math.min(...nodes.filter(n=>n.color==='#fff4de').map(n=>n.at))>Math.max(...nodes.filter(n=>n.color==='#abcdef').map(n=>n.at)));
});
test('a card insert shows the whole design, and its design needs approval',()=>{
  const v=modelView(slip,400,300);
  assert.ok(3*v.view.zoom<=300&&2*v.view.zoom<=400&&3*v.view.zoom>200);assert.ok(Math.abs(v.view.y-1.5)<.01);
  assert.deepEqual(unapprovedDesigns({models:[slip],approved:{}},[{stage:{inserts:[{preset:'card',model:'slip'}]}}]),['slip']);
});
test('in 3D a redesigned prop gets a new picture, small things stand on a table, and rugs are drawn under people',()=>{
  const st=m=>({style:'Bold Line Stickman',designs:designs({models:[m]}),stage:stage({environment:'room',props:[{model:'slip',x:0,y:0,scale:1,front:false,motion:'none'}]})});
  const a=cutoutsFor(st(slip),4,0,720).cutouts,b=cutoutsFor(st({...slip,shapes:[r('#ff0000',-1,0,1,3)]}),4,0,720).cutouts,key=c=>c.find(x=>x.id==='prop0').key;
  assert.notEqual(key(a),key(b));assert.ok(a.some(x=>x.id.startsWith('table')));
  assert.ok(flat(1,1,'#ffffff').renderOrder<.5);
});
test('things rest on the table a designed place already has, beside people, instead of getting a second table',()=>{
  const kitchen=[r('#eeddcc',-20,0,20,18),r('#bb9977',-20,-12,20,0),r('#885522',-3,1.2,3,1.45),r('#885522',-2.8,0,-2.6,1.2),r('#885522',2.6,0,2.8,1.2)];
  const top=surfaceOf(kitchen);assert.deepEqual(top,{lo:-3,hi:3,top:1.45});
  const m={...slip,name:'Bank slips'},out=setDown([{model:'slip',x:0,y:0,scale:1}],[m],'room',{surface:top,people:[0]});
  assert.equal(out.tables.length,0);assert.ok(Math.abs(out.props[0].y-1.45)<1e-9);assert.ok(Math.abs(out.props[0].x)>=1);assert.equal(out.props[0].front,false);
  assert.equal(setDown([{model:'slip',x:0,y:0,scale:1}],[m],'room',{surface:{lo:-.5,hi:.5,top:1.45},people:[0]}).tables.length,1,'no free spot: the app sets its own table');
});

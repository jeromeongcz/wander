// Whoever sits has something to sit on, in the flat picture and in the 3D world, and never a chair on top of a planned bench.
import assert from 'node:assert/strict';
import test from 'node:test';
import {buildStage,styles} from '../app/shared/stick/build.mjs';
import {lowSeat} from '../app/shared/stick/placement.mjs';
import {cutoutsFor} from '../app/shared/stick3d/world.mjs';

const actors=[{id:'a',x:-1.4,face:1,scale:1,color:'#d5a64e'},{id:'b',x:1.4,face:-1,scale:.75,color:'#c56a66'}];
const thing=(name,half)=>({id:'thing',name,category:'object',parts:[],seats:[],shapes:[{type:'rect',color:'#a0673a',points:[-half,0,half,1.1],width:.05,glow:false}]});
const stick=(style,{actions=[{subject:'a',kind:'sit',start:0,duration:.5}],model,x=0,holder}={})=>({style,stage:{environment:'room',effect:'none',camera:'static',shot:'wide',actors,actions,props:model?[{model:'thing',x,y:0,scale:1,front:false,...(holder?{holder}:{})}]:[]},
  designs:{characters:[],models:model?[model]:[],movements:[],effects:[],cast:['a','b']}});
const count=list=>{let n=0;const walk=x=>{if(Array.isArray(x))x.forEach(walk);else if(x&&typeof x==='object'){n++;Object.values(x).forEach(walk);}};walk(list);return n;};
/** How much more is drawn for this person in 3D than for the same person when `other` is the shot. */
const parts=(s,id='a',t=2)=>count(cutoutsFor(s,4,t,720).cutouts.find(c=>c.id===id).picture.nodes());
const key=(s,id='a')=>cutoutsFor(s,4,2,720).cutouts.find(c=>c.id===id).key;
const flat=s=>count(buildStage(s.stage,s.designs,s.style,2,4,[],1080,1920).nodes);

test('in the 3D world whoever sits has a seat, and whoever stands has none',()=>{
  for(const style of styles){
    const bench=stick(style,{model:thing('Bangkong Kahoy',2.6)});
    assert.ok(parts(stick(style))>parts(bench),style+': no seat under them');
    assert.equal(parts(stick(style),'b'),parts(bench,'b'),style+': a seat under somebody who stands');
  }
});
test('a planned bench, chair or bed under them is the seat, by its English or Filipino name',()=>{
  const [style]=styles,none=parts(stick(style,{model:thing('Bangkong Kahoy',2.6)}));
  for(const name of ['Wooden bench','Old chair','Upuan','Papag','Silya ni Lolo','Sofa'])assert.equal(parts(stick(style,{model:thing(name,2.6)})),none,name);
  for(const name of ['Telepono','Mesa','Bank notes'])assert.ok(parts(stick(style,{model:thing(name,2.6)}))>none,name);
});
test('a bench on the other side of the room, or one somebody carries, is not under them',()=>{
  const [style]=styles,none=parts(stick(style,{model:thing('Bench',2.6)}));
  assert.ok(parts(stick(style,{model:thing('Bench',1),x:5}))>none);assert.ok(parts(stick(style,{model:thing('Bench',2.6),holder:'b'}))>none);
});
test('the picture is drawn again when a seat comes or goes',()=>{
  assert.notEqual(key(stick(styles[0])),key(stick(styles[0],{model:thing('Bench',2.6)})));
});
test('the flat picture puts no chair on top of a bench either',()=>{
  for(const style of styles)assert.ok(flat(stick(style,{model:thing('Halaman',2.6)}))>flat(stick(style,{model:thing('Bench',2.6)})),style);
});
const bench=(top,more={})=>({id:'thing',name:'Bangkong Kahoy',category:'object',parts:[],seats:[[-1.4,top],[1.4,top]],shapes:[{type:'rect',color:'#a0673a',points:[-2.6,0,2.6,top],width:.05,glow:false}],...more});
const both=[{subject:'a',kind:'sit',start:0,duration:.5},{subject:'b',kind:'sit',start:0,duration:.5}];
/** How high somebody is lifted off the ground. */
const lift=(s,id,t=2)=>buildStage(s.stage,s.designs,s.style,t,4,[],16,9,true).figures.find(f=>f.id===id).actor.y??0;
test('people rest on the flat part of a seat, and a child on a tall one has the feet off the ground',()=>{
  for(const style of styles){
    const tall=stick(style,{actions:both,model:bench(1.25)});
    assert.ok(lift(tall,'a')<.16,style+': a grown-up keeps the feet on the ground '+lift(tall,'a'));
    assert.ok(lift(tall,'b')>.2&&lift(tall,'b')<.5,style+': a child sits up on it '+lift(tall,'b'));
    assert.equal(lift(stick(style,{actions:both.map(a=>({...a,start:1})),model:bench(1.25)}),'b',0),0,'nobody is lifted before they sit');
    assert.equal(lift(stick(style,{actions:both,model:bench(1.25),x:9}),'b'),0,'nor away from the bench');
    assert.equal(lift(stick(style,{actions:both,model:bench(1.25,{seats:[]})}),'b'),0,'nor when the design does not say where to sit');
  }
});
test('a seat designed too tall is drawn lower, also with nobody on it, and a low one or another thing is left alone',()=>{
  const tall=bench(1.25),low=bench(.6);
  assert.equal(lowSeat(tall).seats[0][1],.95);assert.deepEqual(lowSeat(tall).shapes[0].points,[-2.6,0,2.6,.95]);assert.equal(tall.shapes[0].points[3],1.25,'the design itself is not changed');
  assert.equal(lowSeat(low),low);for(const more of [{name:'Jeepney'},{category:'land'}]){const other=bench(1.25,more);assert.equal(lowSeat(other),other);}
});
test('in the 3D world a seat stands behind everybody who sits on it, and stays where it is planned otherwise',()=>{
  const z=(s,id)=>cutoutsFor(s,4,2,720).cutouts.find(c=>c.id===id).position[2],plan=(actions,depth)=>{const s=stick(styles.at(-1),{actions,model:bench(1.25)});s.stage={...s.stage,actors:actors.map(a=>({...a,depth:.5})),props:s.stage.props.map(p=>({...p,depth}))};return s;};
  for(const depth of [0,.5])for(const id of ['a','b'])assert.ok(z(plan(both,depth),'prop0')<z(plan(both,depth),id));
  assert.equal(z(plan([],0),'prop0'),z(plan([],.5),'prop0')+.5);
});

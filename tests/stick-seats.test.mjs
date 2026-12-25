// Whoever sits has something to sit on, in the flat picture and in the 3D world, and never a chair on top of a planned bench.
import assert from 'node:assert/strict';
import test from 'node:test';
import {buildStage,styles} from '../app/shared/stick/build.mjs';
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

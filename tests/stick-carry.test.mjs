// What people carry: it goes smoothly from where it lies to the hand and from hand to hand, keeps its size, and stays in sight. Lips move only with a voice.
import assert from 'node:assert/strict';
import test from 'node:test';
import {buildStage,styles,storytime,cinematic} from '../app/shared/stick/build.mjs';
import {cutoutsFor} from '../app/shared/stick3d/world.mjs';
import {naturalMoves} from '../app/shared/stick/natural.mjs';
import {framing} from '../app/shared/stick/camera.mjs';
import {gripOf} from '../app/shared/stick/grips.mjs';

const thing=(id,name,w,h,size)=>({id,name,category:'object',size,shapes:[{type:'rect',points:[-w/2,0,w/2,h],color:'#d9534f'}]});
const bowl=thing('bowl','Mangkok ng kanin',1,.6),bench=thing('bench','Lumang mesa',3,1,'big'),note=thing('note','Sulat',.5,.7),bag=thing('bag','Handbag',1,1);
const a={id:'a',x:-1,face:1,scale:1,color:'#d5a64e'},child={id:'b',x:1.4,face:-1,scale:.65,color:'#4477aa'};
const stick=(actions,props,over={},style=cinematic)=>({style,world3d:'Graphic Novel 3D',speech:[],stage:{environment:'room',effect:'none',camera:'static',shot:'medium',actors:[a,child],props:props.map(p=>({x:.6,y:0,scale:1,front:true,...p})),actions,objects:[],comic:[],...over},designs:{characters:[],models:[bowl,bench,note,bag],movements:[],effects:[],cast:['a','b']}});
const SECONDS=8,at=(s,t,figures=true)=>buildStage(s.stage,s.designs,s.style,t,SECONDS,s.speech,16,9,figures);
/** Where the first prop is at a moment: across, up and away from the camera, and how large. */
const where=(s,t)=>{const one=at(s,t).things[0],[g]=one.nodes(),cut=cutoutsFor(s,SECONDS,t,360,{figureFps:0}).cutouts.find(c=>c.id===one.id);return {at:[one.x+g.x,g.y,cut.position[2]],size:g.scale,holder:one.holder,h:g.sy};};
const path=s=>Array.from({length:SECONDS*15-1},(_,i)=>where(s,i/15));
const cases=[
  ['a bowl is taken from the table and put back',[{subject:'a',kind:'pickup',object:'bowl',start:1,duration:1.4},{subject:'a',kind:'putdown',object:'bowl',start:4,duration:1.4}],[{model:'bowl'}]],
  ['a letter goes from a grown-up to a child',[{subject:'a',kind:'give',with:'b',object:'note',start:2,duration:2}],[{model:'note',holder:'a'}]],
  ['a table is lifted outdoors',[{subject:'a',kind:'pickup',object:'bench',start:1,duration:1.6}],[{model:'bench'}],{environment:'village'}],
];
test('nothing jumps between the table, a hand and another hand, and nothing changes size',()=>{
  for(const [name,actions,props,over] of cases)for(const style of [styles[0],storytime,cinematic]){
    const s=stick(actions,props,over,style),steps=path(s);
    steps.slice(1).forEach((p,i)=>assert.ok(Math.hypot(...p.at.map((v,k)=>v-steps[i].at[k]))<.75,`${name}, ${style}, ${(i/15).toFixed(2)}s: ${steps[i].at} to ${p.at}`));
    assert.equal(new Set(steps.map(p=>p.size.toFixed(4))).size,1,name+', '+style);
  }
});
test('what is held over a table is seen above its edge, also in the 3D world',()=>{
  const s=stick([{subject:'a',kind:'pickup',object:'bowl',start:1,duration:1.4}],[{model:'bowl',depth:1}]),held=where(s,4);
  assert.equal(held.holder,'a');assert.ok(held.at[1]>=1.15,'the bottom of the bowl is above the table: '+held.at);
  const cut=cutoutsFor(s,SECONDS,.2,360).cutouts,z=id=>cut.find(c=>c.id===id).position[2];assert.ok(z('prop0')>z('table0'),'and it lies on the table, not behind it');
});
test('wide things are carried in both hands, those with a handle in one',()=>{
  const both=(m,k=1)=>gripOf(m,k).both;assert.ok(both(bowl)&&both(bench)&&!both(note)&&!both(bag));assert.deepEqual([bowl,bench,note,bag].map(m=>gripOf(m).kind),['under','sides','pinch','handle']);
  const hold=model=>JSON.parse(at(stick([],[{model,holder:'a'}]),1).figures[0].key)[0].holds[0];assert.ok(hold('bowl').both);assert.ok(!hold('bag').both);
});
test('somebody who already has what they are to pick up takes it from where it lies',()=>{
  const s=stick([{subject:'a',kind:'pickup',object:'bowl',start:2,duration:1.4}],[{model:'bowl',holder:'a'}]);
  assert.equal(where(s,1).holder,null);assert.equal(where(s,5).holder,'a');
});
test('a quick hand-over gets the free time around it, but never runs into the next action',()=>{
  const give={subject:'a',kind:'give',with:'b',object:'note',start:2,duration:.6},time=(more,seconds=8)=>naturalMoves({actors:[a,child],actions:[give,...more]},{},seconds).find(x=>x.kind==='give');
  assert.equal(time([]).duration,1.4);assert.ok(Math.abs(time([{subject:'b',kind:'sit',start:2.8,duration:1}]).start-1.4)<1e-9);
  const tight=time([{subject:'a',kind:'sit',start:1,duration:1},{subject:'b',kind:'sit',start:2.8,duration:1}]);assert.deepEqual([tight.start,+tight.duration.toFixed(3)],[2,.8]);
});
test('a close shot opens enough to show the hands at work, and stays close for a meal',()=>{
  const shot=(kind,focus='a')=>framing({duration:4,shot:'close',focus,actors:[a,child],actions:[{subject:'a',kind,object:'bowl',start:1,duration:1}],lines:[]},0).shot;
  assert.equal(shot('pickup'),'tight');assert.equal(shot('eat'),'close');assert.equal(shot('pickup','b'),'close');
});
test('once the lines are known, nobody moves their lips without one',()=>{
  const talk=[{subject:'a',kind:'talk',start:0,duration:6}],lips=(speech,t,actions=talk)=>JSON.parse(at({...stick(actions,[]),speech},t).figures[0].key)[0].gesture;
  assert.ok(lips(undefined,2).talk>.5,'a plan without lines is still rehearsed');
  assert.equal(lips([],2).talk,0);
  const line=[{speakerId:'a',start:1,duration:2}];assert.ok(lips(line,2).talk>.5);assert.equal(lips(line,4).talk,0);assert.equal(lips([{speakerId:'b',start:1,duration:4}],2).talk,0);
  for(const kind of ['laugh','surprised']){
    const seen=[2,2.1,2.2,2.3,2.4].map(t=>lips([],t,[{subject:'a',kind,start:0,duration:6}]));
    assert.ok(seen.every(g=>g.hush===1&&g.talk===seen[0].talk),kind+' holds the mouth, it does not move');
  }
});

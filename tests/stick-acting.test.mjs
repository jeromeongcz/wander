// Life between the planned actions: talking hands, listeners who react, and a camera that follows the talk. And hands that pick up, put down, open and write.
import assert from 'node:assert/strict';
import test from 'node:test';
import {buildStage} from '../app/shared/stick/build.mjs';
import {framing,cameraPose} from '../app/shared/stick/camera.mjs';
import {perform,linesOf} from '../app/shared/stick/acting.mjs';
import {actorPose} from '../app/shared/stick/motion.mjs';
import {rigPose} from '../app/shared/stick/rig.mjs';
import {validateStage} from '../app/shared/stick/stage.mjs';
import {cutoutsFor} from '../app/shared/stick3d/world.mjs';

const actor=(id,x,face)=>({id,x,face,scale:1,color:'#d5a64e',seed:id==='a'?1:2});
const say=(speakerId,start,duration)=>({speakerId,start,duration,envelope:[]});
const scene=(over={})=>({duration:8,actors:[actor('a',-1.5,1),actor('b',1.5,1)],actions:[],cues:[say('a',0,8)],camera:'static',shot:'medium',auto:true,...over});
const posed=(s,t)=>perform(s.actors.map(a=>actorPose(a,s,t)),s,t);
const hands=(s,id)=>Array.from({length:40},(_,i)=>rigPose(posed(s,.2+i*.19).find(p=>p.actor.id===id)).right.hand);
const travel=h=>Math.max(...h.map(p=>p[1]))-Math.min(...h.map(p=>p[1]));

test('a speaker gestures while talking and keeps still hands when automatic acting is off',()=>{
  assert.ok(travel(hands(scene(),'a'))>.35);
  assert.ok(travel(hands(scene({auto:false}),'a'))<.1);
  assert.ok(travel(hands(scene({cues:[]}),'a'))<.1,'nobody talks, nobody gestures');
});
test('a planned arm action or a held thing is never overridden',()=>{
  const wave=scene({actions:[{subject:'a',kind:'wave',start:0,duration:8}]});
  for(const t of [1,3,5])assert.deepEqual(posed(wave,t)[0].acting.right.weight,0);
  assert.equal(posed(scene({holding:['a']}),2).find(p=>p.actor.id==='a').acting.right.weight,0);
});
test('the listener turns to the speaker, nods, and answers a strong feeling, unless the plan says what they do',()=>{
  const s=scene(),b=t=>posed(s,t)[1];
  assert.ok(b(2).face<-.9,'turned toward the speaker');
  assert.ok(Array.from({length:30},(_,i)=>b(i*.25).gesture.nod).some(n=>n>.4));
  assert.ok(posed(scene({actions:[{subject:'a',kind:'angry',start:0,duration:8}]}),3)[1].gesture.worried>.2);
  assert.ok(posed(scene({actions:[{subject:'b',kind:'turn',start:0,duration:.5,direction:'right'}]}),3)[1].face>.9);
});
test('acting is smooth from frame to frame and the same every time',()=>{
  const s=scene({cues:[say('a',.5,3),say('b',4,3)]});let last=null;
  for(let t=0;t<8;t+=1/30){const h=rigPose(posed(s,t)[0]).right.hand;if(last)assert.ok(Math.hypot(h[0]-last[0],h[1]-last[1])<.16,`jump at ${t.toFixed(2)}s`);last=h;}
  assert.deepEqual(posed(s,2.3),posed(s,2.3));
});
test('without recordings the planned talk actions drive the acting',()=>{
  assert.deepEqual(linesOf({cues:[],actors:[actor('a',0,1)],actions:[{subject:'a',kind:'talk',start:1,duration:2}]}),[{id:'a',start:1,duration:2}]);
});
test('a medium conversation cuts to whoever speaks, shows the listener in a long line, and never flashes back between lines',()=>{
  const s=scene({cues:[say('a',.3,2),say('b',2.6,5)]}),at=t=>{const f=framing({...s,lines:linesOf(s)},t);return [f.shot,f.focus];};
  assert.deepEqual(at(0),['tight','a']);assert.deepEqual(at(2.4),['tight','a']);assert.deepEqual(at(3),['tight','b']);assert.deepEqual(at(2.6+5*.65),['tight','a']);
  for(const over of [{shot:'wide'},{shot:'close'},{auto:false},{actors:[actor('a',0,1)]}])assert.equal(framing({...s,...over,lines:linesOf(s)},3).shot,over.shot??'medium');
  assert.equal(framing({...s,lines:linesOf(s),actions:[{subject:'a',kind:'smile',shot:'wide',start:0,duration:8}]},3).shot,'wide','the plan\'s own framing wins');
});
test('a still camera on a long shot pushes in slowly; a short one, or one with acting off, stays put',()=>{
  const z=(s,t)=>cameraPose({...s,lines:[]},t,400,700).zoom,s=scene({cues:[]});
  assert.ok(z(s,8)>z(s,0)*1.03&&z(s,8)<z(s,0)*1.1);
  assert.equal(z({...s,auto:false},8),z({...s,auto:false},0));assert.equal(z({...s,duration:3},3),z({...s,duration:3},0));
});

const slip={id:'slip',name:'Bank slip',category:'object',shapes:[{type:'rect',color:'#fff4de',points:[-1,0,1,2.6],width:0,glow:false}],parts:[],seats:[]};
const D={characters:[],models:[slip],movements:[],effects:[]};
const stage=(actions,props=[{model:'slip',x:.8,y:0,scale:1,front:true}])=>validateStage({environment:'room',camera:'static',actors:[{id:'a',x:0,face:1,scale:1,color:'#d5a64e'}],actions,props,objects:[],comic:[]},{characterIds:['a'],seconds:6,title:'Desk'});
const flat=(nodes,x=0,y=0,s=1)=>nodes.flatMap(n=>n.kind==='group'?flat(n.children,x+n.x*s,y+n.y*s,s*n.scale):[{...n,wx:x,wy:y}]);
const slipAt=(st,t)=>flat(buildStage(st,D,'Bold Line Stickman',t,6,[],600,600).nodes).find(n=>n.color==='#fff4de'&&n.kind==='poly');
test('picking up moves the thing into the hand and it stays there; putting down leaves it on the table',()=>{
  const st=stage([{subject:'a',kind:'pickup',object:'slip',start:.5,duration:1.2},{subject:'a',kind:'putdown',object:'slip',start:3.5,duration:1.2}]);
  const rest=slipAt(st,0),held=slipAt(st,2.5),back=slipAt(st,5.5);
  assert.ok(Math.abs(held.wx-rest.wx)>.05||Math.abs(held.wy-rest.wy)>.05);assert.ok(Math.abs(back.wx-rest.wx)<1e-6&&Math.abs(back.wy-rest.wy)<1e-6);
  const from=stage([{subject:'a',kind:'putdown',object:'slip',start:1,duration:1}],[{model:'slip',x:.8,y:0,scale:1,front:true,holder:'a'}]);
  assert.ok(slipAt(from,4).wy>1,'a thing that starts in the hand ends on the table');
});
test('writing holds a pen to the page and the hand moves; opening uses both hands',()=>{
  const st=stage([{subject:'a',kind:'write',object:'slip',start:0,duration:4}]),pen=t=>flat(buildStage(st,D,'Bold Line Stickman',t,6,[],600,600).nodes).filter(n=>n.color==='#2f5fa8');
  assert.equal(pen(2).length,1);assert.equal(pen(5).length,0);assert.notDeepEqual(pen(2)[0].a,pen(2.2)[0].a);
  assert.ok(cutoutsFor({style:'Bold Line Stickman',designs:D,stage:st},6,2,720).cutouts.length,'and the same in 3D');
  assert.doesNotThrow(()=>slipAt(stage([{subject:'a',kind:'open',object:'slip',start:0,duration:2}]),1));
});
test('a hand action needs a thing that is in the shot, and is refused by name',()=>{
  assert.throws(()=>stage([{subject:'a',kind:'pickup',object:'vase',start:0,duration:1}]),/Shot Desk: pickup needs a prop from this shot, not "vase"/);
  assert.throws(()=>stage([{subject:'a',kind:'write',object:'slip',start:0,duration:.3}]),/write needs at least/);
});
test('the switch is saved only when it is off',()=>{
  const v=auto=>validateStage({environment:'room',actors:[],actions:[],auto},{seconds:4}).auto;
  assert.equal(v(false),false);assert.equal(v(true),undefined);assert.equal(v(undefined),undefined);
});

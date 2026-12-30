// Movement a body can do: nobody jumps between two frames, slides on planted feet, walks in a chair or crosses the stage in a blink.
import assert from 'node:assert/strict';
import test from 'node:test';
import {buildStage} from '../app/shared/stick/build.mjs';
import {actorPose} from '../app/shared/stick/motion.mjs';
import {interact} from '../app/shared/stick/interactions.mjs';
import {perform} from '../app/shared/stick/acting.mjs';
import {rigPose} from '../app/shared/stick/rig.mjs';
import {naturalMoves,stepsToThings} from '../app/shared/stick/natural.mjs';
import {soundEvents} from '../app/shared/stick/sound-events.mjs';

const person=(id,x,face=1)=>({id,x,face,scale:1,seed:1,color:'#d5a64e'}),act=(subject,kind,start,duration,more)=>({subject,kind,start,duration,...more});
const two=[person('a',-2),person('b',2,-1)];
function play(actors,planned,seconds=6,types={}){
  const actions=naturalMoves({actors,actions:planned},types,seconds),scene={actors,actions,cues:[],duration:seconds};
  return {actions,frames:Array.from({length:seconds*30+1},(_,f)=>interact(actors.map(a=>actorPose(a,scene,f/30)),actions,f/30,{}).poses)};
}
function smooth({frames},most=.3){
  frames.slice(1).forEach((poses,f)=>poses.forEach((p,i)=>{
    const before=frames[f][i];assert.ok(Math.abs(p.x-before.x)<most,`${p.actor.id} jumps ${p.x-before.x} at frame ${f+1}`);
    p.feet.forEach((foot,k)=>{const was=before.feet[k];if(foot.grounded&&was.grounded)assert.ok(Math.abs(p.x+foot.x-before.x-was.x)<.03,`${p.actor.id} slides at frame ${f+1}`);});
  }));
}
test('a push moves both, and both stay where it leaves them',()=>{
  const shown=play(two,[act('a','push',1,1.5,{with:'b',distance:1})]),[a,b]=shown.frames.at(-1);smooth(shown);
  assert.equal(b.x,3);assert.ok(a.x>.9&&a.x<b.x-1.5);assert.equal(shown.frames[0][0].x,-2);
});
test('someone who was pushed still walks to the planned place',()=>{
  const shown=play(two,[act('a','push',1,1.5,{with:'b',distance:1}),act('b','walk',3,2,{targetX:4})]);smooth(shown);assert.equal(shown.frames.at(-1)[1].x,4);
});
test('people step to each other and back, and whoever sits is not moved',()=>{
  for(const kind of ['hug','give','holdhands']){
    const shown=play(two,[act('a',kind,1,2,{with:'b'})]);smooth(shown);
    assert.ok(shown.frames[60][1].x-shown.frames[60][0].x<2.4,kind);assert.deepEqual(shown.frames.at(-1).map(p=>p.x),[-2,2]);
  }
  const seated=play(two,[act('b','sit',0,.5),act('a','hug',2,2,{with:'b'})]);smooth(seated);
  assert.ok(seated.frames.every(f=>f[1].x===2));assert.ok(seated.frames[90][0].x>.6);
});
test('steps are taken to a thing that is out of reach only',()=>{
  const steps=x=>stepsToThings([act('a','pickup',1,1.5,{object:'m'})],[two[0]],()=>x).filter(a=>a.kind==='step').map(a=>a.targetX);
  assert.deepEqual(steps(-1.5),[]);const [there,back]=steps(0);assert.ok(Math.abs(there+.8)<1e-9);assert.equal(back,-2);
});
test('a seated person stands up before walking',()=>{
  for(const start of [.8,1.3,2.5]){
    const shown=play([two[0]],[act('a','sit',0,.8),act('a','walk',start,2,{targetX:2})]);smooth(shown);
    for(const [p] of shown.frames)if(p.stride>.5)assert.ok(p.sitting<.01,`still seated in a walk from ${start}`);
    assert.equal(shown.frames.at(-1)[0].x,2);
  }
});
test('a rushed walk gets the time it needs, an ordinary one and an animal are left alone',()=>{
  const far=act('a','walk',1,.45,{targetX:7});
  const [slow]=play([two[0]],[far]).actions;assert.equal(slow.targetX,7);assert.ok(9/slow.duration<=2.61&&slow.start+slow.duration<=6);
  const [tight]=play([two[0]],[{...far,start:0}],3).actions;assert.equal(tight.kind,'run');assert.equal(tight.targetX,7);
  const [short]=play([two[0]],[{...far,start:0}],1).actions;assert.ok(short.targetX<4);
  const fine=[act('a','walk',0,3,{targetX:2})];assert.equal(naturalMoves({actors:two,actions:fine},{},6),fine);
  const dog=[far];assert.equal(naturalMoves({actors:[two[0]],actions:dog},{a:'quadruped'},6),dog);
});
test('the saved plan is never changed, and steps are heard',()=>{
  const stage={environment:'stage',effect:'none',camera:'static',actors:two,props:[],actions:[act('a','sit',0,.5),act('a','walk',1,.45,{targetX:0}),act('a','push',3,1.5,{with:'b'})]},before=JSON.stringify(stage);
  buildStage(stage,{characters:[],models:[],movements:[],effects:[]},'Cinematic Cartoon',3.5,6,[],640,360);
  const heard=who=>soundEvents(stage,{},6).filter(e=>e.kind==='footstep'&&e.subject===who&&e.start>=3).length;assert.ok(heard('a')&&heard('b'));
  assert.equal(JSON.stringify(stage),before);
});
test('one talking hand opens toward the listener, on either side',()=>{
  for(const [me,x,away] of [['a',2,'left'],['b',-2,'right']])for(let t=.2;t<20;t+=.1){
    const actors=[person(me,0,Math.sign(x)),person('z',x,-Math.sign(x))],scene={actors,actions:[],cues:[{speakerId:me,start:0,duration:20}],auto:true},[p]=perform(actors.map(a=>actorPose(a,scene,t)),scene,t),near=away==='left'?'right':'left';
    assert.ok(p.acting[away].weight<=p.acting[near].weight+1e-9,`${me} points away at ${t}`);assert.ok(Number.isFinite(rigPose(p).left.hand[0]));
  }
});

test('in a drawn place a hug brings two people body to body, unless somebody has their hands full',()=>{
  const stage={actors:[{id:'a',x:-2},{id:'b',x:2}],actions:[{kind:'hug',subject:'a',with:'b',start:1,duration:3}]};
  const apart=s=>Math.abs(naturalMoves(s).filter(m=>m.kind==='step'&&m.start<2).reduce((d,m)=>d+(m.subject==='a'?-1:1)*(m.targetX-(m.subject==='a'?-2:2)),4));
  const drawn={...stage,matchView:{}};
  assert.ok(Math.abs(apart(drawn)-1)<.01);
  assert.ok(Math.abs(apart({...drawn,props:[{holder:'a'}]})-1.35)<.01);
  assert.ok(Math.abs(apart(stage)-1.35)<.01);
});

import assert from 'node:assert/strict';
import {test} from 'node:test';
import {actorPose} from '../app/shared/stick/motion.mjs';
import {rigPose} from '../app/shared/stick/rig.mjs';
import {interact} from '../app/shared/stick/interactions.mjs';
import {naturalMoves} from '../app/shared/stick/natural.mjs';
import {buildStage,styles} from '../app/shared/stick/build.mjs';

const actors=[{id:'a',x:-2,scale:1,seed:1,color:'#d5a64e'},{id:'b',x:2,scale:1,seed:2,color:'#c56a66',face:-1}];
const at=(planned,t,cast=actors)=>{const actions=naturalMoves({actors:cast,actions:planned}),scene={duration:4,actors:cast,cues:[],actions};return interact(cast.map(a=>actorPose(a,scene,t)),actions,t,{})};
const act=(kind,extra)=>[{subject:'a',kind,with:'b',start:0,duration:4,...extra}];
const hand=(pose,side)=>{const p=rigPose(pose)[side].hand;return [pose.x+p[0]*pose.actor.scale,p[1]*pose.actor.scale]};
const near=(p,q)=>assert.ok(Math.hypot(p[0]-q[0],p[1]-q[1])<.25,JSON.stringify([p,q]));

test('held hands meet',()=>{
  const [a,b]=at(act('holdhands'),2).poses;near(hand(a,'right'),hand(b,'left'));
});
test('a hug closes the gap and the arms overlap',()=>{
  const [a,b]=at(act('hug'),2).poses;
  assert.ok(b.x-a.x<1.4);assert.ok(hand(a,'right')[0]>hand(b,'left')[0]);
});
test('a given object changes hands and stays with the receiver',()=>{
  const give=act('give',{object:'m',duration:2});
  assert.equal(at(give,.5).holders.m,'a');assert.equal(at(give,1.5).holders.m,'b');assert.equal(at(give,3.5).holders.m,'b');
  const [a,b]=at(give,1).poses;near(hand(a,'right'),hand(b,'left'));
});
test('a push moves the other only after contact',()=>{
  const push=act('push',{distance:2});
  assert.equal(at(push,.5).poses[1].x,2);assert.ok(at(push,3).poses[1].x>2.5);assert.equal(at(push,6).poses[1].x,4);
});
test('look turns toward the target',()=>{
  const behind=[{...actors[0],face:-1},actors[1]];
  assert.equal(at([{subject:'a',kind:'look',at:'b',start:0,duration:2}],1,behind).poses[0].face,1);
});
test('an unknown partner is rejected',()=>{
  assert.throws(()=>at(act('hug',{with:'zz'}),1),/zz/);
});
test('a shot with a hug and a given object draws, the same every time',()=>{
  const stage={environment:'village',effect:'none',camera:'static',actors,actions:act('give',{object:'m'}),props:[{model:'m',x:0,y:0,scale:1,front:false,holder:'a'}]};
  const designs={characters:[],models:[{id:'m',shapes:[{type:'ellipse',color:'#ff0000',points:[0,0,.2,.2],width:.1}]}],movements:[],effects:[]};
  const draw=t=>JSON.stringify(buildStage(stage,designs,styles[0],t,4,[],640,360));
  assert.match(draw(3),/#ff0000/);assert.equal(draw(1),draw(1));
});
test('people far apart still draw: they reach for each other and nobody is thrown out of the picture',()=>{
  for(const kind of ['hug','give','holdhands','push'])for(const t of [0,1,2]){const {poses}=at(act(kind),t,[actors[0],{...actors[1],x:9}]);assert.equal(poses.length,2);assert.ok(poses.every(p=>Number.isFinite(p.x)));}
});
test('a hand-over from one end of a full table to the other is drawn, though four people are moved apart',()=>{
  const row=[-2.4,-.8,.8,2.4].map((x,i)=>({id:'abcd'[i],x,face:1,scale:1,color:'#d5a64e'})),sit=row.map(a=>({subject:a.id,kind:'sit',start:3,duration:.8}));
  const stage={environment:'room',effect:'none',camera:'static',shot:'medium',focus:'a',actors:row,props:[],actions:[...sit,{subject:'d',kind:'give',with:'a',start:4,duration:1.2}]};
  for(const style of styles)for(const t of [0,3.5,4.6,6])assert.ok(buildStage(stage,{characters:[],models:[],movements:[],effects:[]},style,t,7,[],1080,1920).nodes.length,style+' '+t);
});

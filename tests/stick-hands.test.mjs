// What people do with their hands and bodies: the hand is on the thing, the food at the mouth, the hat on the head, and nobody reaches the floor standing up.
import assert from 'node:assert/strict';
import test from 'node:test';
import {actorPose} from '../app/shared/stick/motion.mjs';
import {handle,workKinds} from '../app/shared/stick/hands.mjs';
import {rigPose,worldPoint} from '../app/shared/stick/rig.mjs';
import {propCopies} from '../app/shared/stick/art/models.mjs';
import {cameraPose} from '../app/shared/stick/camera.mjs';
import {naturalMoves} from '../app/shared/stick/natural.mjs';
import {atFrontTable,setDown} from '../app/shared/stick/placement.mjs';
import {buildStage,styles} from '../app/shared/stick/build.mjs';
import {cutoutsFor} from '../app/shared/stick3d/world.mjs';
import {stageCamera} from '../app/shared/stick3d/stage-camera.mjs';
import {validateStage} from '../app/shared/stick/stage.mjs';

const cup={id:'cup',name:'Cup',shapes:[{type:'rect',points:[-.2,0,.2,.4],color:'#d9534f'}]},hat={id:'hat',name:'Lumang helmet',shapes:[{type:'rect',points:[-.6,0,.6,.8],color:'#333333'}]},paper={id:'paper',name:'Guhit ni Ben',shapes:[{type:'rect',points:[-.4,0,.4,1],color:'#ffffff'}]};
const actor={id:'a',x:0,face:1,scale:1,color:'#d5a64e',seed:1},scene=(actions,actors=[actor])=>({duration:6,actors,actions,cues:[],auto:true});
/** The person at a moment of one action on a thing at x .9 and the given height. */
function at(kind,t,{y=1.15,model=cup,object=model.id,held,extra=[]}={}){
  const holders={},actions=[...extra,{subject:'a',kind,object,start:0,duration:3}],pose={...actorPose(actor,scene(actions),t),headSize:1};
  const [done]=handle([pose],actions,t,{asked:[model.id],props:[{model:model.id,x:.9,y,scale:1}],held:[held]},[model],holders);
  return {pose:done,rig:rigPose(done),holders};
}
const near=([x,y],[u,v],by=.2)=>Math.hypot(x-u,y-v)<by;

test('working hands are on the thing they work on',()=>{
  for(const kind of ['stir','wipe','fix','tap'])assert.ok([1,1.4,1.8].some(t=>{const [x,y]=at(kind,t).rig.right.hand;return Math.abs(x-.9)<.75&&y>1.1&&y<2;}),kind);
  assert.ok(Array.from({length:30},(_,i)=>at('stir',.8+i*.05).rig.right.hand).every(h=>near(h,[.9,1.55],.45)));
});
test('every bite goes from the food to the mouth, and a cup is lifted and put back',()=>{
  const bites=Array.from({length:60},(_,i)=>at('eat',i*.05)),mouth=({rig})=>near(rig.right.hand,[rig.head[0]+.2,rig.head[1]-.5]);
  assert.ok(bites.some(b=>mouth(b)&&b.pose.bite),'food at the mouth');assert.ok(bites.some(b=>near(b.rig.right.hand,[.9,1.45])),'hand at the plate');
  assert.equal(at('drink',.3).holders.cup,null);assert.equal(at('drink',1.6).holders.cup,'a');assert.ok(mouth({rig:{...at('drink',1.6).rig,head:at('drink',1.6).rig.head.map((v,i)=>v+(i?0:.1))}}));assert.equal(at('drink',4).holders.cup,null);
});
test('to reach the floor a person bends, and stands again',()=>{
  for(const kind of ['pickup','putdown']){
    const low=at(kind,1.4,{y:0,held:kind==='putdown'?'a':undefined});
    assert.ok(near(low.rig.right.hand,[.9,.24],.3),kind+' '+low.rig.right.hand);assert.ok(low.rig.hipY<1.2);
    assert.ok(at(kind,1.4).rig.hipY>1.4,'a table needs no bending');assert.ok(at(kind,4,{y:0}).rig.hipY>1.4);
  }
});
test('things with Filipino names go on the table too',()=>{
  const shapes=[{type:'rect',points:[-1,0,1,.6],color:'#ffffff'}];
  for(const name of ['Tatlong plato','Garapon ng barya','Mga barya','Supot ng tinapay','Telepono ni Marco'])assert.ok(setDown([{model:'m',x:0,y:0,scale:1}],[{id:'m',name,shapes}],'room').props[0].y>.5,name);
  for(const name of ['Bisikleta ng pinsan','Kumot na nilabhan'])assert.equal(setDown([{model:'m',x:0,y:0,scale:1}],[{id:'m',name,shapes}],'room').props[0].y,0,name);
});
test('a hat ends on the head and stays there',()=>{
  for(const held of [undefined,'a'])for(const t of [2.6,5]){
    const {pose,rig,holders}=at('wear',t,{model:hat,held});assert.equal(pose.wears.hat,1);if(!held)assert.equal(holders.hat,'a');
    const [copy]=propCopies({holder:'a',scale:1,box:[-.6,0,.6,.8],wearing:{k:1,part:'head'}},0,t,6,[pose]);
    assert.ok(Math.abs(copy.x-rig.head[0])<.2&&copy.y>rig.head[1]&&copy.y<rig.head[1]+.6);
  }
});
test('what is large is held below the face, and papers lie flat on the table',()=>{
  const pose={...actorPose(actor,scene([]),1),headSize:1},[big]=propCopies({holder:'a',scale:1,sink:.9,box:[-1,0,1,1.8]},0,1,6,[pose]);
  assert.ok(big.y+1.8<=worldPoint(pose,rigPose(pose).head)[1]-1+.01);
  assert.ok(atFrontTable([{model:'paper',x:0,y:1.15,scale:1,front:true}],[paper])[0].flat<1);
  assert.equal(atFrontTable([{model:'cup',x:0,y:1.15,scale:1,front:true}],[cup])[0].flat,undefined);
});
test('people lie, kneel and jump; they get up before they walk',()=>{
  const lie=scene([{subject:'a',kind:'lie',start:0,duration:1}]),flat=actorPose(actor,lie,2),[x,y]=worldPoint(flat,rigPose(flat).head);
  assert.ok(Math.abs(x)>1&&y<1.2,'the head is beside the feet, not above them');
  const kneel=rigPose(actorPose(actor,scene([{subject:'a',kind:'kneel',start:0,duration:1}]),2));assert.ok(kneel.hipY<1&&kneel.kneeL[1]<.3);
  const jump=scene([{subject:'a',kind:'jump',start:0,duration:1}]);assert.ok(actorPose(actor,jump,.5).altitude>.5);assert.equal(actorPose(actor,jump,1.2).altitude,0);
  for(const kind of ['lie','kneel'])assert.ok(naturalMoves({actors:[actor],actions:[{subject:'a',kind,start:0,duration:1},{subject:'a',kind:'walk',start:2,duration:2,targetX:2}]},{},6).some(a=>a.kind==='stand'),kind);
});
test('a shrug lifts both hands, and a turn with no direction goes the other way',()=>{
  const still=rigPose(actorPose(actor,scene([]),1)),shrug=rigPose(actorPose(actor,scene([{subject:'a',kind:'shrug',start:0,duration:2}]),1));
  for(const side of ['left','right'])assert.ok(shrug[side].hand[1]>still[side].hand[1]+.4);
  assert.equal(actorPose(actor,scene([{subject:'a',kind:'turn',start:0,duration:.5}]),1).face,-1);
});
test('in the 3D world somebody lying down gets a card wide enough for the whole body',()=>{
  const card=kind=>cutoutsFor({stage:{environment:'room',effect:'none',camera:'static',actors:[actor],props:[],actions:[{subject:'a',kind,start:0,duration:1}]},designs:{characters:[],models:[],movements:[],effects:[]},style:styles[0]},4,3,720).cutouts.find(c=>c.id==='a');
  const lie=card('lie'),stand=card('nod');assert.ok(lie.width>stand.width*2);assert.equal(lie.picture.zoom,stand.picture.zoom);assert.ok(Math.abs(lie.picture.w/lie.picture.h-lie.width/lie.height)<.01);
});
test('in the 3D world a jump fits its card, a held thing is drawn anew for each action, and a close hug shows both',()=>{
  const stick=(actions,over={})=>({stage:{environment:'room',effect:'none',camera:'static',actors:[actor],props:[],actions,...over},designs:{characters:[],models:[cup],movements:[],effects:[]},style:styles[0]});
  const jump=cutoutsFor(stick([{subject:'a',kind:'jump',start:0,duration:1}]),4,.5,720).cutouts.find(c=>c.id==='a');assert.ok(jump.picture.h/jump.picture.zoom/2+jump.picture.centerY>5.2);
  const held=kind=>cutoutsFor(stick([{subject:'a',kind,object:'cup',start:0,duration:3}],{props:[{model:'cup',x:0,y:0,scale:1,front:false,holder:'a'}]}),4,1.5,720).cutouts.find(c=>c.id==='prop0').key;
  assert.notEqual(held('drink'),held('fix'));
  const people=[{...actor,x:-.7},{...actor,id:'b',x:.7,face:-1}],hug=stick([{subject:'a',kind:'hug',with:'b',start:1,duration:3}],{actors:people,shot:'close',focus:'a'}),stood=cutoutsFor(hug,6,2.5,720).actors;
  for(const aspect of [9/16,16/9]){const v=stageCamera(hug,stood,6,2.5,aspect),half=Math.tan(v.fov*Math.PI/360)*aspect;for(const a of stood)assert.ok(Math.abs(a.x-v.target[0])+.5<half*(v.position[2]-a.z),a.id+' '+aspect);}
});
test('both faces stay in a close shot of a hug',()=>{
  const actors=[{...actor,x:-.7},{...actor,id:'b',x:.7,face:-1,scale:.8}],s={...scene([{subject:'a',kind:'hug',with:'b',start:1,duration:3}],actors),shot:'close',focus:'a'};
  for(const [w,h] of [[390,693],[1280,720]]){const v=cameraPose(s,2.5,w,h);for(const a of actors)assert.ok(Math.abs(a.x-v.x)+.95*a.scale<v.visibleWidth/2,a.id+' '+w);}
});
test('work on a part of the place needs no thing, and an unknown thing does not lose the scene',()=>{
  const check=action=>validateStage({environment:'room',effect:'none',camera:'static',actors:[actor],props:[{model:'cup',x:0,y:0,scale:1,front:false,motion:'none'}],actions:[{subject:'a',start:0,duration:2,...action}]},{characterIds:['a'],seconds:4}).actions[0];
  for(const kind of workKinds){assert.equal(check({kind,object:'cup'}).object,'cup');assert.equal(check({kind,object:'door'}).object,undefined);assert.ok(check({kind}));}
  assert.throws(()=>check({kind:'pickup',object:'door'}),/needs a prop/);
});
test('every new action draws in every style, with and without a thing',()=>{
  for(const style of styles)for(const kind of [...workKinds,'kneel','lie','jump'])for(const props of [[],[{model:'cup',x:.8,y:0,scale:1,front:false}],[{model:'cup',x:0,y:0,scale:1,front:false,holder:'a'}]])for(const environment of ['room','village'])
    for(const t of [.1,1.2,2.9])JSON.stringify(buildStage({environment,effect:'none',camera:'static',shot:'medium',actors:[actor],props,actions:[{subject:'a',kind,start:0,duration:2,...(props.length?{object:'cup'}:{})}]},{characters:[],models:[cup],movements:[],effects:[]},style,t,4,[],390,693),(key,v)=>{assert.ok(typeof v!=='number'||Number.isFinite(v),`${style} ${kind} ${key}`);return v;});
});

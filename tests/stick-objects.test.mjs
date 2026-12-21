import assert from 'node:assert/strict';
import {test} from 'node:test';
import {cleanModels} from '../app/shared/stick/models.mjs';
import {objectPose,seatPoint} from '../app/shared/stick/objects.mjs';
import {buildStage,styles} from '../app/shared/stick/build.mjs';

const shape=(points,color='#ff0000',type='rect')=>({type,color,points,width:.1});
const raw=category=>({id:category,category,shapes:[shape([-1,0,1,1])],seats:[[0,1]],
  parts:[{shapes:[shape([0,0,.4,.4],'#000000','ellipse')],pivot:[-.6,0],spin:category==='air'?'propeller':'wheel'}]});
const model=category=>cleanModels([raw(category)])[0];
const car={id:'o',model:'land',x:-3,y:0,scale:1,face:1};
const act=(kind,extra)=>[{subject:'o',kind,start:0,duration:4,...extra}];

test('wheels turn with the distance driven and stay still when parked',()=>{
  const drive=act('drive',{targetX:3}),angle=t=>objectPose(car,model('land'),drive,t).partAngles[0];
  assert.ok(Math.abs(angle(2))>1);assert.ok(Math.abs(angle(4))>Math.abs(angle(2)));assert.equal(angle(4),angle(6));
  assert.equal(objectPose(car,model('land'),[],5).partAngles[0],0);
});
test('a boat bobs while idle and travels when sailed',()=>{
  const boat={...car,model:'water'};
  assert.notEqual(objectPose(boat,model('water'),[],0).y,objectPose(boat,model('water'),[],1).y);
  assert.equal(objectPose(boat,model('water'),act('sail',{targetX:2}),4).x,2);
});
test('a plane climbs, cruises, turns its propeller and lands where it started',()=>{
  const plane={...car,model:'air',y:1},fly=act('fly',{targetX:4,height:3,land:true}),at=t=>objectPose(plane,model('air'),fly,t);
  assert.equal(at(2).y,4);assert.notEqual(at(2).partAngles[0],at(2.1).partAngles[0]);assert.equal(at(4).y,1);
  assert.equal(objectPose(plane,model('air'),act('fly',{targetX:4,height:3}),5).y,4);
});
test('a path passes through each point',()=>{
  const move=act('path',{points:[[0,2],[2,0]]});
  const mid=objectPose(car,model('land'),move,2),end=objectPose(car,model('land'),move,4);
  assert.deepEqual([mid.x,mid.y,end.x,end.y],[0,2,2,0]);
});
test('a move the category does not allow is rejected by name',()=>{
  assert.throws(()=>objectPose({...car,model:'water'},model('water'),act('drive',{targetX:1}),1),/o.*drive|drive.*o/);
});
test('a rider keeps to the seat and the camera keeps a flying plane in frame',()=>{
  const actors=[{id:'a',x:0,face:1,scale:1,color:'#d5a64e'}];
  const stage={environment:'village',effect:'none',camera:'track',actors,actions:act('drive',{targetX:3}),props:[],objects:[{...car,riders:[{actor:'a',seat:0}]}]};
  const designs={characters:[],models:[model('land'),model('air')],movements:[],effects:[]};
  for(const t of [0,2,4]){
    const pose=objectPose(car,model('land'),stage.actions,t),seat=seatPoint(car,model('land'),pose,0);
    assert.equal(seat[0],pose.x);assert.equal(seat[1],pose.y+1);
  }
  assert.notDeepEqual(buildStage(stage,designs,styles[0],0,6,[],1280,720),buildStage(stage,designs,styles[0],2,6,[],1280,720));
  const sky={...stage,actors:[],actions:act('fly',{targetX:6,height:6}),objects:[{...car,model:'air'}]};
  const {view}=buildStage(sky,designs,styles[0],4,6,[],1280,720);
  assert.ok(view.y+360/view.zoom>7);assert.ok(Math.abs(6-view.x)<640/view.zoom);
});

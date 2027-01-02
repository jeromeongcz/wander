import test from 'node:test';
import assert from 'node:assert/strict';
import {world,at} from './world-room-scale-fixture.mjs';
import {worldCamera,cameraClear,cameraAxis,axisAt} from '../app/shared/worlds/world-camera.mjs';
import {worldDoors} from '../app/shared/worlds/doors.mjs';
import {validateStage} from '../app/shared/stick/stage.mjs';
import {addMovementContinuity} from '../app/shared/worlds/movement-stages.mjs';
import * as motion from '../app/shared/stick/motion.mjs';
const Z=2.4,base={position:[0,2,8],target:[0,1,0],fov:40};
const actors=[{id:'A',x:.3,z:Z-1.2},{id:'B',x:1,z:Z-.3}];
const stage={environment:'room',effect:'none',camera:'static',shot:'wide',focus:'A',
  actors:[{id:'A',x:0,face:1,scale:1},{id:'B',x:1,face:-1,scale:1}],actions:[],props:[],objects:[],comic:[]};
const resolve=(kind,extra={})=>worldCamera({world,spot:at,Z,stage:{...stage,worldCamera:{kind,...extra}},
  actors,time:1,seconds:4,base});

test('low, high, POV and orbit use clear, deterministic views',()=>{
  const low=resolve('low'),high=resolve('high'),pov=resolve('pov',{target:'B'});
  assert.ok(low.active&&high.active&&pov.active);
  assert.ok(low.camera.position[1]<low.camera.target[1]);
  assert.ok(high.camera.position[1]>high.camera.target[1]);
  assert.equal(pov.camera.target[0],actors[1].x);
  assert.deepEqual(resolve('orbit'),resolve('orbit'));
  assert.notDeepEqual(resolve('orbit').camera.position,worldCamera({world,spot:at,Z,
    stage:{...stage,worldCamera:{kind:'orbit'}},actors,time:3,seconds:4,base}).camera.position);
});
test('blocked cameras and missing routes fall back with a reason',()=>{
  assert.equal(cameraClear(world,at,Z,[0,1, Z-2.2],[0,1,Z-1]),false);
  assert.deepEqual(resolve('sideFollow').camera,base);
  assert.match(resolve('sideFollow').warnings[0],/walking route/);
  assert.match(resolve('pov',{target:'A'}).warnings[0],/another character/);
});
test('side follow checks a route and follows its distance',()=>{
  const routes={routes:{0:{start:0,duration:4,points:[[.3,1.2],[.5,1.9]]}}};
  const s={...stage,actions:[{subject:'A'}],worldCamera:{kind:'sideFollow'}};
  const a=worldCamera({world,spot:at,Z,stage:s,actors,routes,time:1,seconds:4,base});
  const b=worldCamera({world,spot:at,Z,stage:s,actors,routes,time:3,seconds:4,base});
  assert.ok(a.active&&b.active);
  assert.notDeepEqual(a.camera.position,b.camera.position);
  assert.ok(Math.abs(b.camera.target[2]-1.9)<1);
});
test('camera direction validates targets and retains legacy shots',()=>{
  const facts={characterIds:['A','B'],seconds:4};
  assert.deepEqual(validateStage({...stage,worldCamera:{kind:'pov',target:'B'}},facts).worldCamera,{kind:'pov',target:'B'});
  assert.throws(()=>validateStage({...stage,worldCamera:{kind:'doorPeek'}},facts),/door/);
  assert.throws(()=>validateStage({...stage,worldCamera:{kind:'pov',target:'A'}},facts),/another/);
  assert.equal(validateStage(stage,facts).worldCamera,undefined);
  assert.ok(worldDoors(world).some(d=>d.id==='opal-1/door/kitchen'));
});
test('door peek uses a clear jamb view and rejects a distant door',()=>{
  const s={...stage,worldCamera:{kind:'doorPeek',target:'opal-1/door/kitchen'}};
  const r=worldCamera({world,spot:at,Z,stage:s,actors:[{id:'A',x:1.65,z:4.45}],time:1,seconds:4,base});
  assert.ok(r.active);
  assert.equal(cameraClear(world,at,Z,r.camera.position,r.camera.target),true);
  assert.equal(worldCamera({world,spot:at,Z,stage:s,actors,time:1,seconds:4,base}).active,undefined);
});
test('an explicit camera keeps the previous side of the two-person line',()=>{
  const axis=axisAt(actors,[0,1,5]);
  const r=worldCamera({world,spot:at,Z,stage:{...stage,worldCamera:{kind:'low'}},
    actors,time:1,seconds:4,base,axis});
  assert.ok(r.active);
  assert.equal(cameraAxis(actors,r.camera.position,axis.pair),axis.side);
});
test('camera side carries to the next shot in the same house and resets on a memory cut',()=>{
  const s={...stage,actors:[{...stage.actors[0],worldStart:'opal-1/spot/kitchen'},
    {...stage.actors[1],worldStart:'opal-1/seat/kitchen-chair'}],worldCamera:{kind:'low'}};
  const p=addMovementContinuity(['one','two','memory'].map(id=>({id,world,spot:at,
    stage:{...s,...(id==='memory'?{memory:'past'}:{})},seconds:4})),new Map());
  assert.ok(p.get('two').cameraAxis);
  assert.equal(p.get('memory').cameraAxis,undefined);
});

test('side follow selects the current walk and holds between walks',()=>{
  const s={...stage,worldCamera:{kind:'sideFollow'},actions:[{subject:'A'},{subject:'A'}]};
  const routes={routes:{0:{start:0,duration:3,points:[[0,0],[3,0]]},1:{start:4,duration:1,points:[[3,0],[4,0]]}}};
  const resolveAt=time=>worldCamera({world:{items:[]},spot:{x:0,z:0},Z:0,stage:s,
    actors:[{id:'A',x:0,z:0}],routes,time,seconds:6,base});
  assert.ok(resolveAt(4.5).camera.target[0]>3.5);
  assert.ok(resolveAt(6).camera.target[0]>4);
});

test('side follow holds an automatic approach outside its active interval',()=>{
  const r=worldCamera({world:{items:[]},spot:{x:0,z:0},Z:0,
    stage:{...stage,worldCamera:{kind:'sideFollow'}},actors:[{id:'A',x:1,z:0}],
    movement:{segments:{A:[{start:1,end:2,points:[[0,0],[1,0]]}]}},time:3,seconds:3,base});
  assert.ok(r.active);
});

test('orbit checks the timed positions of every walk and stays clear when seeking',()=>{
  const obstacleWorld={items:[{id:'tree',type:'tree',x:2,z:1}]},spot={x:0,z:0,key:'test'};
  const s={...stage,focus:'A',actors:[stage.actors[0]],worldCamera:{kind:'orbit'},
    actions:[{subject:'A',kind:'walk'},{subject:'A',kind:'walk'}]};
  const routes={routes:{0:{start:0,duration:1,points:[[0,0],[1,0]]},
    1:{start:2,duration:3,points:[[1,0],[5,0]]}}};
  const {rootFraction}=motion;
  const resolve=time=>{
    const x=time<1?rootFraction(time):time<2?1:1+4*rootFraction((time-2)/3);
    return worldCamera({world:obstacleWorld,spot,Z:0,stage:s,actors:[{id:'A',x,z:0}],
      routes,time,seconds:5,base});
  };
  const forward=Array.from({length:101},(_,i)=>resolve(i/20));
  for(const r of forward)if(r.active)assert.equal(cameraClear(obstacleWorld,spot,0,r.camera.position,r.camera.target),true);
  for(let i=100;i>=0;i--)assert.deepEqual(resolve(i/20),forward[i]);
  assert.ok(forward.every(r=>r.active)||forward.every(r=>r.warnings.length));
});

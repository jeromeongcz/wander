import test from 'node:test';
import assert from 'node:assert/strict';
import {navigationTargets,worldRoutes,alongRoute,routedActors} from '../app/shared/worlds/navigation.mjs';
import {townStand} from '../app/shared/worlds/stage-frame.mjs';
import {layout3d} from '../app/shared/stick3d/layout.mjs';
import {validateStage} from '../app/shared/stick/stage.mjs';

const world={items:[{id:'home',type:'house',rooms:true,x:0,z:0,turn:0},{type:'road',x:0,z:6,w:20,d:3}]};
const at={key:'home-kitchen',houseId:'home',room:'kitchen',x:-.2,z:-.45,y:.2,turn:0,half:2.2,doors:[]};
const stage={environment:'room',effect:'none',camera:'static',actors:[{id:'ben',x:1.8,face:1,scale:1,color:'#abcdef'}],
  props:[],objects:[],actions:[{subject:'ben',kind:'walk',start:0,duration:3,targetX:3,worldTarget:'home/door/kitchen'}]};
test('named targets include doors and seats and respect rotation',()=>{
  const targets=navigationTargets(world,[]);
  assert.equal(targets.find(t=>t.id==='home/door/kitchen').kind,'door');
  assert.equal(targets.find(t=>t.id==='home/seat/living-sofa').kind,'seat');
  const rotated=navigationTargets({items:[{...world.items[0],turn:Math.PI/2,x:10,z:20}]},[]);
  const door=rotated.find(t=>t.id==='home/door/kitchen');
  assert.ok(Math.abs(door.x-(10+1.75))<1e-8);
  assert.ok(Math.abs(door.z-(20-1.45))<1e-8);
});
test('walks follow a world route and remain at the destination',()=>{
  const plan=worldRoutes(world,{at,places:[]},stage,layout3d(stage),townStand);
  assert.deepEqual(plan.warnings,[]);
  const route=plan.routes[0];assert.ok(route.points.length>=2);
  const halfway=alongRoute(route.points,.5);
  assert.notDeepEqual(halfway,route.points[0]);
  const final=routedActors([{id:'ben',x:1.8,z:2.4}],stage,plan,4)[0].worldPosition;
  assert.deepEqual(final,route.points.at(-1));
});
test('invalid, unreachable or too-fast targets are reported',()=>{
  for(const action of [{...stage.actions[0],worldTarget:'missing'}, {...stage.actions[0],duration:.01},
    {...stage.actions[0],kind:'sit'}]){
    const s={...stage,actions:[action]},plan=worldRoutes(world,{at,places:[]},s,layout3d(s),townStand);
    assert.ok(plan.warnings.length);assert.equal(plan.routes[0],undefined);
  }
  const checked=validateStage(stage,{seconds:4,characterIds:['ben']});
  assert.equal(checked.actions[0].worldTarget,'home/door/kitchen');
  assert.throws(()=>validateStage({...stage,actions:[{...stage.actions[0],worldTarget:'bad id'}]},{seconds:4,characterIds:['ben']}),/world movement target/);
});

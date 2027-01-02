import test from 'node:test';
import assert from 'node:assert/strict';
import {world} from './world-movement-still-fixture.mjs';
import {placesIn} from '../app/shared/worlds/spots.mjs';
import {smartObjects} from '../app/shared/worlds/smart-objects.mjs';
import {smartPlan,smartPose,workViewFits} from '../app/shared/worlds/smart-actions.mjs';
import {interactionRoutes} from '../app/shared/worlds/interaction-routes.mjs';
import {doorOpenings,doorAmount} from '../app/shared/worlds/doors.mjs';
import {townStand} from '../app/shared/worlds/stage-frame.mjs';
import {layout3d} from '../app/shared/stick3d/layout.mjs';
import {validateStage} from '../app/shared/stick/stage.mjs';
import {addMovementContinuity} from '../app/shared/worlds/movement-stages.mjs';

const at=room=>placesIn(world).find(p=>p.houseId==='opal-1'&&p.room===room);
const target=(room,key)=>smartObjects(world,at(room)).find(t=>t.id.endsWith('/'+key));
const action=(kind,t,start=1,duration=3,subject='A')=>({subject,kind,worldTarget:t.id,start,duration});
const stage=(t,actions)=>({environment:'room',effect:'none',camera:'static',shot:'wide',intent:'hold',
  actors:[{id:'A',x:0,face:1,scale:1,color:'#abcdef',worldStart:t.id}],actions,props:[],objects:[],comic:[]});
const plan=(room,s)=>smartPlan(world,{at:at(room)},s,layout3d(s),townStand);

test('each room offers reachable actions on its own objects',()=>{
  for(const room of ['kitchen','living','bedroom'])for(const t of smartObjects(world,at(room)))for(const kind of t.actions){
    const s=stage(t,[action(kind,t)]);
    assert.deepEqual(plan(room,s).warnings,[],kind+' '+t.id);
    assert.equal(plan(room,s).events.length,1);
  }
  const sink=target('kitchen','sink');
  assert.equal(smartObjects(world,at('living')).some(t=>t.id===sink.id),false);
  assert.match(plan('living',stage(sink,[action('washDishes',sink)])).warnings[0],/not available/);
});
test('washing scrubs, rinses and racks a real dish deterministically',()=>{
  const sink=target('kitchen','sink'),s=stage(sink,[action('washDishes',sink)]),p=plan('kitchen',s);
  const sample=t=>smartPose(p,at('kitchen'),[{id:'A',x:0,z:2}], [0,2,8],4,t);
  assert.ok(sample(2.7).water);
  assert.equal(sample(1.5).water,null);
  assert.equal(sample(4).dishes[sink.id].tilt,Math.PI/2);
  assert.deepEqual(sample(2.7),sample(2.7));
  assert.ok(sample(2.7).contacts.A.left&&sample(2.7).contacts.A.right);
});
test('knock, wait and open use the same door and keep it open after opening',()=>{
  const door=target('kitchen','door-outside'),s=stage(door,[
    action('knock',door,0,.6),action('waitDoor',door,.6,.5),action('openDoor',door,1.1,1)]);
  const town={at:at('kitchen')},layout=layout3d(s),interactions=interactionRoutes(world,town,s,layout,townStand);
  assert.deepEqual(interactions.warnings,[]);
  const doors=doorOpenings(world,town,s,layout,{routes:{}},interactions);
  assert.equal(doorAmount(doors[door.door],.5),0);
  assert.ok(doorAmount(doors[door.door],1.8)>.8);
});
test('invalid, conflicting and unreachable actions are reported',()=>{
  const sink=target('kitchen','sink'),table=target('kitchen','table');
  assert.match(plan('kitchen',stage(sink,[action('washDishes',table)])).warnings[0],/not available/);
  const s=stage(sink,[action('washDishes',sink),action('washDishes',sink,2,2,'B')]);
  s.actors.push({...s.actors[0],id:'B'});
  assert.match(plan('kitchen',s).warnings[0],/already in use/);
  const bad=stage(sink,[action('washDishes',sink,0,3)]);
  delete bad.actors[0].worldStart;bad.actors[0].x=4;
  assert.ok(plan('kitchen',bad).warnings.length);
});
test('stage validation requires a target for smart work',()=>{
  const sink=target('kitchen','sink'),s=stage(sink,[action('washDishes',sink)]);
  const options={characterIds:['A'],seconds:5};
  assert.equal(validateStage(s,options).actions[0].worldTarget,sink.id);
  delete s.actions[0].worldTarget;
  assert.throws(()=>validateStage(s,options),/world object target/);
});

test('a racked dish persists across shots and cannot be washed twice',()=>{
  const sink=target('kitchen','sink'),spot=at('kitchen');
  const first=stage(sink,[action('washDishes',sink,0,4)]),second=stage(sink,[action('washDishes',sink,0,4)]);
  const placements=addMovementContinuity([
    {id:'one',world,spot,stage:first,seconds:4},{id:'two',world,spot,stage:second,seconds:4}
  ],new Map());
  assert.deepEqual(placements.get('two').smartDishes[sink.id].position,sink.rack);
  assert.match(smartPlan(world,{at:spot,placement:placements.get('two')},second,layout3d(second),townStand).warnings[0],/already has its dish/);
  second.memory=true;
  const reset=addMovementContinuity([{id:'one',world,spot,stage:first,seconds:4},
    {id:'two',world,spot,stage:second,seconds:4}],new Map());
  assert.equal(reset.get('two').smartDishes,undefined);
});

test('rotated houses retain room-local targets and deterministic contact',()=>{
  const rotated={items:[{...world.items[0],x:8,z:6,turn:Math.PI/2}]};
  const spot=placesIn(rotated).find(p=>p.houseId==='opal-1'&&p.room==='kitchen');
  const sink=smartObjects(rotated,spot).find(t=>t.id.endsWith('/sink'));
  const s=stage(sink,[action('washDishes',sink)]),p=smartPlan(rotated,{at:spot},s,layout3d(s),townStand);
  assert.deepEqual(p.warnings,[]);
  assert.ok(smartPose(p,spot,[{id:'A',x:0,z:2}],[0,2,8],4,2.7).contacts.A);
});

test('smart targets follow saved furniture positions in a rotated house',()=>{
  const rotated={items:[{...world.items[0],x:8,z:6,turn:Math.PI/2}]};
  const spot=placesIn(rotated).find(p=>p.houseId==='opal-1'&&p.room==='living');
  const original=smartObjects(rotated,spot).find(t=>t.id.endsWith('/table'));
  const moved=smartObjects(rotated,spot,{[original.furniture]:{x:original.origin[0]+.5,z:original.origin[1]+.25}})
    .find(t=>t.id===original.id);
  const shifted=p=>[p[0]+.25,p[1]-.5];
  const close=(actual,expected)=>actual.forEach((v,i)=>assert.ok(Math.abs(v-expected[i])<1e-9));
  close(moved.stand,shifted(original.stand));
  close(moved.face,shifted(original.face));
  const [x,y,z]=original.hands[0];
  close(moved.hands[0],[x+.25,y,z-.5]);
});

test('cached plans account for furniture moving during the shot',()=>{
  const table=target('living','table'),spot=at('living');
  const s=stage(table,[action('wipeSurface',table)]);
  const layout=layout3d(s);
  const still=smartPlan(world,{at:spot,placement:{furniture:{initial:{},moves:[]}}},s,layout,townStand);
  assert.equal(still.events.length,1);
  const moving=smartPlan(world,{at:spot,placement:{furniture:{initial:{},moves:[{id:table.furniture}]}}},s,layout,townStand);
  assert.equal(moving.events.length,0);
  assert.match(moving.warnings[0],/moves during this shot/);
  const restored=smartPlan(world,{at:spot,placement:{furniture:{initial:{},moves:[]}}},s,layout,townStand);
  assert.equal(restored,still);
});

test('a high saved camera cannot project the sink into the character’s face',()=>{
  const sink=target('kitchen','sink'),s=stage(sink,[action('washDishes',sink)]),p=plan('kitchen',s);
  assert.equal(workViewFits(p,at('kitchen'),4,{position:[0,5,7]},s),false);
  assert.equal(workViewFits(p,at('kitchen'),4,{position:[-2,1.05,2.8]},s),true);
});

test('washing keeps two gripping hands assigned across the work cycle',()=>{
  const sink=target('kitchen','sink'),s=stage(sink,[action('washDishes',sink,0,4)]),p=plan('kitchen',s);
  const sample=t=>smartPose(p,at('kitchen'),[{id:'A',x:.3,z:-.75}],[2.26,1.05,.76],0,t).contacts.A;
  for(const t of [.5,1.5,2.7,3.5]){
    const hands=sample(t);
    assert.ok(hands.left.grip&&hands.right.grip);
    assert.ok(Number.isFinite(hands.left.point[0])&&Number.isFinite(hands.right.point[0]));
    assert.deepEqual(hands,sample(t));
  }
});

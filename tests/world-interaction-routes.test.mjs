import test from 'node:test';
import assert from 'node:assert/strict';
import {builtInWorlds} from '../app/shared/worlds/world.mjs';
import {assignHouseholds,wallColors,roofColors} from '../app/shared/worlds/households.mjs';
import {placesIn} from '../app/shared/worlds/spots.mjs';
import {placeWorldStages} from '../app/shared/worlds/anchors.mjs';
import {layout3d} from '../app/shared/stick3d/layout.mjs';
import {townStand} from '../app/shared/worlds/stage-frame.mjs';
import {interactionRoutes,interactionActors,interactionCamera} from '../app/shared/worlds/interaction-routes.mjs';

const decor={wall:wallColors[0],roof:roofColors[0],kitchen:[],living:[],bedroom:[]};
const {world,households}=assignHouseholds(builtInWorlds[0].world,[{name:'Ben family',members:['Ben'],decor}]);
const spot=placesIn(world).find(p=>p.houseId===households[0].houseId&&p.room==='kitchen');
const house=spot.houseId,first=house+'/kitchen/dining-table/1',dest=house+'/kitchen/counter/1';
const models=[{id:'plate',name:'Plate'}];
function fixture(start=1.3){
  const stage={environment:'room',camera:'static',shot:'medium',actors:[{id:'ben',x:0,face:1,scale:1}],
    props:[{model:'plate',instance:'p',anchor:first,x:0,y:0,scale:1}],objects:[],
    actions:[{subject:'ben',kind:'pickup',object:'p',start,duration:1.3},{subject:'ben',kind:'putdown',object:'p',targetAnchor:dest,start:4.4,duration:1.3}]};
  const placement=placeWorldStages([{id:'s',stage,world,spot}],models).get('s');
  return {stage,placement,plan:interactionRoutes(world,{at:spot,placement},stage,layout3d(stage),townStand)};
}
test('supplied plates get a walkable approach and a carry route',()=>{
  const {plan}=fixture();
  assert.deepEqual(plan.warnings,[]);
  assert.equal(plan.segments.ben.length,2);
  const a=[{id:'ben'}],z=layout3d(fixture().stage).streetZ;
  const at=interactionActors(a,plan,spot,z,3)[0].worldPosition;
  assert.ok(at.every(Number.isFinite));
  assert.ok(interactionCamera(plan,spot,z,16/9).fov>0);
});
test('an interaction without enough walking time is reported and blocked',()=>{
  const {plan}=fixture(0);
  assert.ok(plan.warnings.length);
  assert.ok(plan.blocked.includes('p'));
});

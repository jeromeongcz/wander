import test from 'node:test';
import assert from 'node:assert/strict';
import {placesIn} from '../app/shared/worlds/spots.mjs';
import {anchorsAt,placeWorldStages} from '../app/shared/worlds/anchors.mjs';
import {furnitureIn,furnitureOffsets} from '../app/shared/worlds/furniture.mjs';
import {furnitureContacts} from '../app/shared/worlds/furniture-motion.mjs';
import {walkMap} from '../app/shared/worlds/walk.mjs';
import {validateStage} from '../app/shared/stick/stage.mjs';

export function fixture(turn=0){
  const world={name:'Furniture test',time:'day',items:[{id:'home',label:'Ben house',type:'house',rooms:true,x:0,z:0,turn}]};
  const spot=placesIn(world).find(s=>s.key==='home-living');
  const stage={environment:'room',effect:'none',camera:'static',shot:'wide',time:'day',
    actors:[{id:'ben',x:-1,face:1,scale:1,color:'#d5a64e'}],props:[],objects:[],comic:[],
    actions:[{subject:'ben',kind:'moveFurniture',start:.2,duration:8,worldTarget:'home/living/furniture/coffee-table',
      targetAnchor:'home/living/furniture-destination/coffee-table/front'}]};
  return {world,spot,stage};
}
test('furniture uses stable IDs and stays in place across shots',()=>{
  for(const turn of [0,Math.PI/3]){
    const {world,spot,stage}=fixture(turn);
    assert.equal(furnitureIn(world).length,5);
    assert.equal(validateStage(stage,{characterIds:['ben'],seconds:9}).actions[0].kind,'moveFurniture');
    const next={...stage,actions:[]};
    const placements=placeWorldStages([{id:'first',world,spot,stage},{id:'next',world,spot,stage:next}]);
    const first=placements.get('first'),later=placements.get('next'),m=first.furniture.moves[0];
    assert.deepEqual(first.warnings,[]);assert.ok(m);
    assert.deepEqual(furnitureOffsets(first.furniture,8.2)[m.id],m.to);
    assert.deepEqual(later.furniture.initial[m.id],{x:m.to[0],z:m.to[1]});
    const old=anchorsAt(world,spot).find(a=>a.surface==='coffee-table');
    const withBook={...next,props:[{model:'book',instance:'book',anchor:old.id}]};
    const moved=placeWorldStages([{id:'first',world,spot,stage},{id:'next',world,spot,stage:withBook}],[{id:'book',name:'Book'}]).get('next');
    assert.ok(Math.abs(moved.bindings.book.z-old.z-.4)<1e-6);
    const contacts=furnitureContacts(first.furniture,spot,[{id:'ben',x:0,z:2}], [0,2,5],2.4,m.contact);
    assert.ok(contacts.ben?.left&&contacts.ben?.right);
    const original=walkMap(world),changed=walkMap(world,{furniturePositions:later.furniture.initial});
    assert.equal(typeof original.blockedAt(0,0),'boolean');
    assert.equal(typeof changed.blockedAt(0,0),'boolean');
  }
});
test('blocked and incompatible moves leave the world unchanged',()=>{
  const {world,spot,stage}=fixture();
  stage.actions[0].targetAnchor='home/living/furniture-destination/sofa/back';
  let p=placeWorldStages([{id:'s',world,spot,stage}]).get('s');
  assert.equal(p.furniture.moves.length,0);assert.ok(p.warnings.length);
  stage.actions[0].worldTarget='home/living/furniture/sofa';
  p=placeWorldStages([{id:'s',world,spot,stage}]).get('s');
  assert.equal(p.furniture.moves.length,0);assert.match(p.warnings[0],/blocked/);
});

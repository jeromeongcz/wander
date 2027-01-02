import test from 'node:test';
import assert from 'node:assert/strict';
import {DINING_X} from '../app/shared/worlds/room-layout.mjs';
import {anchorsAt,placeWorldStages} from '../app/shared/worlds/anchors.mjs';
import {validateStage} from '../app/shared/stick/stage.mjs';

const house={id:'house-1',type:'house',x:10,z:20,turn:Math.PI/2,rooms:true};
const world={items:[house]};
const spot={key:'house-1-kitchen',houseId:house.id,room:'kitchen',x:10,z:20,y:.2,turn:house.turn};
const models=[{id:'plate',name:'Plate'},{id:'book',name:'Book'},{id:'cup',name:'Cup'}];
const prop=(model,instance,anchor)=>({model,instance,...(anchor?{anchor}:{})});

test('room slots have stable IDs and transform into the shot frame',()=>{
  const a=anchorsAt(world,spot);
  assert.equal(a[0].id,'house-1/kitchen/dining-table/1');
  assert.equal(a[0].provided,'plate');
  assert.ok(Math.abs(a[0].x-(DINING_X-.6768))<1e-8);
  assert.ok(Math.abs(a[0].z-(.17+.12))<1e-8);
  assert.ok(Math.abs(a[0].y-.844)<1e-8);
  const living=anchorsAt(world,{...spot,room:'living',key:'house-1-living'});
  assert.ok(living.some(x=>x.surface==='coffee-table'));
  assert.ok(!living.some(x=>x.provided));
  assert.ok(anchorsAt(world,{key:'market',x:0,z:0,y:0}).every(x=>x.kind==='floor'));
});

test('automatic placement, explicit conflicts, and destination continuity',()=>{
  const first='house-1/kitchen/dining-table/1',dest='house-1/kitchen/counter/1';
  const entries=[
    {id:'one',world,spot,stage:{props:[prop('plate','p',first),prop('cup','c',first)],
      actions:[{kind:'putdown',object:'p',targetAnchor:dest,start:1,duration:1}]}},
    {id:'two',world,spot,stage:{props:[prop('plate','p')],actions:[]}},
    {id:'three',world,spot,stage:{props:[],actions:[]}},
  ];
  const r=placeWorldStages(entries,models);
  assert.equal(r.get('one').bindings.p.providedId,first);
  assert.equal(r.get('one').bindings.c,undefined);
  assert.ok(r.get('one').warnings.length);
  assert.equal(r.get('one').destinations.p.id,dest);
  assert.equal(r.get('two').bindings.p.id,dest);
  assert.equal(r.get('two').bindings.p.providedId,first);
  assert.ok(r.get('three').resting[first]);
});

test('portable objects avoid occupied world plate slots and invalid IDs',()=>{
  const r=placeWorldStages([{id:'one',world,spot,stage:{props:[prop('cup','c'),prop('book','b'),prop('plate','p','missing')],actions:[]}}],models).get('one');
  assert.ok(!r.bindings.c.provided);
  assert.notEqual(r.bindings.c.id,r.bindings.b.id);
  assert.equal(r.bindings.p,undefined);
  assert.match(r.warnings[0],/selected place/);
});

test('stage validation preserves world placement IDs and rejects malformed IDs',()=>{
  const stage={environment:'room',effect:'none',camera:'static',actors:[],actions:[],props:[{model:'plate',instance:'p',anchor:'house-1/kitchen/dining-table/1',x:0,y:0,scale:1,front:false}],objects:[]};
  const options={seconds:4,characterIds:[]};
  assert.equal(validateStage(stage,options).props[0].anchor,stage.props[0].anchor);
  assert.throws(()=>validateStage({...stage,props:[{...stage.props[0],anchor:'../bad id'}]},options),/placement ID/);
});

import {townCutouts} from '../app/shared/stick3d/town.mjs';
test('supplied plates follow a pickup and land at the selected surface',()=>{
  const first='house-1/kitchen/dining-table/1',dest='house-1/kitchen/counter/1';
  const stage={props:[prop('plate','p',first)],actions:[
    {subject:'ben',kind:'pickup',object:'p',start:0,duration:1},
    {subject:'ben',kind:'putdown',object:'p',targetAnchor:dest,start:1,duration:1}]};
  const placement=placeWorldStages([{id:'one',world,spot,stage}],models).get('one');
  const town={at:{...spot,half:2,doors:[]},placement};
  const cutouts=[{id:'prop0',thing:'plate',position:[0,0,0]}],actors=[{id:'ben',x:0,z:0}];
  const at=t=>townCutouts(town,cutouts,{models},stage,2,t,actors,{ben:{right:[0,2]}},[{id:'ben',x:0,z:2}],[0,2,6])[0];
  assert.equal(at(0).worldAnchor,first);
  assert.equal(at(1).position[1],1.125);
  assert.equal(at(2).position[1],placement.destinations.p.y);
});

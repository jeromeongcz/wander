import test from 'node:test';
import assert from 'node:assert/strict';
import {unapprovedDesigns} from '../app/shared/stick/designs.mjs';
import {resolveProps} from '../app/shared/stick/props.mjs';

const box=(w,h)=>[{type:'rect',color:'#888888',points:[-w/2,0,w/2,h],width:0}];
const models=[{id:'t1',name:'Lunch tin',shapes:box(2,1)},{id:'e1',name:'Eggs',shapes:box(1.6,.9)},{id:'p1',name:'Rice pot',shapes:box(2,1.3)},{id:'k',name:'Lina’s kitchen',shapes:box(40,18)}];
const resolved=name=>resolveProps([{model:name,x:0,y:0,scale:1}],models);

test('a described object uses the design it names first',()=>{
  assert.equal(resolved('small rice pot').props[0].model,'p1');
  assert.equal(resolved('Open metal lunch tin with rice and one saved half egg').props[0].model,'t1');
  assert.equal(resolved('Two fresh eggs beside the lunch tin').props[0].model,'e1');
});
test('plates, bowls, cups and eggs are drawn by the app when nobody designed them',()=>{
  for(const name of ['plate_of_plain_rice','plate of rice and fried egg','a bowl of soup','blue cup']){
    const {props,models:all,missing}=resolved(name);
    assert.ok(all.find(m=>m.id===props[0].model)?.shapes.length,name);assert.deepEqual(missing,[]);
  }
  const shapes=name=>{const r=resolved(name);return r.models.find(m=>m.id===r.props[0].model).shapes.length};
  assert.ok(shapes('plate of rice and fried egg')>shapes('plate_of_plain_rice'),'the egg is on the plate');
  assert.equal(resolveProps([{model:'two fresh eggs'}],[]).missing.length,0);
});
test('anything else is left alone and reported',()=>{
  const {props,missing}=resolved('old family letter');
  assert.equal(props[0].model,'old family letter');assert.deepEqual(missing,['old family letter']);
  assert.equal(resolved('t1').props[0].model,'t1');
});

test('a design a shot names in words still needs approving before the shot is',()=>{
  const designs={characters:[],models,effects:[]};
  assert.deepEqual(unapprovedDesigns(designs,[{stage:{props:[{model:'small rice pot'}]}}]),['p1']);
});

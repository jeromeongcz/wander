import test from 'node:test';
import assert from 'node:assert/strict';
import {spread,setDown} from '../app/shared/stick/placement.mjs';

const actor=(id,x,scale=1)=>({id,x,scale});
const model=(id,name,w,h)=>({id,name,shapes:[{type:'rect',color:'#888888',points:[-w/2,0,w/2,h],width:0}]});
const models=[model('tin','Lunch tin',2,1.2),model('egg','Eggs',1.6,.9),model('bed','Bed',4,1.5)];
const prop=(id,x,more={})=>({model:id,x,y:0,scale:1,front:true,...more});

test('characters standing too close are moved apart around the same middle',()=>{
  const [a,b]=spread([actor('a',-.8),actor('b',.8)],[]);
  assert.ok(b.x-a.x>=2.7);assert.ok(Math.abs(a.x+b.x)<1e-9);
  assert.deepEqual(spread([actor('a',-2),actor('b',2)],[]).map(x=>x.x),[-2,2]);
});
test('a shot where they walk or touch keeps its positions',()=>{
  for(const kind of ['walk','hug','give','holdhands','push'])
    assert.deepEqual(spread([actor('a',-.5),actor('b',.5)],[{subject:'a',kind}]).map(x=>x.x),[-.5,.5],kind);
});
test('small things are sized to the hand and set on a table indoors',()=>{
  const {props,tables}=setDown([prop('tin',-.8),prop('egg',.2)],models,'room');
  assert.ok(2*props[0].scale<=1.1&&1.6*props[1].scale<=.8);
  assert.ok(props.every(p=>p.y>1));
  assert.equal(tables.length,1,'things close together share a table');
  assert.ok(tables[0].lo<-.8&&tables[0].hi>.2);
});
test('furniture stays as designed, and nothing gets a table outdoors or in a hand',()=>{
  assert.deepEqual(setDown([prop('bed',0)],models,'room'),{props:[prop('bed',0)],tables:[]});
  const out=setDown([prop('tin',0)],models,'village');
  assert.equal(out.props[0].y,0);assert.ok(out.props[0].scale<1);assert.equal(out.tables.length,0);
  assert.equal(setDown([prop('tin',0,{y:.8,holder:'a'})],models,'room').tables.length,0);
});

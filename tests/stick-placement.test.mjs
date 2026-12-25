import test from 'node:test';
import assert from 'node:assert/strict';
import {validateStage} from '../app/shared/stick/stage.mjs';
import {spread,spaced,setDown,dine} from '../app/shared/stick/placement.mjs';

const actor=(id,x,scale=1)=>({id,x,scale});
const model=(id,name,w,h)=>({id,name,shapes:[{type:'rect',color:'#888888',points:[-w/2,0,w/2,h],width:0}]});
const models=[model('tin','Lunch tin',2,1.2),model('egg','Eggs',1.6,.9),model('bed','Bed',4,1.5)];
const prop=(id,x,more={})=>({model:id,x,y:0,scale:1,front:true,...more});

test('characters standing too close are moved apart around the same middle',()=>{
  const [a,b]=spread([actor('a',-.8),actor('b',.8)]);
  assert.ok(b.x-a.x>=2.7);assert.ok(Math.abs(a.x+b.x)<1e-9);
  assert.deepEqual(spread([actor('a',-2),actor('b',2)]).map(x=>x.x),[-2,2]);
});
test('the planned stage is not changed, and a rider is not counted among those standing',()=>{
  const stage={actors:[actor('a',-.5),actor('b',.5)],actions:[{subject:'a',kind:'walk',start:0,duration:1,targetX:.4}],objects:[{id:'o',riders:[{actor:'b',seat:0}]}]},before=JSON.stringify(stage);
  assert.deepEqual(spaced(stage).actors.map(a=>a.x),[-.5,.5]);assert.equal(spaced(stage).actions[0].targetX,.4);
  assert.ok(spaced({...stage,objects:[]}).actions[0].targetX<0);assert.equal(JSON.stringify(stage),before);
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

test('plates set out indoors seat everyone at one table, facing each other',()=>{
  const plates=[model('pl','plate',1.6,.3)],two=[actor('a',-1.4),actor('b',1.4)];
  const meal=dine(setDown([prop('pl',-.8),prop('pl',.8)],plates,'room'),plates,two,[]);
  assert.deepEqual(meal.actors.map(a=>[a.seated,a.face]),[[true,1],[true,-1]]);
  assert.equal(meal.tables.length,1);assert.ok(meal.tables[0].lo<-1.4&&meal.tables[0].hi>1.4);assert.ok(meal.tables[0].cloth);
});
test('nobody is sat down without plates, or while walking or standing up',()=>{
  const plates=[model('pl','plate',1.6,.3)],one=[actor('a',-1)],set=setDown([prop('pl',0)],plates,'room');
  for(const kind of ['walk','stand','hug'])assert.ok(!dine(set,plates,one,[{subject:'a',kind}]).actors[0].seated,kind);
  assert.ok(!dine(setDown([prop('tin',0)],models,'room'),models,one,[]).actors[0].seated);
  assert.ok(!dine(setDown([prop('pl',0)],plates,'village'),plates,one,[]).actors[0].seated);
});

test('positions the user set by hand are kept, even when close',()=>{
  const close=[{...actor('a',-.5),fixed:true},actor('b',.5)];
  assert.deepEqual(spread(close).map(x=>x.x),[-.5,.5]);
  const saved=validateStage({environment:'room',actors:[{id:'a',x:0,face:1,scale:1,color:'#d5a64e',fixed:true}]},{characterIds:['a'],seconds:4});
  assert.equal(saved.actors[0].fixed,true);
});

test('paper props such as a receipt, notice or ledger are drawn hand-sized, even when designed as big as a person',()=>{
  const papers=[model('r','Remittance receipt',2.3,3.2),model('n','Enrollment notice',1.8,2.5),model('l','Shared ledger',2.6,3)];
  const {props}=setDown(papers.map(m=>prop(m.id,0,{holder:'a'})),papers,'room');
  for(const [i,m] of papers.entries()){
    const w=m.shapes[0].points[2]*2*props[i].scale,h=m.shapes[0].points[3]*props[i].scale;
    assert.ok(w<=1.1&&h<=1.6,`${m.name} is still ${w.toFixed(2)} wide and ${h.toFixed(2)} tall`);
  }
});

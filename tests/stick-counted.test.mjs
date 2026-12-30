import assert from 'node:assert/strict';
import test from 'node:test';
import {countOf,countedThings} from '../app/shared/stick/counted.mjs';

test('a name with a number of one small thing is drawn once and repeated that many times',()=>{
  assert.deepEqual([countOf('Four plates')?.n,countOf('Apat na plato')?.n,countOf('Tatlong baso')?.n,countOf('Two spoons')?.n],[4,4,3,2]);
  assert.equal(countOf('Four plates')?.shapes.length,2,'one plate, not four');
  assert.equal(countOf('Fried chicken'),null);assert.equal(countOf('One plate'),null,'one is not repeated');assert.equal(countOf('Wooden table'),null);
  const things={models:[{id:'p',name:'Four plates',shapes:Array(24).fill({type:'rect'})}],props:[{model:'p',x:-1,y:0,scale:1}]},out=countedThings(things);
  const [prop]=out.props,model=out.models.find(m=>m.id===prop.model);
  assert.equal(prop.repeat,4);assert.ok(prop.toX>prop.x);assert.equal(model.shapes.length,2);assert.equal(model.name,'plates');
});
test('a held counted thing is stacked in the hand',()=>{
  const things={models:[{id:'p',name:'Four plates',shapes:[]}],props:[{model:'p',x:0,y:0,scale:1,holder:'a'}]};
  const [held]=countedThings(things).props;assert.equal(held.repeat,4);assert.equal(held.toX,0,'stacked in the hand');
});

import test from 'node:test';
import assert from 'node:assert/strict';
import {dressPlace,boxOf} from '../app/shared/stick/dressing.mjs';

const rect=(color,points)=>({type:'rect',color,points,width:0,glow:false});
const wall=rect('#fff0cc',[-20,0,20,18]),floor=rect('#a8c0b0',[-20,-12,20,0]),window_=rect('#88bbcc',[-4,2,-1.8,4.4]),table=rect('#cc7755',[.5,0,2.5,1.2]);
const room=[wall,floor,window_,table];
const hits=(a,b)=>a[0]<b[2]&&a[2]>b[0]&&a[1]<b[3]&&a[3]>b[1];

test('a room gets a patterned wall, things on it and a lamp, behind what the design drew',()=>{
  const out=dressPlace(room,'room');
  assert.deepEqual(out.slice(0,2),[wall,floor],'the backdrop stays first');
  assert.deepEqual(out.slice(-2),[window_,table],'the design is drawn over the dressing');
  assert.ok(out.length>room.length+25);
  assert.ok(out.some(s=>s.glow),'a lamp that glows');
});
test('nothing is hung over what the design already put on the wall',()=>{
  // Lines are the wall pattern and the floor; boxes and ovals are the things hung up.
  const hung=dressPlace(room,'room').slice(2,-2).filter(s=>s.type!=='line');
  assert.ok(hung.length>8);
  for(const shape of hung)assert.ok(!hits(boxOf(shape),boxOf(window_)),JSON.stringify(shape));
});
test('outdoors gets no wall things, only shadows under what stands on the ground',()=>{
  const out=dressPlace(room,'village');
  assert.ok(out.every(s=>!s.glow));
  assert.equal(out.length,room.length+1);
  assert.deepEqual(dressPlace([window_],'room'),[window_],'no backdrop, nothing to dress');
});

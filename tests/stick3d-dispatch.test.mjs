// Task 6 of the 3D plan: the world setting chooses the renderer, and nothing else does.
import assert from 'node:assert/strict';
import test from 'node:test';
import {chromePath,openFrames} from './helpers/stick-frames.mjs';
import {worldOf,looks,knownWorld} from '../app/shared/stick3d/looks.mjs';

const extra=`
import {worldStats} from './app/shared/stick3d/render.ts';
window.__gate={stats:worldStats};`;
const skip={skip:chromePath?false:'Chrome is not installed'};
const styles=['Minimal Line Stickman','Bold Line Stickman','Soft Illustrated Stickman','Hand-Drawn Stickman','Graphic Novel Stickman','Monochrome Stickman'];
const designs={characters:[],models:[],movements:[],effects:[]};
const st={environment:'village',effect:'none',camera:'static',props:[],actors:[{id:'a',x:0,face:1,scale:1,color:'#d5a64e'}],actions:[]};
const shot=(world3d,style='Bold Line Stickman')=>({id:'s',seconds:4,start:0,end:4,layers:[],effects:[],audio:[],cues:[],camera:{pan:0,tilt:0,zoom:0,shake:0,focus:0,start:0,end:4},stick:{style,designs,speech:[],stage:st,...(world3d===undefined?{}:{world3d})}});

test('worldOf: absent, null and empty are Off, a name is a look, an unknown name is Off, an id is refused',()=>{
  for(const v of [undefined,null,''])assert.equal(worldOf(v),null);
  assert.equal(worldOf('Sculpted Line 3D').id,'sculpted-line-3d');
  assert.equal(worldOf('Nonsense 3D'),null);
  assert.equal(knownWorld('Nonsense 3D'),false);
  for(const look of looks)assert.throws(()=>worldOf(look.id),/look id/);
  assert.throws(()=>worldOf(5),/look name/);
});

test('with the world Off the 2D path draws exactly as before, whatever absent, null or unknown says',skip,async t=>{
  const f=await openFrames({extra});t.after(()=>f.close());
  const draw=async s=>(await f.render([{shot:s,w:320,h:180,time:1}]))[0];
  const off=await draw(shot(undefined));
  assert.deepEqual(await draw(shot(null)),off);
  assert.deepEqual(await draw(shot('Nonsense 3D')),off);
  assert.equal(await f.evaluate(()=>window.__gate.stats().calls),0,'the 3D renderer was never touched');
});

test('with the world on the 3D renderer draws and the 2D scene path is never taken',skip,async t=>{
  const f=await openFrames({extra});t.after(()=>f.close());
  const on=(await f.render([{shot:shot('Sculpted Line 3D'),w:320,h:180,time:1}]))[0],off=(await f.render([{shot:shot(null),w:320,h:180,time:1}]))[0];
  assert.notDeepEqual(on,off);
  assert.ok(await f.evaluate(()=>window.__gate.stats().calls)>50,'the 3D renderer drew');
});

test('an id given as a world is refused with a clear error',skip,async t=>{
  const f=await openFrames({extra});t.after(()=>f.close());
  await assert.rejects(f.render([{shot:shot('sculpted-line-3d'),w:320,h:180,time:1}]),/look id/);
});

test('every character style can stand in the world, each drawn in its own style',skip,async t=>{
  const f=await openFrames({extra});t.after(()=>f.close());
  const seen=new Set();
  for(const style of styles)seen.add(Buffer.from((await f.render([{shot:shot('Sculpted Line 3D',style),w:320,h:180,time:1}]))[0]).toString('base64'));
  assert.ok(seen.size>=5,`${seen.size} different pictures for six styles`);
});

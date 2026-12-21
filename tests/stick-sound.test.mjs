import test from 'node:test';
import assert from 'node:assert/strict';
import {soundEvents,soundTracks} from '../app/shared/stick/sound-events.mjs';
import {locomotion} from '../app/shared/stick/motion.mjs';

const stage={actors:[{id:'a',x:-2,scale:1}],objects:[{id:'bus',model:'bus'},{id:'cart',model:'cart'}],effect:'rain',
  actions:[{subject:'a',kind:'walk',start:1,duration:2,targetX:0},{subject:'bus',kind:'drive',start:.5,duration:3,targetX:4},{subject:'cart',kind:'path',start:0,duration:1,points:[[0,0],[1,1]]}]};
const designs={models:[{id:'bus',category:'land'},{id:'cart',category:'object'}]};
const of=kind=>soundEvents(stage,designs,4).filter(e=>e.kind===kind);

test('a footstep sounds on the frame where a foot lands',()=>{
  const steps=of('footstep');
  assert.ok(steps.length>=2);
  for(const step of steps){
    const t=step.start-1,grounded=time=>locomotion(time,2,2,'walk',1).feet.filter(f=>f.grounded).length;
    assert.ok(t>0&&t<=2+1e-9);
    assert.ok(t>=2-1e-9||grounded(t+1/240)>grounded(t-1/240)||grounded(t+1/240)===2,'a foot has just landed at '+t);
  }
});
test('an engine lasts exactly while a powered vehicle moves, and rain while it rains',()=>{
  assert.deepEqual(of('engine').map(e=>[e.subject,e.start,e.duration]),[['bus',.5,3]]);
  assert.deepEqual(of('rain').map(e=>[e.start,e.duration]),[[0,4]]);
  assert.equal(soundEvents({...stage,effect:'none'},designs,4).some(e=>e.kind==='rain'),false);
});
test('only kinds with a chosen, audible sound become tracks',()=>{
  const events=soundEvents(stage,designs,4);
  assert.deepEqual(soundTracks(events,{},1,'s'),[]);
  assert.deepEqual(soundTracks(events,{engine:{assetId:'x',gain:0}},1,'s'),[]);
  const [track,...rest]=soundTracks(events,{engine:{assetId:'x',gain:.5}},1,'s');
  assert.deepEqual(rest,[]);
  assert.deepEqual([track.kind,track.src,track.start,track.duration,track.offset],['sound','x',.5,3,0]);
  assert.ok(track.gain>0&&track.gain<.5);
  assert.equal(new Set(soundTracks(events,{footstep:{assetId:'x',gain:1}},1,'s').map(t=>t.id)).size,of('footstep').length);
});

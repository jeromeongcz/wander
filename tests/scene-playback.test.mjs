import assert from 'node:assert/strict';
import test from 'node:test';
import {scenePlayback,stillAt} from '../app/shared/scene-playback.ts';

test('shots of a scene play one after another, finished ones with their own motion',()=>{
  const finished={id:'a',seconds:7,layers:['native'],playStart:0,playEnd:7};
  const scene=scenePlayback([{id:'a',title:'One',seconds:7,shot:finished,stills:[]},{id:'b',title:'Two',seconds:3,stills:[{at:0,src:'x'}]}]);
  assert.equal(scene.seconds,10);
  assert.deepEqual(scene.shots.map(q=>[q.id,q.playStart,q.playEnd]),[['a',0,7],['b',7,10]]);
  assert.deepEqual(scene.shots[0].layers,['native']);
  assert.equal(scene.shots[0].stills,undefined);
  assert.deepEqual(scene.shots[1].stills,[{at:0,src:'x'}]);
  assert.deepEqual([scene.shots[1].audio,scene.shots[1].cues,scene.shots[1].layers,scene.shots[1].effects],[[],[],[],[]]);
});
test('a still shot shows the picture of the latest keyframe reached',()=>{
  const stills=[{at:0,src:'a'},{at:2.4},{at:5,src:'c'}];
  assert.deepEqual([0,2.39,2.4,4,5,9].map(t=>stillAt(stills,t)?.src),['a','a',undefined,undefined,'c','c']);
  assert.equal(stillAt([],1),undefined);
});

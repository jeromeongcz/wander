// A drawn shot made shorter or longer takes its movements and cards with it, and seconds are shared out by what speech needs.
import assert from 'node:assert/strict';
import test from 'node:test';
import {retimeShot} from '../app/server/creative/speech-rebalance.mjs';
import {shareSeconds} from '../app/server/autopilot.mjs';
import {minimum} from '../app/shared/stick/stage.mjs';

test('movements stay inside a shot whose length changed',()=>{
  const shot={id:'q',seconds:4,sequences:[],stage:{environment:'room',actions:[{subject:'a',kind:'look',start:2.5,duration:1.5},{subject:'a',kind:'walk',start:0,duration:.6,targetX:2}],inserts:[{preset:'phone',start:1,duration:3}],comic:[{kind:'sweat',start:3.5,duration:.5}]}},before=structuredClone(shot);
  for(const seconds of [2,3,7]){
    const {stage}=retimeShot(shot,seconds);
    for(const x of [...stage.actions,...stage.inserts,...stage.comic])assert.ok(x.start>=0&&x.start+x.duration<=seconds+1e-6,seconds+JSON.stringify(x));
    for(const a of stage.actions)assert.ok(a.duration>=(minimum[a.kind]??0)-1e-6);assert.equal(stage.actions[1].targetX,2);assert.equal(stage.environment,'room');
  }
  assert.deepEqual(shot,before);assert.equal('stage' in retimeShot({id:'q',seconds:4,sequences:[]},2),false);
});
test('seconds go first to what must be said, then back to who had them',()=>{
  assert.deepEqual(shareSeconds([2,4,1],[3,2,4],9),[2,4,3]);assert.deepEqual(shareSeconds([1,1],[5,1],6),[5,1]);assert.equal(shareSeconds([5,5],[4,4],8),null);
});

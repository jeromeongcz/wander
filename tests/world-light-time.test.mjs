import assert from 'node:assert/strict';
import test from 'node:test';
import {worldLightTime} from '../app/shared/worlds/build.mjs';
import {dayTimes} from '../app/shared/stick/kinds.mjs';

test('every shot time resolves to the intended town lighting',()=>{
  assert.deepEqual(dayTimes.map(worldLightTime),['morning','day','day','afternoon','afternoon','night']);
  assert.equal(worldLightTime('unknown'),'day');
});

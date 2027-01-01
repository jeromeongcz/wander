import test from 'node:test';
import assert from 'node:assert/strict';
import {continuityLedger} from '../app/shared/creative-continuity.mjs';

test('continuity record follows saved IDs and catches conflicting copies in one shot',()=>{
  const shot={id:'q1',characterIds:['nico'],objectIds:['cup'],stage:{props:[{instance:'cup-1',model:'cup',holder:'nico'}]}};
  const draft={scenes:[{environment:'Home',production:{id:'scene-1',shots:[shot,{...shot,id:'q2'}]}}]};
  const good=continuityLedger(draft);
  assert.equal(good.problems.length,0);
  assert.deepEqual(good.shots.map(s=>s.shotId),['q1','q2']);
  assert.deepEqual(good.shots[0].instances,[{id:'cup-1',model:'cup',holder:'nico'}]);
  const duplicate={...shot,stage:{props:[...shot.stage.props,{instance:'cup-1',model:'cup',holder:'mara'}]}};
  assert.match(continuityLedger({scenes:[{...draft.scenes[0],production:{id:'scene-1',shots:[duplicate]}}]}).problems[0].text,/conflicting models or holders/);
});

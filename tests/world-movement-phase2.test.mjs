import test from 'node:test';
import assert from 'node:assert/strict';
import {world,at,town,stage} from './world-movement-still-fixture.mjs';
import {worldRoutes,routedActors} from '../app/shared/worlds/navigation.mjs';
import {addMovementContinuity} from '../app/shared/worlds/movement-stages.mjs';
import {sceneCollisionWarnings} from '../app/shared/worlds/scene-collisions.mjs';
import {townStand} from '../app/shared/worlds/stage-frame.mjs';
import {layout3d} from '../app/shared/stick3d/layout.mjs';
import {validateStage} from '../app/shared/stick/stage.mjs';

test('door to sofa, approach a person, stand and exit have clear routes',()=>{
  const layout=layout3d(stage),nav=worldRoutes(world,town,stage,layout,townStand);
  assert.deepEqual(nav.warnings,[]);
  assert.equal(Object.keys(nav.routes).length,5);
  assert.ok(nav.routes[2].faceAt);
  assert.ok(nav.routes[0].duration<stage.actions[0].duration);
  assert.deepEqual(sceneCollisionWarnings(world,town,stage,layout,townStand,nav,{},[],21),[]);
  assert.deepEqual(routedActors(layout.actors,stage,nav,21)[0].worldPosition,nav.routes[5].points.at(-1));
  assert.equal(validateStage(stage,{characterIds:['A','B'],seconds:21}).actors[0].worldStart,stage.actors[0].worldStart);
});

test('positions and seated state survive a cut, with explicit starts overriding them',()=>{
  const first={...stage,actions:stage.actions.slice(0,2)};
  const second={...stage,actors:stage.actors.map(({worldStart,...a})=>a),actions:[
    {subject:'A',kind:'stand',start:0,duration:1,worldTarget:'opal-1/seat/living-sofa'}]};
  const entries=[{id:'one',world,spot:at,stage:first,seconds:6},{id:'two',world,spot:at,stage:second,seconds:2}];
  const placements=addMovementContinuity(entries,new Map());
  const p=placements.get('two');
  assert.equal(p.motionSeats.A,'opal-1/seat/living-sofa');
  const nav=worldRoutes(world,{at,placement:p},second,layout3d(second),townStand);
  assert.deepEqual(nav.warnings,[]);
  assert.deepEqual(nav.routes[0].from,nav.starts.A);
  const override={...second,actors:stage.actors};
  const p2=addMovementContinuity([entries[0],{...entries[1],stage:override}],new Map()).get('two');
  assert.equal(p2.motionStarts?.A,undefined);
});

test('missing standing spots and blocked free destinations report errors',()=>{
  const bad={...stage,actors:[{...stage.actors[0],worldStart:'missing'}],
    actions:[{subject:'A',kind:'walk',start:0,duration:3,targetX:0,targetDepth:2}]};
  const nav=worldRoutes(world,town,bad,layout3d(bad),townStand);
  assert.ok(nav.warnings.some(w=>w.includes('standing spot is missing')));
});

import test from 'node:test';
import assert from 'node:assert/strict';
import {scenePlanningPrompt,scenePlanningSchema} from '../app/server/creative/staged.mjs';
import {motionPlanningDefaults} from '../app/shared/motion-planning.ts';
import {p,config,fixture} from './fixtures/adaptive-motion-scene.mjs';

// Phase 3: the planner lists every significant visible movement with its text-only steps, when motion planning is on.
// Legacy projects keep their exact schema and prompt.

test('the movement schema offers optional steps only when motion planning is on',()=>{
 const draft=fixture(),scene=draft.scenes[0];
 const modern=scenePlanningSchema(draft,scene,config).properties.shots.items.properties.movements.items.properties;
 assert.ok(modern.steps,'steps are offered');
 assert.deepEqual(Object.keys(modern.steps.anyOf[0].items.properties).sort(),['at','visible']);
 const legacy={...config};delete legacy.motionPlanning;
 const old=scenePlanningSchema(draft,scene,legacy).properties.shots.items.properties.movements.items.properties;
 assert.equal(old.steps,undefined);
});

test('the planning prompt asks for every significant movement and its steps, and says steps need no picture',()=>{
 const draft=fixture(),scene=draft.scenes[0];
 const prompt=scenePlanningPrompt(draft,scene,p,{...config,motionPlanning:{...motionPlanningDefaults}});
 assert.match(prompt,/every significant visible physical movement/);
 assert.match(prompt,/steps/);
 assert.match(prompt,/text only/);
 assert.match(prompt,/do not need a picture/);
 assert.match(prompt,/water|environment/i);
});

test('the legacy planning prompt is unchanged by this phase',()=>{
 const draft=fixture(),scene=draft.scenes[0];
 const legacy={...config};delete legacy.motionPlanning;
 const prompt=scenePlanningPrompt(draft,scene,p,legacy);
 assert.doesNotMatch(prompt,/text only/);
});

import assert from 'node:assert/strict';
import test from 'node:test';
import {autopilotSteps,autopilotStepStatuses} from '../app/shared/autopilot.ts';

test('new projects show Story first and later steps pending',()=>{
  assert.deepEqual(autopilotSteps,['Story','Script','Storyboard','Audio','Video','Export']);
  assert.deepEqual(Object.values(autopilotStepStatuses()),['Active','Pending','Pending','Pending','Pending','Pending']);
});

test('production status follows work independently of the selected editing tab',()=>{
  assert.deepEqual(Object.values(autopilotStepStatuses({step:'voices',state:'running'})),['Done','Done','Done','Preparing','Pending','Pending']);
  assert.equal(autopilotStepStatuses({step:'shots',state:'paused'}).Storyboard,'Paused');
  assert.equal(autopilotStepStatuses({step:'approve',state:'completed'}).Export,'Ready');
  assert.equal(autopilotStepStatuses({step:'export',state:'completed'},true).Export,'Done');
});

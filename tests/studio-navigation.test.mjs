import test from 'node:test';
import assert from 'node:assert/strict';
import {studioRoute,newVideoId} from '../app/shared/studio-navigation.ts';

test('Create and Create Video open distinct new-video workflows',()=>{
  assert.deepEqual(studioRoute('#create'),{page:'Create',selected:newVideoId});
  assert.deepEqual(studioRoute('#create-video'),{page:'Workspace',selected:newVideoId});
});

test('saved Autopilot and Creative Studio links retain the selected project',()=>{
  assert.deepEqual(studioRoute('#autopilot=abc'),{page:'Create',selected:'abc'});
  assert.deepEqual(studioRoute('#project=abc'),{page:'Workspace',selected:'abc'});
  assert.equal(studioRoute('#autopilot='),null);
  assert.equal(studioRoute(''),null);
});

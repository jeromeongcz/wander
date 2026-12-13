import test from 'node:test';
import assert from 'node:assert/strict';
import {resolveEnvironmentOccupancy} from '../app/shared/environment-occupancy.ts';
import {compileReferencePrompt} from '../app/shared/reference-prompt.ts';

test('environment occupancy is explicit and contradictory wording remains unresolved',()=>{
 assert.equal(resolveEnvironmentOccupancy('stone walls',{Occupancy:'No occupants'}),'empty');
 assert.equal(resolveEnvironmentOccupancy('rows of motionless child figures in a stone cellar',{}),'populated');
 assert.equal(resolveEnvironmentOccupancy('villagers in the shrine clearing',{}),'populated');
 assert.equal(resolveEnvironmentOccupancy('A stone chamber',{}),'unresolved');
 assert.equal(resolveEnvironmentOccupancy('Empty location with required child figures',{}),'unresolved');
});

test('native environment references do not force empty occupancy or exclude people when unspecified/populated',()=>{
 const unspecified=compileReferencePrompt({kind:'background',name:'Guest House Interior',description:'Traditional guest room with tatami and a sealed trapdoor',fields:{},style:'Illustrated',budget:120});
 assert.doesNotMatch(unspecified.positive,/empty location|no people/i);
 assert.doesNotMatch(unspecified.negative,/people|person|character|figure/i);
 const populated=compileReferencePrompt({kind:'background',name:'Underground Cellar',description:'Rows of motionless child figures among stone walls',fields:{},style:'Illustrated',budget:120});
 assert.match(populated.positive,/motionless child figures/i);
 assert.doesNotMatch(populated.negative,/people|person|character|figure/i);
});

test('explicitly empty environment references retain empty-state guidance',()=>{
 const result=compileReferencePrompt({kind:'background',name:'Empty Shrine Clearing',description:'A vacant shrine clearing',fields:{},style:'Illustrated',budget:120});
 assert.match(result.positive,/empty location, no people/i);
 assert.match(result.negative,/people, person, character, figure/i);
});

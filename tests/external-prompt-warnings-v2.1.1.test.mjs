import assert from 'node:assert/strict';
import test from 'node:test';
import {dedupeExternalWarnings,isRevalidatedPromptWarning} from '../app/shared/external-prompts/warnings.ts';

test('compiler and validation findings for the same appearance issue collapse into one actionable warning',()=>{
  const warnings=dedupeExternalWarnings([
    {code:'ambiguous-appearance-state',level:'review',message:'Approved details describe incompatible age states.',action:'Choose the approved appearance state.'},
    {code:'conflicting-age',level:'review',message:'The character prompt contains incompatible age descriptions.',action:'Edit the conflicting prompt text.'},
    {code:'ambiguous-hair-state',level:'review',message:'Approved details describe incompatible hair colors.',action:'Review the approved hair state.'},
    {code:'conflicting-hair',level:'review',message:'The character prompt describes incompatible hair colors.',action:'Edit the conflicting hair text.'},
    {code:'missing-character-details',level:'review',message:'The approved character has no usable details.',action:'Add approved character appearance details.'},
    {code:'missing-character-identity',level:'review',message:'The character prompt has no clear identity instruction.',action:'Add approved character identity details.'},
  ]);
  assert.equal(warnings.length,3);
  assert.deepEqual(warnings.map(item=>item.code),['ambiguous-appearance-state','ambiguous-hair-state','missing-character-details']);
  assert.ok(warnings.every(item=>item.action));
});

test('a blocking duplicate retains blocking severity and temporary prompt conflicts are revalidated',()=>{
  const warnings=dedupeExternalWarnings([
    {code:'edited-video-duration-mismatch',level:'review',message:'Edited video duration differs.'},
    {code:'invalid-video-duration',level:'blocking',message:'Resolved video duration differs.',action:'Reload the approved schedule.'},
  ]);
  assert.equal(warnings.length,1);
  assert.equal(warnings[0].level,'blocking');
  assert.equal(isRevalidatedPromptWarning({code:'ambiguous-appearance-state',level:'review',message:'stale'}),true);
  assert.equal(isRevalidatedPromptWarning({code:'missing-character-details',level:'review',message:'source data'}),false);
});

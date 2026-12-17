import test from 'node:test';
import assert from 'node:assert/strict';
import {referencePromptProfile,externalProfileOptions} from '../app/shared/external-prompts/profiles.ts';

// A reference's Copy Prompt follows the generator chosen in the dialog when that generator makes images; a video generator falls back to the universal image format.
test('a reference prompt uses the chosen image generator',()=>{
  for(const option of externalProfileOptions('image'))assert.equal(referencePromptProfile(option.id),option.id,option.id);
});

test('a video generator, or an unknown one, gives the universal image format',()=>{
  assert.equal(referencePromptProfile('universal-video'),'universal');
  assert.equal(referencePromptProfile('not-a-generator'),'universal');
});

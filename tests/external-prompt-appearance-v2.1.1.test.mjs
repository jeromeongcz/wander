import assert from 'node:assert/strict';
import test from 'node:test';
import {appearanceConflictWarnings,externalAppearanceStateOptions} from '../app/shared/external-prompts/appearance.ts';
import {validateExternalPrompt} from '../app/shared/external-prompts/validation.ts';
import {appearanceFixture} from './fixtures/external-prompt-v2.1.1-appearance.mjs';

test('Grandmother Shige keeps one appearance despite long shot descriptions and pose changes',()=>{
  const fixture=appearanceFixture();
  const options=externalAppearanceStateOptions(fixture.draft,fixture.shigeId,fixture.shigeIdentity);
  assert.deepEqual(options,[],'pose, expression, placement and ordinary action do not create appearance choices');
  assert.equal(fixture.shigeShots.length,3,'fixture covers the reported multi-shot character case');
  assert.ok(fixture.shigeShots.every(shot=>shot.poses[0].length>180),'shot fixture contains realistic verbose descriptions');
});

test('Sato Ren keeps distinct approved arrival and transformed states with concise labels and stable ids',()=>{
  const fixture=appearanceFixture();
  const options=externalAppearanceStateOptions(fixture.draft,fixture.satoId,fixture.satoIdentity);
  assert.equal(options.length,2,'equivalent repeated transformed appearances are deduplicated');
  assert.deepEqual(options.map(option=>[option.sequenceId,option.stateId]),[
    ['sato-arrival','sato-arrival-state-1'],['sato-transformed','sato-transformed-state-1'],
  ]);
  assert.match(options[0].state,/early 30s/i);
  assert.match(options[1].state,/late 70s/i);
  for(const option of options){assert.ok(option.state.length<=60);assert.ok(!option.state.includes('camera tracking'));assert.ok(!option.state.includes('guest house'));}
});

test('repeated canonical appearance overrides do not create an unnecessary selector state',()=>{
  const identity='shige',state={identityId:identity,appearance:'Elderly woman',clothing:'Blue cardigan'};
  const sequence=(id,stateId)=>({id,fullFrame:true,method:'frames',poses:['A long camera and pose description that must not become an appearance label'],visualStateIds:[stateId],stateDirections:[{stateId,subjectStates:[state]}]});
  const draft={scenes:[sequence('first-shot','first'),sequence('second-shot','second')].map(seq=>({production:{shots:[{sequences:[seq]}]}}))};
  assert.deepEqual(externalAppearanceStateOptions(draft,identity,{Age:'Elderly woman',Clothing:'Blue cardigan'}),[]);
});

test('elderly and late 70s plus gray and grey normalize as compatible character details',()=>{
  const prompt='Create one character reference for an elderly woman in her late 70s with gray hair and grey hair.';
  assert.equal(appearanceConflictWarnings({},prompt).length,0);
  assert.equal(validateExternalPrompt({assetType:'character-reference',positive:prompt}).some(item=>item.code==='conflicting-age'||item.code==='conflicting-hair'),false);
});

test('incompatible appearance values warn only within a single character reference',()=>{
  const prompt='Create one character reference for a youthful elderly woman in her early 30s with black hair and white hair.';
  const warnings=validateExternalPrompt({assetType:'character-reference',positive:prompt});
  assert.ok(warnings.some(item=>item.code==='conflicting-age'));
  assert.ok(warnings.some(item=>item.code==='conflicting-hair'));
  const video=validateExternalPrompt({assetType:'video',positive:'An elderly woman with gray hair watches a young man with black hair walk past.'});
  assert.equal(video.some(item=>item.code==='conflicting-age'||item.code==='conflicting-hair'),false,'unrelated characters are not compared as one identity');
});

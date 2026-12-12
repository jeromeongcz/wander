import assert from 'node:assert/strict';
import test from 'node:test';
import {compileExternalPrompt,externalPromptCompilerVersion} from '../app/shared/external-prompts/index.ts';

const draft={assetType:'character-reference',renderingStyle:'Illustrated',objective:'Create one character reference.',sections:[
  {heading:'Identity',text:'A traveler with dark hair.'},
  {heading:'Empty',text:'   '},
],exclusions:['additional people','text']};

test('external compiler contract is deterministic, structured, and has no arbitrary word cap',()=>{
  const a=compileExternalPrompt(draft),b=compileExternalPrompt(draft);
  assert.deepEqual(a,b);
  assert.equal(a.prompt,a.positive);
  assert.equal(a.generatorProfile,'universal');
  assert.equal(a.aspectRatio,null);
  assert.equal(a.durationSeconds,undefined);
  assert.deepEqual(a.attachments,[]);
  assert.equal(a.compilerVersion,externalPromptCompilerVersion);
  assert.match(a.prompt,/Identity\nA traveler with dark hair/);
  assert.doesNotMatch(a.prompt,/Empty/);
  const long=compileExternalPrompt({...draft,sections:[{heading:'Long',text:'word '.repeat(5000)}]});
  assert.ok(long.prompt.length>4000,'external compilation has no legacy prompt length limit');
});

test('manual prompt text is preserved and marked as a manual override',()=>{
  const source='Paint exactly: a lantern beside an open window.';
  const result=compileExternalPrompt({...draft,objective:'ignored',sections:[{heading:'Ignored',text:'also ignored'}],manualText:source,manualOverride:true});
  assert.equal(result.prompt,source);
  assert.equal(result.manualOverride,true);
});

test('normalization safely skips incomplete visual-state sections instead of throwing',()=>{
  const result=compileExternalPrompt({assetType:'keyframe',renderingStyle:'Illustrated',objective:'Create a frame',sections:[{heading:'Continuity'},{heading:'Lighting',text:'  Keep   the light  '}]});
  assert.match(result.positive,/Create a frame/);
  assert.match(result.positive,/Lighting\nKeep the light/);
  assert.doesNotMatch(result.positive,/Continuity/);
});

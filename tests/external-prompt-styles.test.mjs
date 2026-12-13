import assert from 'node:assert/strict';
import test from 'node:test';
import {compileExternalPrompt} from '../app/shared/external-prompts/index.ts';
import {renderingStyleRegistry} from '../app/shared/rendering-styles.ts';
import {resolveExternalStyleDirection} from '../app/shared/external-prompts/styles.ts';

test('all registered rendering styles receive their own direction without exposing registry terminology',()=>{
  assert.equal(renderingStyleRegistry.length,18);
  for(const style of renderingStyleRegistry){
    const direction=resolveExternalStyleDirection(style.name);
    assert.equal(direction.styleName,style.name);
    assert.equal(direction.registryGuidance,style.positive);
    assert.equal(direction.source,'style-registry-default');
    assert.equal(direction.registryVersion,1);
    const compiled=compileExternalPrompt({assetType:'object-reference',renderingStyle:style.name,subjectHasPeople:false,objective:'Create one object.',sections:[]});
    assert.equal(compiled.styleDirection.styleName,style.name,`${style.name} was not retained in compiler details`);
    assert.ok(compiled.prompt.includes('as the rendering direction.'),`${style.name} did not produce direct artistic guidance`);
    assert.doesNotMatch(compiled.prompt,/style registry|registry defaults|internal rendering registry/i);
  }
});

test('approved style direction is included directly and object guidance excludes people-only style phrases',()=>{
  const direction=resolveExternalStyleDirection('Illustrated',{people:false,approvedDirection:'Use the approved warm ochre palette.'});
  assert.equal(direction.source,'project-approved-direction');
  assert.equal(direction.approvedDirection,'Use the approved warm ochre palette.');
  assert.doesNotMatch(direction.registryGuidance,/expressive subjects/i);
  const compiled=compileExternalPrompt({assetType:'object-reference',renderingStyle:'Illustrated',subjectHasPeople:false,approvedStyleDirection:'Use the approved warm ochre palette.',objective:'Create a lantern.',sections:[]});
  assert.match(compiled.prompt,/Use digital illustration, clear composition as the rendering direction\./);
  assert.match(compiled.prompt,/Also apply this approved art direction: Use the approved warm ochre palette\./);
  assert.doesNotMatch(compiled.prompt,/style registry|project-approved direction/i);
  assert.match(compiled.negativeInstructions,/unwanted photographic rendering/);
});

test('unknown historical styles are preserved with no substituted direction',()=>{
  const result=compileExternalPrompt({assetType:'character-reference',renderingStyle:'Old Unknown Style',objective:'Create a portrait.',sections:[]});
  assert.equal(result.renderingStyle,'Old Unknown Style');
  assert.equal(result.styleDirection.source,'unresolved-style');
  assert.equal(result.styleDirection.registryGuidance,'');
  assert.equal(result.warnings[0].code,'unresolved-rendering-style');
  assert.doesNotMatch(result.prompt,/Illustrated|Anime|Painterly/);
});

test('manual overrides bypass both registry and project style additions',()=>{
  const result=compileExternalPrompt({assetType:'character-reference',renderingStyle:'Illustrated',objective:'Ignored.',sections:[],manualOverride:true,manualText:'Keep this prompt exactly.',negativeInstructions:'Keep this negative text exactly.'});
  assert.equal(result.prompt,'Keep this prompt exactly.');
  assert.equal(result.negativeInstructions,'Keep this negative text exactly.');
});

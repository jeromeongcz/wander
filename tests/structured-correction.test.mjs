// V2.1 Phase 2: style conflicts in compiled prompts.
import assert from 'node:assert/strict';
import {test} from 'node:test';
import {renderingStyles} from '../app/shared/rendering-styles.ts';
import {excludedByNegative,namesOtherTechnique} from '../app/shared/style-conflicts.ts';
import {compileFor} from '../benchmarks/rendering-style-v2/compile.mjs';

test('conflict detection flags explicit contradictions and none of the compiled prompts',()=>{
  assert.deepEqual(excludedByNegative('blurry, anime artwork, anime','Anime'),['anime artwork','anime']);
  assert.ok(namesOtherTechnique('make it a photograph','Anime'));
  assert.ok(!namesOtherTechnique('lift the left hand, no photographs','Anime'));
  for(const style of renderingStyles){
    const c=compileFor(style);
    for(const built of [c.keyframe,...Object.values(c.reference),c.fullFrame])assert.deepEqual(excludedByNegative(built.negative,style),[],style+': '+built.negative);
  }
});

// V2.1 Phase 2: assembled corrections, style conflicts and a budget that never cuts essentials.
import assert from 'node:assert/strict';
import {test} from 'node:test';
import {assembleCorrection} from '../app/shared/prompt-assembly.ts';
import {renderingStyles,resolveRenderingStyle} from '../app/shared/rendering-styles.ts';
import {excludedByNegative,namesOtherTechnique} from '../app/shared/style-conflicts.ts';
import {compileFor} from '../benchmarks/rendering-style-v2/compile.mjs';

const fragments=[
  {label:'Visible subjects',value:'Traveler'},{label:'Current visual state',value:'Traveler stands on the wet road'},{label:'Framing',value:'Wide shot'},
  {label:'Character identity if visible',value:'Traveler; Hair: short black hair'},{label:'Continuity',value:'Keep the coat'},
  {label:'Rendering style',value:'Anime; old line'},{label:'Color palette',value:Array(300).fill('teal').join(' ')},{label:'Texture preferences',value:Array(300).fill('grain').join(' ')},
];
const anime=resolveRenderingStyle('Anime');

test('an assembled correction follows precedence and retains all approved visual details',()=>{
  const {positive,omitted}=assembleCorrection({prompt:'',fragments,style:anime,correction:'Lift the left hand.'});
  const at=text=>positive.indexOf(text);
  assert.ok(at('Rendering style: Anime')===0&&at('Current visual state')<at('Correction: Lift the left hand.')&&at('Correction:')<at('Character identity')&&at('Continuity')<at('Framing'),positive);
  assert.deepEqual(omitted,[]);
  assert.ok(positive.includes('teal')&&positive.includes('grain'),'approved visual details are not silently omitted');
});

test('long corrections are retained without arbitrary compiler cutoffs',()=>{
  const long=Array(400).fill('detail').join(' ');
  assert.ok(assembleCorrection({prompt:'',fragments,style:anime,correction:long}).positive.includes(long));
  assert.ok(assembleCorrection({prompt:long,fragments:[],style:anime,correction:'Lift the hand.'}).positive.includes(long));
});

test('conflict detection flags explicit contradictions and none of the compiled prompts',()=>{
  assert.deepEqual(excludedByNegative('blurry, anime artwork, anime','Anime'),['anime artwork','anime']);
  assert.ok(namesOtherTechnique('make it a photograph','Anime'));
  assert.ok(!namesOtherTechnique('lift the left hand, no photographs','Anime'));
  for(const style of renderingStyles){
    const c=compileFor(style);
    for(const built of [c.keyframe,...Object.values(c.reference),c.fullFrame])assert.deepEqual(excludedByNegative(built.negative,style),[],style+': '+built.negative);
  }
});

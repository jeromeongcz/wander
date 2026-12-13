import test from 'node:test';
import assert from 'node:assert/strict';
import {compileReferencePrompt,referencePromptPlan} from '../app/shared/reference-prompt.ts';
import {assembleAnimagineReferencePrompt,animagineQualityTags} from '../app/shared/animagine-prompt.ts';

test('Animagine uses model-card quality tags and keeps gender and identity authored',()=>{
 const result=compileReferencePrompt({kind:'character',name:'Sato Ren',description:'A man with a narrow face and black hair.',fields:{Age:'Early 30s'},style:'Anime',tags:true,budget:120});
 assert.ok(result.positive.startsWith(animagineQualityTags.join(', ')));
 assert.ok(result.positive.indexOf('solo, single character')<result.positive.indexOf('sato ren'));
 assert.match(result.positive,/narrow face/);
 assert.doesNotMatch(result.positive,/1girl|1boy|ethnicity invented/i);
 assert.match(result.negative,/bad anatomy/);assert.match(result.negative,/bad hands/);
});
test('Animagine environment and object prompts preserve authored occupancy, visibility and text',()=>{
 const cellar=compileReferencePrompt({kind:'background',name:'Underground Cellar',description:'A dark stone cellar with required child figures.',fields:{Occupancy:'Rows of motionless child figures'},style:'Anime',tags:true,budget:120});
 assert.match(cellar.positive,/scenery/);assert.match(cellar.positive,/child figures/);assert.doesNotMatch(cellar.positive,/no humans/i);assert.doesNotMatch(cellar.negative,/people|humans/i);
 const text=compileReferencePrompt({kind:'object',name:'Newspaper',description:'A newspaper with the headline “Open Today”.',fields:{'Required text':'Open Today'},style:'Anime',tags:true,budget:120});
 assert.match(text.positive,/open today/);assert.doesNotMatch(text.negative,/\btext\b/i);
});
test('Animagine retains the selected incompatible style and reports a compatibility review',()=>{
 const result=referencePromptPlan({kind:'background',name:'Village Lane',description:'A dusk street.',fields:{},style:'Watercolor'},{model:'animagine'});
 assert.equal(result.compiler.checkpointWarnings.length,1);
 assert.match(result.compiler.checkpointWarnings[0],/Anime and 2D Cartoon/);
 assert.equal(result.positive.includes('watercolor'),true);
});
test('manual negative override remains exact for Animagine',()=>{
 const negative='my approved negative prompt, exact text';
 const result=referencePromptPlan({kind:'object',name:'Lantern',description:'Paper lantern.',fields:{},style:'Anime',negative},{model:'animagine'});
 assert.equal(result.negative,negative);
});
test('generic Animagine assembler uses an asset class, not inferred demographic tags',()=>{
 const result=assembleAnimagineReferencePrompt({kind:'character',name:'Traveler',identity:['A traveler in early 30s'],style:['anime artwork'],composition:['full body'],lighting:[],visibleText:false});
 assert.match(result.positive,/solo, single character/);assert.doesNotMatch(result.positive,/1girl|1boy/);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import {compileReferencePrompt} from '../app/shared/reference-prompt.ts';
import {assembleSdxlReferencePrompt} from '../app/shared/sdxl-prompt-assembler.ts';

test('SDXL assembler places subject identity before style, then composition and lighting',()=>{
 const result=compileReferencePrompt({kind:'character',name:'Sato Ren',description:'',fields:{Age:'A transformed man in his late 70s', 'Physical appearance':'Sunken cheeks and deep wrinkles', 'Facial characteristics':'Recognizable narrow face',Hair:'Thin white hair',Clothing:'Approved dark robe'},style:'Illustrated',theme:'Pale lantern glow',budget:120}).positive;
 assert.ok(result.indexOf('late 70s')<result.indexOf('Illustrated'));
 assert.ok(result.indexOf('Illustrated')<result.indexOf('Thin white hair'));
 assert.ok(result.indexOf('Thin white hair')<result.indexOf('one person, full body'));
 assert.ok(result.indexOf('one person, full body')<result.indexOf('Pale lantern glow'));
});
test('environment and object prompts prioritize their own visual requirements',()=>{
 const environment=compileReferencePrompt({kind:'background',name:'Cellar',description:'A stone cellar',fields:{Architecture:'Rough stone vaults',Lighting:'Deep darkness and faint lantern light',Atmosphere:'Still air'},style:'Illustrated',budget:120}).positive;
 assert.ok(environment.indexOf('Rough stone vaults')<environment.indexOf('Illustrated'));
 assert.ok(environment.indexOf('Illustrated')<environment.indexOf('wide establishing view'));
 assert.ok(environment.indexOf('wide establishing view')<environment.indexOf('Deep darkness'));
 const object=compileReferencePrompt({kind:'object',name:'Shimenawa',description:'Braided rope binding with shide and talismans',fields:{'Required components':'rope, shide and talismans',Materials:'Straw'},style:'Illustrated',budget:120}).positive;
 assert.ok(object.indexOf('Shimenawa')<object.indexOf('Illustrated'));
 assert.ok(object.indexOf('Illustrated')<object.indexOf('Plain neutral studio background'));
 assert.match(object,/rope, shide and talismans/i);
});
test('assembler emits plain prompt text with no headings or invented image settings',()=>{
 const prompt=assembleSdxlReferencePrompt({identity:['A stone shrine'],style:['Watercolor','soft pigment washes'],remainingIdentity:['Frost on the steps'],composition:['wide establishing view'],lightingAndAtmosphere:['Pale morning light'],restrictions:['no text']});
 assert.equal(prompt,'A stone shrine, Watercolor, soft pigment washes, Frost on the steps, wide establishing view, Pale morning light, no text');
 assert.doesNotMatch(prompt,/aspect ratio|resolution|sampler|steps:/i);
});

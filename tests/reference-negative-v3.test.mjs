import test from 'node:test';
import assert from 'node:assert/strict';
import {referencePromptPlan} from '../app/shared/reference-prompt.ts';
import {resolveReferenceNegative} from '../app/shared/reference-negative.ts';

test('manual exclusions remain exact and conflicting occupancy is reported',()=>{
 const manual='people, figures, extra subjects';
 const result=referencePromptPlan({kind:'background',name:'Cellar',description:'Rows of motionless child figures in a stone cellar',fields:{},style:'Illustrated',negative:manual});
 assert.equal(result.negative,manual);
 assert.match(result.compiler.negativeWarnings[0],/excludes occupants/i);
});
test('component, required text, emission and style conflicts are advisory diagnostics',()=>{
 const components=resolveReferenceNegative({kind:'object',name:'Shimenawa',description:'Braided rope assembly.',fields:{'Required components':'braided ropes, shide, talismans'},style:'Illustrated',visibleText:false,manual:'multiple objects, no shide'});
 assert.equal(components.warnings.length,1);
 assert.match(components.warnings[0],/required object components/i);
 const text=resolveReferenceNegative({kind:'object',name:'Newspaper',description:'A newspaper with a printed headline.',fields:{'Required text':'Open today'},style:'Illustrated',visibleText:true,manual:'text, blur'});
 assert.match(text.warnings[0],/text that the approved visual source requires/i);
 const glow=resolveReferenceNegative({kind:'object',name:'Paper Lantern',description:'Warm candlelight glows inside.',fields:{},style:'Illustrated',visibleText:false,manual:'glow, light'});
 assert.match(glow.warnings[0],/suppress an authored light source/i);
 const photo=resolveReferenceNegative({kind:'object',name:'Portrait',description:'Photograph',fields:{},style:'Photorealistic',visibleText:false,manual:'photographic rendering'});
 assert.match(photo.warnings[0],/conflicts with the selected photorealistic style/i);
});
test('compatible manual negative is retained without a warning',()=>{
 const manual='low resolution, watermark';
 const result=referencePromptPlan({kind:'object',name:'Trapdoor',description:'Square wooden hatch with iron fittings.',fields:{},style:'Illustrated',negative:manual});
 assert.equal(result.negative,manual);assert.equal(result.compiler.negativeWarnings,undefined);
});

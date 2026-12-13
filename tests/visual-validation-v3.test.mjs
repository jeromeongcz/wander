import test from 'node:test';
import assert from 'node:assert/strict';
import {validateReferenceVisual,validateVisualSubjects} from '../app/shared/visual-validation.ts';
import {referencePromptPlan} from '../app/shared/reference-prompt.ts';
const visual=(override={})=>({kind:'character',subjectId:'character-1',name:'Character',description:'',fields:{},style:'Illustrated',positive:'A character reference.',negative:'',visibleText:false,...override});
test('compatible normalized ages and gray/grey hair do not create findings',()=>{
 const shige=visual({name:'Grandmother Shige',description:'An elderly woman, in her late 70s, with grey hair.',fields:{Age:'Elderly woman, late 70s',Hair:'Gray hair'}});
 assert.deepEqual(validateReferenceVisual(shige),[]);
 const adult=visual({description:'A young adult man in his early 30s.',fields:{Age:'Young adult, early 30s'}});
 assert.deepEqual(validateReferenceVisual(adult),[]);
});
test('genuine age and hair contradictions are scoped to one character and appearance',()=>{
 const ren=visual({subjectId:'ren',name:'Sato Ren',description:'Arrival at early 30s with black hair; transformed state late 70s with white hair.',fields:{Age:'Early 30s and late 70s',Hair:'Black hair and white hair'}});
 const findings=validateReferenceVisual(ren);
 assert.deepEqual(findings.map(x=>x.code).sort(),['conflicting-age','conflicting-hair']);
 const unrelated=validateVisualSubjects([
  visual({subjectId:'young',description:'An adult in early 30s with black hair.'}),
  visual({subjectId:'elder',description:'An elderly person in late 70s with white hair.'}),
 ]);
 assert.deepEqual(unrelated,[]);
});
test('occupancy and visibility contradictions are review findings only for their own subject',()=>{
 const occupancy=visual({kind:'background',subjectId:'cellar',name:'Cellar',description:'An empty cellar with required rows of child figures.',fields:{Occupancy:'No people; child figures visible'},positive:'Empty cellar with child figures visible.',negative:''});
 const findings=validateReferenceVisual(occupancy);
 assert.equal(findings.length,1);assert.equal(findings[0].code,'conflicting-occupancy');assert.equal(findings[0].severity,'review');
 const separate=validateVisualSubjects([
  visual({subjectId:'hatch-hidden',kind:'object',fields:{Visibility:'Concealed beneath the mat'},positive:'The hidden hatch is concealed.'}),
  visual({subjectId:'lamp-visible',kind:'object',fields:{Visibility:'Fully visible'},positive:'The lamp is fully visible.'}),
 ]);
 assert.deepEqual(separate,[]);
});
test('reference compiler exposes findings without changing authored negatives',()=>{
 const result=referencePromptPlan({kind:'background',name:'Cellar',description:'Rows of motionless child figures in a dark cellar',fields:{Occupancy:'Occupied by child figures'},style:'Illustrated',negative:'people, figures'});
 assert.equal(result.negative,'people, figures');
 assert.equal(result.compiler.validationFindings[0].code,'negative-conflict-0');
});

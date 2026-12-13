import assert from 'node:assert/strict';
import test from 'node:test';
import {resolveAppearanceState} from '../app/shared/appearance-state.ts';
import {referencePromptPlan} from '../app/shared/reference-prompt.ts';

const sato={
  Ethnicity:'Japanese',Age:'Early 30s',
  'Facial characteristics':'Narrow face, square jaw, dark almond-shaped eyes, youthful face',
  Hair:'Black shoulder-length hair tied at the nape',
  'Physical appearance':'Lean medium build',Clothing:'Indigo travel coat',Accessories:'Woven shoulder bag',
};

test('Sato Ren transformed appearance replaces only explicit age and hair while retaining stable identity',()=>{
  const state={identityId:'sato-ren',appearance:'Late 70s to early 80s, thin white hair, deep wrinkles, sunken cheeks, white stubble'};
  const result=resolveAppearanceState(sato,'A youthful traveler with black shoulder-length hair.',state);
  assert.equal(result.fields.Age,undefined);
  assert.equal(result.fields.Hair,undefined);
  assert.match(result.fields['Facial characteristics'],/Narrow face, square jaw, dark almond-shaped eyes/);
  assert.doesNotMatch(result.fields['Facial characteristics'],/youthful/);
  assert.equal(result.fields['Physical appearance'],'Lean medium build');
  assert.equal(result.fields.Clothing,'Indigo travel coat');
  assert.equal(result.fields.Accessories,'Woven shoulder bag');
  assert.equal(result.description,'A traveler.');
  const prompt=referencePromptPlan({kind:'character',name:'Sato Ren',description:'A youthful traveler with black shoulder-length hair.',fields:sato,style:'Illustrated',appearanceState:state});
  assert.match(prompt.positive,/Late 70s to early 80s, thin white hair, deep wrinkles/);
  assert.match(prompt.positive,/square jaw, dark almond-shaped eyes/);
  assert.match(prompt.positive,/Lean medium build/);
  assert.match(prompt.positive,/Woven shoulder bag/);
  assert.doesNotMatch(prompt.positive,/Early 30s|Black shoulder-length hair|youthful/);
});

test('an explicit clothing change retains age, face, hair, and unaffected accessories',()=>{
  const result=resolveAppearanceState(sato,'A traveler with a square jaw.',{identityId:'sato-ren',clothing:'A weathered gray coat'});
  assert.equal(result.fields.Clothing,undefined);
  assert.equal(result.fields.Age,'Early 30s');
  assert.equal(result.fields.Hair,'Black shoulder-length hair tied at the nape');
  assert.match(result.fields['Facial characteristics'],/square jaw/);
  assert.equal(result.fields.Accessories,'Woven shoulder bag');
  assert.equal(result.description,'A traveler with a square jaw.');
});

test('no explicit appearance state preserves every legacy field and description exactly',()=>{
  const result=resolveAppearanceState(sato,'Early 30s, black hair.',undefined);
  assert.deepEqual(result.fields,sato);
  assert.equal(result.description,'Early 30s, black hair.');
  assert.deepEqual(result.replacedFields,[]);
});

import assert from 'node:assert/strict';
import test from 'node:test';
import {compileExternalFrameImage} from '../app/shared/external-prompts/frame.ts';
import {compileExternalReferenceImage} from '../app/shared/external-prompts/image.ts';
import {externalAppearanceStateOptions,selectExternalAppearanceState} from '../app/shared/external-prompts/appearance.ts';

test('an explicit existing appearance override replaces conflicting base appearance facts for a reference',()=>{
  const result=compileExternalReferenceImage({assetType:'character-reference',name:'Traveler',renderingStyle:'Illustrated',
    description:'A youthful traveler with black hair.',fields:{Age:'Early 30s',Hair:'Black hair','Facial characteristics':'Youthful face',Clothing:'Blue coat'},
    appearanceState:{identityId:'traveler',appearance:'Late 70s, white hair and deep wrinkles',clothing:'Grey coat'}});
  assert.match(result.positive,/Late 70s, white hair and deep wrinkles/);
  assert.match(result.positive,/Grey coat/);
  assert.doesNotMatch(result.positive,/Early 30s|Black hair|Youthful face|Blue coat/);
  assert.equal(result.warnings.some(w=>w.code.startsWith('conflicting-appearance')||w.code==='conflicting-facial-state'),false);
});

test('an unresolved character reference warns about conflicting approved state facts without choosing one',()=>{
  const result=compileExternalReferenceImage({assetType:'character-reference',name:'Traveler',renderingStyle:'Illustrated',
    description:'A youthful traveler with deep wrinkles.',fields:{Age:'Early 30s; late 70s after transformation',Hair:'Black hair; white hair after transformation'}});
  assert.match(result.positive,/Early 30s; late 70s after transformation/);
  assert.match(result.positive,/Black hair; white hair after transformation/);
  assert.ok(result.warnings.some(w=>w.code==='ambiguous-appearance-state'&&w.action));
  assert.ok(result.warnings.some(w=>w.code==='ambiguous-hair-state'&&w.action));
});

test('reference state choices come only from existing full-frame subject-state overrides and stable occurrence IDs',()=>{
  const draft={scenes:[{production:{shots:[{sequences:[
    {id:'sequence-a',fullFrame:true,method:'frames',poses:['0s - Young traveler','4s - Transformed traveler'],visualStateIds:['young-state','old-state'],stateDirections:[
      {stateId:'old-state',state:'Transformed traveler',subjectStates:[{identityId:'traveler',appearance:'Late 70s, white hair'}]},
    ]},
    {id:'sequence-b',fullFrame:false,method:'frames',poses:['4s - Other transformation'],stateDirections:[{state:'Other transformation',subjectStates:[{identityId:'traveler',appearance:'unrelated'}]}]},
  ]}]}}]};
  const options=externalAppearanceStateOptions(draft,'traveler');
  assert.deepEqual(options,[{identityId:'traveler',appearance:'Late 70s, white hair',sequenceId:'sequence-a',stateId:'old-state',state:'Late 70s, white hair'}]);
  assert.deepEqual(selectExternalAppearanceState(options,'sequence-a','old-state'),options[0]);
  assert.equal(selectExternalAppearanceState(options,'sequence-a','young-state'),null);
});

test('opening and keyframe prompts preserve exact approved visual states, timing, format, and deterministic continuity',()=>{
  const base={assetType:'keyframe',renderingStyle:'Illustrated',aspectRatio:'9:16',state:'Traveler lifts the hatch',previousState:'Traveler grips the iron ring',stateAt:2.4,
    fragments:[{label:'Shot description',value:'A quiet guest room'},{label:'Perspective',value:'Medium-wide view'}],
    identities:[{id:'traveler',name:'Traveler',kind:'character',fields:{Age:'Late 70s'}}],
    subjectStates:[{identityId:'traveler',appearance:'Late 70s, white hair',action:'lifts the hatch',pose:'bent forward'}]};
  const a=compileExternalFrameImage(base),b=compileExternalFrameImage(base);
  assert.deepEqual(a,b);
  assert.match(a.positive,/2\.40 seconds into the shot/);
  assert.match(a.positive,/Traveler lifts the hatch/);
  assert.match(a.positive,/Earlier state: Traveler grips the iron ring/);
  assert.match(a.positive,/Current image: Traveler lifts the hatch/);
  assert.doesNotMatch(a.positive,/approved state|approved architecture|authored occupants|actual project aspect ratio/i);
  assert.equal(a.aspectRatio,'9:16');
  assert.match(a.positive,/Late 70s, white hair/);
  assert.doesNotMatch(a.positive,/Early 30s/);
  assert.equal(a.assetType,'keyframe');
});

import assert from 'node:assert/strict';
import test from 'node:test';
import {compileExternalReferenceImage} from '../app/shared/external-prompts/image.ts';
import {formatExternalProfile} from '../app/shared/external-prompts/profiles.ts';

const base={assetType:'character-reference',name:'Sato Ren',description:'A wandering traveler.',fields:{
  'Ethnicity and race':'Japanese',Age:'Early 30s','Facial characteristics':'Narrow face, dark eyes',Hair:'Shoulder-length black hair',
  'Physical appearance':'Lean build',Clothing:'Indigo work jacket',Accessories:'A walking staff',
},renderingStyle:'Illustrated',approvedStyleDirection:'Warm dusk palette',aspectRatio:'9:16'};

test('character reference uses a full-body template with authored identity details and actual format',()=>{
  const result=compileExternalReferenceImage(base);
  assert.equal(result.assetType,'character-reference');
  assert.equal(result.generatorProfile,'universal');
  assert.equal(result.aspectRatio,'9:16');
  for(const phrase of ['Create one full-body reusable character reference','Japanese','Early 30s','Narrow face, dark eyes','Shoulder-length black hair','Lean build','Indigo work jacket','A walking staff','complete body from head to toe','Warm dusk palette','9:16'])assert.ok(result.prompt.includes(phrase),phrase);
  assert.match(result.negativeInstructions,/additional people/);
  assert.match(formatExternalProfile(result.positive,result.negative,'universal').positive,/Avoid\n.*character sheets/i);
});

test('face reference uses close framing while retaining the shared character appearance fields',()=>{
  const result=compileExternalReferenceImage({...base,assetType:'face-reference'});
  assert.match(result.prompt,/close-up face reference for the same character/);
  assert.match(result.prompt,/Narrow face, dark eyes/);
  assert.match(result.prompt,/head-and-shoulders portrait/);
  assert.match(result.negativeInstructions,/full-body framing/);
});

test('environment references preserve place context without inventing an empty or occupied state',()=>{
  const result=compileExternalReferenceImage({assetType:'environment-reference',name:'Mizunoe Lane',description:'A stone lane between wooden houses.',fields:{Architecture:'Thatched wooden houses', 'Spatial layout':'A narrow lane',Lighting:'Late afternoon',Atmosphere:'Thin mist'},renderingStyle:'Illustrated',aspectRatio:'16:9'});
  assert.match(result.prompt,/Mizunoe Lane — A stone lane/);
  assert.match(result.prompt,/Thatched wooden houses/);
  assert.match(result.prompt,/A narrow lane/);
  assert.doesNotMatch(result.prompt,/empty environment|no people|unplanned people/i);
  assert.doesNotMatch(result.negativeInstructions,/people|characters|figures/i);
  assert.doesNotMatch(result.prompt,/add people|include people/i);
});

test('authored environment occupancy and visibility are preserved without a contradictory people exclusion',()=>{
  const result=compileExternalReferenceImage({assetType:'environment-reference',name:'Authored Environment Fixture',description:'',fields:{Occupancy:'Authored occupants',Lighting:'Authored lighting',Visibility:'Authored visibility'},renderingStyle:'Illustrated'});
  assert.match(result.prompt,/Authored occupants/);
  assert.match(result.prompt,/preserve its authored occupants and their visibility/);
  assert.match(result.prompt,/Authored lighting/);
  assert.doesNotMatch(result.negativeInstructions,/unplanned people|characters|figures/);
});

test('conflicting authored environment occupancy is flagged without silently choosing a state',()=>{
  const result=compileExternalReferenceImage({assetType:'environment-reference',name:'Environment',description:'An empty environment with two guests visible.',fields:{},renderingStyle:'Illustrated'});
  assert.match(result.prompt,/empty environment with two guests visible/i);
  assert.ok(result.warnings.some(item=>item.code==='conflicting-environment-occupancy'&&item.action));
});

test('object references isolate the asset and omit scene placement and handling context with a traceable note',()=>{
  const result=compileExternalReferenceImage({assetType:'object-reference',name:'Ancient Trapdoor',description:'A heavy square wooden hatch with aged iron fittings. Installed in a guest room.',fields:{Shape:'Square',Construction:'Hinged wooden hatch',Materials:'Aged wood and iron',Colors:'Dark brown',Installation:'Installed in the traditional guest room.', 'Relative scale':'Hand-sized'},renderingStyle:'Illustrated',aspectRatio:'16:9'});
  for(const phrase of ['Ancient Trapdoor','heavy square wooden hatch','aged iron fittings','Square','Hinged wooden hatch','Aged wood and iron','complete object and all of its authored components in isolation','16:9'])assert.ok(result.prompt.includes(phrase),phrase);
  assert.doesNotMatch(result.prompt,/Installed in a guest room/);
  assert.doesNotMatch(result.prompt,/Installed in the traditional guest room/);
  assert.doesNotMatch(result.prompt,/Hand-sized/);
  assert.ok(result.warnings.some(item=>item.code==='object-scene-placement-excluded'));
  assert.ok(result.warnings.some(item=>item.code==='object-relative-scale-excluded'));
  assert.match(result.negativeInstructions,/room or flooring/);
});

test('compound and unlit objects retain all components and authored light conditions',()=>{
  const result=compileExternalReferenceImage({assetType:'object-reference',name:'Lantern and Stand',description:'A compound shrine lantern mounted on a three-legged iron stand. The lamp is unlit.',fields:{Construction:'Bronze lantern body, glass panels and a three-legged iron stand',Lighting:'Unlit; no flame or glow'},renderingStyle:'Illustrated'});
  assert.match(result.prompt,/three-legged iron stand/);
  assert.match(result.prompt,/glass panels/);
  assert.match(result.prompt,/Unlit no flame or glow/);
  assert.doesNotMatch(result.prompt,/soft even studio lighting/);
});

test('conflicting age and hair values are retained with actionable review warnings, not silently resolved',()=>{
  const result=compileExternalReferenceImage({...base,description:'A youthful traveler with deep wrinkles transformed into an elderly figure.',fields:{...base.fields,Age:'Early 30s; late 70s–80s after transformation',Hair:'Black hair; white hair after transformation'}});
  assert.ok(result.prompt.includes('Early 30s; late 70s–80s after transformation'));
  assert.ok(result.prompt.includes('Black hair; white hair after transformation'));
  assert.ok(result.warnings.some(item=>item.code==='conflicting-appearance-age'&&item.action));
  assert.ok(result.warnings.some(item=>item.code==='conflicting-appearance-hair'&&item.action));
  assert.ok(result.warnings.some(item=>item.code==='conflicting-facial-state'));
});

test('manual prompt and negative overrides remain exact and bypass generated formatting',()=>{
  const result=compileExternalReferenceImage({...base,promptOverride:'  Keep my wording exactly.  ',negativeOverride:'  avoid only this  '});
  assert.equal(result.prompt,'  Keep my wording exactly.  ');
  assert.equal(result.negativeInstructions,'  avoid only this  ');
  assert.equal(result.manualOverride,true);
  assert.ok(result.warnings.some(item=>item.code==='manual-prompt-context-not-appended'));
});

test('photographic rendering styles are not excluded by the isolated-object template',()=>{
  const result=compileExternalReferenceImage({assetType:'object-reference',name:'Bronze Bell',description:'A round bronze bell.',renderingStyle:'Photorealistic'});
  assert.match(result.prompt,/live-action photography, realistic materials, photographic detail/);
  assert.doesNotMatch(result.prompt,/style registry|registry defaults|Selected style:/i);
  assert.doesNotMatch(result.negativeInstructions,/photographic rendering/i);
});

test('anime style direction does not inject Animagine checkpoint tags',()=>{
  const result=compileExternalReferenceImage({...base,renderingStyle:'Anime'});
  assert.match(result.prompt,/anime artwork/);
  assert.doesNotMatch(result.prompt,/masterpiece|best quality/i);
});

test('manual prompt text does not receive stale structured-field warnings',()=>{
  const result=compileExternalReferenceImage({assetType:'object-reference',name:'Bell',renderingStyle:'Illustrated',promptOverride:'A detailed isolated bell prompt.'});
  assert.equal(result.prompt,'A detailed isolated bell prompt.');
  assert.deepEqual(result.warnings.map(item=>item.code),['manual-prompt-context-not-appended']);
});

test('visible lettering requests do not receive conflicting no-text exclusions',()=>{
  const result=compileExternalReferenceImage({...base,description:'Holds a card reading “ARRIVAL”.'});
  assert.match(result.prompt,/card reading/);
  assert.doesNotMatch(result.negativeInstructions,/(^|, )text(,|$)/);
});

test('empty reference details produce a review warning and remain deterministic',()=>{
  const input={assetType:'object-reference',name:'Lantern',renderingStyle:'Illustrated'};
  const first=compileExternalReferenceImage(input),again=compileExternalReferenceImage(input);
  assert.deepEqual(first,again);
  assert.ok(first.warnings.some(item=>item.code==='missing-object-details'));
});

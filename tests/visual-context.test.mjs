import assert from 'node:assert/strict';
import test from 'node:test';
import {resolveReferenceVisualContext,resolveFrameVisualContext} from '../app/shared/visual-context.ts';
import {referencePromptPlan} from '../app/shared/reference-prompt.ts';
import {compileExternalReferenceImage} from '../app/shared/external-prompts/image.ts';

test('native and external reference adapters resolve the same approved identity facts and provenance',()=>{
  const input={kind:'character',assetType:'character-reference',name:'Sato Ren',description:'A lean traveler.',fields:{Age:'Early 30s',Hair:'Black hair',Clothing:'Blue coat'},style:'Illustrated',theme:'Muted palette'};
  const native=resolveReferenceVisualContext({...input,assetType:'character'});
  const external=resolveReferenceVisualContext({...input,kind:undefined});
  assert.deepEqual(native,external);
  assert.equal(native.subjects[0].canonical.Age.value,'Early 30s');
  assert.equal(native.subjects[0].canonical.Age.source.scope,'identity');
  assert.equal(native.state.description.value,'A lean traveler.');
  assert.deepEqual(native.ambiguities,[],'the adapter does not invent a state or conflict');
  assert.equal(native.style.registryVersion>0,true);
});

test('existing reference compilers keep their outputs while consuming the shared source adapter',()=>{
  const input={kind:'object',assetType:'object-reference',name:'Lantern',description:'A paper lantern.',fields:{Materials:'Washi paper',Lighting:'Warm candlelight'},style:'Illustrated'};
  const native=referencePromptPlan({...input,kind:'object'});
  const external=compileExternalReferenceImage({...input,renderingStyle:'Illustrated'});
  assert.match(native.positive,/Lantern/);
  assert.match(external.positive,/Washi paper/);
  const context=resolveReferenceVisualContext(input);
  assert.equal(context.source.description,input.description);
  assert.deepEqual(context.source.fields,input.fields);
});

test('frame context scopes authored state, style, lighting and subject identity without filling missing facts',()=>{
  const context=resolveFrameVisualContext({assetType:'keyframe',renderingStyle:'Watercolor',state:'The traveler opens the hatch',previousState:'The traveler stands beside the closed hatch',stateAt:3.5,stateIndex:1,stateCount:2,sourceStateIndex:1,sourceStateCount:2,sequenceId:'seq-1',occurrenceId:'state-2',previousOccurrenceId:'state-1',
    fragments:[{label:'Lighting',value:'Faint lantern glow',required:true},{label:'Camera direction',value:'Locked medium shot'}],
    identities:[{id:'traveler',name:'Traveler',kind:'character',fields:{Age:'Late 70s',Hair:'White'}}],subjectStates:[{identityId:'traveler',appearance:'Transformed elderly state',action:'opens the hatch'}]});
  assert.equal(context.state.sequenceId,'seq-1');
  assert.equal(context.state.description.value,'The traveler opens the hatch');
  assert.equal(context.asset.type,'keyframe');
  assert.equal(context.state.at,3.5);assert.equal(context.state.index,1);assert.equal(context.state.count,2);
  assert.equal(context.state.sourceIndex,1);assert.equal(context.state.sourceCount,2);
  assert.equal(context.state.previousOccurrenceId,'state-1');
  assert.equal(context.state.previousDescription.value,'The traveler stands beside the closed hatch');
  assert.match(context.state.previousPurpose,/continuity context only/i);
  assert.equal(context.subjects[0].identityId,'traveler');
  assert.equal(context.subjects[0].canonical.Age.value,'Late 70s');
  assert.equal(context.subjects[0].activeAppearance.appearance.value,'Transformed elderly state');
  assert.equal(context.lighting.Lighting.value,'Faint lantern glow');
  assert.equal(context.style.name,'Watercolor');
  assert.equal(context.subjects[0].canonical.Clothing,undefined);
});

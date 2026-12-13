// V2.1 Phase 1: one resolver, complete style protection and an authoritative recipe. Mock ComfyUI only.
import assert from 'node:assert/strict';
import {test} from 'node:test';
import {app,mockComfy,job,until,generateReferences,productionAssets} from './helpers/imagegen-fixtures.mjs';
import {sequenceControlFixture} from './helpers/sequence-control-fixture.mjs';
import {renderingStyles,resolveRenderingStyle} from '../app/shared/rendering-styles.ts';
import {protectStyle} from '../app/shared/protected-style.ts';

const has=(text,phrase)=>text.toLowerCase().includes(phrase.toLowerCase());
const settled=(f,id)=>until(async()=>['completed','failed'].includes((await job(f,id))?.state),'job did not finish',20000);
const sent=mock=>[...mock.state.jobs.values()].map(j=>({positive:j.workflow[2].inputs.text,negative:j.workflow[3].inputs.text}));
function assertComplete(workflow,style,people){
  const resolved=resolveRenderingStyle(style,{people});
  for(const phrase of resolved.positivePhrases)assert.ok(has(workflow.positive,phrase),style+' positive lacks "'+phrase+'": '+workflow.positive);
  for(const phrase of resolved.negativePhrases)assert.ok(has(workflow.negative,phrase),style+' negative lacks "'+phrase+'": '+workflow.negative);
}

test('the resolver covers all 18 styles and leaves anatomy wording out of pictures without people',()=>{
  assert.equal(renderingStyles.length,18);
  for(const style of renderingStyles){
    const all=resolveRenderingStyle(style),place=resolveRenderingStyle(style,{people:false});
    assert.ok(all.positivePhrases.length&&place.positivePhrases.length&&all.negativePhrases.length,style);
    assert.ok(place.positivePhrases.every(x=>all.positivePhrases.includes(x)),style);
    assert.ok(!/anatomy|face|character/i.test(place.positive),style+': '+place.positive);
  }
  assert.equal(resolveRenderingStyle('Unknown'),undefined);
});

test('a partly stated style is completed, once',()=>{
  for(const style of renderingStyles){
    const phrases=resolveRenderingStyle(style).positivePhrases;
    const once=protectStyle('a road at dusk, '+phrases[0],'blurry',style,{edited:true});
    assertComplete(once,style,true);
    const twice=protectStyle(once.positive,once.negative,style,{edited:true});
    assert.deepEqual([twice.positive,twice.negative,twice.notes],[once.positive,once.negative,[]],style);
  }
});

for(const style of renderingStyles)test(style+': complete guidance reaches reference and shot conditioning, with a recipe',async t=>{
  for(const kind of ['reference','shot']){
    const mock=await mockComfy();t.after(()=>mock.close());
    const f=await app(t,{mock}),setup=await sequenceControlFixture(f,{prepare:false,reference:kind==='reference',fullFrame:kind==='shot',renderingStyle:style});
    let started;
    if(kind==='reference'){
      const reference=(await f.get(setup.scope)).body.references.find(r=>r.kind==='background');
      started=await generateReferences(f,setup.id,{scope:'selected',requirementIds:[reference.id],overrides:{[reference.id]:{positive:'a quiet place'}},confirm:true});
    }else started=await productionAssets(f,'/projects/'+setup.id,{shotId:setup.shot.id,confirm:true});
    assert.equal(started.status,202,JSON.stringify(started.body));await settled(f,started.body.id);
    assertComplete(sent(mock)[0],style,kind==='shot');
  }
});

test('the saved recipe separates protected requirements from editable settings and records what was sent',async t=>{
  const mock=await mockComfy();t.after(()=>mock.close());
  const f=await app(t,{mock}),setup=await sequenceControlFixture(f,{prepare:false,fullFrame:true,renderingStyle:'Anime'});
  const started=await productionAssets(f,'/projects/'+setup.id,{shotId:setup.shot.id,confirm:true});await settled(f,started.body.id);
  const row=(await f.get(setup.scope)).body.assets.find(a=>a.candidates.length),recipe=row.candidates[0].meta.generationRecipe;
  assert.equal(recipe.version,1);
  assert.equal(recipe.protected.style.name,'Anime');assert.equal(recipe.protected.style.registryVersion,1);
  assert.ok(recipe.protected.visualState,'the current visual state is protected');
  assert.ok(recipe.protected.visibleSubjects.length);assert.ok(recipe.protected.continuity.length);
  assert.equal(recipe.editable.seed,row.candidates[0].meta.seed);
  assert.deepEqual(recipe.dispatched,sent(mock)[0]&&{positive:sent(mock)[0].positive,negative:sent(mock)[0].negative});
  assert.equal((await f.state()).imagegen.results[0].meta.generationRecipe,undefined,'the app state stays small');
});

test('regenerating a full-frame occurrence uses the current compiler recipe and leaves approved artwork bound',async t=>{
  const mock=await mockComfy();t.after(()=>mock.close());
  const f=await app(t,{mock}),setup=await sequenceControlFixture(f,{prepare:false,fullFrame:true,renderingStyle:'Anime'});
  const started=await productionAssets(f,'/projects/'+setup.id,{shotId:setup.shot.id,confirm:true});
  assert.equal(started.status,202,JSON.stringify(started.body));await settled(f,started.body.id);
  const row=(await f.get(setup.scope)).body.assets.find(asset=>asset.uses.some(use=>use.shotId===setup.shot.id)&&asset.candidates.length);
  const original=row.candidates[0];
  const prepared=await f.post(setup.scope+'/prepare',{fingerprint:row.fingerprint,candidateId:original.id});
  assert.equal(prepared.status,202,JSON.stringify(prepared.body));await settled(f,prepared.body.id);
  assert.equal((await f.post(setup.scope+'/approve-frames',{fingerprint:row.fingerprint,candidateId:original.id})).status,200);

  const use=row.uses.find(use=>use.shotId===setup.shot.id),request={shotId:setup.shot.id,sequenceId:use.sequenceId,frame:use.frame,intent:'another',replace:true};
  const inspected=await f.post(setup.scope+'/inspect-generation',request);
  assert.equal(inspected.status,200,JSON.stringify(inspected.body));
  const [recipe]=inspected.body.items;
  assert.equal(recipe.compiler.version,10);
  assert.ok(recipe.recipe.protected.visualState,'the inspected recipe retains current resolved visual state');
  assert.match(recipe.recipe.dispatched.positive,/Current visual state/);
  const before=mock.state.submissions;
  const regenerated=await f.post(setup.scope,{...request,confirm:true,inspectionReceipt:recipe.inspectionReceipt});
  assert.equal(regenerated.status,202,JSON.stringify(regenerated.body));await settled(f,regenerated.body.id);
  assert.equal(mock.state.submissions,before+1);
  const sent=[...mock.state.jobs.values()].at(-1).workflow[2].inputs.text;
  assert.equal(sent,recipe.recipe.dispatched.positive,'generation sends the exact inspected current-compiler prompt');
  const after=(await f.get(setup.scope)).body.assets.find(asset=>asset.fingerprint===row.fingerprint);
  assert.equal(after.binding.original_id,original.id,'regeneration does not replace the approved version');
  assert.ok(after.binding.approved,'the original approval remains attached');
  assert.ok(after.candidates.some(candidate=>candidate.id===original.id));
  assert.ok(after.candidates.some(candidate=>candidate.id!==original.id));
});

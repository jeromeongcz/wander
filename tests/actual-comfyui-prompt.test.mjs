import assert from 'node:assert/strict';
import {test} from 'node:test';
import {app,mockComfy} from './helpers/imagegen-fixtures.mjs';
import {sequenceControlFixture} from './helpers/sequence-control-fixture.mjs';
import {buildWorkflow} from '../app/server/imagegen/workflow.mjs';

function requestWorkflow(item){
  const recipe=item.recipe;
  return buildWorkflow({checkpoint:item.checkpoint,positive:recipe.dispatched.positive,negative:recipe.dispatched.negative,
    width:item.width,height:item.height,seed:item.seed,steps:item.steps,cfg:item.cfg,sampler:item.sampler,scheduler:item.scheduler,
    denoise:item.denoise??1,verifiedCheckpoint:item.verifiedCheckpoint});
}

test('reference Actual ComfyUI Prompt matches final workflow text without submitting a generation',async t=>{
  const mock=await mockComfy();t.after(()=>mock.close());
  const f=await app(t,{mock}),made=await sequenceControlFixture(f,{prepare:false,reference:true,renderingStyle:'Anime'});
  const [requirement]=(await f.get(made.scope)).body.references;
  assert.equal((await f.post(`/asset-list/${requirement.id}/update`,{prompt:'Manual native reference prompt',negative:'Manual native exclusion'})).status,200);
  const result=await f.get(`/asset-list/${requirement.id}/actual-comfyui-prompt`);
  assert.equal(result.status,200,JSON.stringify(result.body));
  assert.equal(result.body.actualComfyUI.model,'animagine');
  assert.equal(result.body.actualComfyUI.checkpoint,'animagine-xl-3.1.safetensors');
  const workflow=buildWorkflow({checkpoint:result.body.actualComfyUI.checkpoint,positive:result.body.positive,negative:result.body.negative,
    width:result.body.actualComfyUI.width,height:result.body.actualComfyUI.height,seed:result.body.actualComfyUI.seed,
    steps:result.body.actualComfyUI.steps,cfg:result.body.actualComfyUI.cfg,sampler:result.body.actualComfyUI.sampler,
    scheduler:result.body.actualComfyUI.scheduler,denoise:result.body.actualComfyUI.denoise??1,verifiedCheckpoint:result.body.actualComfyUI.verifiedCheckpoint});
  assert.equal(result.body.positive,workflow['2'].inputs.text);
  assert.equal(result.body.negative,workflow['3'].inputs.text);
  assert.match(result.body.positive,/Manual native reference prompt/,'saved native manual text remains in the actual request');
  assert.match(result.body.negative,/Manual native exclusion/,'saved native negative override remains in the actual request');
  assert.equal(mock.state.submissions,0,'copy prompt inspection never submits a ComfyUI generation');
});

test('opening and keyframe native inspections expose the same text passed to final workflows',async t=>{
  const mock=await mockComfy();t.after(()=>mock.close());
  const f=await app(t,{mock}),made=await sequenceControlFixture(f,{prepare:false,fullFrame:true,animated:true,productionMode:'guided',shotLengths:[7,3],duration:10,renderingStyle:'Anime'});
  const report=(await f.get(made.scope)).body,openingKey=report.openingFrameApproval.openings[0].fingerprint;
  const opening=report.assets.find(asset=>asset.fingerprint===openingKey),keyframe=report.assets.find(asset=>asset.fingerprint!==openingKey&&asset.uses.some(use=>use.shotId===made.shot.id));
  for(const asset of [opening,keyframe]){
    assert.ok(asset,'the fixture contains both opening and keyframe images');
    const use=asset.uses[0];
    const inspected=await f.post(made.scope+'/inspect-generation',{sceneId:use.sceneId,shotId:use.shotId,sequenceId:use.sequenceId,frame:use.frame,intent:'regenerate',replace:true});
    assert.equal(inspected.status,200,JSON.stringify(inspected.body));
    assert.equal(inspected.body.items.length,1);
    const item=inspected.body.items[0],workflow=requestWorkflow(item);
    assert.equal(item.recipe.dispatched.positive,workflow['2'].inputs.text);
    assert.equal(item.recipe.dispatched.negative,workflow['3'].inputs.text);
  }
  assert.equal(mock.state.submissions,0,'opening and keyframe prompt inspection is read-only');
});

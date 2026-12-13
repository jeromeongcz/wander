import assert from 'node:assert/strict';
import test from 'node:test';
import {app,mockComfy,job,until} from './helpers/imagegen-fixtures.mjs';
import {sequenceControlFixture} from './helpers/sequence-control-fixture.mjs';
import {validateWorkflow} from '../app/server/imagegen/workflow.mjs';
import {nativePromptMaxCharacters} from '../app/shared/native-prompt-limits.ts';

test('long full-frame prompts inspect and dispatch unchanged through the native pipeline',async t=>{
 const mock=await mockComfy();t.after(()=>mock.close());
 const f=await app(t,{mock}),setup=await sequenceControlFixture(f,{prepare:false,fullFrame:true,artworkDescription:Array.from({length:50},(_,i)=>`Rectangular stone inset ${i} with distinct carved edges and worn corners.`).join(' ')});
 const sheet=(await f.get(setup.scope)).body,row=sheet.assets.find(row=>row.uses.some(use=>use.shotId===setup.shot.id));
 const use=row.uses.find(use=>use.shotId===setup.shot.id);
 assert.ok(row.prompt.length>4000,`compiled fixture has ${row.prompt.length} characters`);
 const auto=await f.post(setup.scope+'/inspect-generation',{...use,replace:true,intent:'another'});
 assert.equal(auto.status,200,JSON.stringify(auto.body));
 assert.ok(auto.body.items[0].recipe.dispatched.positive.length>4000);
 const autoStart=await f.post(setup.scope,{...use,replace:true,confirm:true,inspectionReceipt:auto.body.items[0].inspectionReceipt});
 assert.equal(autoStart.status,202,JSON.stringify(autoStart.body));
 await until(async()=>['completed','failed'].includes((await job(f,autoStart.body.id))?.state),'compiled mock image job',20000);
 assert.equal((await job(f,autoStart.body.id)).state,'completed');
 assert.equal([...mock.state.jobs.values()].at(-1).workflow[2].inputs.text,auto.body.items[0].recipe.dispatched.positive,'compiled long prompt reaches ComfyUI unchanged');

 const positive=Array.from({length:100},(_,i)=>`The stone wall has a distinctive rectangular inset ${i} with worn edges.`).join(' '),negative='unwanted text, watermark';
 assert.ok(positive.length>4114);
 const params={...use,positive,negative,replace:true,intent:'another'};
 const inspected=await f.post(setup.scope+'/inspect-generation',params);
 assert.equal(inspected.status,200,JSON.stringify(inspected.body));
 const item=inspected.body.items[0];
 const expected=item.recipe.dispatched;
 assert.ok(expected.positive.includes(positive),'authored positive text is retained in full');
 const sent=await f.post(setup.scope,{...params,confirm:true,inspectionReceipt:item.inspectionReceipt});
 assert.equal(sent.status,202,JSON.stringify(sent.body));
 await until(async()=>['completed','failed'].includes((await job(f,sent.body.id))?.state),'mock image job',20000);
 assert.equal((await job(f,sent.body.id)).state,'completed');
 const flow=[...mock.state.jobs.values()].at(-1).workflow;
 assert.equal(flow[2].inputs.text,expected.positive);
 assert.equal(flow[3].inputs.text,expected.negative);
 const boundary=structuredClone(flow),checkpoints=[flow[1].inputs.ckpt_name];
 boundary[2].inputs.text='x'.repeat(nativePromptMaxCharacters);
 assert.doesNotThrow(()=>validateWorkflow(boundary,{checkpoints}));
 boundary[2].inputs.text+='x';
 assert.throws(()=>validateWorkflow(boundary,{checkpoints}),/32768 characters/);

 const before=mock.state.submissions;
 const oversized=await f.post(setup.scope+'/inspect-generation',{...params,positive:'x'.repeat(nativePromptMaxCharacters+1)});
 assert.equal(oversized.status,413,JSON.stringify(oversized.body));
 assert.equal(mock.state.submissions,before,'oversized inspection cannot queue generation');
});

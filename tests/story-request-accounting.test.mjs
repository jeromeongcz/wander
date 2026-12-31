// Offline provider responses: count dispatches and reported usage, including partial jobs.
import test from 'node:test';
import assert from 'node:assert/strict';
import {createStore} from '../app/server/store.mjs';
import {createCreative} from '../app/server/creative/engine.mjs';
import {createAutopilot} from '../app/server/autopilot.mjs';
import {CreativeError} from '../app/server/creative/providers.mjs';
import {configDefault} from '../app/server/creative/schema.mjs';
import {stickAdapter} from './helpers/stick-project.mjs';
import {until} from './helpers/app-fixtures.mjs';

function fixture(t,{improve=false,unknown=false,readerFails=false}={}){
  const store=createStore(':memory:'),plain=stickAdapter(),sent=[];
  const adapter={...plain,generate:async(...args)=>{
    const schema=args[2],n=sent.push(schema);let result;
    if(schema.properties.question)result={shape:improve&&n===1?'mystery':'quiet story',question:'Will she get home?',people:[],secrets:[],scenes:[{scene:1,happens:'Mira walks.',feeling:'calm',tension:1,silence:''}]};
    else if(schema.properties.scenes?.items?.properties.suspects){
      if(readerFails)throw new Error('reader unavailable');
      result={scenes:[{scene:1,suspects:'She is going home.',bored:''}]};
    }else result=(await plain.generate(...args)).result;
    return {result,actualModel:'fixture',actualReasoning:'default',usage:{input:n*10,output:unknown&&n===2?null:n,reasoning:unknown?null:0}};
  }};
  const creative=createCreative({store,publish(){},adapters:{Codex:adapter}}),id='11111111-1111-4111-8111-111111111111';
  t.after(async()=>{await creative.close();store.close();});
  store.run('INSERT INTO projects (id,title,format,kind,premise,updated) VALUES (?,?,?,?,?,?)',id,'Home','16:9','Original short story','Mira walks home.',1);
  creative.initialize(id,{...configDefault,storyPlan:true,duration:8,sceneCount:1,details:{research:'disabled',fields:{'Production plan format':'Sequences'}}});
  store.run('INSERT INTO creative_routes VALUES (1,?)',JSON.stringify({default:{provider:'Codex',model:'fixture',reasoning:'default'},overrides:{}}));
  const finish=job=>until(()=>{const row=store.get('SELECT * FROM creative_jobs WHERE id=?',job);return row.state!=='running'&&row;},'job did not finish');
  return {store,creative,id,sent,finish};
}

test('story planning, improvement, script and reader all contribute to job usage',async t=>{
  const f=fixture(t,{improve:true}),job=await f.creative.generate(f.id,{version:0,stage:'script'}),row=await f.finish(job.id);
  assert.equal(row.state,'completed',row.detail);assert.equal(f.sent.length,4);
  assert.deepEqual(JSON.parse(row.result_meta),{actualModel:'fixture',actualReasoning:'default',usage:{input:100,output:10,reasoning:0}});
  assert.equal(f.store.get('SELECT count(*) n FROM creative_response_receipts').n,4);
});

test('missing token values stay unknown across all story responses',async t=>{
  const f=fixture(t,{unknown:true}),job=await f.creative.generate(f.id,{version:0,stage:'script'}),row=await f.finish(job.id);
  assert.equal(row.state,'completed',row.detail);assert.equal(f.sent.length,3);
  assert.deepEqual(JSON.parse(row.result_meta).usage,{input:60,output:null,reasoning:null});
});

test('an optional reader failure keeps the script and all earlier reported usage',async t=>{
  const f=fixture(t,{readerFails:true}),job=await f.creative.generate(f.id,{version:0,stage:'script'}),row=await f.finish(job.id);
  assert.equal(row.state,'completed',row.detail);assert.match(row.detail,/reader unavailable/);
  assert.deepEqual(JSON.parse(row.result_meta).usage,{input:30,output:3,reasoning:0});
  assert.ok(f.creative.read(f.id).draft);
});

for(const budget of [1,2])test(`dispatch guard stops a story job at ${budget} requests, including before its reader`,async t=>{
  const f=fixture(t);let charged=0;
  const job=await f.creative.generate(f.id,{version:0,stage:'script',beforeProviderRequest:()=>{
    if(charged>=budget)throw new CreativeError(409,'Request budget reached.','request-budget');charged++;
  }}),row=await f.finish(job.id);
  assert.equal(row.state,'failed');assert.equal(row.detail,'Request budget reached.');
  assert.equal(f.sent.length,budget);assert.equal(charged,budget);
  assert.equal(JSON.parse(row.result_meta).usage.input,budget===1?10:30);
});

test('Autopilot estimates and charges the extra requests, and stops before dispatch past its budget',async t=>{
  const f=fixture(t);f.store.exec('CREATE TABLE project_teasers (project_id TEXT); CREATE TABLE export_jobs (state TEXT)');
  const auto=createAutopilot({store:f.store,creative:f.creative,publish(){},pause:1,sequences:{},shotLook:{},teaserPick:{},exporter:{},gates:{},autoMusic:{list:()=>[]}});
  t.after(()=>auto.close());
  const careful=auto.estimate(f.id);
  f.creative.saveConfig(f.id,{version:0,config:{...f.creative.read(f.id).config,storyPlan:false}});
  assert.equal(careful.likely-auto.estimate(f.id).likely,3);
  f.creative.saveConfig(f.id,{version:1,config:{...f.creative.read(f.id).config,storyPlan:true}});
  // Exercise the internal guard with more requests than one story normally needs.
  let dispatched=0;
  f.creative.generate=async(id,body)=>{
    const charge=body.beforeProviderRequest;
    for(let i=0;i<careful.budget+1;i++){charge();dispatched++;}
    assert.fail('the budget guard did not stop dispatch');
  };
  auto.start(f.id,{confirm:true,budget:careful.budget});
  const row=await until(()=>{const r=auto.list()[0];return r.state!=='running'&&r;},'run did not stop');
  assert.equal(row.state,'stopped');assert.match(row.detail,/more AI requests/);
  assert.equal(dispatched,careful.budget);assert.equal(row.requests,dispatched);
});

test('Autopilot counts actual story-provider dispatches rather than one script job',async t=>{
  const f=fixture(t,{improve:true});f.store.exec('CREATE TABLE project_teasers (project_id TEXT); CREATE TABLE export_jobs (state TEXT)');
  // Stop after the real script job, before later production work is needed.
  f.creative.approveScript=()=>{throw new CreativeError(409,'Script inspected.');};
  const auto=createAutopilot({store:f.store,creative:f.creative,publish(){},pause:1,sequences:{},shotLook:{},teaserPick:{},exporter:{},gates:{},autoMusic:{list:()=>[]}});
  t.after(()=>auto.close());
  auto.start(f.id,{confirm:true,budget:auto.estimate(f.id).budget});
  const row=await until(()=>{const r=auto.list()[0];return r.state!=='running'&&r;},'run did not stop');
  assert.equal(row.detail,'Script inspected.');assert.equal(f.sent.length,4);assert.equal(row.requests,4);
  assert.ok(f.creative.read(f.id).draft);
});

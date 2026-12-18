import assert from 'node:assert/strict';
import test from 'node:test';
import {motionEffectCatalog,validateMotionEffect} from '../app/shared/motion-effects.ts';
import {app,until,job} from './helpers/app-fixtures.mjs';
import {sequenceControlFixture} from './helpers/sequence-control-fixture.mjs';
import {transferAppHarness} from './helpers/transfers-app.mjs';
import {readFile} from 'node:fs/promises';
import {join} from 'node:path';

test('motion effect registry accepts bounded built-in configurations only',()=>{
  assert.ok(motionEffectCatalog.length>=10);
  assert.equal(validateMotionEffect({presetId:'water.flow',start:0,end:4,intensity:.5,direction:45,speed:1},4).direction,45);
  for(const effect of [
    {presetId:'remote.code',start:0,end:1,intensity:.5,direction:0,speed:1},
    {presetId:'water.flow',start:-1,end:1,intensity:.5,direction:0,speed:1},
    {presetId:'water.flow',start:0,end:5,intensity:.5,direction:0,speed:1},
    {presetId:'water.flow',start:0,end:1,intensity:2,direction:0,speed:1},
    {presetId:'water.flow',start:0,end:1,intensity:.5,direction:360,speed:1},
    {presetId:'water.flow',start:0,end:1,intensity:.5,direction:0,speed:9},
  ])assert.throws(()=>validateMotionEffect(effect,4));
});

test('AI effect suggestions stay pending until confirmed, then compile into the actual shot preview',async t=>{
  let f,received;
  const adapter={catalog:async()=>[{id:'fixture',label:'Fixture model',reasoning:['default']}],generate:async(_route,_prompt,schema)=>{
    received=schema;
    return {result:{shots:[{shotId:s.shot.id,effects:[{presetId:'water.flow',start:0,end:6,intensity:.35,direction:125,speed:.8}]}]}};
  }};
  f=await app(t,{creativeAdapters:{Codex:adapter}});
  const s=await sequenceControlFixture(f,{prepare:true,fullFrame:true,shotLengths:[6,2],duration:8});
  const before=(await f.state()).creative[s.id];
  const route={provider:'Codex',model:'fixture',reasoning:'default'};
  assert.equal((await f.post('/ai/routes',{default:route,overrides:{effects:route}})).status,200);
  const base='/projects/'+s.id+'/sequences',started=await f.post(base+'/effects/propose',{request:'Add directional water flow',shotIds:[s.shot.id]});
  assert.equal(started.status,202);
  await until(async()=>{const value=await job(f,started.body.id);return value&&!['running','queued'].includes(value.state)&&value;},'effect proposal did not finish',10000);
  const completed=await job(f,started.body.id);assert.equal(completed.state,'completed',completed.detail);
  assert.equal(received.properties.shots.items.properties.effects.items.properties.presetId.enum.includes('water.flow'),true);
  const pending=await f.get(base+'/effects/proposals/'+started.body.id);
  assert.equal(pending.status,200);assert.equal(pending.body.applied,false);assert.equal(pending.body.stale,false);
  assert.equal((await f.get(base)).body.shots.find(q=>q.id===s.shot.id).visualEffects.length,0,'suggesting has no production side effect');
  const noConfirm=await f.post(base+'/effects/apply',{jobId:started.body.id,choices:[{shotId:s.shot.id,index:0}]});
  assert.equal(noConfirm.status,400);
  const applied=await f.post(base+'/effects/apply',{confirm:true,jobId:started.body.id,choices:[{shotId:s.shot.id,index:0}]});
  assert.equal(applied.status,200,JSON.stringify(applied.body));assert.equal(applied.body.applied,1);
  const sheet=(await f.get(base)).body,instances=sheet.shots.find(q=>q.id===s.shot.id).visualEffects;
  assert.equal(instances.length,1);assert.equal(instances[0].presetId,'water.flow');
  const after=(await f.state()).creative[s.id];assert.deepEqual(after.draft,before.draft);assert.equal(after.approved,before.approved);
  const preview=await f.post(base+'/preview',{shotId:s.shot.id,fps:30,visualOnly:true});
  assert.equal(preview.status,200,JSON.stringify(preview.body).slice(0,300));
  assert.ok(preview.body.shots[0].effects.some(effect=>effect.kind==='water-flow'&&effect.direction===125));
  assert.equal((await f.post(base+'/effects/apply',{confirm:true,jobId:started.body.id})).status,409,'a proposal cannot be applied twice');
  const removed=await f.post(base+'/effects/remove',{instanceId:instances[0].id});
  assert.equal(removed.status,200);assert.equal((await f.get(base)).body.shots.find(q=>q.id===s.shot.id).visualEffects.length,0);
});

test('effect library supports selected shots and refuses cross-project targets or unknown presets',async t=>{
  const f=await app(t),s=await sequenceControlFixture(f,{prepare:false,fullFrame:true,shotLengths:[6,2],duration:8}),base=s.scope;
  const second=s.other.id;
  const result=await f.post(base+'/effects/library',{confirm:true,shotIds:[s.shot.id,second],presetId:'atmosphere.fog',intensity:.4});
  assert.equal(result.status,200,JSON.stringify(result.body));assert.equal(result.body.applied,2);
  assert.deepEqual((await f.get(base)).body.shots.map(q=>q.visualEffects.length),[1,1]);
  assert.equal((await f.post(base+'/effects/library',{confirm:true,shotIds:[s.shot.id],presetId:'unknown.effect'})).status,400);
  assert.equal((await f.post(base+'/effects/library',{confirm:true,shotIds:['foreign-shot-id'],presetId:'atmosphere.fog'})).status,400);
});

test('portable project transfers preserve effect configuration and preview output',async t=>{
  const create=await transferAppHarness(t),from=await create(),to=await create(),s=await sequenceControlFixture(from,{prepare:true,fullFrame:true});
  assert.equal((await from.post(s.scope+'/effects/library',{confirm:true,shotIds:[s.shot.id],presetId:'atmosphere.fog',intensity:.3})).status,200);
  const started=await from.post('/transfers/export',{kind:'projects',selection:'specific',ids:[s.id],browser:{}});assert.equal(started.status,202);
  await until(async()=>{const value=await job(from,started.body.jobId);return value&&!['running','queued'].includes(value.state)&&value;},'effect project export did not finish',10000);
  const pkg=await readFile(join(from.dir,'transfers',started.body.jobId+'.wanderhub'));
  const uploaded=await fetch(to.url()+'/api/transfers/upload',{method:'POST',headers:{'x-wanderer':'1','content-type':'application/octet-stream'},body:pkg});assert.equal(uploaded.status,202);
  const upload=await uploaded.json();
  await until(async()=>{const value=await job(to,upload.jobId);return value&&!['running','queued'].includes(value.state)&&value;},'effect project upload did not finish',10000);
  const imported=await to.post('/transfers/import',{kind:'projects',selection:'all',uploadId:upload.jobId});assert.equal(imported.status,202,JSON.stringify(imported.body));
  await until(async()=>{const value=await job(to,imported.body.jobId);return value&&!['running','queued'].includes(value.state)&&value;},'effect project import did not finish',10000);
  assert.equal((await job(to,imported.body.jobId)).state,'completed',(await job(to,imported.body.jobId)).detail);
  const restored=(await to.get(s.scope)).body,shot=restored.shots.find(row=>row.id===s.shot.id);
  assert.equal(shot.visualEffects.length,1);assert.equal(shot.visualEffects[0].presetId,'atmosphere.fog');
  const preview=await to.post(s.scope+'/preview',{shotId:s.shot.id,fps:30,visualOnly:true});assert.equal(preview.status,200,JSON.stringify(preview.body));
  assert.ok(preview.body.shots[0].effects.some(effect=>effect.kind==='fog'&&effect.intensity===.3));
});

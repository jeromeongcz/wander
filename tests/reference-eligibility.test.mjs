// V2.1 Phase 5: one eligibility policy, an informative style-change warning and selective invalidation. Pictures are uploaded.
import assert from 'node:assert/strict';
import {test} from 'node:test';
import {app,job,until,uploadReference} from './helpers/app-fixtures.mjs';
import {sequenceControlFixture} from './helpers/sequence-control-fixture.mjs';
import {needsGeneration} from '../app/shared/reference-eligibility.ts';
import {styleImpactMessage} from '../app/shared/style-compatibility.ts';
import {encodePng} from '../app/server/images/codec.mjs';

const settled=(f,id)=>until(async()=>['completed','failed'].includes((await job(f,id))?.state),'job did not finish',30000);

test('only missing and failed references count as needing a picture',()=>{
  assert.deepEqual(['missing','failed','review','approved','outdated'].filter(needsGeneration),['missing','failed']);
});

test('a reference moves from missing to draft to approved to outdated, and only missing ones are listed as missing',async t=>{
  const f=await app(t),setup=await sequenceControlFixture(f,{prepare:false,reference:true,renderingStyle:'Graphic Novel Stickman'});
  const [row]=(await f.get(setup.scope)).body.references,base='/projects/'+setup.id;
  const status=async()=>(await f.get(setup.scope)).body.references.find(r=>r.id===row.id).referenceStatus;
  assert.equal(await status(),'missing');
  const result=await uploadReference(f,row.id);
  assert.equal(await status(),'review');
  assert.equal((await f.post('/asset-list/'+row.id+'/approve',{resultId:result.id})).status,200);
  assert.equal(await status(),'approved');
  // An uploaded picture records no style, so a style change does not call it outdated. Changing who it shows does.
  assert.equal((await f.post('/asset-list/'+row.id+'/update',{description:row.description+' with a long silver braid'})).status,200);
  assert.equal(await status(),'outdated');
});

// Imports, prepares and approves a picture for every frame, then every shot and the final composition.
async function approvedProject(t){
  // Not pre-prepared: that variant gives each shot its own background, so the shots do not share artwork.
  const f=await app(t),setup=await sequenceControlFixture(f,{prepare:false,renderingStyle:'Graphic Novel Stickman'});
  for(const [i,asset] of (await f.get(setup.scope)).body.assets.entries()){
    const imported=await fetch(f.url()+'/api'+setup.scope+'/import/'+asset.fingerprint,{method:'POST',headers:{'Content-Type':'image/png','X-Wanderer':'1','X-File-Name':'plate.png'},
      body:encodePng({width:32,height:32,rgba:Buffer.alloc(32*32*4,60+i*50)})});
    assert.equal(imported.status,201,await imported.clone().text());
  }
  const prepared=await f.post(setup.scope+'/prepare',{});assert.equal(prepared.status,202);await settled(f,prepared.body.id);
  assert.equal((await f.post(setup.scope+'/approve-frames',{})).status,200);
  const preview=await f.post(setup.scope+'/preview',{all:true,fps:30});
  assert.equal((await f.post(setup.scope+'/approve-shots',{expectedVersions:preview.body.reviewVersions,fps:30})).status,200);
  assert.equal((await f.post('/projects/'+setup.id+'/compose/approve',{version:0,fps:30})).status,200);
  return {f,setup,sheet:async()=>(await f.get(setup.scope)).body};
}

test('the style-change warning names the affected pictures and approvals, and export needs current artwork',async t=>{
  const {f,setup}=await approvedProject(t);
  const impact=(await f.get('/projects/'+setup.id+'/style-impact?style=Monochrome Stickman')).body;
  assert.ok(impact.details.openingFrames+impact.details.keyframes>0);
  assert.equal(impact.details.shotApprovals,2);assert.equal(impact.details.finalComposition,true);
  assert.match(styleImpactMessage(impact),/Approved in shots: .*To review again: 2 shot approvals and the final composition\./);
  const base='/projects/'+setup.id,plan=async()=>(await f.state()).creative[setup.id];
  assert.equal((await f.post(base+'/creative/unlock',{version:(await plan()).version})).status,200);
  const current=await plan();
  assert.equal((await f.post(base+'/creative/config',{version:current.version,config:{...current.config,renderingStyle:'Monochrome Stickman'}})).status,200);
  assert.equal((await f.post(base+'/creative/approve',{version:(await plan()).version,continue:true})).status,200);
  const sceneId=(await f.state()).scenes.find(s=>s.project_id===setup.id).id;
  const refused=await f.post(base+'/export',{sceneId,resolution:'720p',fps:30,quality:'draft',captions:'off',transition:'Cut'});
  assert.ok(refused.status>=400,'artwork in the old style was exported: '+JSON.stringify(refused.body));
});

test('approving a replacement picture in one shot leaves the other shot approved',async t=>{
  const {f,setup,sheet}=await approvedProject(t);
  const before=await sheet();
  const only=before.assets.find(a=>a.uses.every(u=>u.shotId===setup.shot.id));
  assert.ok(only,'the fixture needs artwork used by one shot only');
  const uploaded=await fetch(f.url()+'/api'+setup.scope+'/import/'+only.fingerprint,{method:'POST',
    headers:{'Content-Type':'image/png','X-Wanderer':'1','X-File-Name':'replacement.png'},body:encodePng({width:32,height:32,rgba:Buffer.alloc(32*32*4,128)})});
  assert.equal(uploaded.status,201,await uploaded.clone().text());
  const candidateId=(await uploaded.json()).id;
  assert.equal((await sheet()).assets.find(a=>a.fingerprint===only.fingerprint).binding.original_id,only.binding.original_id,'a new picture replaces nothing by itself');
  const prepared=await f.post(setup.scope+'/prepare',{fingerprint:only.fingerprint,candidateId});assert.equal(prepared.status,202);await settled(f,prepared.body.id);
  assert.equal((await f.post(setup.scope+'/approve-frames',{fingerprint:only.fingerprint,candidateId})).status,200);
  const approvals=Object.fromEntries((await sheet()).approvals.shots.map(s=>[s.id,s.approved]));
  assert.deepEqual([approvals[setup.shot.id],approvals[setup.other.id]],[false,true]);
});

test('saving a brief that leaves out the production format keeps Sequences, so Scene Production stays open',async t=>{
  const f=await app(t),setup=await sequenceControlFixture(f,{prepare:false,reference:true,renderingStyle:'Graphic Novel Stickman'});
  const base='/projects/'+setup.id,plan=async()=>(await f.state()).creative[setup.id];
  assert.equal((await f.post(base+'/creative/unlock',{version:(await plan()).version})).status,200);
  const current=await plan(),{['Production plan format']:_,...rest}=current.config.details.fields;
  assert.equal(current.config.details.fields['Production plan format'],'Sequences');
  assert.equal((await f.post(base+'/creative/config',{version:current.version,config:{...current.config,details:{...current.config.details,fields:rest}}})).status,200);
  assert.equal((await plan()).config.details.fields['Production plan format'],'Sequences');
});

import assert from 'node:assert/strict';
import test from 'node:test';
import {execFileSync} from 'node:child_process';
import {mkdtemp,readFile,readdir,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {app,png} from './helpers/app-fixtures.mjs';
import {configDefault} from '../app/shared/creative.ts';
import {generationDefaults} from '../app/shared/image-generation-v2.ts';

// Phase 2: uploaded reference images enter the existing reference workflow; the copied prompt is deterministic.
// The app runs with no ComfyUI (the helper points image generation at a closed port), so everything here is offline.

const shot=(title,environment,characters)=>({title,seconds:15,beat:'b',narration:'n',dialogue:[],characters,environment,shot:'s',art:'Cinematic anime, cold blue dusk',
  motion:'m',transition:'Cut',audio:'x',sourceIds:[]});
const plan={title:'Ember',logline:'L',storyArc:'A',
  characters:[{name:'Kael',description:'a slender young adventurer with messy black hair and a crimson scarf'},{name:'Voice',description:'a glowing spirit'}],
  environments:[{name:'Temple',description:'a moonlit black stone temple in mist'},{name:'Forest',description:'an old balete forest'}],
  scenes:[shot('Arrival','Temple',['Kael','Voice']),shot('Escape','Forest',['Kael'])]};
async function project(f,{withPlan=true}={}){
  const {body:{id}}=await f.post('/projects',{title:'Ember',kind:'Folklore',format:'16:9'});
  if(withPlan){
    await f.post(`/projects/${id}/creative/config`,{version:0,config:{...configDefault,renderingStyle:'Minimal Line Stickman',generation:{...generationDefaults,maxRetries:0}}});
    const d=await f.post(`/projects/${id}/creative/draft`,{version:1,draft:plan});
    assert.equal((await f.post(`/projects/${id}/creative/approve`,{version:d.body.version})).status,200);
    await f.post(`/projects/${id}/asset-list/sync`);
  }
  return id;
}
const assets=async(f,projectId)=>(await f.state()).imagegen.requirements.filter(r=>r.project_id===projectId);
const byName=(list,name)=>list.find(r=>r.name===name);
async function upload(f,assetId,bytes,{type='image/png',name='reference.png'}={}){
  return fetch(f.url()+'/api/asset-list/'+assetId+'/upload',{method:'POST',headers:{'x-wanderer':'1','content-type':type,'x-file-name':encodeURIComponent(name)},body:bytes});
}
const candidates=async(f,projectId,assetId)=>(await f.state()).imagegen.results.filter(r=>r.project_id===projectId&&r.requirement_id===assetId);

test('an uploaded reference becomes a candidate, can be approved, and shows in history',async t=>{
  const f=await app(t);const id=await project(f);
  const kael=byName(await assets(f,id),'Kael');
  const up=await upload(f,kael.id,png(64,64,{salt:1}),{name:'kael-ref.png'});
  assert.equal(up.status,201,await up.clone().text());
  const saved=await up.json();
  assert.equal(saved.warnings.length>=0,true);
  const before=byName(await assets(f,id),'Kael');
  assert.equal(before.referenceStatus,'review','the upload waits for a person to approve it');
  assert.equal(before.chosen_asset_id,null,'nothing is approved automatically');
  assert.deepEqual((await f.get('/asset-list/'+kael.id+'/external-prompt')).body.attachments,[],'unapproved uploads are not recommended as prompt attachments');
  const [candidate]=await candidates(f,id,kael.id);
  assert.equal(candidate.id,saved.resultId);
  assert.equal(candidate.meta.source,'upload');
  assert.equal(candidate.meta.model,'local-upload');
  assert.equal(candidate.meta.renderingStyle,null,'the style actually used is not claimed');
  assert.equal(candidate.meta.intendedStyle,'Minimal Line Stickman');
  assert.equal(candidate.meta.seed,null);
  assert.equal(candidate.meta.checkpoint,null);
  assert.equal(candidate.meta.externalPrompt,null);
  const approved=await f.post('/asset-list/'+kael.id+'/approve',{resultId:candidate.id});
  assert.equal(approved.status,200,JSON.stringify(approved.body).slice(0,200));
  const after=byName(await assets(f,id),'Kael');
  assert.equal(after.referenceStatus,'approved');
  assert.equal(after.chosen_asset_id,candidate.id);
  assert.equal(after.versions.length,1);
  assert.equal(after.versions[0].asset_id,candidate.id);
  const externalAfterApproval=(await f.get('/asset-list/'+kael.id+'/external-prompt')).body;
  assert.deepEqual(externalAfterApproval.attachments.map(({assetId,versionId,approvalStatus,available,filename})=>({assetId,versionId,approvalStatus,available,filename})),[
    {assetId:candidate.id,versionId:'1',approvalStatus:'approved',available:true,filename:'Kael.png'},
  ],'the attachment manifest identifies the exact approved version and actual image type');
  assert.ok((await f.file('/assets/'+candidate.id)).length>0,'the manifest asset can be fetched locally');
});

test('a later upload is approved as a new version, and an earlier version can be restored',async t=>{
  const f=await app(t);const id=await project(f);
  const kael=byName(await assets(f,id),'Kael');
  const first=(await (await upload(f,kael.id,png(64,64,{salt:2}))).json()).resultId;
  await f.post('/asset-list/'+kael.id+'/approve',{resultId:first});
  const second=(await (await upload(f,kael.id,png(64,64,{salt:3}))).json()).resultId;
  assert.equal((await f.post('/asset-list/'+kael.id+'/approve',{resultId:second})).status,200);
  let row=byName(await assets(f,id),'Kael');
  assert.equal(row.chosen_asset_id,second);
  assert.equal(row.versions.length,2,'the earlier approved version stays in history');
  assert.equal((await f.post('/asset-list/'+kael.id+'/approve',{resultId:first})).status,200);
  row=byName(await assets(f,id),'Kael');
  assert.equal(row.chosen_asset_id,first,'the earlier version is restored');
});

test('JPEG and WebP references are accepted; video and other types are refused with the reason',async t=>{
  const dir=await mkdtemp(join(tmpdir(),'wanderer-ref-types-'));
  t.after(()=>rm(dir,{recursive:true,force:true}));
  const jpeg=join(dir,'a.jpg');
  execFileSync('ffmpeg',['-v','error','-y','-f','lavfi','-i','color=c=orange:s=64x64','-frames:v','1',jpeg]);
  const f=await app(t);const id=await project(f);
  const kael=byName(await assets(f,id),'Kael');
  const ok=await upload(f,kael.id,await readFile(jpeg),{type:'image/jpeg',name:'kael.jpg'});
  assert.equal(ok.status,201,await ok.clone().text());
  const webp=new URL('./fixtures/media/navy-64x48.webp',import.meta.url);
  const okWebp=await upload(f,kael.id,await readFile(webp),{type:'image/webp',name:'kael.webp'});
  assert.equal(okWebp.status,201,await okWebp.clone().text());
  const video=await upload(f,kael.id,Buffer.from('0000ftypisom00000000'),{type:'video/mp4',name:'kael.mp4'});
  assert.equal(video.status,415);
  assert.match((await video.json()).error,/PNG, JPEG or WebP/);
  const mismatch=await upload(f,kael.id,png(64,64,{salt:4}),{type:'image/jpeg',name:'liar.jpg'});
  assert.equal(mismatch.status,415);
  assert.match((await mismatch.json()).error,/does not match/);
});

test('an image above the 16 MB conditioning limit is refused before it is read',async t=>{
  const f=await app(t);const id=await project(f);
  const kael=byName(await assets(f,id),'Kael');
  const big=Buffer.alloc(17*1024*1024,1);
  const res=await upload(f,kael.id,big,{name:'huge.png'});
  assert.equal(res.status,413);
  assert.match((await res.json()).error,/16 MB/);
  assert.equal((await candidates(f,id,kael.id)).length,0);
});

test('a change to the character after upload makes the picture outdated until it is confirmed',async t=>{
  const f=await app(t);const id=await project(f);
  const kael=byName(await assets(f,id),'Kael');
  const resultId=(await (await upload(f,kael.id,png(64,64,{salt:5}))).json()).resultId;
  assert.equal((await f.post('/asset-list/'+kael.id+'/update',{description:'a tall veteran with a grey beard'})).status,200);
  const refused=await f.post('/asset-list/'+kael.id+'/approve',{resultId});
  assert.equal(refused.status,409);
  assert.match(refused.body.error,/older appearance/);
  const confirmed=await f.post('/asset-list/'+kael.id+'/approve',{resultId,confirmCurrentIdentity:true});
  assert.equal(confirmed.status,200,JSON.stringify(confirmed.body).slice(0,200));
});

test('an upload needs a scene, and a project without a plan still takes references',async t=>{
  const f=await app(t);const id=await project(f,{withPlan:false});
  await f.post('/projects/'+id+'/asset-list',{kind:'object',name:'Paper Lantern',description:'A paper lantern.'});
  const lantern=byName(await assets(f,id),'Paper Lantern');
  const refused=await upload(f,lantern.id,png(64,64,{salt:6}));
  assert.equal(refused.status,409);
  assert.match((await refused.json()).error,/Add a scene first/);
  await f.post('/projects/'+id+'/scenes',{title:'Lantern scene'});
  const ok=await upload(f,lantern.id,png(64,64,{salt:7}),{name:'lantern.png'});
  assert.equal(ok.status,201,await ok.clone().text());
});

test('the copied prompt is deterministic, has no word limit, and needs no ComfyUI',async t=>{
  const f=await app(t);const id=await project(f);
  const kael=byName(await assets(f,id),'Kael');
  const before=(await f.state()).imagegen.requirements.filter(r=>r.project_id===id);
  const a=await f.get('/asset-list/'+kael.id+'/external-prompt');
  const b=await f.get('/asset-list/'+kael.id+'/external-prompt');
  const after=(await f.state()).imagegen.requirements.filter(r=>r.project_id===id);
  assert.equal(a.status,200);
  assert.deepEqual(a.body,b.body,'the same text every time');
  assert.equal(a.body.profile,'external');
  assert.equal(a.body.assetType,'character-reference');
  assert.equal(a.body.generatorProfile,'universal');
  assert.equal(a.body.aspectRatio,'16:9');
  assert.equal(a.body.compiler.wordBudget,null);
  assert.deepEqual(a.body.omitted,[]);
  assert.match(a.body.positive,/Kael|slender young adventurer/);
  assert.match(a.body.positive,/Artistic direction/);
  assert.match(a.body.positive,/Character identity/);
  assert.equal(a.body.negative,'','the Universal natural-language profile keeps exclusions inline');
  assert.equal((a.body.positive.match(/\bAvoid\b/g)??[]).length,1,'the compiled prompt contains one Avoid section');
  const stable=await f.get('/asset-list/'+kael.id+'/external-prompt?profile=stable-diffusion');
  assert.equal((stable.body.positive.match(/\bAvoid\b/g)??[]).length,0,'Stable Diffusion gets a separate negative block');
  assert.ok(stable.body.negative.length>0);
  assert.equal(/\b\w+_\w+\b/.test(a.body.positive),false,'no internal identifiers are copied');
  assert.deepEqual(after,before,'copying did not modify approvals or project assets');
  const nothing=await f.get('/asset-list/00000000-0000-4000-8000-000000000000/external-prompt');
  assert.equal(nothing.status,404);
});

test('reference prompt profiles use formatting only and reject video profiles',async t=>{
  const f=await app(t);const id=await project(f);const kael=byName(await assets(f,id),'Kael');
  const universal=await f.get('/asset-list/'+kael.id+'/external-prompt');
  const gemini=await f.get('/asset-list/'+kael.id+'/external-prompt?profile=gemini');
  assert.equal(gemini.status,200);
  assert.equal(gemini.body.generatorProfile,'gemini');
  assert.match(gemini.body.positive,/Image description/);
  assert.match(gemini.body.positive,/Kael|slender young adventurer/);
  assert.equal(gemini.body.aspectRatio,universal.body.aspectRatio);
  assert.equal((await f.get('/asset-list/'+kael.id+'/external-prompt?profile=sora')).status,400);
});

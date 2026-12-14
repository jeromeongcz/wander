import assert from 'node:assert/strict';
import { test } from 'node:test';
import {configDefault} from '../app/shared/creative.ts';
import {generationDefaults} from '../app/shared/image-generation-v2.ts';
import {app,uploadReference} from './helpers/app-fixtures.mjs';

const shot=(title,environment,characters)=>({title,seconds:15,beat:'b',narration:'n',dialogue:[],characters,environment,shot:'s',art:'Cinematic anime, cold blue dusk',
  motion:'m',transition:'Cut',audio:'x',sourceIds:[]});
const plan={title:'Ember',logline:'L',storyArc:'A',
  characters:[{name:'Kael',description:'a slender young adventurer with messy black hair and a crimson scarf'},{name:'Voice',description:'a glowing spirit'}],
  environments:[{name:'Temple',description:'a moonlit black stone temple in mist'},{name:'Forest',description:'an old balete forest'}],
  scenes:[shot('Arrival','Temple',['Kael','Voice']),shot('Escape','Forest',['Kael'])]};

async function project(f){
  const {body:{id}}=await f.post('/projects',{title:'Ember',kind:'Folklore',format:'16:9'});
  await f.post(`/projects/${id}/creative/config`,{version:0,config:{...configDefault,renderingStyle:'Illustrated',generation:{...generationDefaults,maxRetries:0}}});
  const d=await f.post(`/projects/${id}/creative/draft`,{version:1,draft:plan});
  assert.equal((await f.post(`/projects/${id}/creative/approve`,{version:d.body.version})).status,200);
  const scenes=(await f.state()).scenes.filter(s=>s.project_id===id);
  return {id,scenes};
}
const reqs=async(f,id)=>(await f.state()).imagegen.requirements.filter(r=>r.project_id===id);
const byKey=(list,key)=>list.find(r=>r.key===key);

test('the asset list is derived from the plan: one background per environment, one shared character per cast member',async t=>{
  const f=await app(t);const {id,scenes}=await project(f);
  const synced=await f.post(`/projects/${id}/asset-list/sync`);
  assert.deepEqual(synced.body,{added:4,updated:0,removed:0});
  const list=await reqs(f,id);
  assert.deepEqual(list.map(r=>r.key).sort(),['background:forest','background:temple','character:kael','character:voice']);
  assert.deepEqual(byKey(list,'character:kael').scenes.sort(),scenes.map(s=>s.id).sort(),'Kael is one asset shared by both scenes');
  assert.deepEqual(byKey(list,'background:temple').scenes,[scenes[0].id]);
  assert.match(byKey(list,'character:kael').description,/crimson scarf/);
  assert.ok(list.every(r=>r.required&&r.source==='plan'));
  assert.deepEqual((await f.post(`/projects/${id}/asset-list/sync`)).body,{added:0,updated:0,removed:0},'syncing again changes nothing');
});

test('manual edits survive a sync; assets can be added, made optional, renamed and removed',async t=>{
  const f=await app(t);const {id}=await project(f);await f.post(`/projects/${id}/asset-list/sync`);
  const kael=byKey(await reqs(f,id),'character:kael');
  assert.equal((await f.post(`/asset-list/${kael.id}/update`,{description:'a tall veteran with a grey beard',model:'sdxl',required:false,prompt:'my own prompt'})).status,200);
  await f.post(`/projects/${id}/asset-list/sync`);
  const after=byKey(await reqs(f,id),'character:kael');
  assert.equal(after.description,'a tall veteran with a grey beard','a hand-edited description is kept');
  assert.equal(after.model,'sdxl');assert.equal(after.required,false);assert.equal(after.prompt,'my own prompt');
  const prop=await f.post(`/projects/${id}/asset-list`,{kind:'object',name:'Ancient altar',description:'a cracked stone altar'});
  assert.equal(prop.status,201);assert.equal(prop.body.source,'manual');
  assert.equal((await f.post(`/projects/${id}/asset-list`,{kind:'object',name:'ancient altar'})).status,409,'names are unique per kind');
  assert.equal((await f.post(`/projects/${id}/asset-list`,{kind:'weapon',name:'x'})).status,400);
  assert.equal((await f.post(`/asset-list/${kael.id}/update`,{model:'flux'})).status,400);
  assert.equal((await f.post(`/asset-list/${prop.body.id}/delete`)).status,200);
  assert.equal((await reqs(f,id)).length,4);
  const noPlan=await f.post('/projects',{title:'Empty',kind:'Folklore',format:'16:9'});
  assert.equal((await f.post(`/projects/${noPlan.body.id}/asset-list/sync`)).status,409);
});

test('approving an image saves it to the library, chooses it, and links a character to every scene that uses it',async t=>{
  const f=await app(t);const {id,scenes}=await project(f);await f.post(`/projects/${id}/asset-list/sync`);
  const kael=byKey(await reqs(f,id),'character:kael');
  await uploadReference(f,kael.id);await uploadReference(f,kael.id);
  const results=(await f.state()).imagegen.results.filter(r=>r.requirement_id===kael.id);
  assert.equal(results.length,2,'two candidates to compare');
  const ok=await f.post(`/asset-list/${kael.id}/approve`,{resultId:results[0].id});
  assert.equal(ok.status,200);assert.equal(ok.body.linkedScenes,2);
  let s=await f.state();
  const entry=s.library.find(l=>l.id===ok.body.libraryId);
  assert.equal(entry.role,'Character');assert.ok(entry.approved);assert.match(entry.license,/./);
  assert.deepEqual(s.artLayers.filter(l=>l.item_id===entry.id).map(l=>l.scene_id).sort(),scenes.map(x=>x.id).sort(),'linked as a layer in both scenes');
  assert.equal(s.imagegen.requirements.find(r=>r.id===kael.id).chosen_asset_id,results[0].id);
  assert.equal(s.scenes.find(x=>x.id===scenes[0].id).asset_id,null,'the scene picture is untouched');
  // Choosing the other candidate moves the links; the first library item stays as history.
  const second=await f.post(`/asset-list/${kael.id}/approve`,{resultId:results[1].id});
  s=await f.state();
  assert.deepEqual(s.artLayers.filter(l=>l.item_id===entry.id),[],'the old image is no longer linked');
  assert.equal(s.artLayers.filter(l=>l.item_id===second.body.libraryId).length,2);
  assert.ok(s.library.some(l=>l.id===entry.id),'earlier version kept');
  assert.equal((await f.post(`/asset-list/${kael.id}/delete`)).status,409,'an asset with an approved image cannot be removed');
  assert.equal((await f.post(`/asset-list/${kael.id}/approve`,{resultId:'not-mine'})).status,404);
});

test('a background is approved into the library but never forced onto a scene',async t=>{
  const f=await app(t);const {id,scenes}=await project(f);await f.post(`/projects/${id}/asset-list/sync`);
  const temple=byKey(await reqs(f,id),'background:temple');
  await uploadReference(f,temple.id);
  const [result]=(await f.state()).imagegen.results;
  const ok=await f.post(`/asset-list/${temple.id}/approve`,{resultId:result.id,title:'Moonlit temple'});
  assert.equal(ok.body.linkedScenes,0);
  const s=await f.state();
  assert.equal(s.library.find(l=>l.id===ok.body.libraryId).role,'Background');
  assert.equal(s.scenes.find(x=>x.id===scenes[0].id).asset_id,null);
  assert.equal((await f.post(`/imagegen/results/${result.id}/use`)).status,200,'the user can still choose it as the scene picture');
  assert.equal((await f.state()).scenes.find(x=>x.id===scenes[0].id).asset_id,result.id);
});

test('an image used as the scene picture can be taken out again, restoring the previous picture',async t=>{
  const f=await app(t);const {id,scenes}=await project(f);await f.post(`/projects/${id}/asset-list/sync`);
  const temple=byKey(await reqs(f,id),'background:temple');await uploadReference(f,temple.id);await uploadReference(f,temple.id);
  const [one,two]=(await f.state()).imagegen.results.filter(r=>r.project_id===id);
  const picture=async()=>(await f.state()).scenes.find(s=>s.id===scenes[0].id).asset_id;
  assert.equal(await picture(),null);
  await f.post(`/imagegen/results/${one.id}/use`);await f.post(`/imagegen/results/${two.id}/use`);
  assert.equal(await picture(),two.id);
  assert.equal((await f.post(`/imagegen/results/${two.id}/unuse`)).status,200);
  assert.equal(await picture(),one.id,'the previous picture is back');
  assert.equal((await f.post(`/imagegen/results/${one.id}/unuse`)).status,200);
  assert.equal(await picture(),null,'and then no picture');
  assert.ok((await f.state()).imagegen.results.some(r=>r.id===two.id),'images are kept');
  assert.equal((await f.post(`/imagegen/results/${two.id}/unuse`)).status,404,'only the current picture can be removed');
});

test('taking a picture out of use never restores a previous picture that was discarded',async t=>{
  const f=await app(t);const {id,scenes}=await project(f);await f.post(`/projects/${id}/asset-list/sync`);
  const temple=byKey(await reqs(f,id),'background:temple');await uploadReference(f,temple.id);await uploadReference(f,temple.id);
  const [one,two]=(await f.state()).imagegen.results.filter(r=>r.project_id===id);
  const picture=async()=>(await f.state()).scenes.find(s=>s.id===scenes[0].id).asset_id;
  await f.post(`/imagegen/results/${one.id}/use`);await f.post(`/imagegen/results/${two.id}/use`);
  assert.equal((await f.post(`/imagegen/results/${one.id}/discard`)).status,200,'the replaced picture can be discarded');
  assert.equal((await f.post(`/imagegen/results/${two.id}/unuse`)).status,200);
  assert.equal(await picture(),null,'no picture is restored, because the previous one is discarded');
  assert.deepEqual((await f.state()).imagegen.results.map(r=>r.id),[two.id],'the discarded picture stays out of the list');
});

test('a discarded picture can be restored to the candidates, but never becomes the scene picture by itself',async t=>{
  const f=await app(t);const {id,scenes}=await project(f);await f.post(`/projects/${id}/asset-list/sync`);
  const temple=byKey(await reqs(f,id),'background:temple');await uploadReference(f,temple.id);await uploadReference(f,temple.id);
  const [one,two]=(await f.state()).imagegen.results.filter(r=>r.project_id===id);
  const picture=async()=>(await f.state()).scenes.find(s=>s.id===scenes[0].id).asset_id;
  assert.equal((await f.post(`/imagegen/results/${one.id}/discard`)).status,200);
  assert.deepEqual((await f.state()).imagegen.results.map(r=>r.id),[two.id],'the discarded picture leaves the list');
  assert.equal((await f.post(`/imagegen/results/${one.id}/restore`)).status,200,'the discard can be undone');
  assert.deepEqual((await f.state()).imagegen.results.map(r=>r.id).sort(),[one.id,two.id].sort(),'the restored picture is a candidate again');
  assert.equal(await picture(),null,'restoring does not use the picture as the scene picture');
  assert.equal((await f.post(`/imagegen/results/${one.id}/restore`)).status,404,'restoring a picture that is not discarded is refused');
});

test('an approved object is a library Object, linked to its scenes, and usable as a Motion Editor track',async t=>{
  const f=await app(t);const {id,scenes}=await project(f);
  const prop=await f.post(`/projects/${id}/asset-list`,{kind:'object',name:'Ancient altar',description:'a cracked stone altar',scenes:[scenes[0].id]});
  await uploadReference(f,prop.body.id);
  const result=(await f.state()).imagegen.results.find(r=>r.requirement_id===prop.body.id);
  const ok=await f.post(`/asset-list/${prop.body.id}/approve`,{resultId:result.id});
  assert.equal(ok.status,200);
  const s=await f.state();
  const entry=s.library.find(l=>l.id===ok.body.libraryId);
  assert.equal(entry.role,'Object');
  assert.ok(s.artLayers.some(l=>l.item_id===entry.id&&l.scene_id===scenes[0].id),'linked to the scene that uses it');
  const spec={seconds:4,camera:'Locked',tracks:[{id:'t1',source:entry.id,x:.5,y:.6,size:.2,action:'Still',intensity:1,speed:1,intro:'Fade',outro:'Fade'}]};
  assert.equal((await f.post(`/scenes/${scenes[0].id}/motion/save`,{version:0,spec})).status,200,'an object can be a motion track');
  // an approved object that is not linked yet can be added from the Motion Editor's picker
  const other=await f.post(`/scenes/${scenes[1].id}/artwork/attach`,{id:entry.id});
  assert.equal(other.status,202,'reusing an approved library object in another scene works');
});

test('an existing picture can be moved to another asset from the project’s pictures',async t=>{
  const f=await app(t);const {id,scenes}=await project(f);await f.post(`/projects/${id}/asset-list/sync`);
  const list=await reqs(f,id);const temple=byKey(list,'background:temple'),forest=byKey(list,'background:forest');
  await uploadReference(f,forest.id);
  const loose=(await f.state()).imagegen.results.find(r=>r.requirement_id===forest.id);
  assert.equal((await f.post(`/asset-list/${temple.id}/adopt`,{resultId:loose.id})).status,200);
  assert.equal((await f.state()).imagegen.results.find(r=>r.id===loose.id).requirement_id,temple.id);
  assert.equal((await f.post(`/asset-list/${forest.id}/adopt`,{resultId:'nope'})).status,404);
  const approved=await f.post(`/asset-list/${temple.id}/approve`,{resultId:loose.id,confirmCurrentIdentity:true});assert.equal(approved.status,200,JSON.stringify(approved.body));
  assert.equal((await f.post(`/asset-list/${forest.id}/adopt`,{resultId:loose.id})).status,409,'an approved image cannot be taken by another asset');
});

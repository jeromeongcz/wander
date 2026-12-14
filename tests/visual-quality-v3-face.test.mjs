// V3 Phase 3: face references and framing-aware selection. Pictures are uploaded; nothing here says how a face looks.
import assert from 'node:assert/strict';
import {test} from 'node:test';
import {app,uploadReference} from './helpers/app-fixtures.mjs';
import {scenarioProject} from '../benchmarks/visual-quality-v3/project.mjs';
import {wantsFace} from '../app/shared/image-generation-v2.ts';

async function setup(t){
  const f=await app(t),project=await scenarioProject(f);
  const references=async()=>(await f.get(project.scope)).body.references;
  const upload=id=>uploadReference(f,id);
  const approve=async(id,result)=>{const done=await f.post('/asset-list/'+id+'/approve',{resultId:result.id});assert.equal(done.status,200,JSON.stringify(done.body));};
  const mateo=(await references()).find(r=>r.name==='Mateo');
  return {f,project,references,upload,approve,mateo};
}

test('a face reference is made from the approved character and goes outdated when the character changes',async t=>{
  const {f,references,upload,approve,mateo}=await setup(t);
  const early=await f.post('/asset-list/'+mateo.id+'/face',{});
  assert.equal(early.status,409);assert.match(early.body.error,/Approve the character reference first/);
  await approve(mateo.id,await upload(mateo.id));
  const approved=(await references()).find(r=>r.id===mateo.id);

  const made=await f.post('/asset-list/'+mateo.id+'/face',{});
  assert.equal(made.status,200,JSON.stringify(made.body));
  assert.equal(made.body.required,false);assert.equal(made.body.face_of,mateo.id);
  assert.equal((await f.post('/asset-list/'+mateo.id+'/face',{})).status,409,'one face entry per character');

  await approve(made.body.id,await upload(made.body.id));
  const face=(await references()).find(r=>r.id===made.body.id);
  assert.equal(face.referenceStatus,'approved');
  assert.equal((await references()).find(r=>r.id===mateo.id).library_id,approved.library_id,'the character approval is untouched');

  // A newly approved character picture leaves the old face outdated rather than silently in use.
  await approve(mateo.id,await upload(mateo.id));
  assert.equal((await references()).find(r=>r.id===made.body.id).referenceStatus,'outdated');
});

test('framing decides when a face is wanted',()=>{
  for(const framing of ['Close-up portrait','Medium close-up','Headshot'])assert.equal(wantsFace({framing}),true,framing);
  for(const framing of ['Full-body shot','Wide shot','Medium shot','Close-up of her hands','Close-up insert of the key'])assert.equal(wantsFace({framing}),false,framing);
  assert.equal(wantsFace({framing:'Medium shot',faceImportance:'required'}),true);
  assert.equal(wantsFace({framing:'Wide shot',faceImportance:'required'}),false);
  assert.equal(wantsFace({framing:'Close-up',faceImportance:'none'}),false);
});

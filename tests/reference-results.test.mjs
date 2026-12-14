import assert from 'node:assert/strict';
import {test} from 'node:test';
import {join} from 'node:path';
import {DatabaseSync} from 'node:sqlite';
import {app,png,sceneFor,uploadReference} from './helpers/app-fixtures.mjs';
import {sequenceControlFixture} from './helpers/sequence-control-fixture.mjs';

// One project with one uploaded reference candidate, the way a user makes it.
async function withCandidate(f){
  const setup=await sequenceControlFixture(f,{prepare:false,reference:true});
  assert.equal((await f.post('/projects/'+setup.id+'/asset-list/sync',{})).status,200);
  const reference=(await f.state()).imagegen.requirements.find(r=>r.project_id===setup.id);
  return {setup,candidate:await uploadReference(f,reference.id,png(576,1024,{salt:7}))};
}

test('reference candidates stay listed after other work fills the newest-300 list',async t=>{
  const f=await app(t),{setup,candidate}=await withCandidate(f);
  const other=await sceneFor(f);
  const db=new DatabaseSync(join(f.dir,'wanderer.sqlite'));
  const job=db.prepare('SELECT job_id FROM imagegen_results WHERE id=?').get(candidate.id).job_id;
  const asset=db.prepare('INSERT INTO assets (id,scene_id,name,mime,bytes,created) VALUES (?,?,?,?,?,?)');
  const result=db.prepare("INSERT INTO imagegen_results (id,job_id,scene_id,project_id,state,meta,created,requirement_id) VALUES (?,?,?,?,'candidate','{}',?,NULL)");
  for(let i=0;i<300;i++){asset.run('other-'+i,other.scene,'x','image/png',100,Date.now());result.run('other-'+i,job,other.scene,other.project,Date.now()+1000+i);}
  db.close();
  assert.ok(!(await f.state()).imagegen.results.some(x=>x.id===candidate.id),'it has left the shared list');
  assert.deepEqual((await f.get(setup.scope)).body.referenceCandidates.map(x=>x.id),[candidate.id]);
});

test('app state omits bulky provenance that sequence details still provide',async t=>{
  const f=await app(t),{setup,candidate}=await withCandidate(f);
  // A picture generated before the removal keeps its full record; this stamps an upload the same way.
  const bulky={dispatchedWorkflow:{a:1},compiler:{b:2},visualContext:{c:3},referenceSelection:{d:4},generationRecipe:{e:5}};
  const db=new DatabaseSync(join(f.dir,'wanderer.sqlite'));
  const meta=JSON.parse(db.prepare('SELECT meta FROM imagegen_results WHERE id=?').get(candidate.id).meta);
  db.prepare('UPDATE imagegen_results SET meta=? WHERE id=?').run(JSON.stringify({...meta,...bulky}),candidate.id);
  db.close();
  const listed=(await f.state()).imagegen.results.find(x=>x.id===candidate.id);
  for(const key of Object.keys(bulky))assert.equal(listed.meta[key],undefined,key+' is left out of the state');
  assert.equal(listed.meta.sha256,meta.sha256,'the rest of the record stays');
  const [detailed]=(await f.get(setup.scope)).body.referenceCandidates;
  for(const [key,value] of Object.entries(bulky))assert.deepEqual(detailed.meta[key],value);
});

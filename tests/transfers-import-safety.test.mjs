import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,mkdir,writeFile,readFile,rm} from 'node:fs/promises';
import {rmSync,copyFileSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {Readable} from 'node:stream';
import {DatabaseSync} from 'node:sqlite';
import {createStore} from '../app/server/store.mjs';
import {createContentTransfers} from '../app/server/transfers/content.mjs';
import {readPackage} from '../app/server/transfers/archive.mjs';
import {transferAppHarness} from './helpers/transfers-app.mjs';

async function fixture(t,options={}){const dir=await mkdtemp(join(tmpdir(),'wh-transfer-safety-'));await mkdir(join(dir,'media'));const store=createStore(join(dir,'wanderer.sqlite')),service=createContentTransfers({store,dir,...options});t.after(async()=>{await service.close();store.close();await rm(dir,{recursive:true,force:true});});return {dir,store,service};}
async function done(f,id){for(let i=0;i<2000;i++){const j=f.store.get('SELECT * FROM jobs WHERE id=?',id);if(j.state!=='running')return {job:j,result:f.service.result(id).result};await new Promise(r=>setTimeout(r,2));}throw Error('timeout');}
async function upload(f,bytes){const req=Readable.from([bytes]);req.headers={};return f.service.upload(req);}
function seed(f,title){f.store.run('INSERT INTO projects(id,title,format,kind,updated) VALUES (?,?,?,?,?)','project-a',title,'16:9','Folklore',1);f.store.run('INSERT INTO assets(id,project_id,name,mime,bytes,created,owner) VALUES (?,?,?,?,?,?,?)','asset-a','project-a','Reference','image/png',8,1,'linked');}
async function backup(f,selection={kind:'workspace',selection:'all'}){const ex=f.service.export({...selection,browser:{}}),r=await done(f,ex.jobId);assert.equal(r.job.state,'completed',r.job.detail);return {id:ex.jobId,bytes:await readFile(f.service.file(ex.jobId))};}

for(const when of ['during file replacement','before the database commit'])test(`a rollback that fails ${when} locks the workspace until recovery finishes`,async t=>{
 let target,safety=null,held=null;
 const fault=point=>{if(!safety||point!==(when==='during file replacement'?'file-promoted':'before-commit'))return;
  // The disk fills up: the replacement fails, and so does copying the original back.
  const id=target.store.get("SELECT id FROM jobs WHERE state='running'").id;held=join(target.dir,'transfers','safety-'+id,'media','asset-a');
  copyFileSync(held,join(target.dir,'held'));rmSync(held);throw Object.assign(Error('no space left on device'),{code:'ENOSPC'});};
 const source=await fixture(t);target=await fixture(t,{fault});
 seed(source,'Incoming');await writeFile(join(source.dir,'media','asset-a'),'incoming');
 seed(target,'Original');await writeFile(join(target.dir,'media','asset-a'),'original');
 const up=await upload(target,(await backup(source)).bytes);safety=true;
 assert.equal(target.service.recoveryRequired(),false);
 const imp=target.service.import({kind:'workspace',selection:'all',uploadId:up.jobId,confirmReplace:true}),r=await done(target,imp.jobId);
 assert.equal(r.job.state,'failed');
 assert.match(r.job.detail,/Recovery is incomplete/);
 assert.doesNotMatch(r.job.detail,/Original content was kept/);
 assert.equal(target.service.recoveryRequired(),true);
 assert.throws(()=>target.service.export({kind:'workspace',selection:'all',browser:{}}),/Recovery is incomplete/);
 assert.throws(()=>target.service.import({kind:'workspace',selection:'all',uploadId:up.jobId,confirmReplace:true}),/Recovery is incomplete/);
 // Still no room on the next start: it stays locked and the journal is kept.
 const still=createContentTransfers({store:target.store,dir:target.dir});await still.recover();
 assert.equal(still.recoveryRequired(),true);
 assert.throws(()=>still.export({kind:'workspace',selection:'all',browser:{}}),/Recovery is incomplete/);
 // Space is back: the next start finishes the rollback and unlocks.
 copyFileSync(join(target.dir,'held'),held);
 const fixed=createContentTransfers({store:target.store,dir:target.dir});await fixed.recover();
 assert.equal(fixed.recoveryRequired(),false);
 assert.equal(await readFile(join(target.dir,'media','asset-a'),'utf8'),'original');
 assert.equal(target.store.get('SELECT title FROM projects').title,'Original');
 await fixed.close();await still.close();
});

test('an app that starts with an unfinished rollback serves status only',async t=>{
 const app=await transferAppHarness(t),f=await app(),id='11111111-1111-4111-8111-111111111111';
 assert.equal((await f.post('/projects',{title:'Mine',kind:'Folklore',format:'16:9'})).status,201);
 await mkdir(join(f.dir,'transfers'),{recursive:true});await writeFile(join(f.dir,'media','keep-me'),'changed');
 await writeFile(join(f.dir,'transfers','journal-'+id+'.json'),JSON.stringify({jobId:id,created:[],replaced:['media/keep-me']}));
 await f.restart();
 assert.equal((await f.get('/state')).status,200);
 assert.equal((await f.get('/transfers/history')).status,200);
 const write=await f.post('/projects',{title:'Blocked',kind:'Folklore',format:'16:9'});assert.equal(write.status,409);assert.match(write.body.error,/Recovery is incomplete/);
 assert.equal((await f.get('/assets/22222222-2222-4222-8222-222222222222')).status,409);
 assert.equal((await f.post('/transfers/export',{kind:'workspace',selection:'all',browser:{}})).status,409);
 await mkdir(join(f.dir,'transfers','safety-'+id,'media'),{recursive:true});await writeFile(join(f.dir,'transfers','safety-'+id,'media','keep-me'),'original');
 await f.restart();
 assert.equal((await f.post('/projects',{title:'Allowed',kind:'Folklore',format:'16:9'})).status,201);
 assert.equal(await readFile(join(f.dir,'media','keep-me'),'utf8'),'original');
});

async function packageWithPlan(a,config,draft){
 const made=await a.post('/projects',{title:'Incoming',kind:'Folklore',format:'16:9'});assert.equal(made.status,201);
 const db=new DatabaseSync(join(a.dir,'wanderer.sqlite'));try{db.prepare('INSERT INTO creative_plans(project_id,config,draft,approved,version) VALUES (?,?,?,NULL,1)').run(made.body.id,config,draft);}finally{db.close();}
 const ex=await a.post('/transfers/export',{kind:'workspace',selection:'all',browser:{}});
 const job=await finished(a,ex.body.jobId);assert.equal(job.state,'completed',job.detail);
 return readFile(join(a.dir,'transfers',ex.body.jobId+'.wanderhub'));
}
async function finished(f,id){for(let i=0;i<2000;i++){const j=(await f.get('/transfers/history')).body.find(x=>x.job_id===id);if(j&&j.state!=='running')return j;await new Promise(r=>setTimeout(r,2));}throw Error('timeout');}
const send=(f,bytes)=>fetch(f.url()+'/api/transfers/upload',{method:'POST',headers:{'x-wanderer':'1'},body:bytes});

for(const [name,config,draft] of [['unparseable config','{not json',null],['unparseable draft','{}','[broken'],['config that is not an object','7',null]])test(`a checksum-valid package with ${name} is rejected at inspection`,async t=>{
 const app=await transferAppHarness(t),a=await app(),b=await app();
 // The source cannot serve its own state with such a row, but it can still produce the package.
 const up=await send(b,await packageWithPlan(a,config,draft));
 assert.equal(up.status,422);assert.match((await up.json()).error,/creative_plans/);
 assert.equal((await b.get('/state')).status,200);
});

for(const kind of ['workspace','projects'])test(`content the app cannot read is not committed by a ${kind==='workspace'?'complete restore':'merge'}`,async t=>{
 const app=await transferAppHarness(t),a=await app(),b=await app();
 assert.equal((await b.post('/projects',{title:'Original',kind:'Folklore',format:'16:9'})).status,201);
 // Valid JSON, valid columns, but not a plan the app can open.
 let bytes=await packageWithPlan(a,'{}',JSON.stringify({stagedPlanning:{},scenes:5}));
 const up=await send(b,bytes);assert.equal(up.status,202);const uploaded=await up.json();
 const imp=await b.post('/transfers/import',{kind:'workspace',uploadId:uploaded.jobId,...(kind==='workspace'?{selection:'all',confirmReplace:true}:{selection:'specific',modules:['video-projects']})});
 assert.equal(imp.status,202);
 const job=await finished(b,imp.body.jobId);
 assert.equal(job.state,'failed');assert.match(job.detail,/cannot open/);
 const state=await b.get('/state');assert.equal(state.status,200);
 assert.deepEqual(state.body.projects.map(p=>p.title),['Original']);
});

test('the same activity backup imports twice',async t=>{
 const a=await fixture(t),b=await fixture(t),selection={kind:'workspace',selection:'specific',modules:['activity']};
 const first=await backup(a,selection);
 const unpack=join(a.dir,'unpacked');await mkdir(unpack);await readPackage(a.service.file(first.id),unpack);
 const data=JSON.parse(await readFile(join(unpack,'data','records.json')));
 assert.ok(!(data.tables.jobs?.rows??[]).some(r=>r.id===first.id),'an export must not contain its own job');
 assert.ok(!(data.tables.transfer_packages?.rows??[]).some(r=>r.job_id===first.id));
 for(const attempt of [1,2]){const up=await upload(b,first.bytes);const r=await done(b,b.service.import({...selection,uploadId:up.jobId}).jobId);assert.equal(r.job.state,'completed',`attempt ${attempt}: ${r.job.detail}`);}
});

test('a backup holding a job that was running when it was made imports twice',async t=>{
 const a=await fixture(t),b=await fixture(t),selection={kind:'workspace',selection:'specific',modules:['activity']};
 // Packages made before this fix contain their own running job.
 a.store.run("INSERT INTO jobs(id,scope,name,state,stage,created,updated) VALUES ('33333333-3333-4333-8333-333333333333','global','Older work','completed','Done',1,1)");
 const made=await backup(a,selection);
 const {mergeImport}=await import('../app/server/transfers/import.mjs');
 const unpack=join(a.dir,'unpacked');await mkdir(unpack);const manifest=await readPackage(a.service.file(made.id),unpack);
 const data=JSON.parse(await readFile(join(unpack,'data','records.json')));
 data.tables.jobs.rows.find(r=>r.name==='Older work').state='running';
 for(const jobId of ['44444444-4444-4444-8444-444444444444','55555555-5555-4555-8555-555555555555']){await mkdir(join(b.dir,'transfers'),{recursive:true});await mergeImport({store:b.store,dir:b.dir,stage:unpack,manifest:{...manifest,files:[]},data,jobId});}
 assert.equal(b.store.get("SELECT state FROM jobs WHERE name='Older work'").state,'interrupted');
});

// A backup has to open on another computer, however old the database it came from and however many projects it holds.
import assert from 'node:assert/strict';
import test from 'node:test';
import {readFile} from 'node:fs/promises';
import {join} from 'node:path';
import {DatabaseSync} from 'node:sqlite';
import {transferAppHarness} from './helpers/transfers-app.mjs';
import {contentIdentityTokens} from '../app/server/transfers/records.mjs';

const everything={kind:'workspace',selection:'all'};
function db(f,work){const d=new DatabaseSync(join(f.dir,'wanderer.sqlite'));try{return work(d);}finally{d.close();}}
async function finished(f,id){for(let i=0;i<20_000;i++){const job=(await f.get('/transfers/history')).body.find(x=>x.job_id===id);if(job&&job.state!=='running')return job;await new Promise(r=>setTimeout(r,5));}assert.fail('transfer timeout');}
async function project(f,title){const r=await f.post('/projects',{title,kind:'Folklore',format:'16:9'});assert.equal(r.status,201);return r.body.id;}
async function exported(f,body){
  const r=await f.post('/transfers/export',{browser:{},...body});assert.equal(r.status,202,JSON.stringify(r.body));
  const job=await finished(f,r.body.jobId);assert.equal(job.state,'completed',job.detail);
  return readFile(join(f.dir,'transfers',r.body.jobId+'.wanderhub'));
}
const upload=async(f,bytes)=>{const r=await fetch(f.url()+'/api/transfers/upload',{method:'POST',headers:{'x-wanderer':'1'},body:bytes});return {status:r.status,body:await r.json()};};
async function imported(f,bytes,body){
  const up=await upload(f,bytes);assert.equal(up.status,202,up.body.error);
  const r=await f.post('/transfers/import',{...body,uploadId:up.body.jobId});assert.equal(r.status,202,JSON.stringify(r.body));
  return finished(f,r.body.jobId);
}
const titles=f=>db(f,d=>d.prepare('SELECT title FROM projects ORDER BY title').all().map(r=>r.title));
const retired='CREATE TABLE sequence_subject_masks(project_id TEXT NOT NULL,mask_id TEXT NOT NULL,PRIMARY KEY(project_id,mask_id))';

for(const [what,choose,more]of [['complete backup',()=>everything,{confirmReplace:true}],['project export',id=>({kind:'projects',selection:'specific',ids:[id]}),{}]])
  test(`a ${what} from a database with an empty table of a removed feature opens on a new installation`,async t=>{
    const app=await transferAppHarness(t),a=await app(),b=await app(),id=await project(a,'Village');
    db(a,d=>d.exec(retired));
    const body=choose(id),job=await imported(b,await exported(a,body),{...body,...more});
    assert.equal(job.state,'completed',job.detail);assert.deepEqual(titles(b),['Village']);
  });
test('a table this version does not know is still refused when it holds something',async t=>{
  const app=await transferAppHarness(t),a=await app(),b=await app();
  db(a,d=>{d.exec(retired);d.exec("INSERT INTO sequence_subject_masks VALUES ('p','m')");});
  const up=await upload(b,await exported(a,everything));
  assert.equal(up.status,422);assert.match(up.body.error,/newer version/);
});
test('one project still exports and imports when both workspaces have grown large',async t=>{
  const app=await transferAppHarness(t),a=await app(),b=await app(),id=await project(a,'Village');
  // Past the old limit of 128 MiB and 100,000 rows for everything together.
  for(const f of [a,b])db(f,d=>{d.exec("INSERT INTO jobs(id,name,scope,state,stage,created,updated) VALUES ('none','Old','global','completed','',1,1)");d.exec("WITH RECURSIVE n(i) AS (SELECT 1 UNION ALL SELECT i+1 FROM n WHERE i<100001) INSERT INTO notices SELECT 'n'||i,'none','Old notice','',1,1 FROM n");});
  const body={kind:'projects',selection:'specific',ids:[id]},job=await imported(b,await exported(a,body),body);
  assert.equal(job.state,'completed',job.detail);assert.deepEqual(titles(b),['Village']);
});
test('a complete backup may hold more than 128 MiB of records, and restores',{timeout:120_000},async t=>{
  const app=await transferAppHarness(t),a=await app(),b=await app(),id=await project(a,'Village');
  db(a,d=>{const add=d.prepare('INSERT INTO creative_history VALUES (?,?,?,?,?)'),draft=JSON.stringify({text:'x'.repeat(5*1024**2)});for(let v=1;v<=28;v++)add.run(id,v,draft,null,1);});
  const job=await imported(b,await exported(a,everything),{...everything,confirmReplace:true});
  assert.equal(job.state,'completed',job.detail);
  assert.equal(db(b,d=>d.prepare('SELECT count(*) n FROM creative_history').get().n),28);
});
test('a project whose drawings hold more than a million values is backed up and exported',{timeout:120_000},async t=>{
  const app=await transferAppHarness(t),a=await app(),id=await project(a,'Village');
  const draft=JSON.stringify({title:'Village',stickDesigns:{models:[{id:'home',points:Array.from({length:500_000},(_,i)=>[i%900,7.5])}]}});
  db(a,d=>d.prepare('INSERT INTO creative_history VALUES (?,1,?,NULL,1)').run(id,draft));
  for(const body of [everything,{kind:'projects',selection:'specific',ids:[id]}]){
    const b=await app(),job=await imported(b,await exported(a,body),body===everything?{...body,confirmReplace:true}:body);
    assert.equal(job.state,'completed',job.detail);assert.equal(db(b,d=>d.prepare('SELECT draft FROM creative_history').get().draft),draft);
  }
});
test('no transfer starts while Create with AI is making a video',async t=>{
  const app=await transferAppHarness(t),a=await app(),id=await project(a,'Village');
  db(a,d=>d.prepare('INSERT INTO autopilot_runs(project_id,state,step,detail,requests,budget,log,export_id,created,updated) VALUES (?,?,?,?,?,?,?,?,?,?)').run(id,'running','music','Choosing music',0,1,'[]',null,1,1));
  const r=await a.post('/transfers/export',{browser:{},...everything});
  assert.equal(r.status,409);assert.match(r.body.error,/Wait for/);
});
test('no transfer starts while the AI fixes shots, and what it changed is part of a backup',async t=>{
  const app=await transferAppHarness(t),a=await app(),b=await app(),id=await project(a,'Village'),items=JSON.stringify([{key:'q',state:'fixed',text:'She sits on nothing.'}]);
  db(a,d=>d.prepare('INSERT INTO shot_fixes VALUES (?,?,?,?,?,?,?,?)').run(id,'running','Checking the shots',0,1,items,1,1));
  assert.equal((await a.post('/transfers/export',{browser:{},...everything})).status,409);
  db(a,d=>d.exec("UPDATE shot_fixes SET state='completed'"));
  const job=await imported(b,await exported(a,everything),{...everything,confirmReplace:true});assert.equal(job.state,'completed',job.detail);
  assert.equal(db(b,d=>d.prepare('SELECT items FROM shot_fixes').get().items),items);
});
test('record IDs are found anywhere in a text, and nothing that only looks like one',()=>{
  const a='0a1b2c3d-1111-4222-8333-44445555aaaa',b='FFFFFFFF-1111-4222-8333-444455556666',ids=text=>[...contentIdentityTokens({tables:{t:{pk:['key'],rows:[{key:null,text}]}}})];
  assert.deepEqual(ids(a),[a]);assert.deepEqual(ids(`{"x":"media/${a}.png","y":["${b}"]}`),[a,b]);
  assert.deepEqual(ids(`-1111-4222-8333-444455556666 2c3d-1111-4222-8333-44445555aaaa ${a.slice(0,-1)}`),[]);
});

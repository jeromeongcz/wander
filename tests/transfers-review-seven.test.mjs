import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdir,writeFile,readFile,rm,readdir,unlink,utimes} from 'node:fs/promises';
import {existsSync} from 'node:fs';
import {join} from 'node:path';
import {randomUUID} from 'node:crypto';
import {DatabaseSync} from 'node:sqlite';
import {transferAppHarness} from './helpers/transfers-app.mjs';
import {readPackage,writePackage,sha256} from '../app/server/transfers/archive.mjs';

async function finished(f,id){for(let i=0;i<3000;i++){const j=(await f.get('/transfers/history')).body.find(x=>x.job_id===id);if(j&&j.state!=='running')return j;await new Promise(r=>setTimeout(r,2));}throw Error('timeout');}
async function exported(f,body={kind:'workspace',selection:'all'}){
 const r=await f.post('/transfers/export',{browser:{},...body});assert.equal(r.status,202,JSON.stringify(r.body));
 const job=await finished(f,r.body.jobId);assert.equal(job.state,'completed',job.detail);
 return {bytes:await readFile(join(f.dir,'transfers',r.body.jobId+'.wanderhub')),result:job.result};
}
async function imported(f,bytes,body={kind:'workspace',selection:'all',confirmReplace:true}){
 const up=await fetch(f.url()+'/api/transfers/upload',{method:'POST',headers:{'x-wanderer':'1'},body:bytes}),uploaded=await up.json();
 assert.equal(up.status,202,uploaded.error);
 const r=await f.post('/transfers/import',{...body,uploadId:uploaded.jobId});assert.equal(r.status,202,JSON.stringify(r.body));
 return {uploadId:uploaded.jobId,job:await finished(f,r.body.jobId)};
}
function db(f,work){const d=new DatabaseSync(join(f.dir,'wanderer.sqlite'));try{return work(d);}finally{d.close();}}
async function project(f,title='Village'){const r=await f.post('/projects',{title,kind:'Folklore',format:'16:9'});assert.equal(r.status,201);return r.body.id;}
function asset(f,projectId,name='Village square'){const id=randomUUID();db(f,d=>d.prepare('INSERT INTO assets(id,project_id,name,mime,bytes,created,owner) VALUES (?,?,?,?,?,?,?)').run(id,projectId,name,'image/png',5,1,'linked'));return id;}

// 1. Files the operating system drops into folders.
for(const name of ['.DS_Store','Thumbs.db','desktop.ini','media/.DS_Store','exports/.DS_Store'])test(`a complete backup and restore ignore ${name}`,async t=>{
 const app=await transferAppHarness(t),a=await app(),b=await app();await project(a);
 await mkdir(join(a.dir,'exports'),{recursive:true});await mkdir(join(b.dir,'exports'),{recursive:true});
 await writeFile(join(a.dir,name),'from the file browser');await writeFile(join(b.dir,name),'the other computer');
 const {bytes}=await exported(a);
 assert.ok(!bytes.includes(Buffer.from('from the file browser')),'it must not travel');
 const {job}=await imported(b,bytes);assert.equal(job.state,'completed',job.detail);
 assert.equal(await readFile(join(b.dir,name),'utf8'),'the other computer');
});

// 2. Backups outlive schema additions.
test('a backup made before an update added a column and a table still restores',async t=>{
 const app=await transferAppHarness(t),a=await app(),b=await app();await project(a,'From last year');
 const {bytes}=await exported(a);
 db(b,d=>{d.exec("ALTER TABLE projects ADD COLUMN added_later TEXT NOT NULL DEFAULT 'fresh'");d.exec('ALTER TABLE scenes ADD COLUMN also_later TEXT');d.exec('DROP TABLE IF EXISTS series_later');});
 await b.restart();
 const {job}=await imported(b,bytes);assert.equal(job.state,'completed',job.detail);
 assert.deepEqual(db(b,d=>d.prepare('SELECT title,added_later FROM projects').all().map(r=>({...r}))),[{title:'From last year',added_later:'fresh'}]);
});
for(const [table,expected]of [['series',202],['projects',422]])test(`a backup without the ${table} table is ${expected===202?'restored':'refused'}`,async t=>{
 const app=await transferAppHarness(t),a=await app(),b=await app();
 const source=join(a.dir,'transfers','source.wanderhub');await writeFile(source,(await exported(a)).bytes);
 const unpack=join(a.dir,'transfers','unpacked');await mkdir(unpack);const manifest=await readPackage(source,unpack),path=join(unpack,'data','records.json'),data=JSON.parse(await readFile(path));
 assert.equal(data.tables[table].rows.length,0);delete data.tables[table];
 const raw=Buffer.from(JSON.stringify(data));await writeFile(path,raw);Object.assign(manifest.files.find(f=>f.path==='data/records.json'),{sha256:sha256(raw),bytes:raw.length});
 const made=join(a.dir,'transfers','older.wanderhub');await writePackage(made,manifest,unpack);
 const up=await fetch(b.url()+'/api/transfers/upload',{method:'POST',headers:{'x-wanderer':'1'},body:await readFile(made)}),uploaded=await up.json();
 assert.equal(up.status,202,uploaded.error);
 const r=await b.post('/transfers/import',{kind:'workspace',selection:'all',confirmReplace:true,uploadId:uploaded.jobId}),job=await finished(b,r.body.jobId);
 assert.equal(job.state,expected===202?'completed':'failed',job.detail);
});
test('a project exported before an update added a column imports, and importing it again is not a conflict',async t=>{
 const app=await transferAppHarness(t),a=await app(),b=await app(),id=await project(a);
 const body={kind:'projects',selection:'specific',ids:[id]},{bytes}=await exported(a,body);
 db(b,d=>d.exec("ALTER TABLE projects ADD COLUMN added_later TEXT NOT NULL DEFAULT 'fresh'"));await b.restart();
 for(const attempt of [1,2]){const {job}=await imported(b,bytes,body);assert.equal(job.state,'completed',`attempt ${attempt}: ${job.detail}`);}
});
test('a backup from a newer WanderHub is refused and says to update',async t=>{
 const app=await transferAppHarness(t),a=await app(),b=await app();
 db(a,d=>d.exec('ALTER TABLE projects ADD COLUMN from_the_future TEXT'));await a.restart();await project(a);
 const {bytes}=await exported(a);
 const up=await fetch(b.url()+'/api/transfers/upload',{method:'POST',headers:{'x-wanderer':'1'},body:bytes});
 assert.equal(up.status,422);assert.match((await up.json()).error,/newer version of WanderHub.*Update/);
});

// 3. Device-local state stays on its device.
test('a project export does not carry this computer\'s AI limit flags',async t=>{
 const app=await transferAppHarness(t),a=await app(),b=await app(),id=await project(a);
 db(a,d=>{d.prepare("INSERT INTO creative_limits VALUES ('codex',111)").run();
  d.prepare("INSERT INTO creative_jobs(id,project_id,process,state,stage,route,created,updated) VALUES (?,?,'plan','completed','Done',?,1,1)").run(randomUUID(),id,JSON.stringify({provider:'codex',model:'x'}));});
 db(b,d=>d.prepare("INSERT INTO creative_limits VALUES ('codex',222)").run());
 const body={kind:'projects',selection:'specific',ids:[id]},{job}=await imported(b,(await exported(a,body)).bytes,body);
 assert.equal(job.state,'completed',job.detail);
 assert.deepEqual(db(b,d=>d.prepare('SELECT provider,created FROM creative_limits').all().map(r=>({...r}))),[{provider:'codex',created:222}]);
});
test('importing the Settings module does not bring AI limit flags',async t=>{
 const app=await transferAppHarness(t),a=await app(),b=await app();
 db(a,d=>d.prepare("INSERT INTO creative_limits VALUES ('codex',111)").run());
 const body={kind:'workspace',selection:'specific',modules:['settings']},{job}=await imported(b,(await exported(a,body)).bytes,body);
 assert.equal(job.state,'completed',job.detail);
 assert.equal(db(b,d=>d.prepare('SELECT count(*) AS n FROM creative_limits').get().n),0);
});

// 4. A file that is already gone.
test('a picture missing from disk is named, and the rest is backed up and restores',async t=>{
 const app=await transferAppHarness(t),a=await app(),b=await app(),id=await project(a);
 const gone=asset(a,id,'Village square'),kept=asset(a,id,'Church door');
 await writeFile(join(a.dir,'media',kept),'bytes');
 const {bytes,result}=await exported(a);
 assert.match(result.message,/1 file was already missing/);assert.match(result.message,/Village square/);
 const {job}=await imported(b,bytes);assert.equal(job.state,'completed',job.detail);
 assert.equal(await readFile(join(b.dir,'media',kept),'utf8'),'bytes');
 assert.ok(!existsSync(join(b.dir,'media',gone)));
 const body={kind:'projects',selection:'specific',ids:[id]},c=await app(),p=await imported(c,(await exported(a,body)).bytes,body);
 assert.equal(p.job.state,'completed',p.job.detail);
});

// 5. Settings.
const routes=f=>db(f,d=>d.prepare('SELECT prefs FROM creative_routes WHERE id=1').get()?.prefs);
for(const replace of [false,true])test(`Settings import into a WanderHub with its own settings ${replace?'replaces them when asked':'keeps them by default'}`,async t=>{
 const app=await transferAppHarness(t),a=await app(),b=await app();
 db(a,d=>d.prepare("INSERT OR REPLACE INTO creative_routes VALUES (1,'{\"a\":1}')").run());
 db(b,d=>d.prepare("INSERT OR REPLACE INTO creative_routes VALUES (1,'{\"b\":2}')").run());
 const body={kind:'workspace',selection:'specific',modules:['settings']},{bytes}=await exported(a,body);
 const {job}=await imported(b,bytes,{...body,replaceSettings:replace});
 assert.equal(job.state,'completed',job.detail);
 assert.equal(routes(b),replace?'{"a":1}':'{"b":2}');
});

// 6. Disk use.
test('a finished merge keeps no database copy, and a finished restore keeps no unpacked package',async t=>{
 const app=await transferAppHarness(t),a=await app(),b=await app(),id=await project(a);
 const body={kind:'projects',selection:'specific',ids:[id]},merged=await imported(b,(await exported(a,body)).bytes,body);
 assert.equal(merged.job.state,'completed',merged.job.detail);
 assert.deepEqual((await readdir(join(b.dir,'transfers'))).filter(n=>n.startsWith('before-')),[]);
 const c=await app(),restored=await imported(c,(await exported(a)).bytes);
 assert.equal(restored.job.state,'completed',restored.job.detail);
 assert.ok(!existsSync(join(c.dir,'transfers','upload-'+restored.uploadId)));
});
test('unpacked packages are cleared after a day, and newer ones are kept',async t=>{
 const app=await transferAppHarness(t),f=await app(),old=randomUUID(),fresh=randomUUID();
 for(const id of [old,fresh]){await mkdir(join(f.dir,'transfers','upload-'+id,'media'),{recursive:true});await writeFile(join(f.dir,'transfers','upload-'+id,'media','x'),'x');}
 const then=new Date(Date.now()-2*86400_000);await utimes(join(f.dir,'transfers','upload-'+old),then,then);
 await f.restart();
 assert.ok(!existsSync(join(f.dir,'transfers','upload-'+old)));
 assert.ok(existsSync(join(f.dir,'transfers','upload-'+fresh)));
});
test('safety copies are listed with their size and deleted only when asked',async t=>{
 const app=await transferAppHarness(t),f=await app(),id=randomUUID(),path=join(f.dir,'transfers','safety-'+id);
 await mkdir(join(path,'media'),{recursive:true});await writeFile(join(path,'media','one'),'12345');await writeFile(join(f.dir,'transfers','before-'+id+'.sqlite'),'123');
 await f.restart();
 const list=await f.get('/transfers/safety');assert.equal(list.status,200);
 assert.deepEqual(list.body.map(x=>({id:x.id,bytes:x.bytes})),[{id,bytes:8}]);
 assert.equal((await f.post('/transfers/safety/delete',{id:'../media'})).status,400);
 assert.equal((await f.post('/transfers/safety/delete',{id:randomUUID()})).status,404);
 assert.ok(existsSync(path));
 assert.equal((await f.post('/transfers/safety/delete',{id})).status,200);
 assert.ok(!existsSync(path));assert.ok(!existsSync(join(f.dir,'transfers','before-'+id+'.sqlite')));
});
test('a safety copy cannot be deleted while a recovery still needs it',async t=>{
 const app=await transferAppHarness(t),f=await app(),id=randomUUID(),path=join(f.dir,'transfers','safety-'+id);
 await mkdir(path,{recursive:true});
 await writeFile(join(f.dir,'transfers','journal-'+id+'.json'),JSON.stringify({jobId:id,created:[],replaced:['media/keep-me']}));
 await f.restart();
 assert.equal((await f.post('/transfers/safety/delete',{id})).status,409);
 assert.ok(existsSync(path));
});

// 7. The lock is visible.
test('state says when the workspace is locked for recovery',async t=>{
 const app=await transferAppHarness(t),f=await app(),id=randomUUID();
 assert.equal((await f.get('/state')).body.recoveryRequired,false);
 await writeFile(join(f.dir,'transfers','journal-'+id+'.json'),JSON.stringify({jobId:id,created:[],replaced:['media/keep-me']}));
 await f.restart();
 assert.equal((await f.get('/state')).body.recoveryRequired,true);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,mkdir,writeFile,readFile,rm} from 'node:fs/promises';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {randomUUID} from 'node:crypto';
import {Readable} from 'node:stream';
import {createStore} from '../app/server/store.mjs';
import {createContentTransfers} from '../app/server/transfers/content.mjs';
import {readPackage,writePackage,sha256} from '../app/server/transfers/archive.mjs';
import {transferAppHarness} from './helpers/transfers-app.mjs';
import {applyTransferBrowser} from '../app/shared/transfer-browser.ts';
import {createPlanStash} from '../app/client/plan-stash.ts';
import http from 'node:http';
import {syncBuiltinESMExports} from 'node:module';
import {Writable} from 'node:stream';
import {once} from 'node:events';
import {DatabaseSync} from 'node:sqlite';

async function fixture(t){const dir=await mkdtemp(join(tmpdir(),'wh-transfer-regression-'));await mkdir(join(dir,'media'));const store=createStore(join(dir,'wanderer.sqlite')),service=createContentTransfers({store,dir});t.after(async()=>{await service.close();store.close();await rm(dir,{recursive:true,force:true});});return {dir,store,service};}
function project(f,id='project-a'){f.store.run('INSERT INTO projects(id,title,format,kind,updated) VALUES (?,?,?,?,?)',id,'Village','16:9','Folklore',1);}
async function done(f,id){for(let i=0;i<1000;i++){const j=f.store.get('SELECT * FROM jobs WHERE id=?',id);if(j.state!=='running')return {job:j,result:f.service.result(id).result};await new Promise(r=>setTimeout(r,2));}throw Error('timeout');}
async function upload(f,bytes){const req=Readable.from([bytes]);req.headers={};return f.service.upload(req);}
async function complete(f,id){for(let i=0;i<1000;i++){const h=(await f.get('/transfers/history')).body;const j=h.find(x=>x.job_id===id);if(j?.state!=='running'){assert.equal(j.state,'completed',j.detail);return (await f.get('/transfers/'+id+'/result')).body.result;}await new Promise(r=>setTimeout(r,2));}throw Error('timeout');}

test('complete restore retains unlinked UUID media through restart',async t=>{
 const app=await transferAppHarness(t),a=await app(),b=await app(),id=randomUUID();await writeFile(join(a.dir,'media',id),'unlinked original');
 const ex=await a.post('/transfers/export',{kind:'workspace',selection:'all',browser:{}});await complete(a,ex.body.jobId);
 const up=await fetch(b.url()+'/api/transfers/upload',{method:'POST',headers:{'x-wanderer':'1'},body:await readFile(join(a.dir,'transfers',ex.body.jobId+'.wanderhub'))});assert.equal(up.status,202);const uploaded=await up.json();
 const imp=await b.post('/transfers/import',{kind:'workspace',selection:'all',uploadId:uploaded.jobId,confirmReplace:true});await complete(b,imp.body.jobId);
 assert.equal(await readFile(join(b.dir,'media',id),'utf8'),'unlinked original');
 await b.restart();assert.equal(await readFile(join(b.dir,'media',id),'utf8'),'unlinked original');
 // The additive registry travels in the next backup, too.
 const again=await b.post('/transfers/export',{kind:'workspace',selection:'all',browser:{}});await complete(b,again.body.jobId);
});

test('inspection and direct full restore reject missing required files before replacement',async t=>{
 const a=await fixture(t),b=await fixture(t);project(a);a.store.run('INSERT INTO assets(id,project_id,name,mime,bytes,created,owner) VALUES (?,?,?,?,?,?,?)','asset-a','project-a','Reference','image/png',5,1,'linked');await writeFile(join(a.dir,'media','asset-a'),'bytes');project(b,'original');
 const ex=a.service.export({kind:'workspace',selection:'all',browser:{}});assert.equal((await done(a,ex.jobId)).job.state,'completed');const unpack=join(a.dir,'unpack');await mkdir(unpack);const manifest=await readPackage(a.service.file(ex.jobId),unpack);manifest.files=manifest.files.filter(x=>x.path!=='media/asset-a');const path=join(a.dir,'missing.wanderhub');await writePackage(path,manifest,unpack);
 const {restoreWorkspace}=await import('../app/server/transfers/import.mjs');
 await assert.rejects(upload(b,await readFile(path)),/required media/);
 const data=JSON.parse(await readFile(join(unpack,'data','records.json')));
 await assert.rejects(restoreWorkspace({store:b.store,dir:b.dir,stage:unpack,manifest,data,jobId:randomUUID()}),/required media/);
 assert.ok(b.store.get('SELECT id FROM projects WHERE id=?','original'));assert.equal(b.store.get('SELECT id FROM projects WHERE id=?','project-a'),undefined);
});

test('Settings with browser-only state exports and imports without database roots',async t=>{
 const f=await fixture(t),target=await fixture(t);const ex=f.service.export({kind:'workspace',selection:'specific',modules:['settings'],browser:{'wanderer.appearance':'{"theme":"light"}'}});const r=await done(f,ex.jobId);assert.equal(r.job.state,'completed',r.job.detail);
 const up=await upload(target,await readFile(f.service.file(ex.jobId)));assert.ok(target.service.result(up.jobId).result.items.some(i=>i.id==='settings'));
 const imp=target.service.import({kind:'workspace',selection:'specific',modules:['settings'],uploadId:up.jobId});const imported=await done(target,imp.jobId);assert.equal(imported.job.state,'completed',imported.job.detail);assert.equal(imported.result.browser['wanderer.appearance'],'{"theme":"light"}');
});

test('browser quota rollback restores all previous drafts without transient quota overflow',()=>{
 const values=new Map([['wanderer.planEdits.a','A'.repeat(50)],['wanderer.planEdits.b','B']]);
 const storage={get length(){return values.size;},key:i=>[...values.keys()][i],getItem:k=>values.get(k)??null,removeItem:k=>values.delete(k),setItem(k,v){const next=new Map(values);next.set(k,v);if([...next.values()].reduce((n,v)=>n+v.length,0)>200)throw Error('quota');values.set(k,v);}};
 assert.throws(()=>applyTransferBrowser(storage,{'wanderer.planEdits.a':'x','wanderer.planEdits.b':'Y'.repeat(60),'wanderer.titles.extra':'Z'.repeat(90)},true,true),/Existing browser values were recovered/);
 assert.equal(values.get('wanderer.planEdits.a'),'A'.repeat(50));assert.equal(values.get('wanderer.planEdits.b'),'B');
});

test('pending request bodies block restore until their mutation finishes',async t=>{
 const app=await transferAppHarness(t),a=await app();let dispatch;const prior=http.createServer;http.createServer=listener=>{dispatch=listener;return prior(listener);};syncBuiltinESMExports();const b=await app();http.createServer=prior;syncBuiltinESMExports();
 const ex=await a.post('/transfers/export',{kind:'workspace',selection:'all',browser:{}});await complete(a,ex.body.jobId);
 const up=await fetch(b.url()+'/api/transfers/upload',{method:'POST',headers:{'x-wanderer':'1'},body:await readFile(join(a.dir,'transfers',ex.body.jobId+'.wanderhub'))});const uploaded=await up.json();
 const chunks=[],req=new Readable({read(){}});Object.assign(req,{method:'POST',url:'/api/projects',headers:{host:new URL(b.url()).host,'x-wanderer':'1','content-type':'application/json'}});const res=new Writable({write(c,_e,cb){chunks.push(c);cb();}});res.setHeader=()=>{};res.writeHead=status=>{res.status=status;res.headersSent=true;};const finished=once(res,'finish');dispatch(req,res);await new Promise(r=>setImmediate(r));
 const body={kind:'workspace',selection:'all',uploadId:uploaded.jobId,confirmReplace:true};
 const blocked=await b.post('/transfers/import',body);assert.equal(blocked.status,409);
 assert.equal((await b.post('/transfers/export',{kind:'workspace',selection:'all',browser:{}})).status,409);
 req.push(JSON.stringify({title:'Late write',kind:'Folklore',format:'16:9'}));req.push(null);await finished;assert.equal(res.status,201,Buffer.concat(chunks).toString());assert.ok((await b.get('/state')).body.projects.some(p=>p.title==='Late write'));
 const imp=await b.post('/transfers/import',body);assert.equal(imp.status,202,JSON.stringify(imp.body));await complete(b,imp.body.jobId);assert.equal((await b.post('/projects',{title:'Blocked',kind:'Folklore',format:'16:9'})).status,409);
});

test('import invalidates cached drafts without deleting imported browser values',()=>{
 const values=new Map();const storage={get length(){return values.size;},key:i=>[...values.keys()][i],getItem:k=>values.get(k)??null,removeItem:k=>values.delete(k),setItem:(k,v)=>values.set(k,v)};
 const stash=createPlanStash(()=>storage),old={version:1,config:{direction:'old'},baseConfig:{},baseDraft:null,draft:null,editJson:null},incoming={...old,config:{direction:'imported'}};stash.write('a',old);const changed=applyTransferBrowser(storage,{'wanderer.planEdits.a':JSON.stringify(incoming)},true);stash.invalidateBrowserKeys(changed);assert.equal(JSON.parse(storage.getItem('wanderer.planEdits.a')).config.direction,'imported');assert.equal(stash.read('a',1).config.direction,'imported');
});

test('project archive includes required voice references but excludes unrelated generated speech',async t=>{
 const app=await transferAppHarness(t),f=await app();const created=await f.post('/projects',{title:'Project A',kind:'Folklore',format:'16:9'});assert.equal(created.status,201);const pid=created.body.id,[profile,version,reference,clip]=Array.from({length:4},()=>randomUUID());
 const db=new DatabaseSync(join(f.dir,'wanderer.sqlite'));try{
  db.prepare('INSERT INTO voice_profiles(id,name,language,state,created,updated) VALUES (?,?,?,?,?,?)').run(profile,'Voice','en','approved',1,1);
  db.prepare('INSERT INTO voice_profile_versions(id,profile_id,version,state,engine,settings,source_asset_ids,created) VALUES (?,?,?,?,?,?,?,?)').run(version,profile,1,'approved','ZONOS3-Mini','{}',JSON.stringify([reference]),1);
  db.prepare('INSERT INTO sequence_voices VALUES (?,?,?)').run(pid,'Narrator','clone:'+version);
  for(const id of [reference,clip]){db.prepare('INSERT INTO assets(id,name,mime,bytes,created,owner) VALUES (?,?,?,?,?,?)').run(id,'Recording','audio/wav',5,1,'global');db.prepare('INSERT INTO audio_library(id,kind,sha256,duration,status,created) VALUES (?,?,?,?,?,?)').run(id,'audio',id,1,'ready',1);await writeFile(join(f.dir,'media',id),'bytes');}
  db.prepare('INSERT INTO audio_generations(id,engine,text,language,reference_id,created) VALUES (?,?,?,?,?,?)').run(clip,'ZONOS3-Mini','Private unrelated narration','en',reference,1);
 }finally{db.close();}
 const ex=await f.post('/transfers/export',{kind:'projects',selection:'specific',ids:[pid],browser:{}});await complete(f,ex.body.jobId);const out=join(f.dir,'transfers','review-extract');await mkdir(out);const m=await readPackage(join(f.dir,'transfers',ex.body.jobId+'.wanderhub'),out),data=JSON.parse(await readFile(join(out,'data','records.json')));assert.deepEqual(data.tables.audio_generations.rows,[]);assert.ok(!m.files.some(x=>x.path==='media/'+clip));assert.ok(m.files.some(x=>x.path==='media/'+reference));
});

test('aborting after upload receipt cancels verification without creating a verified upload',async t=>{
 const a=await fixture(t),b=await fixture(t);project(a);const ex=a.service.export({kind:'projects',selection:'all',browser:{}});await done(a,ex.jobId);const req=Readable.from([await readFile(a.service.file(ex.jobId))]);req.headers={};let emitted=false;
 const service=createContentTransfers({store:b.store,dir:b.dir,publish(){const j=b.store.get("SELECT id FROM jobs WHERE stage='Checking package checksums' AND state='running'");if(j&&!emitted){emitted=true;req.emit('aborted');}}});
 try{await assert.rejects(service.upload(req),/Upload did not finish/);assert.ok(emitted);assert.equal(b.store.get("SELECT count(*) AS n FROM transfer_uploads").n,0);assert.equal(b.store.get("SELECT state FROM jobs WHERE stage='Cancelled'").state,'cancelled');}finally{await service.close();}
});

test('reserved upload job is visible before bytes arrive, completes once, and can be cancelled',async t=>{
 const app=await transferAppHarness(t),f=await app();
 const ex=await f.post('/transfers/export',{kind:'workspace',selection:'all',browser:{}});await complete(f,ex.body.jobId);
 const bytes=await readFile(join(f.dir,'transfers',ex.body.jobId+'.wanderhub'));
 const reserved=await f.post('/transfers/upload/start',{kind:'workspace'});assert.equal(reserved.status,202);
 assert.equal((await f.get('/transfers/history')).body.find(j=>j.job_id===reserved.body.jobId).state,'running');
 const send=()=>fetch(f.url()+'/api/transfers/upload?jobId='+reserved.body.jobId,{method:'POST',headers:{'x-wanderer':'1'},body:bytes});
 assert.equal((await send()).status,202);assert.equal((await complete(f,reserved.body.jobId)).kind,'workspace');
 assert.equal((await send()).status,404);
 const cancelled=await f.post('/transfers/upload/start',{kind:'workspace'});assert.equal(cancelled.status,202);
 assert.equal((await f.post('/jobs/'+cancelled.body.jobId+'/cancel',{})).status,202);
 for(let i=0;i<100;i++){const row=(await f.get('/transfers/history')).body.find(j=>j.job_id===cancelled.body.jobId);if(row.state==='cancelled')break;await new Promise(r=>setTimeout(r,2));}
 assert.equal((await f.get('/transfers/history')).body.find(j=>j.job_id===cancelled.body.jobId).state,'cancelled');
 assert.equal((await f.post('/transfers/export',{kind:'workspace',selection:'all',browser:{}})).status,202);
});

test('known reserved job can cancel checksum verification without a request abort',async t=>{
 const a=await fixture(t),b=await fixture(t);project(a);const ex=a.service.export({kind:'projects',selection:'all',browser:{}});await done(a,ex.jobId);
 let id,cancelled=false;const service=createContentTransfers({store:b.store,dir:b.dir,publish(){if(id&&!cancelled&&b.store.get('SELECT stage FROM jobs WHERE id=?',id)?.stage==='Checking package checksums'){cancelled=service.cancel(id);}}});
 try{const started=service.reserveUpload({kind:'projects'});id=started.jobId;const req=Readable.from([await readFile(a.service.file(ex.jobId))]);req.headers={};await assert.rejects(service.upload(req,id),/Upload did not finish/);assert.equal(cancelled,true);assert.equal(b.store.get('SELECT state FROM jobs WHERE id=?',id).state,'cancelled');assert.equal(b.store.get('SELECT count(*) AS n FROM transfer_uploads').n,0);}finally{await service.close();}
});

test('complete V1 backups from before retained-file tracking remain restorable',async t=>{
 const a=await fixture(t),b=await fixture(t);project(a);project(b,'old');
 const ex=a.service.export({kind:'workspace',selection:'all',browser:{}});await done(a,ex.jobId);const unpack=join(a.dir,'unpacked');await mkdir(unpack);
 const manifest=await readPackage(a.service.file(ex.jobId),unpack),recordPath=join(unpack,'data','records.json'),data=JSON.parse(await readFile(recordPath));delete data.tables.transfer_retained_files;
 const raw=Buffer.from(JSON.stringify(data));await writeFile(recordPath,raw);Object.assign(manifest.files.find(f=>f.path==='data/records.json'),{sha256:sha256(raw),bytes:raw.length});
 const file=join(a.dir,'legacy.wanderhub');await writePackage(file,manifest,unpack);const up=await upload(b,await readFile(file));
 const imp=b.service.import({kind:'workspace',selection:'all',uploadId:up.jobId,confirmReplace:true});const result=await done(b,imp.jobId);assert.equal(result.job.state,'completed',result.job.detail);assert.ok(b.store.get('SELECT id FROM projects WHERE id=?','project-a'));
});

test('persistent browser storage failure does not claim successful rollback',()=>{
 const values=new Map([['wanderer.planEdits.a','original']]);let writes=0;
 const storage={get length(){return values.size;},key:i=>[...values.keys()][i],getItem:k=>values.get(k)??null,removeItem:k=>values.delete(k),setItem(k,v){if(++writes>2)throw Error('unavailable');values.set(k,v);}};
 assert.throws(()=>applyTransferBrowser(storage,{'wanderer.planEdits.a':'new','wanderer.titles.b':'extra'},true,true),/could not be recovered completely/);
 assert.equal(JSON.parse(values.get('wanderhub.restore.browserSafety'))['wanderer.planEdits.a'],'original');
});

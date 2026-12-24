import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,mkdir,writeFile,readFile,rm,open} from 'node:fs/promises';
import {tmpdir} from 'node:os';import {join} from 'node:path';
import {createStore} from '../app/server/store.mjs';
import {createContentTransfers} from '../app/server/transfers/content.mjs';
import {readPackage} from '../app/server/transfers/archive.mjs';
export async function fixture(t){const dir=await mkdtemp(join(tmpdir(),'wh-transfer-'));await mkdir(join(dir,'media'));const store=createStore(join(dir,'wanderer.sqlite'));const transfers=createContentTransfers({store,dir});t.after(async()=>{await transfers.close();store.close();await rm(dir,{recursive:true,force:true});});return {store,dir,transfers};}
export async function finished(f,id){for(let i=0;i<400;i++){const row=f.store.get('SELECT * FROM jobs WHERE id=?',id);if(row.state!=='running'){assert.equal(row.state,'completed',row.detail);return f.transfers.result(id).result;}await new Promise(r=>setTimeout(r,5));}assert.fail('transfer timeout');}
export function project(f,id='project-a'){f.store.run('INSERT INTO projects(id,title,format,kind,updated) VALUES (?,?,?,?,?)',id,'Village','16:9','Folklore',1);f.store.run('INSERT INTO scenes VALUES (?,?,?,?,?)','scene-'+id,id,'Lane',null,1);}
test('selected project export contains only its records, original bytes and browser titles; corruption is rejected',async t=>{
 const f=await fixture(t);project(f);project(f,'private');f.store.run('INSERT INTO assets(id,scene_id,project_id,name,mime,bytes,created,owner) VALUES (?,?,?,?,?,?,?,?)','asset-a','scene-project-a','project-a','Ren','image/png',8,1,'linked');await writeFile(join(f.dir,'media','asset-a'),'original');
 const started=f.transfers.export({kind:'projects',selection:'specific',ids:['project-a'],browser:{'wanderer.titles.project-a':'{"intro":"Village"}','wanderer.titles.private':'{}'}});await finished(f,started.jobId);
 const target=join(f.dir,'unpack');await mkdir(target);const manifest=await readPackage(f.transfers.file(started.jobId),target);
 const data=JSON.parse(await readFile(join(target,'data/records.json')));assert.deepEqual(data.tables.projects.rows.map(r=>r.id),['project-a']);assert.equal(data.tables.assets.rows.length,1);assert.ok(!('wanderer.titles.private'in data.browser));assert.equal(await readFile(join(target,'media/asset-a'),'utf8'),'original');assert.ok(manifest.files.every(f=>f.sha256.length===64));
 const h=await open(f.transfers.file(started.jobId),'r+');const size=(await h.stat()).size;await h.write(Buffer.from('X'),0,1,size-1);await h.close();const rejected=join(f.dir,'bad');await mkdir(rejected);await assert.rejects(readPackage(f.transfers.file(started.jobId),rejected),/checksum/);
});

test('project import restores original IDs, files and pending history; identical reimport is safe and conflicts preserve destination',async t=>{
 const {Readable}=await import('node:stream');const from=await fixture(t),to=await fixture(t);project(from);await writeFile(join(from.dir,'media','asset-a'),'original');from.store.run('INSERT INTO assets(id,scene_id,project_id,name,mime,bytes,created,owner) VALUES (?,?,?,?,?,?,?,?)','asset-a','scene-project-a','project-a','Ren','image/png',8,1,'linked');
 const exp=from.transfers.export({kind:'projects',selection:'all',browser:{}});await finished(from,exp.jobId);
 const req=Readable.from([await readFile(from.transfers.file(exp.jobId))]);req.headers={};const uploaded=await to.transfers.upload(req);const upload=to.transfers.result(uploaded.jobId).result;
 const run=()=>to.transfers.import({kind:'projects',selection:'all',uploadId:upload.uploadId});const first=run();await finished(to,first.jobId);
 assert.equal(to.store.get('SELECT title FROM projects WHERE id=?','project-a').title,'Village');assert.equal(await readFile(join(to.dir,'media','asset-a'),'utf8'),'original');
 const again=run();await finished(to,again.jobId);assert.equal(to.store.get('SELECT count(*) AS n FROM projects').n,1);
 to.store.run('UPDATE projects SET title=? WHERE id=?','Keep this','project-a');const conflict=run();for(let i=0;i<100&&to.store.get('SELECT state FROM jobs WHERE id=?',conflict.jobId).state==='running';i++)await new Promise(r=>setTimeout(r,5));
 assert.equal(to.store.get('SELECT state FROM jobs WHERE id=?',conflict.jobId).state,'failed');assert.equal(to.store.get('SELECT title FROM projects WHERE id=?','project-a').title,'Keep this');
});

test('Discovery imports an orphan saved story and Story DNA reference media with preserved revisions',async t=>{
 const {createDiscovery}=await import('../app/server/discovery/conversations.mjs');const {createStoryDna}=await import('../app/server/story-dna/index.mjs');const {Readable}=await import('node:stream');
 const a=await fixture(t),b=await fixture(t);for(const f of [a,b]){await createDiscovery({store:f.store,dir:f.dir});await createStoryDna({store:f.store,dir:f.dir,publish:()=>{}});}
 a.store.run('INSERT INTO discovery_saved VALUES (?,?,?,?,?,?,?,?)','story-a','idea-a','revision-gone','conversation-gone',JSON.stringify({title:'The Empty Bus',premise:'Only missing passengers',type:'folklore'}),1,1,1);
 a.store.run('INSERT INTO dna_profiles VALUES (?,?,?,?,?,?)','dna-a','Folklore','Original guidance',0,1,1);
 a.store.run('INSERT INTO dna_references(id,profile_id,seq,title,original,excluded,created) VALUES (?,?,?,?,?,?,?)','ref-a','dna-a',1,'Audio reference','Words',0,1);
 const hash='b'.repeat(64);a.store.run('INSERT INTO dna_media(reference_id,kind,sha256,bytes,duration,has_file,language,state) VALUES (?,?,?,?,?,?,?,?)','ref-a','audio',hash,5,1,1,'en','ready');await mkdir(join(a.dir,'story-dna'));await writeFile(join(a.dir,'story-dna',hash),'voice');
 const exp=a.transfers.export({kind:'discovery',selection:'all',browser:{}});await finished(a,exp.jobId);const req=Readable.from([await readFile(a.transfers.file(exp.jobId))]);req.headers={};const up=await b.transfers.upload(req);const imp=b.transfers.import({kind:'discovery',selection:'all',uploadId:up.jobId});await finished(b,imp.jobId);
 assert.equal(b.store.get('SELECT count(*) AS n FROM discovery_conversations').n,0);assert.equal(JSON.parse(b.store.get('SELECT card FROM discovery_saved').card).title,'The Empty Bus');assert.equal(await readFile(join(b.dir,'story-dna',hash),'utf8'),'voice');assert.equal(b.store.get('SELECT original FROM dna_references').original,'Words');
});

test('Complete backup includes global audio voices, settings, retained media and browser drafts, and discloses installation exclusions',async t=>{
 const f=await fixture(t);project(f);f.store.run('INSERT INTO voice_profiles(id,name,language,state,created,updated) VALUES (?,?,?,?,?,?)','voice-a','Ren','en','approved',1,1);f.store.run('INSERT INTO assets(id,name,mime,bytes,created,owner) VALUES (?,?,?,?,?,?)','retained-a','Retained','image/png',4,1,'retained');await writeFile(join(f.dir,'media','retained-a'),'keep');await writeFile(join(f.dir,'media','unlinked-art'),'orphan');for(const name of ['openrouter.key','facebook.json','facebook.sqlite','facebook.sqlite-wal'])await writeFile(join(f.dir,name),'never-copy');await mkdir(join(f.dir,'models'));await writeFile(join(f.dir,'models','model.bin'),'not-portable-software');
 const exp=f.transfers.export({kind:'workspace',selection:'all',browser:{'wanderer.appearance':'{"theme":"light"}','wanderer.newVideo':'{"title":"Unsaved"}'}});await finished(f,exp.jobId);const out=join(f.dir,'all-unpacked');await mkdir(out);const m=await readPackage(f.transfers.file(exp.jobId),out),data=JSON.parse(await readFile(join(out,'data/records.json')));
 assert.equal(data.tables.voice_profiles.rows[0].name,'Ren');assert.equal(data.browser['wanderer.newVideo'],'{"title":"Unsaved"}');assert.ok(m.files.some(f=>f.path==='media/unlinked-art'));assert.ok(!m.files.some(f=>/openrouter|facebook|model.bin/.test(f.path)));assert.ok(data.exclusions.some(x=>x.includes('credentials')));assert.equal(m.modules.length,10);
});

test('complete restore replaces workspace records and media, preserves safety copies and requires restart',async t=>{
 const {Readable}=await import('node:stream');const source=await fixture(t),target=await fixture(t);project(source);project(target,'old-project');
 for(const [f,content,pid]of [[source,'source-bytes','project-a'],[target,'original-target','old-project']]){f.store.run('INSERT INTO assets(id,scene_id,project_id,name,mime,bytes,created,owner) VALUES (?,?,?,?,?,?,?,?)','shared-name','scene-'+pid,pid,'Image','image/png',content.length,1,'linked');await writeFile(join(f.dir,'media','shared-name'),content);}
 const exp=source.transfers.export({kind:'workspace',selection:'all',browser:{'wanderer.appearance':'{"theme":"light"}'}});await finished(source,exp.jobId);const req=Readable.from([await readFile(source.transfers.file(exp.jobId))]);req.headers={};const up=await target.transfers.upload(req);
 const imp=target.transfers.import({kind:'workspace',selection:'all',uploadId:up.jobId,confirmReplace:true});const result=await finished(target,imp.jobId);
 assert.equal(result.needsRestart,true);assert.equal(target.store.get('SELECT title FROM projects WHERE id=?','project-a').title,'Village');assert.equal(target.store.get('SELECT id FROM projects WHERE id=?','old-project'),undefined);assert.equal(await readFile(join(target.dir,'media','shared-name'),'utf8'),'source-bytes');assert.equal(await readFile(join(target.dir,result.safetyCopy,'media','shared-name'),'utf8'),'original-target');assert.throws(()=>target.transfers.export({kind:'projects',selection:'all',browser:{}}),/Restart/);
});

test('failed file/database promotion restores original destination content before commit',async t=>{
 const {restoreWorkspace}=await import('../app/server/transfers/import.mjs');const {snapshotRecords}=await import('../app/server/transfers/records.mjs');const f=await fixture(t);project(f,'original');const data=snapshotRecords(f.store),stage=join(f.dir,'transfers','test-stage');await mkdir(join(stage,'media'),{recursive:true});await writeFile(join(stage,'media','same'),'changed');await writeFile(join(f.dir,'media','same'),'original');const {sha256}=await import('../app/server/transfers/archive.mjs');
 await assert.rejects(restoreWorkspace({store:f.store,dir:f.dir,stage,jobId:'00000000-0000-0000-0000-000000000001',data:{...data,browser:{}},manifest:{files:[{path:'media/same',bytes:7,sha256:sha256(Buffer.from('changed'))}]},fault:point=>{if(point==='file-promoted')throw Error('injected failure');}}),/injected failure/);
 assert.equal(await readFile(join(f.dir,'media','same'),'utf8'),'original');assert.equal(f.store.get('SELECT count(*) AS n FROM projects').n,1);
});

test('All on a selected-module backup merges its package rather than replacing unrelated projects',async t=>{
 const {Readable}=await import('node:stream');const a=await fixture(t),b=await fixture(t);project(b,'keep-project');a.store.run('INSERT INTO voice_profiles(id,name,language,state,created,updated) VALUES (?,?,?,?,?,?)','voice-only','Voice','en','draft',1,1);
 const ex=a.transfers.export({kind:'workspace',selection:'specific',modules:['audio-production'],browser:{}});await finished(a,ex.jobId);const req=Readable.from([await readFile(a.transfers.file(ex.jobId))]);req.headers={};const upload=await b.transfers.upload(req);const preview=b.transfers.preview({kind:'workspace',selection:'all',uploadId:upload.jobId});const checked=await finished(b,preview.jobId);assert.equal(checked.replaceWorkspace,false);const imp=b.transfers.import({kind:'workspace',selection:'all',uploadId:upload.jobId});const done=await finished(b,imp.jobId);assert.ok(!done.needsRestart);assert.equal(b.store.get('SELECT title FROM projects WHERE id=?','keep-project').title,'Village');assert.equal(b.store.get('SELECT name FROM voice_profiles').name,'Voice');
});

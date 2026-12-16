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

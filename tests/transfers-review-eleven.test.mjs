import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdir,writeFile,readFile,readdir,utimes,chmod} from 'node:fs/promises';
import {existsSync} from 'node:fs';
import {join} from 'node:path';
import {randomUUID} from 'node:crypto';
import {DatabaseSync} from 'node:sqlite';
import {transferAppHarness} from './helpers/transfers-app.mjs';
import {holdsContent} from '../app/server/transfers/registry.mjs';
import {readPackage,writePackage,sha256} from '../app/server/transfers/archive.mjs';

async function finished(f,id){for(let i=0;i<6000;i++){const j=(await f.get('/transfers/history')).body.find(x=>x.job_id===id);if(j&&j.state!=='running')return j;await new Promise(r=>setTimeout(r,3));}throw Error('timeout');}
async function exported(f,body={kind:'workspace',selection:'all'}){
 const r=await f.post('/transfers/export',{browser:{},...body});assert.equal(r.status,202,JSON.stringify(r.body));
 const job=await finished(f,r.body.jobId);assert.equal(job.state,'completed',job.detail);
 return {id:r.body.jobId,bytes:await readFile(join(f.dir,'transfers',r.body.jobId+'.wanderhub'))};
}
async function imported(f,bytes,body={kind:'workspace',selection:'all',confirmReplace:true}){
 const up=await fetch(f.url()+'/api/transfers/upload',{method:'POST',headers:{'x-wanderer':'1'},body:bytes}),uploaded=await up.json();
 assert.equal(up.status,202,uploaded.error);
 const p=await f.post('/transfers/preview',{...body,uploadId:uploaded.jobId}),preview=await finished(f,p.body.jobId);
 const r=await f.post('/transfers/import',{...body,uploadId:uploaded.jobId});assert.equal(r.status,202,JSON.stringify(r.body));
 return {...await finished(f,r.body.jobId),preview:preview.result};
}
function db(f,work){const d=new DatabaseSync(join(f.dir,'wanderer.sqlite'));try{return work(d);}finally{d.close();}}
async function project(f,title='Village'){const r=await f.post('/projects',{title,kind:'Folklore',format:'16:9'});assert.equal(r.status,201);return r.body.id;}
async function scene(f,p){const r=await f.post(`/projects/${p}/scenes`,{title:'Square'});assert.equal(r.status,201);return r.body.id;}
async function picture(f,sceneId,id=randomUUID()){db(f,d=>d.prepare("INSERT INTO assets(id,scene_id,name,mime,bytes,created,owner) VALUES (?,?,?,?,?,?,'linked')").run(id,sceneId,'Village square','image/png',5,1));await writeFile(join(f.dir,'media',id),'12345');return id;}
const projects={kind:'projects',selection:'all'};
const one=id=>({kind:'projects',selection:'specific',ids:[id]});
async function crafted(a,bytes,change){
 const src=join(a.dir,'transfers','craft-src.wanderhub');await writeFile(src,bytes);
 const unpack=join(a.dir,'transfers','craft-'+randomUUID());await mkdir(unpack);
 const manifest=await readPackage(src,unpack),path=join(unpack,'data','records.json'),data=JSON.parse(await readFile(path));
 change(data,manifest,(table,module,id)=>manifest.records.push({key:table+':'+sha256(Buffer.from(JSON.stringify([id]))),module,dependencies:[]}));
 const raw=Buffer.from(JSON.stringify(data));await writeFile(path,raw);Object.assign(manifest.files.find(f=>f.path==='data/records.json'),{sha256:sha256(raw),bytes:raw.length});
 const made=join(a.dir,'transfers','craft-'+randomUUID()+'.wanderhub');await writePackage(made,manifest,unpack);return readFile(made);
}
async function refused(f,bytes){const up=await fetch(f.url()+'/api/transfers/upload',{method:'POST',headers:{'x-wanderer':'1'},body:bytes}),body=await up.json();assert.equal(up.status,422,JSON.stringify(body));return body.error;}

// 1. Paths inside a package.
for(const id of ['..','.','..\\..\\Documents\\thesis.docx','C:thesis.docx','a/b'])for(const declared of [true,false])test(`a package with the file id ${JSON.stringify(id)}${declared?' declared missing':''} is refused`,async t=>{
 const app=await transferAppHarness(t),a=await app(),b=await app(),p=await project(a);
 const bytes=await crafted(a,(await exported(a,projects)).bytes,(data,manifest,record)=>{
  const values={id,project_id:p,name:'music',mime:'audio/wav',bytes:1,duration:1,gain:.25,loop:1,duck:1,fade_in:1,fade_out:2,created:1,updated:1,trim_start:0};
  data.tables.project_music.rows.push(Object.fromEntries(data.tables.project_music.columns.map(c=>[c,values[c]??null])));
  if(declared)data.missingFiles=['media/'+id];
  record('project_music','video-projects',id);
 });
 await refused(b,bytes);
});
for(const path of ['media/..','media/..\\..\\x','media/C:x','exports/.'])test(`a package that lists ${JSON.stringify(path)} as missing is refused`,async t=>{
 const app=await transferAppHarness(t),a=await app(),b=await app();await project(a);
 await refused(b,await crafted(a,(await exported(a,projects)).bytes,data=>{data.missingFiles=[path];}));
});
test('a package with an export id that is not a file name is refused',async t=>{
 const app=await transferAppHarness(t),a=await app(),b=await app(),p=await project(a);
 await refused(b,await crafted(a,(await exported(a,projects)).bytes,(data,manifest,record)=>{
  const values={id:'..\\..\\x',project_id:p,state:'completed',stage:'Done',created:1,updated:1};
  data.tables.export_jobs.rows.push(Object.fromEntries(data.tables.export_jobs.columns.map(c=>[c,values[c]??1])));
  record('export_jobs','video-projects',values.id);
 }));
});

// 2. Cleanup never stops the app.
test('a leftover upload folder that cannot be deleted does not stop WanderHub starting or importing',{skip:process.platform==='win32'||process.getuid?.()===0},async t=>{
 const app=await transferAppHarness(t),a=await app(),b=await app();await project(a);
 const dir=join(b.dir,'transfers','upload-'+randomUUID()),inner=join(dir,'data');
 await mkdir(inner,{recursive:true});await writeFile(join(inner,'records.json'),'{}');
 const old=new Date(Date.now()-3*86400_000);await utimes(dir,old,old);await chmod(inner,0o500);
 t.mock.method(console,'error',()=>{});
 try{
  await b.restart();
  assert.equal((await b.get('/state')).status,200);
  const job=await imported(b,(await exported(a,projects)).bytes,projects);assert.equal(job.state,'completed',job.detail);
 }finally{await chmod(inner,0o700);}
});

// 3. A deleted project comes back from its export.
test('a project can be exported, deleted and imported back, with its pictures attached again',async t=>{
 const app=await transferAppHarness(t),a=await app(),p=await project(a),s=await scene(a,p),id=await picture(a,s);
 const {bytes}=await exported(a,one(p));
 assert.equal((await fetch(a.url()+'/api/projects/'+p,{method:'DELETE',headers:{'x-wanderer':'1'}})).status,200);
 assert.equal(db(a,d=>d.prepare('SELECT owner FROM assets WHERE id=?').get(id).owner),'retained');
 const job=await imported(a,bytes,projects);
 assert.equal(job.preview.conflicts,0);assert.equal(job.state,'completed',job.detail);
 assert.deepEqual({...db(a,d=>d.prepare('SELECT scene_id,owner FROM assets WHERE id=?').get(id))},{scene_id:s,owner:'linked'});
});
test('a kept picture that was renamed since the export is still a conflict',async t=>{
 const app=await transferAppHarness(t),a=await app(),p=await project(a),s=await scene(a,p),id=await picture(a,s);
 const {bytes}=await exported(a,one(p));
 await fetch(a.url()+'/api/projects/'+p,{method:'DELETE',headers:{'x-wanderer':'1'}});
 db(a,d=>d.prepare("UPDATE assets SET name='Something else' WHERE id=?").run(id));
 const job=await imported(a,bytes,projects);
 assert.equal(job.state,'failed');assert.equal(job.preview.canImport,false);
 assert.equal(db(a,d=>d.prepare('SELECT owner FROM assets WHERE id=?').get(id).owner),'retained');
});

// 5. The same content under another id.
const sha='a'.repeat(64);
function sound(f,{id=randomUUID(),name='birdsong.wav',hash=sha,source=null}={}){
 db(f,d=>{d.prepare("INSERT INTO assets(id,name,mime,bytes,created,owner) VALUES (?,?,'audio/wav',5,1,'global')").run(id,name);
  d.prepare("INSERT INTO audio_library(id,kind,source_id,sha256,duration,status,created) VALUES (?,'audio',?,?,1,'ready',1)").run(id,source,hash);});
 return writeFile(join(f.dir,'media',id),'12345').then(()=>id);
}
const audio={kind:'workspace',selection:'specific',modules:['audio-production']};
test('an audio file both computers already have is reused, and what was made from it follows',async t=>{
 const app=await transferAppHarness(t),a=await app(),b=await app();
 const theirs=await sound(a),child=await sound(a,{name:'birdsong trimmed.wav',hash:'b'.repeat(64),source:theirs}),mine=await sound(b,{name:'my birds.wav'});
 const {bytes}=await exported(a,audio);
 const job=await imported(b,bytes,audio);
 assert.equal(job.preview.canImport,true,job.preview.message);assert.equal(job.state,'completed',job.detail);
 assert.deepEqual(db(b,d=>d.prepare('SELECT id FROM audio_library WHERE source_id IS NULL').all().map(r=>r.id)),[mine]);
 assert.equal(db(b,d=>d.prepare('SELECT source_id FROM audio_library WHERE id=?').get(child).source_id),mine);
 assert.equal(db(b,d=>d.prepare('SELECT name FROM assets WHERE id=?').get(mine).name),'my birds.wav');
 assert.equal(existsSync(join(b.dir,'media',theirs)),false);
 assert.equal(existsSync(join(b.dir,'media',child)),true);
 const again=await imported(b,bytes,audio);assert.equal(again.state,'completed',again.detail);
});
function artwork(f,id=randomUUID()){
 const asset=randomUUID();
 db(f,d=>{d.prepare("INSERT INTO assets(id,name,mime,bytes,created,owner) VALUES (?,'lantern.png','image/png',5,1,'global')").run(asset);
  d.prepare("INSERT INTO library_entries(id,asset_id,digest,role,title,license,tags,created) VALUES (?,?,'same-digest','prop','Lantern','own','[]',1)").run(id,asset);});
 return writeFile(join(f.dir,'media',asset),'12345').then(()=>id);
}
test('an Asset Library item both computers already have is reused',async t=>{
 const app=await transferAppHarness(t),a=await app(),b=await app();
 await artwork(a);const mine=await artwork(b),library={kind:'workspace',selection:'specific',modules:['asset-library']};
 const job=await imported(b,(await exported(a,library)).bytes,library);
 assert.equal(job.state,'completed',job.detail);
 assert.deepEqual(db(b,d=>d.prepare('SELECT id FROM library_entries').all().map(r=>r.id)),[mine]);
});
test('a clash that cannot be merged is named at the review step, before anything is imported',async t=>{
 const app=await transferAppHarness(t),a=await app(),b=await app();
 const seed=(f,title)=>db(f,d=>{const s='11111111-1111-4111-8111-111111111111',p=randomUUID();
  d.prepare("INSERT INTO projects(id,title,format,kind,updated) VALUES (?,?,'16:9','Folklore',1)").run(p,title);
  const cols=d.prepare('PRAGMA table_info(series)').all(),row={id:s};for(const c of cols)if(c.name!=='id'&&c.notnull&&c.dflt_value===null)row[c.name]=/INT|REAL/.test(c.type)?1:'{}';
  const keys=Object.keys(row);d.prepare(`INSERT INTO series(${keys}) VALUES (${keys.map(()=>'?')})`).run(...keys.map(k=>row[k]));
  const ec=d.prepare('PRAGMA table_info(episodes)').all(),e={id:randomUUID(),series_id:s,project_id:p,season:1,number:3};for(const c of ec)if(!(c.name in e)&&c.notnull&&c.dflt_value===null)e[c.name]=/INT|REAL/.test(c.type)?1:'{}';
  const ek=Object.keys(e);d.prepare(`INSERT INTO episodes(${ek}) VALUES (${ek.map(()=>'?')})`).run(...ek.map(k=>e[k]));});
 seed(a,'Their episode three');seed(b,'My episode three');
 const body={kind:'workspace',selection:'specific',modules:['series']};
 const job=await imported(b,(await exported(a,body)).bytes,body);
 assert.equal(job.preview.canImport,false);assert.match(job.preview.message,/series episode/);
 assert.equal(job.state,'failed');assert.match(job.detail,/series episode/);
 assert.equal(db(b,d=>d.prepare('SELECT count(*) AS n FROM projects').get().n),1);
});

// 7. Read state belongs to this computer.
test('marking an imported notification as read does not block importing the package again',async t=>{
 const app=await transferAppHarness(t),a=await app(),b=await app(),p=await project(a),s=await scene(a,p),j=randomUUID();
 db(a,d=>{d.prepare("INSERT INTO jobs(id,scene_id,name,state,stage,created,updated,scope) VALUES (?,?,'Import picture','completed','Done',1,1,'scene')").run(j,s);d.prepare("INSERT INTO notices VALUES (?,?,'Picture imported','ok',1,0)").run(randomUUID(),j);});
 const {bytes}=await exported(a,one(p));
 assert.equal((await imported(b,bytes,projects)).state,'completed');
 db(b,d=>d.prepare('UPDATE notices SET seen=1').run());
 const again=await imported(b,bytes,projects);assert.equal(again.state,'completed',again.detail);
 assert.equal(db(b,d=>d.prepare("SELECT seen FROM notices WHERE job_id=?").get(j).seen),1);
});

// 8. Damage that was already there is not the package's fault.
test('an orphan row that was already in the database does not block an unrelated import',async t=>{
 const app=await transferAppHarness(t),a=await app(),b=await app(),p=await project(a);
 db(b,d=>{d.exec('PRAGMA foreign_keys=OFF');d.prepare("INSERT INTO scenes(id,project_id,title,created) VALUES (?,?,'orphan',1)").run(randomUUID(),randomUUID());});
 const job=await imported(b,(await exported(a,one(p))).bytes,projects);assert.equal(job.state,'completed',job.detail);
});
test('a package that brings its own broken reference is still refused',async t=>{
 const app=await transferAppHarness(t),a=await app(),b=await app();await project(a);
 db(b,d=>{d.exec('PRAGMA foreign_keys=OFF');d.prepare("INSERT INTO scenes(id,project_id,title,created) VALUES (?,?,'orphan',1)").run(randomUUID(),randomUUID());});
 const bytes=await crafted(a,(await exported(a,projects)).bytes,(data,manifest,record)=>{
  const values={id:'broken',project_id:'nowhere',title:'broken',created:1};
  data.tables.scenes.rows.push(Object.fromEntries(data.tables.scenes.columns.map(c=>[c,values[c]??null])));
  data.tables.projects.rows[0].premise='broken';
  record('scenes','video-projects','broken');
 });
 const job=await imported(b,bytes,projects);
 assert.equal(job.state,'failed');
 assert.equal(db(b,d=>d.prepare('SELECT count(*) AS n FROM projects').get().n),0);
});

// 9. A finished restore says so.
test('state says when a restart is needed, and the event stream stays open to deliver it',async t=>{
 const app=await transferAppHarness(t),a=await app(),b=await app();await project(a);
 assert.equal((await b.get('/state')).body.needsRestart,false);
 assert.equal((await imported(b,(await exported(a)).bytes)).state,'completed');
 assert.equal((await b.get('/state')).body.needsRestart,true);
 await b.restart();
 assert.equal((await b.get('/state')).body.needsRestart,false);
});

// 10. Saved exports can be removed.
test('saved exports are listed with their size and deleted only when asked',async t=>{
 const app=await transferAppHarness(t),a=await app();await project(a);
 const first=await exported(a),second=await exported(a,projects);
 await a.restart();
 const listed=(await a.get('/transfers/exports')).body;
 assert.deepEqual(new Map(listed.map(e=>[e.id,[e.kind,e.bytes]])),new Map([[first.id,['workspace',first.bytes.length]],[second.id,['projects',second.bytes.length]]]));
 assert.equal((await a.post('/transfers/exports/delete',{id:'../wanderer'})).status,400);
 assert.equal((await a.post('/transfers/exports/delete',{id:randomUUID()})).status,404);
 assert.equal((await a.post('/transfers/exports/delete',{id:first.id})).status,200);
 assert.deepEqual((await readdir(join(a.dir,'transfers'))).filter(n=>n.endsWith('.wanderhub')),[second.id+'.wanderhub']);
});

// 11. Half-made exports are cleared at startup.
test('a working folder left by an export that was killed is removed at startup',async t=>{
 const app=await transferAppHarness(t),a=await app();
 const dir=join(a.dir,'transfers','.work-Ab12Cd');await mkdir(dir,{recursive:true});await writeFile(join(dir,'package.part'),'half');
 await a.restart();
 assert.equal(existsSync(dir),false);
});

test('a folder WanderHub does not know stops neither a full backup nor a full restore, and is named',{timeout:60_000},async t=>{
 const app=await transferAppHarness(t),a=await app(),b=await app();await project(a,'Kept');
 for(const f of [a,b]){await mkdir(join(f.dir,'backups'));await writeFile(join(f.dir,'backups','mine.json'),'mine');}
 const made=await exported(a),said=(await a.get('/transfers/history')).body.find(x=>x.job_id===made.id);
 assert.match(JSON.stringify(said),/Not made by WanderHub, so not included: backups\./);
 assert.ok(!made.bytes.includes('mine.json'));
 const restored=await imported(b,made.bytes);assert.equal(restored.state,'completed',restored.detail);
 assert.equal(await readFile(join(b.dir,'backups','mine.json'),'utf8'),'mine');
 // Leaving out something inside WanderHub's own folders would lose work, so that still stops the backup.
 assert.deepEqual(['media','media/x','exports','wanderer.sqlite','backups','note.txt'].map(holdsContent),[true,true,true,true,false,false]);
});

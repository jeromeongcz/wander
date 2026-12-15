import assert from 'node:assert/strict';
import {copyFile,mkdtemp,readdir,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {test} from 'node:test';
import {createStore} from '../app/server/store.mjs';
import {retireGeneration,retiredTables} from '../app/server/retire-generation.mjs';
import {app} from './helpers/app-fixtures.mjs';

// A database as the last version with image generation left it: queue tables, a finished job and two unfinished ones.
async function oldDatabase(t){
  const dir=await mkdtemp(join(tmpdir(),'wanderer-retire-'));t.after(()=>rm(dir,{recursive:true,force:true}));
  const file=join(dir,'wanderer.sqlite'),store=createStore(file);
  store.exec(`CREATE TABLE imagegen_jobs (job_id TEXT PRIMARY KEY REFERENCES jobs(id), request TEXT NOT NULL, current_index INTEGER NOT NULL DEFAULT 0, prompt_id TEXT, client_id TEXT NOT NULL);
    CREATE TABLE imagegen_image_tasks (job_id TEXT NOT NULL, task_index INTEGER NOT NULL, state TEXT NOT NULL, PRIMARY KEY(job_id,task_index));
    CREATE TABLE imagegen_dispatch_evidence (prompt_id TEXT PRIMARY KEY, job_id TEXT NOT NULL);
    CREATE TABLE imagegen_inspections (id TEXT PRIMARY KEY, project_id TEXT NOT NULL);
    CREATE TABLE imagegen_job_retries (parent_id TEXT PRIMARY KEY, retry_id TEXT NOT NULL);
    CREATE TABLE imagegen_unresolved (job_id TEXT PRIMARY KEY, prompt_id TEXT NOT NULL);
    CREATE TABLE imagegen_settings (id INTEGER PRIMARY KEY CHECK(id=1), data TEXT NOT NULL);
    CREATE TABLE imagegen_results (id TEXT PRIMARY KEY REFERENCES assets(id), job_id TEXT NOT NULL, scene_id TEXT NOT NULL, project_id TEXT NOT NULL, state TEXT NOT NULL, meta TEXT NOT NULL, created INTEGER NOT NULL);
    PRAGMA foreign_keys=OFF;
    INSERT INTO projects (id,title,format,kind,premise,updated) VALUES ('p','Forest','9:16','Folklore','A forest',1);
    INSERT INTO scenes (id,project_id,title,created) VALUES ('s','p','Ridge',1);
    INSERT INTO imagegen_results VALUES ('r','done','s','p','candidate','{}',1);
    INSERT INTO imagegen_settings VALUES (1,'{}');`);
  for(const [id,state] of [['done','completed'],['live','running'],['waiting','queued']]){
    store.run('INSERT INTO jobs(id,scene_id,name,state,stage,done,total,created,updated,detail) VALUES (?,?,?,?,?,?,?,?,?,?)',id,'s','Generate pictures',state,'Image 1',0,2,1,1,null);
    store.run("INSERT INTO imagegen_jobs VALUES (?,'{}',0,NULL,'c')",id);
  }
  store.close();
  return {dir,file};
}
const tables=store=>store.all("SELECT name FROM sqlite_master WHERE type='table' ORDER BY name").map(row=>row.name);
const snapshot=store=>({tables:tables(store),jobs:store.all('SELECT id,state FROM jobs ORDER BY id'),notices:store.all('SELECT job_id FROM notices'),version:store.get('PRAGMA user_version').user_version});

test('upgrading backs up, closes unfinished image jobs, drops the queue tables and keeps pictures and history',async t=>{
  const {dir,file}=await oldDatabase(t),store=createStore(file);t.after(()=>store.close());
  const before=snapshot(store);
  const backup=await retireGeneration(store,dir);
  const after=snapshot(store);
  assert.deepEqual(after.tables.filter(name=>retiredTables.includes(name)),[]);
  assert.equal(after.version,6);
  assert.deepEqual(after.jobs.map(j=>[j.id,j.state]),[['done','completed'],['live','interrupted'],['waiting','interrupted']]);
  assert.equal(after.notices.length,2);
  assert.equal(store.get('SELECT COUNT(*) n FROM imagegen_results').n,1);
  const kept=createStore(backup);assert.deepEqual(snapshot(kept).tables,before.tables);kept.close();

  // A second start finds nothing to do and writes no second backup.
  assert.equal(await retireGeneration(store,dir),null);
  assert.deepEqual(snapshot(store),after);
  assert.equal((await readdir(join(dir,'db-backups'))).filter(name=>name.endsWith('.sqlite')).length,1);
});

test('a failed migration leaves the database unchanged, and the backup restores it',async t=>{
  const {dir,file}=await oldDatabase(t);
  let store=createStore(file);
  const before=snapshot(store);
  let drops=0;
  const failing={...store,run:(sql,...values)=>{if(sql.startsWith('DROP TABLE')&&++drops===3)throw new Error('disk full');return store.run(sql,...values);}};
  await assert.rejects(retireGeneration(failing,dir),/disk full/);
  assert.deepEqual(snapshot(store),before);

  // Migrate for real, then roll back the way the notes say: stop, copy the backup over the database, start.
  const backup=await retireGeneration(store,dir);
  store.close();
  for(const suffix of ['-wal','-shm'])await rm(file+suffix,{force:true});
  await copyFile(backup,file);
  store=createStore(file);t.after(()=>store.close());
  assert.deepEqual(snapshot(store),before);
});

test('a new workspace needs no backup',async t=>{
  const dir=await mkdtemp(join(tmpdir(),'wanderer-fresh-'));t.after(()=>rm(dir,{recursive:true,force:true}));
  const f=await app(t,{dir});await f.stop();
  const store=createStore(join(dir,'wanderer.sqlite'));t.after(()=>store.close());
  assert.deepEqual(tables(store).filter(name=>retiredTables.includes(name)),[]);
  assert.equal(store.get('PRAGMA user_version').user_version,6);
  await assert.rejects(readdir(join(dir,'db-backups')),{code:'ENOENT'});
});

test('the server upgrades an old workspace at startup',async t=>{
  const {dir,file}=await oldDatabase(t);
  const f=await app(t,{dir});
  const state=await f.state();
  assert.equal(state.jobs.find(j=>j.id==='live').state,'interrupted');
  await f.stop();
  const store=createStore(file);t.after(()=>store.close());
  assert.equal(store.get('PRAGMA user_version').user_version,6);
});

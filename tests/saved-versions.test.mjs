// Each drawing is stored once, and every saved version of a plan still reads back exactly as it was saved.
import assert from 'node:assert/strict';
import test from 'node:test';
import {existsSync} from 'node:fs';
import {mkdtemp,readFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {DatabaseSync} from 'node:sqlite';
import {createStore} from '../app/server/store.mjs';
import {dropOldVersions,packVersion,readVersion,saveVersion,savedVersionTables,shrinkHistory} from '../app/server/creative/saved-versions.mjs';
import {stickProject} from './helpers/stick-project.mjs';
import {transferAppHarness} from './helpers/transfers-app.mjs';
import {until} from './helpers/app-fixtures.mjs';

const drawing=(id,size=20)=>({id,name:'Place '+id,shapes:[{type:'path',d:'M0 0'.padEnd(size,' L1 1')}]});
const draftOf=(title,...models)=>({schemaVersion:2,title,stickDesigns:{characters:[{id:'c'}],models,movements:[]},scenes:[]});
const sql=(dir,fn)=>{const db=new DatabaseSync(join(dir,'wanderer.sqlite'));try{return fn(db);}finally{db.close();}};
async function history(t){
  const dir=await mkdtemp(join(tmpdir(),'wanderer-versions-')),store=createStore(join(dir,'wanderer.sqlite'));
  t.after(async()=>{store.close();await rm(dir,{recursive:true,force:true});});
  store.exec(`CREATE TABLE creative_history(project_id TEXT NOT NULL REFERENCES projects(id),version INTEGER NOT NULL,draft TEXT NOT NULL,approved INTEGER,created INTEGER NOT NULL,PRIMARY KEY(project_id,version));${savedVersionTables}`);
  for(const id of ['p','q'])store.run("INSERT INTO projects(id,title,format,kind,updated) VALUES (?,'P','16:9','Folklore',1)",id);
  const text=(version,id='p')=>store.get('SELECT draft FROM creative_history WHERE project_id=? AND version=?',id,version).draft;
  return {dir,store,text,read:(version,id='p')=>readVersion(store,id,text(version,id)),drawings:(id='p')=>store.all('SELECT hash FROM creative_history_drawings WHERE project_id=?',id).length};
}

test('versions share their drawings, and a drawing leaves with the last version that uses it',async t=>{
  const {store,text,read,drawings}=await history(t),home=drawing('home'),yard=drawing('yard');
  saveVersion(store,'p',{version:1,approved:7,draft:draftOf('First',home,yard)},1);
  store.run("INSERT INTO creative_history VALUES ('p',2,'{damaged',NULL,1)");
  for(let v=3;v<=33;v++)saveVersion(store,'p',{version:v,approved:null,draft:draftOf('Version '+v,v===3?drawing('old'):home)},1);
  saveVersion(store,'q',{version:1,approved:null,draft:draftOf('Other',home)},1);
  assert.equal(drawings(),3);assert.doesNotMatch(text(33),/M0 0/);
  assert.equal(JSON.stringify(read(1)),JSON.stringify(draftOf('First',home,yard)));
  dropOldVersions(store,'p');
  assert.deepEqual(store.all("SELECT version FROM creative_history WHERE project_id='p' ORDER BY version LIMIT 2").map(r=>r.version),[1,4],'the last approved version and the newest 30');
  assert.equal(drawings(),2,'the drawing only version 3 used is gone');assert.equal(drawings('q'),1,'another project keeps its own');
  assert.deepEqual(read(1).stickDesigns.models,[home,yard]);assert.deepEqual(read(33).stickDesigns.models,[home]);
  saveVersion(store,'p',{version:33,approved:null,draft:draftOf('Changed')},1);assert.equal(read(33).title,'Version 33','a saved version is never replaced');
  store.run('DELETE FROM creative_history_drawings');assert.throws(()=>read(33),/drawing of this saved version is missing/);
});

test('a plan without drawings, or saved before this, reads as it is',async t=>{
  const {store}=await history(t);
  for(const draft of [{title:'No designs'},{title:'None yet',stickDesigns:null},draftOf('Inline',drawing('home'))])assert.deepEqual(readVersion(store,'p',JSON.stringify(draft)),draft);
  assert.equal(packVersion({title:'No designs'}).drawings.size,0);
});

test('old versions are made smaller once, after a copy, and read back the same',async t=>{
  const {dir,store,text,read,drawings}=await history(t),big=drawing('home',1_200_000),add=(v,draft)=>store.run("INSERT INTO creative_history VALUES ('p',?,?,NULL,1)",v,draft);
  const originals=[1,2,3].map(v=>JSON.stringify(draftOf('Version '+v,big)));originals.forEach((d,i)=>add(i+1,d));
  const spaced=JSON.stringify(draftOf('Spaced',big),null,1),damaged='{"title":'.padEnd(1_100_000,'x');add(4,spaced);add(5,damaged);
  assert.equal(await shrinkHistory(store,dir),3);
  originals.forEach((d,i)=>{assert.equal(JSON.stringify(read(i+1)),d);assert.ok(text(i+1).length<1000);});
  assert.equal(drawings(),1);assert.equal(text(4),spaced);assert.equal(text(5),damaged);
  const copy=join(dir,'db-backups','before-smaller-history.sqlite'),kept=new DatabaseSync(copy,{readOnly:true});
  assert.deepEqual(kept.prepare('SELECT draft FROM creative_history ORDER BY version LIMIT 3').all().map(r=>r.draft),originals);kept.close();
  await rm(copy);assert.equal(await shrinkHistory(store,dir),0);assert.equal(existsSync(copy),false,'nothing to do, so no second copy');
});

test('in the app: a drawn place is stored once, an older version is restored with it, and deleting the project removes it',async t=>{
  const f=await stickProject(t),place='place-'+(await f.doc()).draft.environments[0].identity.id;
  await f.ok(`/projects/${f.id}/creative/generate`,{version:(await f.doc()).version,stage:'stick-design',designIds:[place]},202);
  await until(async()=>(await f.doc()).draft.stickDesigns?.models?.some(m=>m.id===place),'the place was not drawn');
  await until(async()=>!(await f.ok('/state')).jobs.some(j=>j.state==='running'),'the job did not end');
  if((await f.doc()).approved)await f.ok(`/projects/${f.id}/creative/unlock`,{version:(await f.doc()).version});
  const drawn=await f.doc();
  for(let i=0;i<2;i++){const c=await f.doc();await f.ok(`/projects/${f.id}/creative/draft`,{version:c.version,draft:c.draft});}
  const rows=sql(f.dir,db=>({versions:db.prepare('SELECT draft FROM creative_history WHERE version>=?').all(drawn.version).map(r=>r.draft),drawings:db.prepare('SELECT count(*) n FROM creative_history_drawings').get().n}));
  assert.equal(rows.versions.length,3);assert.equal(rows.drawings,drawn.draft.stickDesigns.models.length);
  for(const v of rows.versions)assert.ok(JSON.parse(v).stickDesigns.models.every(m=>Object.keys(m).join()==='savedDrawing'));
  const now=await f.doc(),back=await f.ok(`/projects/${f.id}/creative/restore`,{version:now.version,restoreVersion:drawn.version});
  assert.equal(back.version,now.version+1);assert.deepEqual(back.draft.stickDesigns.models,drawn.draft.stickDesigns.models);
  assert.equal((await fetch(new URL('/api/projects/'+f.id,f.url),{method:'DELETE',headers:{'x-wanderer':'1'}})).status,200);
  assert.equal(sql(f.dir,db=>db.prepare('SELECT count(*) n FROM creative_history_drawings').get().n),0);
});

test('a project package brings its drawings, and an older package matches the same versions here',async t=>{
  const make=await transferAppHarness(t),a=await make(),b=await make(),c=await make(),id=(await a.post('/projects',{title:'Village',kind:'Folklore',format:'16:9'})).body.id;
  const body={kind:'projects',selection:'specific',ids:[id]},draft=draftOf('Village',drawing('home'));
  const done=async(f,r)=>{assert.equal(r.status,202,JSON.stringify(r.body));return until(async()=>{const j=(await f.get('/transfers/history')).body.find(x=>x.job_id===r.body.jobId);return j&&j.state!=='running'&&j;},'transfer timeout');};
  const pack=async f=>{const r=await f.post('/transfers/export',{browser:{},...body});assert.equal((await done(f,r)).state,'completed');return readFile(join(f.dir,'transfers',r.body.jobId+'.wanderhub'));};
  const load=async(f,bytes)=>{const up=await fetch(f.url()+'/api/transfers/upload',{method:'POST',headers:{'x-wanderer':'1'},body:bytes}),got={status:up.status,body:await up.json()};await done(f,got);const job=await done(f,await f.post('/transfers/import',{...body,uploadId:got.body.jobId}));assert.equal(job.state,'completed',job.detail);};
  const reads=f=>sql(f.dir,db=>{const s={get:(q,...x)=>db.prepare(q).get(...x)};return readVersion(s,id,db.prepare('SELECT draft FROM creative_history').get().draft);});
  sql(a.dir,db=>db.prepare('INSERT INTO creative_history VALUES (?,1,?,NULL,1)').run(id,JSON.stringify(draft)));
  const old=await pack(a);await load(b,old);assert.deepEqual(reads(b),draft);
  const packed=packVersion(draft);
  sql(b.dir,db=>{db.prepare('UPDATE creative_history SET draft=?').run(packed.text);for(const [hash,text] of packed.drawings)db.prepare('INSERT INTO creative_history_drawings VALUES (?,?,?)').run(id,hash,text);});
  await load(b,old);assert.deepEqual(reads(b),draft);
  await load(c,await pack(b));assert.deepEqual(reads(c),draft);
  sql(b.dir,db=>db.prepare('UPDATE creative_history SET draft=?').run(packed.text.replace('Village','Another')));
  await assert.rejects(load(b,old),/conflict|different|already/i,'a version that really differs is still refused');
});

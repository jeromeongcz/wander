import assert from 'node:assert/strict';
import { test } from 'node:test';
import { mkdtemp, readdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { randomUUID } from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import { app } from './helpers/app-fixtures.mjs';

const get=async(f,path='')=>{const r=await fetch(f.url()+'/api/discovery/conversations'+path);return {status:r.status,body:await r.json()};};
const start=(f,text,clientKey=randomUUID())=>f.post('/discovery/conversations',{text,clientKey});
const say=(f,id,text,clientKey=randomUUID())=>f.post(`/discovery/conversations/${id}/messages`,{text,clientKey});
const remove=(f,path)=>fetch(f.url()+'/api'+path,{method:'DELETE',headers:{'x-wanderer':'1'}});

test('a discovery conversation is saved without any project and survives a restart',async t=>{
  const f=await app(t);
  const made=await start(f,'  A lighthouse keeper who hears the sea answer\nMake it quiet and strange.  ');
  assert.equal(made.status,201);
  assert.equal((await say(f,made.body.id,'More disturbing.')).status,201);
  await f.stop();await f.restart();
  const {body}=await get(f,'/'+made.body.id);
  assert.equal(body.title,'A lighthouse keeper who hears the sea answer');
  assert.deepEqual(body.messages.map(m=>[m.role,m.content]),[
    ['user','A lighthouse keeper who hears the sea answer\nMake it quiet and strange.'],['user','More disturbing.']]);
  assert.deepEqual((await get(f)).body.conversations.map(c=>c.id),[made.body.id]);
  const state=await f.state();
  assert.equal(state.projects.length,0);
  assert.equal(JSON.stringify(state).includes('lighthouse'),false,'conversations stay out of the polled state');
});

test('sending the same message again does not save it twice',async t=>{
  const f=await app(t),key=randomUUID(),next=randomUUID();
  const first=await start(f,'Three wishes, one lie.',key);
  const again=await start(f,'Three wishes, one lie.',key);
  assert.equal(again.status,200);
  assert.equal(again.body.id,first.body.id);
  assert.equal((await say(f,first.body.id,'Number three.',next)).status,201);
  assert.equal((await say(f,first.body.id,'Number three.',next)).status,200);
  assert.equal((await get(f)).body.conversations.length,1);
  assert.equal((await get(f,'/'+first.body.id)).body.messages.length,2);
});

test('conversations are renamed, searched by title or words, and deleted alone',async t=>{
  const f=await app(t);
  const a=(await start(f,'A river spirit in Cebu')).body.id;
  const b=(await start(f,'A robot gardener')).body.id;
  await say(f,b,'Give it a 100% stubborn streak.');
  await f.post('/projects',{title:'Kept',kind:'Folklore',format:'16:9'});
  assert.equal((await f.post('/discovery/conversations/'+a,{title:'River tale'})).status,200);
  const titles=async q=>(await get(f,'?q='+encodeURIComponent(q))).body.conversations.map(c=>c.title);
  assert.deepEqual(await titles('river'),['River tale']);
  assert.deepEqual(await titles('stubborn'),['A robot gardener']);
  assert.deepEqual(await titles('100%'),['A robot gardener']);
  assert.deepEqual(await titles('%'),['A robot gardener'],'a percent sign is searched as text');
  await f.post('/discovery/import',{text:JSON.stringify({reply:'',cards:[{title:'Glass Bell',premise:'It rings.',type:'Fiction'}]}),apply:true,conversationId:b,clientKey:randomUUID()});
  assert.deepEqual(await titles('glass bell'),['A robot gardener'],'card words are searched');
  assert.deepEqual(await titles('premise'),[],'card field names are not words in the card');
  assert.equal((await remove(f,'/discovery/conversations/'+b)).status,200);
  assert.deepEqual(await titles(''),['River tale']);
  assert.equal((await get(f,'/'+b)).status,404);
  assert.equal((await f.state()).projects.length,1);
});

test('bad input is refused and nothing is saved',async t=>{
  const f=await app(t);
  assert.equal((await start(f,'   ')).status,400);
  assert.equal((await start(f,'x'.repeat(4001))).status,400);
  assert.equal((await start(f,'fine','not-a-key')).status,400);
  assert.equal((await say(f,randomUUID(),'hello')).status,404);
  assert.equal((await f.post('/discovery/conversations/'+randomUUID(),{title:'x'})).status,404);
  assert.equal((await remove(f,'/discovery/conversations/'+randomUUID())).status,404);
  const bare=await fetch(f.url()+'/api/discovery/conversations',{method:'POST',headers:{'content-type':'application/json'},body:'{}'});
  assert.equal(bare.status,403);
  assert.deepEqual((await get(f)).body.conversations,[]);
});

test('an existing database is backed up once before the discovery tables are added',async t=>{
  const dir=await mkdtemp(join(tmpdir(),'wanderer-discovery-'));
  t.after(()=>rm(dir,{recursive:true,force:true}));
  const f=await app(t,{dir});
  const backups=async()=>(await readdir(join(dir,'db-backups')).catch(()=>[])).filter(name=>name.startsWith('before-story-discovery-'));
  assert.deepEqual(await backups(),[],'a new workspace needs no backup');
  await f.post('/projects',{title:'Older work',kind:'Folklore',format:'16:9'});
  await f.stop();
  const old=new DatabaseSync(join(dir,'wanderer.sqlite'));
  for(const table of ['saved','notices','jobs','revisions','messages','conversations'])old.exec('DROP TABLE discovery_'+table);
  old.close();
  await f.restart();await f.stop();await f.restart();
  const made=await backups();
  assert.equal(made.length,1);
  const copy=new DatabaseSync(join(dir,'db-backups',made[0]),{readOnly:true});
  assert.equal(copy.prepare('SELECT title FROM projects').get().title,'Older work');
  assert.equal(copy.prepare("SELECT count(*) AS n FROM sqlite_master WHERE name LIKE 'discovery_%'").get().n,0);
  copy.close();
  const live=new DatabaseSync(join(dir,'wanderer.sqlite'),{readOnly:true});
  assert.equal(live.prepare('PRAGMA user_version').get().user_version,6,'the schema version is left alone');
  for(const table of ['conversations','messages','revisions','jobs','notices','saved'].map(name=>'discovery_'+name))
    assert.deepEqual(live.prepare(`PRAGMA foreign_key_list(${table})`).all().filter(key=>!key.table.startsWith('discovery_')),[],'nothing here can be cascaded away with a project');
  live.close();
});

import test from 'node:test';
import assert from 'node:assert/strict';
import {request} from 'node:http';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {DatabaseSync} from 'node:sqlite';
import {randomUUID} from 'node:crypto';
import {app,png} from './helpers/app-fixtures.mjs';
import {start} from '../app/server/index.mjs';
import {createRemoteLogin,readRemoteAccess,trustedLocalRequest} from '../app/server/remote-access.mjs';

const sql=(f,fn)=>{const db=new DatabaseSync(join(f.dir,'wanderer.sqlite'));try{return fn(db);}finally{db.close();}};
async function fixture(t){
  const f=await app(t);
  const make=async title=>{const p=(await f.post('/projects',{title,kind:'Folklore',format:'16:9'})).body.id;return (await f.post(`/projects/${p}/scenes`,{title})).body.id;};
  const scene=await make('Owner'),other=await make('Other project');
  const bytes=png(16,16);
  const uploaded=await fetch(`${f.url()}/api/scenes/${scene}/import`,{method:'POST',headers:{'x-wanderer':'1','content-type':'image/png','x-file-name':'fixture.png'},body:bytes});
  assert.equal(uploaded.status,201);const asset=(await uploaded.json()).id;
  const remove=()=>fetch(`${f.url()}/api/assets/${asset}`,{method:'DELETE',headers:{'x-wanderer':'1'}});
  const library=async()=>{const r=await f.post(`/assets/${asset}/library`,{title:'Protected artwork',role:'Character',license:'mine',tags:[]});assert.equal(r.status,200);return r.body.id;};
  return{f,scene,other,asset,remove,library,bytes};
}

test('unused approved Library artwork cannot be deleted through its file',async t=>{
  const {f,asset,remove,library,bytes}=await fixture(t),item=await library();
  assert.equal((await f.post(`/library/${item}/approve`,{})).status,200);
  const before=await f.state(),r=await remove();assert.equal(r.status,409);assert.match((await r.json()).error,/Approved Asset Library/);
  const after=await f.state();for(const key of ['assets','library','scenes','artLayers'])assert.deepEqual(after[key],before[key]);
  assert.deepEqual(await f.file(`/assets/${asset}`),bytes);
});

test('direct references from another project protect a file even without a Library item',async t=>{
  const {f,asset,other,remove}=await fixture(t);
  sql(f,db=>db.prepare('UPDATE scenes SET asset_id=? WHERE id=?').run(asset,other));
  const before=await f.state(),r=await remove();assert.equal(r.status,409);assert.match((await r.json()).error,/Other project.*Replace/);
  const after=await f.state();assert.deepEqual(after.scenes,before.scenes);assert.deepEqual(after.assets,before.assets);
});

test('unknown asset consumers fail closed instead of being recursively deleted',async t=>{
  const {f,asset,remove}=await fixture(t);
  sql(f,db=>{db.exec('CREATE TABLE future_asset_uses(id TEXT PRIMARY KEY,asset_id TEXT REFERENCES assets(id))');db.prepare('INSERT INTO future_asset_uses VALUES (?,?)').run(randomUUID(),asset);});
  const r=await remove();assert.equal(r.status,409);assert.match((await r.json()).error,/future asset uses/);
  sql(f,db=>assert.equal(db.prepare('SELECT COUNT(*) AS n FROM future_asset_uses').get().n,1));
  assert.equal((await fetch(`${f.url()}/api/assets/${asset}`)).status,200);
});

test('a database deletion failure rolls back scene and unapproved Library changes and preserves bytes',async t=>{
  const {f,asset,remove,library,bytes}=await fixture(t);await library();
  const before=await f.state();
  sql(f,db=>db.exec("CREATE TRIGGER refuse_file_delete BEFORE DELETE ON assets BEGIN SELECT RAISE(ABORT,'injected delete failure'); END"));
  assert.equal((await remove()).status,500);
  const after=await f.state();for(const key of ['assets','library','scenes'])assert.deepEqual(after[key],before[key]);
  assert.deepEqual(await f.file(`/assets/${asset}`),bytes);
});

const host='studio.example-tailnet.ts.net',origin='https://'+host;
const env={WANDERER_REMOTE_TOKEN:'synthetic-security-test-token',WANDERER_ALLOWED_HOSTS:host,WANDERER_ALLOWED_ORIGINS:origin};
const res=()=>({writeHead(status,headers){this.status=status;this.headers=headers;},end(){}});
const loginRequest=()=>({headers:{host,origin},url:'/remote-login',method:'POST',async *[Symbol.asyncIterator](){yield new URLSearchParams({token:env.WANDERER_REMOTE_TOKEN}).toString();}});

test('remote sessions are unique, signed, host-bound and expire server-side after 30 days',async()=>{
  let time=1700000000000;
  const login=createRemoteLogin(env,readRemoteAccess(env),{now:()=>time});
  const first=res(),second=res();await login(loginRequest(),first,4318);await login(loginRequest(),second,4318);
  const cookie=first.headers['set-cookie'].split(';')[0];assert.notEqual(cookie,second.headers['set-cookie'].split(';')[0]);
  const check=async(value=cookie,h=host)=>{const r=res();const handled=await login({headers:{host:h,cookie:value},url:'/api/state',method:'GET'},r,4318);return handled?r.status:200;};
  assert.equal(await check(),200);
  assert.equal(await check(cookie,'another.example-tailnet.ts.net'),401);
  const parts=cookie.split('.');parts[0]=parts[0].replace(/\d+$/,String(Math.floor(time/1000)+60));
  assert.equal(await check(parts.join('.')),401,'changing the signed expiry is refused');
  time+=30*24*60*60*1000-1000;assert.equal(await check(),200);
  time+=1000;assert.equal(await check(),401,'expiry is enforced even if a client keeps sending the cookie');
  const legacy=res();await login({headers:{host,cookie:'wanderhub_remote=legacy-value'},url:'/api/state',method:'GET'},legacy,4318);assert.equal(legacy.status,401);
});

test('rotating the remote token invalidates an otherwise unexpired session',async()=>{
  const a=createRemoteLogin(env,readRemoteAccess(env)),r=res();await a(loginRequest(),r,4318);
  const b=createRemoteLogin({...env,WANDERER_REMOTE_TOKEN:'replacement-synthetic-token'},readRemoteAccess(env)),out=res();
  await b({headers:{host,cookie:r.headers['set-cookie'].split(';')[0]},url:'/api/events',method:'GET'},out,4318);assert.equal(out.status,401);
});

test('local authorization excludes all proxy headers and remote hostnames',()=>{
  for(const name of ['x-forwarded-for','x-forwarded-host','x-forwarded-proto','forwarded'])assert.equal(trustedLocalRequest({headers:{host:'127.0.0.1:4318',[name]:''}},4318),false);
  assert.equal(trustedLocalRequest({headers:{host}},4318),false);
  assert.equal(trustedLocalRequest({headers:{host:'localhost:4318'}},4318),true);
});

test('even a signed-in remote browser cannot configure, discover or install executable engines',async t=>{
  const dir=await mkdtemp(join(tmpdir(),'engine-local-authorization-')),s=await start({dir,port:0,remoteEnvironment:env});
  t.after(async()=>{await s.close();await rm(dir,{recursive:true,force:true});});
  const call=(path,method,headers={},body={})=>new Promise((resolve,reject)=>{const req=request({host:'127.0.0.1',port:s.port,path,method,headers:{host,origin,'x-wanderer':'1','content-type':'application/json',...headers}},r=>{let text='';r.on('data',c=>text+=c);r.on('end',()=>resolve({status:r.statusCode,headers:r.headers,text}));});req.on('error',reject);req.end(typeof body==='string'?body:JSON.stringify(body));});
  const logged=await call('/remote-login','POST',{'content-type':'application/x-www-form-urlencoded'},new URLSearchParams({token:env.WANDERER_REMOTE_TOKEN}).toString());assert.equal(logged.status,303);
  const cookie=logged.headers['set-cookie'][0].split(';')[0];
  for(const [path,method] of [['','PUT'],['/detect','POST'],['/install','POST']]){
    const r=await call('/api/audio-production/engines/zonos3'+path,method,{cookie},{dir,confirm:true});
    assert.equal(r.status,403);assert.match(r.text,/localhost WanderHub address/);
  }
  const local={host:`127.0.0.1:${s.port}`,origin:`http://127.0.0.1:${s.port}`};
  const connected=await call('/api/audio-production/engines/zonos3','PUT',local,{dir});assert.equal(connected.status,200,'explicit local Connect folder remains available');
  const db=new DatabaseSync(join(dir,'wanderer.sqlite'));try{assert.equal(JSON.parse(db.prepare("SELECT value FROM audio_production_settings WHERE key='zonos3Dir'").get().value),dir);}finally{db.close();}
});

test('legacy settings and environment paths cannot execute an engine until explicitly authorized',async t=>{
  const {createZonos3}=await import('../app/server/audio-production/engines/zonos3.mjs');
  const {mkdir,writeFile,chmod}=await import('node:fs/promises');
  const dir=await mkdtemp(join(tmpdir(),'engine-untrusted-'));t.after(()=>rm(dir,{recursive:true,force:true}));
  await mkdir(join(dir,'src','.venv','bin'),{recursive:true});
  const python=join(dir,'src','.venv','bin','python');await writeFile(python,'not a real engine');await chmod(python,0o755);
  for(const source of ['legacy setting','environment']){
    const values=new Map(source==='legacy setting'?[['zonos3Dir',dir]]:[]);let spawns=0;
    const engine=createZonos3({platform:'darwin',arch:'arm64',expected:{},settings:{get:key=>values.get(key),set:(key,value)=>value===null?values.delete(key):values.set(key,value)},env:source==='environment'?{WANDERHUB_ZONOS3_DIR:dir}:{},spawnFn:()=>{spawns++;throw new Error('must not execute');}});
    assert.equal((await engine.status()).authorizationRequired,true,source);
    await assert.rejects(engine.synthesize({ref:'unused',items:[]}),/Authorize this folder/);
    assert.equal(spawns,0);
    assert.equal((await engine.setDir(dir)).state,'ready','the local Connect/Authorize operation grants permission');
  }
});

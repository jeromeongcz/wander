import assert from 'node:assert/strict';
import test from 'node:test';
import http from 'node:http';
import {gunzipSync} from 'node:zlib';
import {mkdir,readFile,rm,writeFile} from 'node:fs/promises';
import {app} from './helpers/app-fixtures.mjs';

// WanderHub is opened from a phone over a slow link. What crosses it has to be small, and unchanged files must not cross twice.
const get=(url,headers={})=>new Promise((resolve,reject)=>{
  http.get(url,{headers},res=>{const parts=[];res.on('data',part=>parts.push(part));res.on('end',()=>resolve({status:res.statusCode,headers:res.headers,body:Buffer.concat(parts)}));}).on('error',reject);
});
const assets=new URL('../dist/assets/',import.meta.url);
async function built(t,name,text){
  await mkdir(assets,{recursive:true});
  await writeFile(new URL(name,assets),text);
  t.after(()=>rm(new URL(name,assets),{force:true}));
}

for(const [ext,type] of [['js','text/javascript'],['css','text/css']])test(`the app’s ${ext} is compressed for a browser that accepts gzip, and kept by the browser`,async t=>{
  const f=await app(t),text=`/* ${ext} */\n`.repeat(20000),name=`slow-phone-test-${process.pid}.${ext}`;
  await built(t,name,text);
  const small=await get(f.url()+'/assets/'+name,{'accept-encoding':'gzip, deflate, br'});
  assert.equal(small.status,200);
  assert.ok(small.headers['content-type'].startsWith(type));
  assert.equal(small.headers['content-encoding'],'gzip');
  assert.equal(Number(small.headers['content-length']),small.body.length);
  assert.equal(gunzipSync(small.body).toString(),text);
  assert.ok(small.body.length<text.length/5);
  assert.match(small.headers['cache-control'],/max-age=31536000, immutable/);
  assert.match(small.headers.vary,/accept-encoding/i);
  const plain=await get(f.url()+'/assets/'+name);
  assert.equal(plain.headers['content-encoding'],undefined);
  assert.equal(plain.body.toString(),text);
});

test('the page itself is checked for a new version on every visit',async t=>{
  const f=await app(t),page=await get(f.url()+'/');
  if(page.status===404)return t.skip('no build in this checkout');
  assert.equal(page.headers['cache-control'],'no-cache');
});

test('large API answers are compressed, small ones are left alone',async t=>{
  const f=await app(t);
  for(let n=0;n<30;n++)assert.equal((await f.post('/projects',{title:'A river that runs uphill '+n,kind:'Folklore',format:'16:9',premise:'Water climbs the city.'})).status,201);
  const small=await get(f.url()+'/api/state',{'accept-encoding':'gzip'});
  assert.equal(small.status,200);
  assert.equal(small.headers['content-encoding'],'gzip');
  assert.equal(JSON.parse(gunzipSync(small.body)).projects.length,30);
  const plain=await get(f.url()+'/api/state');
  assert.equal(plain.headers['content-encoding'],undefined);
  assert.equal(JSON.parse(plain.body).projects.length,30);
  const missing=await get(f.url()+'/api/nope',{'accept-encoding':'gzip'});
  assert.equal(missing.headers['content-encoding'],undefined);
  assert.deepEqual(JSON.parse(missing.body),{error:'Not found.'});
});

test('the page says it is loading before the app has arrived',async()=>{
  const html=await readFile(new URL('../index.html',import.meta.url),'utf8');
  assert.match(html,/<div id="root">[\s\S]*Loading WanderHub[\s\S]*<\/div>/);
});

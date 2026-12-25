// Rendering-style information on screen. Pictures are uploaded; no look is judged.
import assert from 'node:assert/strict';
import test from 'node:test';
import {chromium} from 'playwright-core';
import {app,job,png,until} from './helpers/app-fixtures.mjs';
import {join} from 'node:path';
import {createStore} from '../app/server/store.mjs';
import {sequenceControlFixture} from './helpers/sequence-control-fixture.mjs';

for(const width of [1440,390])test('a style change reports the pictures it outdates at '+width+'px',async t=>{
  const f=await app(t),setup=await sequenceControlFixture(f,{prepare:false,fullFrame:true,renderingStyle:'Graphic Novel Stickman'});
  // Pictures made before WanderHub stopped generating them carry their style; an upload does not. These are stamped that way.
  for(const row of (await f.get(setup.scope)).body.assets){
    const uploaded=await fetch(f.url()+'/api'+setup.scope+'/import/'+row.fingerprint,{method:'POST',headers:{'Content-Type':'image/png','X-Wanderer':'1','X-File-Name':'art.png'},body:png(32,32,{salt:row.fingerprint.charCodeAt(0)})});
    assert.equal(uploaded.status,201,await uploaded.clone().text());
  }
  const store=createStore(join(f.dir,'wanderer.sqlite'));
  for(const row of store.all('SELECT id,meta FROM imagegen_results'))store.run('UPDATE imagegen_results SET meta=? WHERE id=?',JSON.stringify({...JSON.parse(row.meta),renderingStyle:'Graphic Novel Stickman'}),row.id);
  store.close();
  for(const [path,body] of [['/prepare',{}],['/approve-frames',{}]]){
    const done=await f.post(setup.scope+path,body);assert.ok(done.status<300,path+': '+JSON.stringify(done.body));
    if(done.status===202)await until(async()=>(await job(f,done.body.id))?.state==='completed','preparing did not finish',30000);
  }
  const browser=await chromium.launch({executablePath:process.env.WANDERER_BROWSER,args:['--no-sandbox','--disable-dev-shm-usage']});
  t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width,height:900}});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto(f.url()+'/#project='+setup.id,{waitUntil:'domcontentloaded'});
  const fits=async()=>assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth)<=width,'no sideways scroll');

  // Creative Studio says what a change would leave outdated before it is saved.
  const plan=async()=>(await f.state()).creative[setup.id];
  assert.equal((await f.post('/projects/'+setup.id+'/creative/unlock',{version:(await plan()).version})).status,200);
  await page.addInitScript(id=>localStorage.setItem('wanderer.view.'+id+'.planTab','"research"'),setup.id);
  await page.reload({waitUntil:'domcontentloaded'});
  await page.getByRole('navigation',{name:'Production steps'}).getByRole('button',{name:/Creative Studio/}).click();
  await page.getByRole('button',{name:/^Bold Line Stickman/}).waitFor();
  assert.equal(await page.getByRole('group',{name:'Artwork style'}).getByRole('button').count(),9);
  await page.waitForFunction(()=>{const all=[...document.querySelectorAll('[aria-label="Artwork style"] img')];return all.length===9&&all.every(i=>i.naturalWidth>0&&i.src.startsWith('data:'))&&new Set(all.map(i=>i.src)).size===9},null,{timeout:10000});
  for(const gone of ['Genre','Visual theme'])assert.equal(await page.getByRole('group',{name:gone}).count(),0);
  await page.getByRole('group',{name:'Artwork style'}).getByRole('button',{name:/^Monochrome Stickman/}).click();
  const notice=page.getByRole('status').filter({hasText:/Everything stays in history|could not be counted/});
  await notice.waitFor({timeout:10000});
  assert.match(await notice.innerText(),/Changing to Monochrome Stickman marks .*shot picture.* as outdated/);
  await notice.scrollIntoViewIfNeeded();
  if(process.env.WANDERER_STYLE_SCREENSHOT)await page.screenshot({path:process.env.WANDERER_STYLE_SCREENSHOT+'-change-'+width+'.png'});
  await fits();
  assert.deepEqual(errors,[]);
});

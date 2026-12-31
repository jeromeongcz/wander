// Creative Studio: two independent settings, Character artwork and 3D world.
import assert from 'node:assert/strict';
import test from 'node:test';
import {chromium} from 'playwright-core';
import {app} from './helpers/app-fixtures.mjs';
import {sequenceControlFixture} from './helpers/sequence-control-fixture.mjs';

test('the 3D world is chosen apart from the character artwork, saved by name, and an older project without one stays as it was until one is chosen',async t=>{
  const f=await app(t),setup=await sequenceControlFixture(f,{prepare:false,fullFrame:true,renderingStyle:'Storytime Stickman'});
  const browser=await chromium.launch({executablePath:process.env.WANDERER_BROWSER,args:['--no-sandbox','--disable-dev-shm-usage']});
  t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width:390,height:900}});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto(f.url()+'/#project='+setup.id,{waitUntil:'domcontentloaded'});
  const plan=async()=>(await f.state()).creative[setup.id];
  assert.equal((await f.post('/projects/'+setup.id+'/creative/unlock',{version:(await plan()).version})).status,200);
  await page.addInitScript(id=>localStorage.setItem('wanderer.view.'+id+'.planTab','"research"'),setup.id);
  await page.reload({waitUntil:'domcontentloaded'});
  await page.getByRole('navigation',{name:'Production steps'}).getByRole('button',{name:/Creative Studio/}).click();
  const styles=page.getByRole('group',{name:'Character art style'}),worlds=page.getByRole('group',{name:'3D world'});
  const isidro=worlds.getByRole('button',{name:/^(?:✓ Chosen )?Bayan ng San Isidro$/});
  const town=worlds.getByRole('button',{name:'The town',exact:true});
  await isidro.waitFor();
  await town.waitFor();
  const pressed=group=>group.getByRole('button',{pressed:true}).allInnerTexts().then(t=>t.map(x=>x.trim()));
  assert.deepEqual(await pressed(worlds),[]);
  await page.locator('#brief-form').evaluate(form=>form.requestSubmit());
  await page.waitForFunction(()=>!document.querySelector('#brief-form [aria-busy="true"]'));
  assert.equal((await plan()).config.town,undefined);
  assert.equal((await plan()).config.renderingStyle,'Storytime Stickman');
  const before=await pressed(styles);
  await isidro.click();
  assert.deepEqual(await pressed(styles),before);
  await styles.getByRole('button',{name:'Cinematic Cartoon 3D',exact:true}).click();
  assert.equal(await isidro.getAttribute('aria-pressed'),'true');
  await page.locator('#brief-form').evaluate(form=>form.requestSubmit());
  for(let i=0;i<50&&(await plan()).config.town!=='built-in-isidro';i++)await new Promise(r=>setTimeout(r,100));
  assert.equal((await plan()).config.town,'built-in-isidro');
  assert.equal((await plan()).config.renderingStyle,'Cinematic Cartoon 3D');
  if(process.env.SHOTS){await worlds.scrollIntoViewIfNeeded();await page.screenshot({path:process.env.SHOTS+'/worlds-390.png'});await page.setViewportSize({width:1440,height:1000});await worlds.scrollIntoViewIfNeeded();await page.screenshot({path:process.env.SHOTS+'/worlds-1440.png'});await page.setViewportSize({width:390,height:900});}
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth)<=390);
  assert.deepEqual(errors,[]);
});

// Creative Studio: two independent settings, Character artwork and 3D world.
import assert from 'node:assert/strict';
import test from 'node:test';
import {chromium} from 'playwright-core';
import {app} from './helpers/app-fixtures.mjs';
import {sequenceControlFixture} from './helpers/sequence-control-fixture.mjs';

test('the 3D world is chosen apart from the character artwork, saved by name, and Off leaves everything as it was',async t=>{
  const f=await app(t),setup=await sequenceControlFixture(f,{prepare:false,fullFrame:true,renderingStyle:'Graphic Novel Stickman'});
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
  const styles=page.getByRole('group',{name:'Artwork style'}),worlds=page.getByRole('group',{name:'3D world'});
  await worlds.waitFor();
  assert.equal(await styles.getByRole('button').count(),9);
  assert.deepEqual(await worlds.getByRole('button').allInnerTexts().then(t=>t.map(x=>x.trim())),['Off','Sculpted Line 3D','Soft Studio 3D','Graphic Novel 3D','Minimal Monochrome 3D','Neon Silhouette 3D','Paper Model 3D','Woodcut 3D','Low Poly Storybook 3D']);
  await page.getByText('3D + 2D Character').waitFor();
  const pressed=async group=>group.getByRole('button',{pressed:true}).allInnerTexts().then(t=>t.map(x=>x.trim()));
  assert.deepEqual(await pressed(worlds),['Off'],'an old project has the world Off');
  assert.deepEqual(await pressed(styles),['Graphic Novel Stickman']);
  // World tiles preview the chosen character style: they are drawn pictures.
  await page.waitForFunction(()=>{const all=[...document.querySelectorAll('[aria-label="3D world"] img')];return all.length===9&&all.every(i=>i.src.startsWith('data:'));},null,{timeout:30000});
  // Changing the world leaves the character artwork alone, and the other way round.
  await worlds.getByRole('button',{name:'Sculpted Line 3D'}).click();
  assert.deepEqual(await pressed(styles),['Graphic Novel Stickman']);
  await styles.getByRole('button',{name:'Bold Line Stickman'}).click();
  assert.deepEqual(await pressed(worlds),['Sculpted Line 3D']);
  await page.locator('#brief-form').evaluate(form=>form.requestSubmit());
  for(let i=0;i<50&&((await plan()).config.world3d!=='Sculpted Line 3D');i++)await new Promise(r=>setTimeout(r,200));
  assert.equal((await plan()).config.world3d,'Sculpted Line 3D');
  assert.equal((await plan()).config.renderingStyle,'Bold Line Stickman');
  // Off again: the world is dropped, the character style stays.
  await worlds.getByRole('button',{name:'Off'}).click();
  await page.locator('#brief-form').evaluate(form=>form.requestSubmit());
  for(let i=0;i<50&&((await plan()).config.world3d);i++)await new Promise(r=>setTimeout(r,200));
  assert.equal((await plan()).config.world3d,undefined);
  assert.equal((await plan()).config.renderingStyle,'Bold Line Stickman');
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth)<=390);
  assert.deepEqual(errors,[]);
});

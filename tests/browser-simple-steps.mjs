import assert from 'node:assert/strict';
import test from 'node:test';
import {chromium} from 'playwright-core';
import {app} from './helpers/app-fixtures.mjs';
import {sequenceControlFixture} from './helpers/sequence-control-fixture.mjs';

// V2: Scene Production is a five-workspace execution flow. Creative planning opens the Creative Studio.
test('scene production shows five execution workspaces and planning returns to Creative Studio',async t=>{
  const f=await app(t),setup=await sequenceControlFixture(f,{fullFrame:true});
  const browser=await chromium.launch({executablePath:process.env.WANDERER_BROWSER,args:['--no-sandbox','--disable-dev-shm-usage']});
  t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width:1280,height:900}});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto(f.url()+'/#project='+setup.id,{waitUntil:'domcontentloaded'});
  const panel=page.getByRole('region',{name:'Automatic sequence production'});
  const steps=panel.locator('.seq-views.is-steps button');
  await steps.first().waitFor();
  assert.deepEqual(await steps.evaluateAll(els=>els.map(el=>el.getAttribute('aria-label'))),
    ['Reference Artwork','Artwork & Keyframes','Motion & Animation','Audio & Effects','Scene Preview & Approval']);
  const pressed=name=>panel.getByRole('button',{name,exact:true}).getAttribute('aria-pressed');
  await panel.getByRole('button',{name:'Reference Artwork',exact:true}).click();
  assert.equal(await pressed('Reference Artwork'),'true');
  await panel.getByRole('button',{name:'Artwork & Keyframes',exact:true}).click();
  assert.equal(await pressed('Artwork & Keyframes'),'true');
  // Thumbnails carry their time in the shot; the AI review opens only on request.
  const labels=await page.locator('.scene-assets-grid .frame-n').allInnerTexts();
  assert.ok(labels.length>0,'the gallery lists frames');
  assert.ok(labels.every(text=>/^Frame \d+ · [\d.]+ s$/.test(text.trim())),JSON.stringify(labels));
  // The AI review button sits on the card with no extra disclosure around it; its result opens in a popup.
  assert.equal(await page.locator('.scene-assets-grid details.frame-review').count(),0);
  assert.ok(await page.locator('.scene-assets-grid').getByRole('button',{name:/^AI review/}).first().isVisible());
  assert.equal(await page.getByRole('dialog',{name:/^AI review/}).count(),0);
  // Identity, conditioning and prompts sit in the Advanced frame tools disclosure, closed in the gallery.
  assert.equal(await page.locator('details.seq-frames').evaluate(el=>el.open),false);
  assert.equal(await pressed('Reference Artwork'),'false');
  await panel.getByRole('button',{name:'Motion & Animation',exact:true}).click();
  assert.equal(await pressed('Motion & Animation'),'true');
  await panel.getByRole('button',{name:'Audio & Effects',exact:true}).click();
  assert.equal(await pressed('Audio & Effects'),'true');
  assert.equal(await pressed('Motion & Animation'),'false');
  await panel.getByRole('button',{name:'Scene Preview & Approval',exact:true}).click();
  assert.equal(await pressed('Scene Preview & Approval'),'true');
  // Jobs and progress sit behind a disclosure that stays closed while nothing is running.
  const jobs=page.locator('details.production-jobs');
  await jobs.waitFor({state:'attached'});
  assert.equal(await jobs.evaluate(el=>el.open),false);
  // Planning is not mounted in production; the selected scene is passed by stable identity.
  assert.equal(await panel.locator('.seq-planning-editor').count(),0);
  await page.locator('[data-scene-id="'+setup.sceneId+'"]').click();
  await panel.getByRole('button',{name:'Edit Shot Plan',exact:true}).click();
  await page.locator('.creative-studio').waitFor();
  assert.equal(await page.evaluate(id=>JSON.parse(localStorage.getItem('wanderer.view.'+id+'.planSceneKey')??'null'),setup.id),'plan:'+setup.sceneId);
  assert.equal(await page.evaluate(id=>JSON.parse(localStorage.getItem('wanderer.view.'+id+'.planTab')??'null'),setup.id),'scenes');
  assert.equal(await page.locator('.seq-planning-editor').count(),0);
  assert.deepEqual(errors,[]);
});

import assert from 'node:assert/strict';
import test from 'node:test';
import {chromium} from 'playwright-core';
import {app,until} from './helpers/app-fixtures.mjs';
import {sequenceControlFixture} from './helpers/sequence-control-fixture.mjs';

// Scene Production V3, Phase 7: the final review of each shot, with a way to the place that fixes what is wrong.
const launch=()=>chromium.launch({executablePath:process.env.WANDERER_BROWSER,args:['--no-sandbox','--disable-dev-shm-usage']});
async function open(t,{viewport={width:1280,height:900}}={}){
  const f=await app(t,{creativeAdapters:{}}),setup=await sequenceControlFixture(f,{fullFrame:true,distinct:true,audio:true});
  const browser=await launch();t.after(()=>browser.close());
  const page=await browser.newPage({viewport});page.setDefaultTimeout(15000);
  const errors=[],posts=[];page.on('pageerror',e=>errors.push(e.message));
  page.on('request',r=>{if(r.method()==='POST'&&/approve/.test(r.url()))posts.push(r.url());});
  await page.goto(f.url()+'/#project='+setup.id,{waitUntil:'domcontentloaded'});
  const panel=page.getByRole('region',{name:'Automatic sequence production'});
  await page.locator('[data-scene-id="'+setup.sceneId+'"]').click();
  await page.locator('[data-shot-id="'+setup.shot.id+'"]').click();
  const stage=name=>panel.locator('.seq-views.is-steps button').filter({hasText:name});
  await stage('Scene Preview').click();
  const card=id=>panel.locator('[data-review-shot="'+id+'"]');
  return {f,setup,page,panel,stage,card,errors,posts};
}

test('each shot states its motion, audio, effects, captions and what blocks it, and never approves by itself',async t=>{
  const ui=await open(t),card=ui.card(ui.setup.shot.id);
  await card.waitFor();
  for(const name of ['Motion','Audio','Effects','Captions'])await card.getByText(name,{exact:true}).waitFor();
  await card.getByText('0 of 1 audio cues ready',{exact:false}).waitFor();
  await card.getByRole('button',{name:'Fix in Audio & Effects',exact:true}).click();
  await ui.panel.getByRole('tabpanel',{name:'Audio & Effects'}).waitFor();
  await ui.stage('Scene Preview').click();
  await ui.card(ui.setup.shot.id).getByRole('button',{name:'Scene Keyframes',exact:true}).click();
  await ui.panel.locator('.shot-keyframes').first().waitFor();
  assert.equal(ui.posts.length,0);
  assert.deepEqual(ui.errors,[]);
});

test('the review plays one shot, the whole scene or all scenes, on a phone too',async t=>{
  const ui=await open(t,{viewport:{width:375,height:800}});
  const scope=ui.panel.getByRole('group',{name:'Playback scope'});
  assert.equal(await scope.getByRole('button',{name:'This shot',exact:true}).getAttribute('aria-pressed'),'true');
  await scope.getByRole('button',{name:'Whole scene',exact:true}).click();
  await ui.panel.getByRole('button',{name:'Preview selected scene',exact:true}).waitFor();
  await until(async()=>await ui.panel.locator('[data-review-shot]').count()>=2,'the scene did not list its shots');
  await scope.getByRole('button',{name:'All scenes',exact:true}).click();
  await ui.panel.getByRole('button',{name:'Preview all scenes',exact:true}).waitFor();
  assert.equal(await ui.page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+2),true,'no sideways scrolling');
  assert.deepEqual(ui.errors,[]);
});

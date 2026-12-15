import assert from 'node:assert/strict';
import test from 'node:test';
import {chromium} from 'playwright-core';
import {app,until} from './helpers/app-fixtures.mjs';
import {sequenceControlFixture} from './helpers/sequence-control-fixture.mjs';

// Scene Production V3, Phase 4: a simple Motion & Animation tab over the existing camera adjustment model.
const launch=()=>chromium.launch({executablePath:process.env.WANDERER_BROWSER,args:['--no-sandbox','--disable-dev-shm-usage']});
async function open(t,{viewport={width:1280,height:900}}={}){
  const f=await app(t,{creativeAdapters:{}}),setup=await sequenceControlFixture(f,{fullFrame:true,distinct:true});
  const browser=await launch();t.after(()=>browser.close());
  const page=await browser.newPage({viewport});page.setDefaultTimeout(15000);
  const errors=[],posts=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto(f.url()+'/#project='+setup.id,{waitUntil:'domcontentloaded'});
  const panel=page.getByRole('region',{name:'Automatic sequence production'});
  await page.locator('[data-scene-id="'+setup.sceneId+'"]').click();
  await page.locator('[data-shot-id="'+setup.shot.id+'"]').click();
  await panel.getByRole('button',{name:'Scene Editor',exact:true}).click();
  const motion=panel.getByRole('tabpanel',{name:'Motion & Animation'});
  const player=panel.locator('.playback-workspace .shot-player');
  await player.locator('canvas.sequence-preview').waitFor();
  const position=player.getByLabel('Preview timeline',{exact:true});
  const picture=async()=>{await page.waitForTimeout(250);return player.locator('canvas.sequence-preview').evaluate(c=>c.toDataURL());};
  const adjustment=async()=>(await f.get(setup.scope)).body.adjustments[setup.camera];
  const record=()=>page.on('request',r=>{if(r.method()==='POST')posts.push(r.url());});
  return {f,setup,page,panel,motion,player,position,picture,adjustment,errors,posts,record};
}

test('the tab names the shot, its motion source and planned movement, with advanced settings closed',async t=>{
  const ui=await open(t);
  await ui.motion.getByRole('heading',{name:'Camera movement · Shot 1 · Full-body tracking'}).waitFor();
  await ui.motion.getByText('Active motion source',{exact:true}).waitFor();
  assert.match(await ui.motion.locator('.motion-source').textContent(),/Intentional still|Supported procedural movement/);
  assert.deepEqual(await ui.motion.getByRole('group',{name:'Camera movement'}).getByRole('button').allTextContents(),
    ['As planned','Static','Slow zoom in','Slow zoom out','Pan left','Pan right','Tilt up','Tilt down','Subtle handheld']);
  assert.equal(await ui.motion.getByRole('slider',{name:'Motion intensity'}).inputValue(),'100');
  await ui.motion.getByText('100% is the planned intensity.').waitFor();
  await ui.motion.getByRole('region',{name:'Motion review'}).waitFor();
  assert.equal(await ui.motion.getByRole('region',{name:'Motion timeline'}).isVisible(),false,'advanced settings start closed');
  assert.equal(await ui.motion.getByLabel('Planned keyframes',{exact:true}).count(),0,'the keyframe list is not repeated');
  assert.deepEqual(ui.errors,[]);
});

test('a preset previews without saving, saves on request, and resets to planned',async t=>{
  const ui=await open(t);
  const frames=async()=>JSON.stringify((await ui.f.get(ui.setup.scope)).body.assets.map(row=>[row.fingerprint,row.lifecycle.approved,row.binding]));
  const artwork=await frames();
  await ui.position.fill('4');
  const planned=await ui.picture();
  ui.record();
  const preset=name=>ui.motion.getByRole('group',{name:'Camera movement'}).getByRole('button',{name,exact:true});
  await preset('Slow zoom in').click();
  await ui.motion.getByText('Previewing an unsaved change.').waitFor();
  assert.notEqual(await ui.picture(),planned,'the preview shows the preset');
  assert.equal(Number(await ui.position.inputValue()),4,'the playhead stays');
  await ui.motion.getByRole('slider',{name:'Motion intensity'}).fill('150');
  assert.deepEqual(ui.posts,[],'previewing sends nothing');
  assert.equal(await ui.adjustment(),undefined);

  await ui.motion.getByRole('button',{name:'Save changes',exact:true}).click();
  await until(async()=>(await ui.adjustment())?.camera,'the camera change was not saved');
  const saved=await ui.adjustment();
  assert.equal(saved.intensity,1.5);assert.ok(Math.abs(saved.camera.zoom-.18)<1e-6);
  assert.equal(ui.posts.filter(url=>url.endsWith('/adjust-motion')).length,1);
  assert.equal(await frames(),artwork,'approved artwork is untouched');
  await ui.motion.getByText('Previewing an unsaved change.').waitFor({state:'detached'});
  await ui.page.reload({waitUntil:'domcontentloaded'});
  await preset('Slow zoom in').waitFor();
  await until(async()=>await preset('Slow zoom in').getAttribute('aria-pressed')==='true','the saved preset is not shown');

  await ui.motion.getByRole('button',{name:'Reset to planned',exact:true}).click();
  await until(async()=>(await ui.adjustment())===undefined,'the adjustment was not removed');
  await until(async()=>await preset('As planned').getAttribute('aria-pressed')==='true','reset is not shown');
  assert.equal(await ui.motion.getByRole('slider',{name:'Motion intensity'}).inputValue(),'100');
  assert.deepEqual(ui.errors,[]);
});

test('advanced settings keep the timeline and exact controls, and a scene asks for a shot',async t=>{
  const ui=await open(t,{viewport:{width:375,height:800}});
  await ui.motion.getByText('Advanced motion settings',{exact:true}).click();
  await ui.motion.getByRole('region',{name:'Motion timeline'}).waitFor();
  assert.equal(await ui.page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+2),true,'no sideways scrolling');
  await ui.page.locator('[data-scene-id="'+ui.setup.sceneId+'"]').click();
  await ui.motion.getByText('Choose a shot to change its camera movement.').waitFor();
  assert.deepEqual(ui.errors,[]);
});

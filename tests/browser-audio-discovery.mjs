import test from 'node:test';
import assert from 'node:assert/strict';
import {chromium} from 'playwright-core';
import {app} from './helpers/app-fixtures.mjs';
import {fakeOpenverse,listener,model} from './helpers/fake-openverse.mjs';
import {sequenceControlFixture} from './helpers/sequence-control-fixture.mjs';

for(const [name,viewport] of [['phone',{width:390,height:844}],['computer',{width:1360,height:860}]])test(`Audio Discovery on a ${name}: ask the AI, listen, save, and search for a scene`,async t=>{
  fakeOpenverse(t);const f=await app(t,{creativeAdapters:{Codex:listener([])}}),setup=await sequenceControlFixture(f,{fullFrame:true,distinct:true});
  assert.equal((await f.post('/ai/routes',{default:{provider:'Codex',model:model.id,reasoning:'default'},overrides:{}})).status,200);
  const browser=await chromium.launch({executablePath:process.env.WANDERER_BROWSER,args:['--no-sandbox','--autoplay-policy=no-user-gesture-required']});t.after(()=>browser.close());
  const page=await browser.newPage({viewport}),errors=[];page.on('pageerror',e=>errors.push(e.message));
  const shot=async part=>{assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),part+' fits');if(process.env.ACCEPT_OUT)await page.screenshot({path:`${process.env.ACCEPT_OUT}/discovery-${name}-${part}.png`});};
  await page.goto(f.url());await page.getByRole('navigation',{name:'Main navigation'}).getByRole('button',{name:'Audio Production',exact:true}).click();await page.getByRole('tab',{name:'Discovery',exact:true}).click();
  await page.getByLabel('What do you need?').fill('malungkot na gitara');await shot('empty');
  await page.getByRole('button',{name:'Search with AI'}).click();const dialog=page.getByRole('dialog',{name:'Search with AI?'});await dialog.getByText(/Up to 2 requests/).waitFor();await dialog.getByRole('button',{name:'Yes, use AI'}).click();
  const results=page.getByRole('region',{name:'Found audio'}),card=title=>results.getByRole('listitem',{name:title,exact:true});await results.getByText('Results for “malungkot na gitara”').waitFor();
  const song=card('Sad guitar');await song.getByText('It is close and clear.').waitFor();assert.equal(await song.getByRole('button',{name:'Sad',exact:true}).getAttribute('aria-pressed'),'true');
  assert.equal(await song.locator('audio').evaluate(a=>new Promise((yes,no)=>{a.onplaying=()=>yes('plays');a.onerror=()=>no(new Error('cannot play'));void a.play();})),'plays');
  await card('Guitar 1').getByRole('button',{name:'Skip'}).click();await results.getByText('Skipped “Guitar 1”').waitFor();
  await song.scrollIntoViewIfNeeded();await shot('results');await song.getByRole('button',{name:'Save to Assets'}).click();await song.getByText('In Assets').waitFor();await song.getByRole('button',{name:'Copy credit'}).waitFor();
  assert.deepEqual((await f.get('/audio-production/library')).body.map(e=>e.name).filter(n=>!n.startsWith('Built-in: ')),['Sad guitar.wav']);
  await page.locator('.found-video select').selectOption(setup.id);await page.getByRole('button',{name:'Suggest sounds'}).click();await page.getByRole('dialog').getByRole('button',{name:'Yes, use AI'}).click();
  await page.getByText('Rooster at dawn').waitFor();await page.getByRole('list',{name:'Suggested sounds'}).scrollIntoViewIfNeeded();await shot('video');
  await page.getByRole('button',{name:'Search for Rooster at dawn'}).click();await results.getByText('Results for “Rooster at dawn”').waitFor();await card('Rooster near').waitFor();
  assert.deepEqual(errors,[]);
});

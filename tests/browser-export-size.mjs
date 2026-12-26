// The resolution chosen in Video settings is kept for its project after a page reload.
import assert from 'node:assert/strict';
import test from 'node:test';
import {chromium} from 'playwright-core';
import {stickProject} from './helpers/stick-project.mjs';

test('the chosen resolution survives a reload, for its own project only',{timeout:60_000},async t=>{
  const f=await stickProject(t,{shots:2,server:{remoteEnvironment:{}}});await f.compose();await f.ok('/projects/'+f.id,{step:3});
  const browser=await chromium.launch({executablePath:process.env.WANDERER_BROWSER,args:['--no-sandbox','--disable-dev-shm-usage']});t.after(()=>browser.close());
  const page=await browser.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));page.setDefaultTimeout(12_000);
  const size=page.getByLabel('Export resolution'),open=async()=>{await page.reload({waitUntil:'domcontentloaded'});await page.locator('.publish-settings summary').first().click();return size.inputValue();};
  const key='wanderer.view.'+f.id+'.exportSize';
  await page.goto(f.url+'/#project='+f.id);assert.equal(await open(),'1080p','no choice yet');
  await size.selectOption('240p');assert.equal(await open(),'240p');
  await size.selectOption('720p');assert.equal(await open(),'720p');
  assert.deepEqual(await page.evaluate(()=>Object.keys(localStorage).filter(k=>k.endsWith('.exportSize'))),[key]);
  await page.evaluate(k=>localStorage.setItem(k,'"9000p"'),key);assert.equal(await open(),'1080p','a damaged choice is ignored');
  assert.deepEqual(errors,[]);
});

// A workspace request that hangs for good (a phone switching networks) must not stop the page from loading its state.
import assert from 'node:assert/strict';
import test from 'node:test';
import {chromium} from 'playwright-core';
import {stickProject} from './helpers/stick-project.mjs';

test('a hung state request is dropped and the page loads on the next try',async t=>{
  const f=await stickProject(t);
  const browser=await chromium.launch({executablePath:process.env.WANDERER_BROWSER,args:['--no-sandbox','--disable-dev-shm-usage']});
  t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width:390,height:800}});
  let hung=0;
  await page.route('**/api/state**',route=>{if(hung++===0)return;void route.continue();});
  await page.goto(f.url+'/#project='+f.id,{waitUntil:'domcontentloaded'});
  await page.getByRole('navigation',{name:'Production steps'}).waitFor({timeout:40000});
  assert.ok(hung>=2,'the page asked again after the first request hung');
});

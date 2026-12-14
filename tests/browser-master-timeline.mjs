import assert from 'node:assert/strict';
import test from 'node:test';
import {chromium} from 'playwright-core';
import {app} from './helpers/app-fixtures.mjs';
import {sequenceControlFixture} from './helpers/sequence-control-fixture.mjs';

// CR-017 (graphical master timeline): the strip shows each shot at its trimmed share of the video, follows trim edits, and
// returns to the previous state with Undo. The project is at Video Production (step 2), where the editor is shown.
test('the master timeline strip follows trim edits and Undo in Video Production',async t=>{
  const f=await app(t),setup=await sequenceControlFixture(f,{shotLengths:[4,3,3,2],duration:12});
  const review=await f.post(`/projects/${setup.id}/sequences/preview`,{all:true,fps:30});
  assert.equal(review.status,200,JSON.stringify(review.body).slice(0,300));
  assert.equal((await f.post(`/projects/${setup.id}/sequences/approve-shots`,{expectedVersions:review.body.reviewVersions,fps:30})).status,200);
  assert.equal((await f.post(`/projects/${setup.id}/compose/approve`,{fps:30})).status,200);
  assert.equal((await f.post('/projects/'+setup.id,{step:2})).status,200);
  const browser=await chromium.launch({executablePath:process.env.WANDERER_BROWSER,args:['--no-sandbox','--disable-dev-shm-usage']});
  t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width:1280,height:900}});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto(f.url()+'/#project='+setup.id,{waitUntil:'domcontentloaded'});
  await page.getByText('Multitrack timeline',{exact:true}).click();
  const strip=page.locator('.master-timeline');
  await strip.waitFor();
  const widths=()=>page.locator('.master-segment').evaluateAll(els=>els.map(el=>parseFloat(el.style.width)));
  assert.equal(await strip.getAttribute('aria-label'),'Master timeline, 12.00 seconds');
  assert.deepEqual((await widths()).map(w=>+w.toFixed(2)),[33.33,25,25,16.67]);
  // Trim the first shot to 2 seconds: the strip now totals 10 seconds and the first shot takes 20%.
  await page.getByLabel(/trim end/).first().fill('2');
  assert.equal(await strip.getAttribute('aria-label'),'Master timeline, 10.00 seconds');
  assert.deepEqual((await widths()).map(w=>+w.toFixed(2)),[20,30,30,20]);
  await page.getByRole('button',{name:'Undo',exact:true}).click();
  assert.equal(await strip.getAttribute('aria-label'),'Master timeline, 12.00 seconds');
  assert.deepEqual(errors,[]);
});

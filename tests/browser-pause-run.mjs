// Projects: Pause and Info beside Cancel while a video is made, on a phone and a computer.
import assert from 'node:assert/strict';
import test from 'node:test';
import {chromium} from 'playwright-core';
import {heldRun} from './helpers/held-run.mjs';

for(const [where,viewport] of [['phone',{width:390,height:844}],['computer',{width:1366,height:850}]])test('a running video tells what it does, is paused and can go on, on a '+where,{timeout:60_000},async t=>{
  const f=await heldRun(t,{scenes:2});await f.begin();await f.asked(1);f.answer();await f.asked(2);
  const browser=await chromium.launch({executablePath:process.env.WANDERER_BROWSER,args:['--no-sandbox']});t.after(()=>browser.close());
  const page=await browser.newPage({viewport}),errors=[];page.on('pageerror',e=>errors.push(e.message));page.setDefaultTimeout(15_000);
  await page.goto(f.url()+'/',{waitUntil:'domcontentloaded'});await page.getByRole('navigation',{name:'Main navigation'}).getByRole('button',{name:'Projects'}).click();
  const tile=page.locator('.project-tile').first(),pause=tile.getByRole('button',{name:'Pause',exact:true}),cancel=tile.getByRole('button',{name:'Cancel'}),shot=async name=>{if(process.env.ACCEPT_OUT)await tile.locator('.auto-run').screenshot({path:`${process.env.ACCEPT_OUT}/pause-${where}-${name}.png`});};
  await pause.waitFor();const [a,b]=[await pause.boundingBox(),await cancel.boundingBox()];assert.ok(Math.abs(a.y-b.y)<2&&a.x<b.x&&a.height>=40,'side by side');await shot('running');
  // Info shows what is going on now and what is done, and stays current while it is open.
  const info=tile.getByRole('button',{name:/^Info/}),box=page.getByRole('dialog',{name:'Grove',exact:true}),step=name=>box.locator('.run-steps>li').filter({has:page.locator('strong',{hasText:new RegExp('^'+name+'$')})});
  assert.equal(await tile.getByText('What it did').count(),0);{const [c,i]=[await cancel.boundingBox(),await info.boundingBox()];assert.ok(Math.abs(c.y-i.y)<2&&i.x>c.x,'beside Cancel '+JSON.stringify([c,i]));}await info.click();
  await box.getByRole('heading',{name:/^Drawing Forest, \d+ left$/}).waitFor();await box.locator('.run-tiles').getByText(/^\d+ of \d+$/).waitFor();await box.locator('.run-tiles').getByText('16 s').waitFor();assert.equal(await box.getByRole('progressbar').getAttribute('aria-valuenow'),'14');
  await step('Story and script').getByText('Done').waitFor();
  // What is done is closed, what it works on is open, and both can be toggled. A new state from the server leaves them as the user left them.
  const toggle=name=>step(name).locator('summary');assert.equal(await step('Characters').getByText('Mira').isVisible(),false);assert.equal(await step('Story and script').locator('.run-notes').isVisible(),false);
  await toggle('Characters').click();await step('Characters').getByText('Mira').waitFor();await toggle('Shots').click();await step('Shots').getByText('0 of 2 scenes planned').waitFor({state:'hidden'});await page.waitForTimeout(1500);
  assert.equal(await step('Shots').getByText('0 of 2 scenes planned').isVisible(),false,'it stays closed');await toggle('Shots').click();await toggle('Characters').click();await step('Characters').getByText('Mira').waitFor({state:'hidden'});
  await step('Shots').getByText('Working on it').waitFor();await step('Shots').getByText('0 of 2 scenes planned').waitFor();await box.locator('.run-next').getByText('Export').waitFor();
  f.answer();await step('Shots').getByText(/Drew Forest/).first().waitFor();if(process.env.ACCEPT_OUT){await page.waitForTimeout(1500);await page.screenshot({path:`${process.env.ACCEPT_OUT}/info-top-${where}.png`});}await box.getByText(/Every AI request and job \(\d+\)/).click();await box.locator('.run-jobs li').first().waitFor();
  if(process.env.ACCEPT_OUT)await page.screenshot({path:`${process.env.ACCEPT_OUT}/info-${where}.png`});assert.ok(await box.evaluate(e=>[...e.querySelectorAll('*')].every(x=>x.getBoundingClientRect().right<=innerWidth+1)),'the popup fits');
  await box.getByRole('button',{name:'Close'}).click();await box.waitFor({state:'detached'});
  await pause.click();await tile.getByText(/Pausing, this part is finished first/).waitFor();assert.ok(await tile.getByRole('button',{name:'Pausing…'}).isDisabled());assert.ok(await cancel.isEnabled());await shot('pausing');
  f.answer();await tile.getByText(/^\s*Paused\. Everything made so far is kept\./).waitFor();await tile.getByRole('button',{name:'Continue'}).waitFor();
  const [r,i]=[await tile.getByRole('button',{name:/^Refresh/}).boundingBox(),await info.boundingBox()];assert.ok(Math.abs(r.y-i.y)<2&&i.x>r.x,'beside Refresh');await info.click();await box.getByText(/^Paused · 2 of 14 steps done$/).waitFor();await step('Shots').getByText('Stopped here').waitFor();await page.keyboard.press('Escape');await box.waitFor({state:'detached'});await shot('paused');
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'nothing runs off the screen');assert.deepEqual(errors,[]);
});

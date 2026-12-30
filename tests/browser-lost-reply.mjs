// Projects: a phone that loses the reply to a button says so in plain words, and only until the card shows that it went through.
import assert from 'node:assert/strict';
import test from 'node:test';
import {chromium} from 'playwright-core';
import {heldRun} from './helpers/held-run.mjs';

test('a lost reply is told in plain words and goes away once the card shows it went through',{timeout:60_000},async t=>{
  const f=await heldRun(t,{scenes:2});await f.begin();await f.asked(1);f.answer();await f.asked(2);
  const browser=await chromium.launch({executablePath:process.env.WANDERER_BROWSER,args:['--no-sandbox']});t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width:390,height:844}});page.setDefaultTimeout(15_000);
  // 'before': the press never arrives. 'after': WanderHub gets it, and its answer is lost.
  let lose='before';const lost=[];
  await page.route(/\/autopilot(\/pause)?$/,async route=>{if(route.request().method()!=='POST')return route.continue();if(lose==='after')await route.fetch();lost.push(lose);await route.abort('connectionreset');});
  await page.goto(f.url()+'/',{waitUntil:'domcontentloaded'});await page.getByRole('navigation',{name:'Main navigation'}).getByRole('button',{name:'Projects'}).click();
  const tile=page.locator('.project-tile').first(),alert=tile.getByRole('alert'),pause=tile.getByRole('button',{name:'Pause',exact:true});
  await pause.click();await alert.getByText(/^The connection to WanderHub was lost for a moment\./).waitFor();
  await page.waitForTimeout(1500);assert.equal(await alert.count(),1,'a press that did not go through stays told');assert.ok(await pause.isEnabled());
  lose='after';await pause.click();await tile.getByRole('button',{name:'Pausing…'}).waitFor();await alert.waitFor({state:'detached'});
  f.answer();await tile.getByRole('button',{name:'Continue'}).click();
  // Continue goes straight on: the run was agreed to when it began.
  await pause.waitFor();await alert.waitFor({state:'detached'});
  assert.deepEqual(lost,['before','after','after']);
  await f.asked(3);await f.pause();f.answer();await f.ended();
});

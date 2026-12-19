import test from 'node:test';
import assert from 'node:assert/strict';
import {chromium} from 'playwright-core';
import {app} from './helpers/app-fixtures.mjs';
import {openProductionSettings} from './helpers/production-settings-page.mjs';

test('production download opens an install dialog and SAM runtime has a confirmation',async t=>{
  const f=await app(t),browser=await chromium.launch({executablePath:process.env.WANDERER_BROWSER,args:['--no-sandbox']});
  t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width:1280,height:900}});
  await page.goto(f.url(),{waitUntil:'domcontentloaded'});
  await openProductionSettings(page,'Speech recognition');
  await page.locator('.recognition-model-list li').first().getByRole('button',{name:'Download',exact:true}).click();
  const dialog=page.getByRole('dialog');
  await dialog.getByRole('heading',{name:/Install Whisper/}).waitFor();
  assert.equal(await dialog.getByRole('button',{name:'Download and install'}).isDisabled(),true);
  await dialog.getByRole('button',{name:'Cancel'}).click();
  await page.getByRole('tab',{name:'Subject isolation (SAM 2)'}).click();
  await page.getByRole('button',{name:'Install SAM 2 runtime',exact:true}).click();
  await dialog.getByRole('heading',{name:'Install SAM 2 runtime?'}).waitFor();
  assert.equal(await dialog.getByRole('button',{name:'Confirm runtime install'}).isDisabled(),true);
  await dialog.getByRole('button',{name:'Cancel'}).click();
  await page.getByRole('button',{name:'Install SAM 2 checkpoint',exact:true}).first().click();
  await dialog.getByRole('heading',{name:'Install SAM 2.1 checkpoint?'}).waitFor();
  await dialog.getByRole('button',{name:'Cancel'}).click();
  assert.equal((await f.state()).jobs.filter(job=>job.state==='running').length,0);
});

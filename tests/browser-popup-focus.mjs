import assert from 'node:assert/strict';
import test from 'node:test';
import {chromium} from 'playwright-core';
import {app} from './helpers/app-fixtures.mjs';

// Every popup returns focus to the button that opened it when it closes.
for(const name of ['Export Projects','Import Projects','Export Stories'])test('closing the '+name+' popup with Escape returns focus to its button',async t=>{
  const f=await app(t);
  const browser=await chromium.launch({executablePath:process.env.WANDERER_BROWSER,args:['--no-sandbox']});t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width:1280,height:900}});await page.goto(f.url());
  await page.getByRole('navigation',{name:'Main navigation'}).getByRole('button',{name:'Settings',exact:true}).click();
  await page.getByRole('button',{name:'Import & Export',exact:true}).click();
  const panel=page.getByRole('region',{name:'Import and Export'}),button=panel.getByRole('button',{name,exact:true});
  await button.click();
  const popup=page.getByRole('dialog',{name,exact:true});await popup.waitFor();
  await page.keyboard.press('Escape');await popup.waitFor({state:'detached'});
  assert.equal(await button.evaluate(e=>document.activeElement===e),true);
});

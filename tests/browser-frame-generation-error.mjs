import assert from 'node:assert/strict';
import test from 'node:test';
import {chromium} from 'playwright-core';
import {app,mockComfy} from './helpers/imagegen-fixtures.mjs';
import {sequenceControlFixture} from './helpers/sequence-control-fixture.mjs';

test('a rejected confirmed frame generation shows its error on the targeted card',async t=>{
 const mock=await mockComfy();t.after(()=>mock.close());
 const f=await app(t,{mock}),setup=await sequenceControlFixture(f,{prepare:false,fullFrame:true,animated:true,productionMode:'guided',shotLengths:[7,3],duration:10});
 const sheet=(await f.get(setup.scope)).body,opening=sheet.openingFrameApproval.openings[0].fingerprint;
 const browser=await chromium.launch({executablePath:process.env.WANDERER_BROWSER,args:['--no-sandbox','--disable-dev-shm-usage']});t.after(()=>browser.close());
 const page=await browser.newPage({viewport:{width:390,height:844}});
 await page.goto(f.url()+'/#project='+setup.id,{waitUntil:'domcontentloaded'});
 await page.route('**/api'+setup.scope,async route=>route.request().method()==='POST'?route.fulfill({status:400,contentType:'application/json',body:JSON.stringify({error:'Fixture prompt validation rejection'})}):route.continue());
 const card=page.locator('#gallery-frame-'+opening);
 await card.getByRole('button',{name:'Generate opening frame',exact:true}).click();
 await page.getByRole('button',{name:'Confirm generation',exact:true}).click();
 await card.getByRole('alert').filter({hasText:'Fixture prompt validation rejection'}).waitFor();
 assert.equal(mock.state.submissions,0,'validation rejection does not dispatch generation');
 const other=page.locator('.scene-assets-grid .frame-card:not(#gallery-frame-'+opening+')');
 assert.equal(await other.getByRole('alert').count(),0,'unrelated frame cards do not show this error');
});

import test from 'node:test';
import assert from 'node:assert/strict';
import {chromium} from 'playwright-core';
import {app} from './helpers/app-fixtures.mjs';
import {sequenceControlFixture} from './helpers/sequence-control-fixture.mjs';
test('the shot tracker lists every shot of an approved plan and opens the one selected',async t=>{
 const f=await app(t),setup=await sequenceControlFixture(f,{prepare:false}),browser=await chromium.launch({executablePath:process.env.WANDERER_BROWSER,args:['--no-sandbox']});t.after(()=>browser.close());
 const page=await browser.newPage({viewport:{width:390,height:844}}),errors=[];page.on('pageerror',e=>errors.push(e.message));page.setDefaultTimeout(10000);
 await page.goto(f.url()+'/#project='+setup.id,{waitUntil:'domcontentloaded'});await page.getByRole('navigation',{name:'Production steps'}).getByRole('button',{name:/Creative Studio/}).click();
 const tabs=page.getByRole('tablist',{name:'Creative Studio sections'});await tabs.getByRole('tab',{name:/Visual Identity/}).click();
 const tracker=page.locator('.tracker'),second=tracker.getByRole('button',{name:/^Scene 1, shot 2: /});await second.waitFor();
 assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=390));await tracker.getByText(/is in the cast but is not on screen in any shot/).waitFor();
 await second.focus();await page.keyboard.press('Enter');await tabs.getByRole('tab',{name:/Scene & Shot Planning/,selected:true}).waitFor();
 // The scene opens here for the first time: it must show the shot asked for, not its first one.
 await page.getByRole('tablist',{name:'Shots in this scene'}).getByRole('tab',{name:/^Shot 2: /,selected:true}).waitFor();assert.deepEqual(errors,[]);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import {chromium} from 'playwright-core';
import {app} from './helpers/app-fixtures.mjs';
test('Assets shares saved voice profiles with Audio Production',async t=>{
 const f=await app(t),browser=await chromium.launch({executablePath:process.env.WANDERER_BROWSER,args:['--no-sandbox']});t.after(()=>browser.close());
 const page=await browser.newPage({viewport:{width:390,height:844}}),errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto(f.url());const nav=page.getByRole('navigation',{name:'Main navigation'});
 await nav.getByRole('button',{name:'Assets',exact:true}).click();await page.getByRole('tablist',{name:'Asset categories'}).getByRole('tab',{name:'Audio',exact:true}).click();
 const assets=page.getByRole('region',{name:'Audio assets',exact:true});await assets.getByLabel('Name',{exact:true}).fill('Asset voice');await assets.getByRole('button',{name:'Create profile',exact:true}).click();
 const row=assets.locator('details.audio-entry').filter({hasText:'Asset voice'}),shut=async()=>{await row.locator('summary').getByText('Asset voice',{exact:true}).waitFor();assert.equal(await row.getAttribute('open'),null,'closed until tapped');assert.equal(await row.locator('summary svg').count(),1);};
 await shut();assert.equal(await assets.getByRole('button',{name:'Rename'}).count(),0);await row.locator('summary').click();await assets.getByRole('button',{name:'Rename'}).waitFor();
 const profiles=(await f.get('/audio-production/profiles')).body;assert.equal(profiles.length,1);assert.equal(profiles[0].name,'Asset voice');
 await assets.getByRole('tab',{name:'Cloned voices',exact:true}).click();await shut();await row.locator('summary').click();await assets.getByRole('button',{name:'Voice Details'}).click();await assets.getByRole('button',{name:'Rename'}).waitFor();
 await nav.getByRole('button',{name:'Audio Production',exact:true}).click();await page.getByRole('tab',{name:'Voice Profiles',exact:true}).click();await page.getByText('Asset voice',{exact:true}).waitFor();
 assert.equal((await f.get('/audio-production/profiles')).body.length,1,'navigation does not duplicate the profile');
 assert.deepEqual(errors,[]);assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=390));
});

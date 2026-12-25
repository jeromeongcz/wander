// Trim silent time from Check shots: the question names the exact result, No changes nothing, Yes makes the shots shorter.
import assert from 'node:assert/strict';
import test from 'node:test';
import {chromium} from 'playwright-core';
import {stickProject} from './helpers/stick-project.mjs';

test('silent time is trimmed from Check shots',{timeout:120_000},async t=>{
  const f=await stickProject(t,{shots:2}),lengths=async()=>(await f.ok(`/projects/${f.id}/sequences`)).shots.map(q=>q.seconds);
  const browser=await chromium.launch({executablePath:process.env.WANDERER_BROWSER,args:['--no-sandbox']});t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width:390,height:844}}),errors=[];page.on('pageerror',e=>errors.push(e.message));page.setDefaultTimeout(20_000);
  const shot=async name=>{if(process.env.ACCEPT_OUT)await page.screenshot({path:process.env.ACCEPT_OUT+'/silent-'+name+'.png'});};
  await page.goto(f.url+'/#project='+f.id,{waitUntil:'domcontentloaded'});
  await page.getByRole('navigation',{name:'Production steps'}).getByRole('button',{name:/Scene Production/}).click();
  await page.getByRole('region',{name:'Scene Production actions'}).getByRole('button',{name:'Check shots'}).click();
  const popup=page.getByRole('dialog',{name:'Ready for Video Production?'}),line=popup.locator('.check-line').filter({hasText:'No long silence'}),sure=page.getByRole('dialog',{name:'Trim silent time?'});
  await popup.getByRole('button',{name:'Check shots'}).click();await line.getByText('2 to look at').waitFor();await line.locator('summary').click();
  await line.getByText('Nobody speaks for 4 seconds. The shot can be 3.').first().waitFor();await shot('list');
  await line.getByRole('button',{name:'Trim silent time'}).click();await sure.getByText('The video becomes 6 seconds instead of 8.').waitFor();await shot('ask');
  await sure.getByRole('button',{name:'Cancel'}).click();assert.deepEqual(await lengths(),[4,4]);
  await line.getByRole('button',{name:'Trim silent time'}).click();await sure.getByRole('button',{name:'Trim silent time'}).click();
  await line.getByText('Passed').waitFor();await shot('done');assert.deepEqual(await lengths(),[3,3]);
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);assert.deepEqual(errors,[]);
});

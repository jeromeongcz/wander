// A length of one's own in Creative Studio → Format.
import assert from 'node:assert/strict';
import test from 'node:test';
import {chromium} from 'playwright-core';
import {app} from './helpers/app-fixtures.mjs';

for(const [name,viewport] of [['a phone',{width:390,height:844}],['a computer',{width:1440,height:1000}]])test('a custom length is typed, checked and saved, on '+name,async t=>{
  const f=await app(t),browser=await chromium.launch({executablePath:process.env.WANDERER_BROWSER,args:['--no-sandbox','--disable-dev-shm-usage']});t.after(()=>browser.close());
  const page=await browser.newPage({viewport}),errors=[];page.on('pageerror',e=>errors.push(e.message));page.setDefaultTimeout(20_000);
  await page.goto(f.url()+'/#create-video',{waitUntil:'domcontentloaded'});await page.getByRole('heading',{name:'New video',exact:true}).waitFor();
  const length=page.getByLabel('Length',{exact:true}),own=page.getByRole('group',{name:'Custom length'}),minutes=own.getByLabel('Minutes'),seconds=own.getByLabel('Seconds');
  await length.selectOption('60');assert.equal(await own.count(),0,'a usual length needs no more');
  await length.selectOption('custom');assert.deepEqual([await minutes.inputValue(),await seconds.inputValue()],['1','0'],'it starts from the length chosen before');
  await seconds.fill('15');await seconds.blur();assert.equal(await own.getByRole('alert').count(),0);
  // What the server would refuse is said here, and the last good length stays.
  for(const [m,s] of [['0','2'],['10','1'],['1','2.5'],['','']]){await minutes.fill(m);await seconds.fill(s);await own.getByRole('alert').getByText(/stays \d+ seconds/).waitFor();}
  // Seconds past a minute are counted on.
  await minutes.fill('0');await seconds.fill('75');await seconds.blur();assert.deepEqual([await minutes.inputValue(),await seconds.inputValue()],['1','15']);
  // More scenes than seconds cannot be saved.
  await page.getByLabel('Number of scenes').selectOption('10');await minutes.fill('0');await seconds.fill('8');await own.getByText(/10 scenes need 10 seconds/).waitFor();
  await minutes.fill('1');await seconds.fill('15');await seconds.blur();
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'no sideways scrolling');
  if(process.env.ACCEPT_OUT){await length.evaluate(e=>e.closest('fieldset').scrollIntoView({block:'center'}));await page.screenshot({path:process.env.ACCEPT_OUT+'/length-'+viewport.width+'.png'});}
  await page.getByLabel('Story idea').fill('Mira walks home.');await page.getByRole('button',{name:/save project|save/i}).first().click();await page.waitForFunction(()=>location.hash.startsWith('#project='));
  const id=new URL(page.url()).hash.slice(9);assert.equal((await f.state()).creative[id].config.duration,75);
  await page.reload({waitUntil:'domcontentloaded'});await length.waitFor();assert.equal(await length.inputValue(),'custom');assert.deepEqual([await minutes.inputValue(),await seconds.inputValue()],['1','15'],'it is still there after a reload');
  await length.selectOption('90');assert.equal(await own.count(),0);assert.deepEqual(errors,[]);
});

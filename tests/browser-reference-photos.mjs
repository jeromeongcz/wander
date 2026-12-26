// At phone width: Redraw can search for a photo first, shows what it found, and draws from the chosen one. The sites and the AI are answered inside the test.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {chromium} from 'playwright-core';
import {fakePhotoSites} from './helpers/fake-photo-sites.mjs';
import {stickProject} from './helpers/stick-project.mjs';

test('a place is drawn from a chosen photo',async t=>{
  const asked=[],sites=fakePhotoSites(t),f=await stickProject(t,{format:'9:16',onPrompt:(p,images)=>asked.push((images??[]).map(i=>readFileSync(i.path)))});
  const browser=await chromium.launch({executablePath:process.env.WANDERER_BROWSER,args:['--no-sandbox','--disable-dev-shm-usage']});t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width:390,height:844}}),errors=[],shot=async name=>{if(process.env.ACCEPT_OUT)await page.screenshot({path:process.env.ACCEPT_OUT+'/'+name+'.png'});};page.on('pageerror',e=>errors.push(e.message));
  await page.goto(f.url+'/#project='+f.id,{waitUntil:'domcontentloaded'});
  await page.getByRole('navigation',{name:'Production steps'}).getByRole('button',{name:/Scene Production/}).click();
  await page.getByRole('group',{name:'Production workspaces'}).getByRole('button',{name:'References'}).click();
  const tile=page.getByRole('group',{name:'Forest',exact:true}),start=()=>tile.getByRole('button',{name:/^(Redraw|Design)$/}).click(),box=page.getByRole('checkbox',{name:/Search the internet/});
  await page.getByRole('group',{name:'Mira',exact:true}).getByRole('button',{name:/^(Redraw|Design)$/}).click();await page.getByRole('button',{name:'Yes, use AI'}).waitFor();assert.equal(await box.count(),0,'people are drawn from their description');await page.getByRole('button',{name:'Cancel'}).click();
  await start();await box.check();await shot('photo-ask');await page.getByRole('button',{name:'Find photos'}).click();
  const popup=page.getByRole('dialog',{name:'Photos for Forest'}),pick=popup.getByRole('button',{name:/^Choose Forest/});await pick.nth(11).waitFor();
  assert.equal(await popup.getByLabel('Search words').inputValue(),'Forest');assert.equal(await popup.getByRole('button',{name:'Draw from this'}).isDisabled(),true);
  await popup.getByRole('button',{name:'Search more'}).click();await popup.getByText('Flickr forest').waitFor();
  await popup.getByLabel('Search words').fill('pine');await popup.getByRole('button',{name:'Search',exact:true}).waitFor();await popup.getByLabel('Search words').fill('Forest');
  await pick.nth(1).click();await shot('photo-choose');assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  const before=asked.length,searches=sites.seen.length;await popup.getByRole('button',{name:'Draw from this'}).click();await popup.waitFor({state:'detached'});
  const job=async()=>(await f.ok('/state')).jobs.find(j=>j.project_id===f.id&&j.process==='identity');
  for(let i=0;i<240&&asked.length<before+2;i++)await page.waitForTimeout(250);
  assert.deepEqual(asked.slice(before).map(a=>a.length),[1,2],JSON.stringify(await job()));
  const drawn=asked[before+1][1];assert.ok(drawn[0]===0xff&&drawn[1]===0xd8&&drawn.length>1500,'the app shows the AI its own drawing');
  if(process.env.ACCEPT_OUT)(await import('node:fs')).writeFileSync(process.env.ACCEPT_OUT+'/photo-own-drawing.jpg',drawn);
  assert.ok(sites.files.some(u=>u.includes('/960px-')),'the AI gets the larger photo');
  for(let i=0;i<60&&(await f.doc()).designing;i++)await page.waitForTimeout(250);
  await start();await box.check();await page.getByRole('button',{name:'Find photos'}).click();await pick.nth(11).waitFor();assert.equal(sites.seen.length,searches,'earlier photos come back without a new search');
  await popup.getByRole('button',{name:'Draw without a photo'}).click();for(let i=0;i<60&&asked.length<before+3;i++)await page.waitForTimeout(250);assert.equal(asked[before+2].length,0);
  await page.setViewportSize({width:1280,height:800});for(let i=0;i<60&&(await f.doc()).designing;i++)await page.waitForTimeout(250);
  await start();await box.check();await page.getByRole('button',{name:'Find photos'}).click();await pick.nth(11).waitFor();await shot('photo-computer');assert.deepEqual(errors,[]);
});

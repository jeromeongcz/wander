// Projects: the filters fit a phone, an empty date says so, and they still find projects.
import assert from 'node:assert/strict';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import test from 'node:test';
import {chromium} from 'playwright-core';
import {start} from '../app/server/index.mjs';

test('the project filters line up on a phone and a computer, and filter',{timeout:60_000},async t=>{
  const dir=await mkdtemp(join(tmpdir(),'project-filters-')),server=await start({port:0,dir});
  const browser=await chromium.launch({executablePath:process.env.WANDERER_BROWSER,args:['--no-sandbox']});
  t.after(async()=>{await browser.close();await server.close();await rm(dir,{recursive:true,force:true}).catch(()=>{});});
  const url=`http://127.0.0.1:${server.port}`;
  for(const title of ['Grove','Harbour']){const r=await fetch(url+'/api/projects',{method:'POST',headers:{'x-wanderer':'1','content-type':'application/json'},body:JSON.stringify({title,kind:'Original short story',format:'9:16',premise:'Mira walks.'})});assert.ok(r.ok,await r.text());}
  const page=await browser.newPage({viewport:{width:430,height:900}});page.setDefaultTimeout(10_000);
  await page.goto(url+'/',{waitUntil:'domcontentloaded'});await page.getByRole('navigation',{name:'Main navigation'}).getByRole('button',{name:'Projects'}).click();
  const group=page.getByRole('group',{name:'Filter projects'}),name=group.getByLabel('Name'),from=group.getByLabel('Updated from'),to=group.getByLabel('Updated to'),tabs=page.getByRole('tablist',{name:'Projects by progress'}).getByRole('tab');
  const shot=async n=>{if(process.env.ACCEPT_OUT)await page.screenshot({path:`${process.env.ACCEPT_OUT}/filters-${n}.png`});};
  const near=(a,b,why)=>assert.ok(Math.abs(a-b)<2,`${why}: ${a} and ${b}`);
  const dates=group.getByRole('button',{name:'Dates'});
  for(const width of [430,320]){
    await page.setViewportSize({width,height:900});await name.waitFor();assert.equal(await from.isVisible(),false,'the dates are folded');
    const boxes=await Promise.all([0,1,2,3,4,5].map(i=>tabs.nth(i).boundingBox())),n=await name.boundingBox(),d=await dates.boundingBox();
    boxes.forEach(b=>{near(b.y,boxes[0].y,'the tabs share one row');near(b.width,boxes[0].width,'the tabs are equally wide');assert.ok(b.height>=44,'easy to tap');});
    assert.ok(await tabs.evaluateAll(all=>all.every(x=>x.scrollWidth<=x.clientWidth)),'every name fits its tab');
    near(n.y+n.height/2,d.y+d.height/2,'search and dates share a row');assert.ok(d.y+d.height-boxes[0].y<120,'compact: '+(d.y+d.height-boxes[0].y));await shot(width);
    await dates.click();const [f,u]=[await from.boundingBox(),await to.boundingBox()];near(f.y,u.y,'the dates share a row');near(f.width,u.width,'the dates are equally wide');assert.equal(await group.getByText('Any day').count(),2);
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'nothing runs off the screen');await shot(width+'-dates');await dates.click();
  }
  await page.setViewportSize({width:430,height:900});await dates.click();await from.fill('2020-01-01');assert.equal(await group.getByText('Any day').count(),1);
  assert.deepEqual((await tabs.allInnerTexts()).map(x=>x.replace(/\s+/g,' ')),['Running 0','Continue 0','Review 0','Drafts 2','Finished 0','All 2']);
  const tiles=page.locator('.project-tile:visible');assert.equal(await tiles.count(),2);
  await name.fill('grov');await page.waitForFunction(()=>[...document.querySelectorAll('.project-tile')].filter(x=>x.offsetParent).length===1);assert.match(await tabs.last().innerText(),/1$/,'the numbers follow the filters');await shot('used');
  await to.fill('2020-01-02');await page.getByText('No projects match').waitFor();
  await group.getByRole('button',{name:'Clear filters'}).click();assert.equal(await group.getByText('Any day').count(),2);assert.equal(await tiles.count(),2);
  await page.setViewportSize({width:1366,height:800});const [n,u]=[await name.boundingBox(),await to.boundingBox()];assert.ok(u.y>n.y);assert.ok(await tabs.evaluateAll(all=>all.every(x=>x.scrollWidth<=x.clientWidth)));await shot('computer');
  await tabs.nth(1).click();await page.getByText('Nothing to continue').waitFor();assert.equal(await tiles.count(),0);await page.setViewportSize({width:430,height:900});await shot('continue');
});

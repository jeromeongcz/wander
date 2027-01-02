import assert from 'node:assert/strict';
import test from 'node:test';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {chromium} from 'playwright-core';
import {start} from '../app/server/index.mjs';

test('all six steps are visible on the initial Create screen and remain available after saving',{timeout:90000},async t=>{
  const dir=await mkdtemp(join(tmpdir(),'autopilot-steps-'));
  const server=await start({port:0,dir});
  t.after(async()=>{await server.close();await rm(dir,{recursive:true,force:true});});
  const browser=await chromium.launch({executablePath:process.env.WANDERER_BROWSER,args:['--no-sandbox']});
  t.after(()=>browser.close());
  for(const width of [1280,390,320]){
    const page=await browser.newPage({viewport:{width,height:850}}),errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    await page.goto('http://127.0.0.1:'+server.port+'/#create');
    const steps=page.getByRole('navigation',{name:'Create steps'});
    await steps.waitFor();
    assert.deepEqual((await steps.locator('li .ap-step-name').allTextContents()).map(s=>s.replace(/Active|Pending/g,'')),
      ['Story','Script','Storyboard','Audio','Video','Export']);
    assert.equal(await steps.getByText('Pending',{exact:true}).count(),5);
    assert.equal(await steps.locator('[aria-current=step]').count(),1);
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
    for(const item of await steps.locator('li').all()){
      const box=await item.boundingBox();assert.ok(box&&box.x>=0&&box.x+box.width<=width+1);
    }
    if(width===390){
      await page.getByRole('textbox',{name:'Story idea'}).fill('A child waits for her father to come home.');
      await page.getByRole('button',{name:'Save as draft'}).click();
      await steps.getByRole('button',{name:/Script/}).waitFor();
      await steps.getByRole('button',{name:/Script/}).click();
      await page.getByRole('heading',{name:'Script',exact:true}).waitFor();
    }
    assert.deepEqual(errors,[]);
    await page.close();
  }
});

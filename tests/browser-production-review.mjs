import assert from 'node:assert/strict';
import test from 'node:test';
import {chromium} from 'playwright-core';
import {stickProject} from './helpers/stick-project.mjs';

test('production review opens in Video and Export on desktop and phone',{timeout:90000},async t=>{
  const f=await stickProject(t);
  const browser=await chromium.launch({executablePath:process.env.WANDERER_BROWSER,args:['--no-sandbox']});
  t.after(()=>browser.close());
  for(const width of [1280,390]){
    const page=await browser.newPage({viewport:{width,height:850}}),errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    await page.goto(f.url+'/#autopilot='+f.id);
    const nav=page.getByRole('navigation',{name:'Create steps'});
    await nav.getByRole('button',{name:/Video/}).click();
    const review=page.getByRole('region',{name:'Production review'});
    await review.getByText('Inspect acting, physical contact, pronunciation and emotional pacing in a preview or rendered video.').waitFor();
    await review.getByRole('button',{name:/Unverified/}).click();
    assert.equal(await review.getByRole('button',{name:/Unverified/}).getAttribute('aria-pressed'),'true');
    await nav.getByRole('button',{name:/Export/}).click();
    await review.getByText('No full video has been rendered yet.').waitFor();
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
    assert.deepEqual(errors,[]);
    await page.close();
  }
});

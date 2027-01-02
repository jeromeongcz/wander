import assert from 'node:assert/strict';
import test from 'node:test';
import {chromium} from 'playwright-core';
import {stickProject} from './helpers/stick-project.mjs';

test('Projects opens compatible work in Create and retains Create Video; Audio and Storyboard remain discoverable',{timeout:90000},async t=>{
  const f=await stickProject(t);
  const legacy=await f.ok('/projects',{title:'Legacy project',kind:'Original short story',format:'16:9'},201);
  const browser=await chromium.launch({executablePath:process.env.WANDERER_BROWSER,args:['--no-sandbox']});
  t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width:390,height:850}}),errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.goto(f.url);
  const nav=page.getByRole('navigation',{name:'Main navigation'});
  await nav.getByRole('button',{name:'Projects'}).click();
  const card=page.getByRole('article').filter({has:page.getByRole('button',{name:'Open Grove',exact:true})});
  await card.getByRole('button',{name:'Open in Create Video'}).click();
  await page.waitForURL('**/#project='+f.id);
  await nav.getByRole('button',{name:'Projects'}).click();
  await card.getByRole('button',{name:'Open Grove',exact:true}).click();
  await page.waitForURL('**/#autopilot='+f.id);
  const steps=page.getByRole('navigation',{name:'Create steps'});
  await steps.getByRole('button',{name:/Storyboard/}).click();
  await page.getByRole('heading',{name:'Scene overview'}).waitFor();
  await page.getByText(/Shot 1 · Walk/).click();
  await page.getByRole('button',{name:'Director Chat',exact:true}).first().waitFor();
  await steps.getByRole('button',{name:/Audio/}).click();
  for(const title of ['Narration and character voices','Speech and timing','Music and sound effects','Captions'])
    await page.getByRole('heading',{name:title,exact:true}).waitFor();
  await page.getByRole('button',{name:/Open in Scene & Shot Planning/}).click();
  await page.getByRole('heading',{name:'Scene overview'}).waitFor();
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
  await nav.getByRole('button',{name:'Projects'}).click();
  const old=page.getByRole('article').filter({hasText:'Legacy project'});
  assert.equal(await old.getByRole('button',{name:'Open in Create',exact:true}).isDisabled(),true);
  await old.getByRole('button',{name:'Open in Create Video'}).click();
  await page.waitForURL('**/#project='+legacy.id);
  assert.deepEqual(errors,[]);
});

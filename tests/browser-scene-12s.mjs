import assert from 'node:assert/strict';
import test from 'node:test';
import {chromium} from 'playwright-core';
import {app} from './helpers/app-fixtures.mjs';
import {sequenceControlFixture} from './helpers/sequence-control-fixture.mjs';

async function openMoreTools(panel){
  await panel.locator('.seq-views').waitFor({state:'attached'});
  const tools=panel.locator('.sequence-more-tools');
  if(await tools.count()&&!(await tools.evaluate(el=>el.open)))await tools.locator('summary').click();
}

// The 12-second four-shot scene plays as one preview in the browser, from the scene navigator.
test('the 12-second scene opens as a 12-second preview in the browser',async t=>{
  const f=await app(t),setup=await sequenceControlFixture(f,{shotLengths:[4,3,3,2],duration:12});
  const browser=await chromium.launch({executablePath:process.env.WANDERER_BROWSER,args:['--no-sandbox','--disable-dev-shm-usage']});
  t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width:1280,height:900}});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto(f.url()+'/#project='+setup.id,{waitUntil:'domcontentloaded'});
  const panel=page.getByRole('region',{name:'Automatic sequence production'});
  await page.getByRole('navigation',{name:'Scene navigator'}).getByRole('button',{name:/^Open scene /}).first().click();
  await panel.getByRole('button',{name:'Motion & Animation',exact:true}).click();
  await openMoreTools(panel);
  await panel.getByRole('button',{name:'Review & Approval',exact:true}).click();
  await panel.getByRole('button',{name:'Preview selected scene',exact:true}).click();
  const player=panel.getByRole('region',{name:'Sequence preview'});
  await player.waitFor();
  const position=player.getByLabel('Preview position');
  assert.equal(Number(await position.getAttribute('max')),12);
  assert.deepEqual(errors,[]);
});

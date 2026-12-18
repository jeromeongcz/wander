import assert from 'node:assert/strict';
import test from 'node:test';
import {chromium} from 'playwright-core';
import {app} from './helpers/app-fixtures.mjs';
import {sequenceControlFixture} from './helpers/sequence-control-fixture.mjs';

for(const width of [1280,390])test(`motion effects fit Scene Editor and Assets at ${width}px`,async t=>{
  const f=await app(t),setup=await sequenceControlFixture(f,{prepare:false,fullFrame:true});
  const browser=await chromium.launch({executablePath:process.env.WANDERER_BROWSER??'/usr/bin/chromium',args:['--no-sandbox','--disable-dev-shm-usage']});t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width,height:900}}),errors=[];page.setDefaultTimeout(10000);page.on('pageerror',error=>errors.push(error.message));
  await page.goto(f.url()+'/#project='+setup.id,{waitUntil:'domcontentloaded'});
  const production=page.getByRole('region',{name:'Automatic sequence production'});
  await production.getByRole('button',{name:'Scene Editor',exact:true}).click();
  await production.getByRole('tab',{name:'Motion & Animation',exact:true}).click();
  await page.getByRole('textbox',{name:'Visual effect request'}).waitFor();
  assert.equal(await page.getByRole('button',{name:'Recommend Suitable Effects'}).isDisabled(),true);
  await page.getByText('Browse Effect Library',{exact:true}).click();
  await page.getByRole('textbox',{name:'Search motion effects'}).fill('water');
  assert.ok(await page.getByText('Directional water flow',{exact:true}).isVisible());
  assert.ok(await page.getByText('Water ripples',{exact:true}).isVisible());
  await page.getByRole('button',{name:'Assets',exact:true}).click();
  await page.getByRole('tab',{name:'Motion & Effects',exact:true}).click();
  await page.getByRole('textbox',{name:'Search motion effects'}).waitFor();
  assert.ok(await page.getByText('12 built-in presets',{exact:true}).isVisible());
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth)<=width,'no horizontal overflow');
  assert.deepEqual(errors,[]);
});

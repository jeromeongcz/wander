// The Inserts panel of the shot editor: presets and their fields, readable-on-a-phone checks, saved through the same call, fits a phone screen.
import assert from 'node:assert/strict';
import test from 'node:test';
import {chromium} from 'playwright-core';
import {stickProject} from './helpers/stick-project.mjs';

const open=async(t,{world3d,width=1440})=>{
  const f=await stickProject(t,{world3d});
  const browser=await chromium.launch({executablePath:process.env.WANDERER_BROWSER,args:['--no-sandbox','--disable-dev-shm-usage']});
  t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width,height:900}});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto(f.url+'/#project='+f.id,{waitUntil:'domcontentloaded'});
  const dismiss=async()=>{const close=page.getByRole('dialog',{name:'Approve this shot'}).getByRole('button',{name:'Close'});if(await close.waitFor({timeout:8000}).then(()=>true,()=>false))await close.click();};
  await dismiss();await page.getByRole('navigation',{name:'Production steps'}).getByRole('button',{name:/Scene Production/}).click();await dismiss();
  await page.getByRole('group',{name:'Production workspaces'}).getByRole('button',{name:'Motion & Animation'}).click();
  const canvas=page.locator('.stick-player canvas').first();
  await canvas.waitFor({timeout:30000});
  await page.getByRole('button',{name:'Open scene Walk'}).click();
  await page.getByRole('button',{name:'Open shot Walk'}).click();await page.waitForTimeout(800);
  return {page,canvas,errors,staging:page.getByRole('region',{name:'Shot staging'}),f};
};

test('an insert is added, checked as it is typed, saved, and fits a phone screen',async t=>{
  const {page,errors,staging}=await open(t,{world3d:null,width:390});
  const panel=staging.getByRole('region',{name:'Inserts'});
  await panel.getByRole('button',{name:'Add insert'}).click();
  await panel.getByRole('alert').waitFor();
  assert.match(await panel.getByRole('alert').innerText(),/needs a purpose/);
  await panel.getByLabel('Why it is here').fill('reveals the amount');
  await panel.getByRole('alert').waitFor({state:'detached'});
  await panel.getByLabel('Title').fill('REMITTANCE');
  await panel.getByLabel('Label 1').fill('Amount');await panel.getByLabel('Value 1').fill('12,000');
  await panel.getByLabel('Stamp').fill('PAID');
  assert.match(await panel.innerText(),/Needs about \d\.\ds on screen/);
  // A phone shown over a wide scene is too small to read on a phone: the editor says so before saving.
  await panel.getByLabel('Kind').selectOption('phone');
  await panel.getByRole('alert').waitFor();
  assert.match(await panel.getByRole('alert').innerText(),/too small to read/);
  await panel.getByLabel('Shown').selectOption('fullFrame');
  await panel.getByRole('alert').waitFor({state:'detached'});
  await panel.getByLabel('Kind').selectOption('document');
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth),'no sideways scrolling at 390px');
  await staging.getByRole('button',{name:'Save shot'}).click();
  await staging.getByRole('button',{name:'Return to the planned shot'}).waitFor({timeout:15000});
  assert.match(await panel.innerText(),/reveals the amount/);assert.match(await panel.innerText(),/edited by you/);
  await panel.getByRole('button',{name:'Remove insert 1'}).click();
  await staging.getByRole('button',{name:'Save shot'}).click();
  await page.waitForTimeout(1500);
  assert.doesNotMatch(await panel.innerText(),/reveals the amount/);
  assert.deepEqual(errors,[]);
});

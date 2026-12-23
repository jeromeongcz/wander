// The shot editor with a 3D world on: depth and camera controls, refusals by name, warnings, and an unchanged editor with the world Off.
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

test('with a 3D world on, depth moves the character in the preview and impossible values are refused by name',async t=>{
  const {page,canvas,errors,staging}=await open(t,{world3d:'Sculpted Line 3D'});
  const d3=staging.getByRole('region',{name:'3D staging'});
  await d3.waitFor({timeout:20000});
  const before=await canvas.screenshot();
  await d3.getByRole('slider',{name:/Mira depth/}).fill('-1');
  await page.waitForTimeout(900);
  assert.notDeepEqual(await canvas.screenshot(),before,'moving a character in depth changes the preview frame');
  // A walk that ends beyond the camera: the editor names the problem and the shot.
  await d3.getByRole('slider',{name:'Camera distance'}).fill('6.5');
  await staging.getByLabel('Ends at depth').fill('-4');
  await staging.getByRole('alert').waitFor();
  assert.match(await staging.getByRole('alert').innerText(),/Shot .*camera/);
  await staging.getByLabel('Ends at depth').fill('2');
  await staging.getByRole('alert').waitFor({state:'detached'});
  await staging.getByRole('button',{name:'Save shot'}).click();
  await staging.getByRole('button',{name:'Return to the planned shot'}).waitFor({timeout:15000});
  await page.reload({waitUntil:'domcontentloaded'});
  assert.deepEqual(errors,[]);
});

test('with the world Off the editor shows no 3D controls',async t=>{
  const {staging}=await open(t,{world3d:null});
  await staging.getByLabel('Location').waitFor({timeout:20000});
  assert.equal(await staging.getByRole('region',{name:'3D staging'}).count(),0);
  assert.equal(await staging.getByLabel('Ends at depth').count(),0);
});

test('the 3D controls fit a phone screen without sideways scrolling',async t=>{
  const {page,staging}=await open(t,{world3d:'Sculpted Line 3D',width:390});
  await staging.getByRole('region',{name:'3D staging'}).waitFor({timeout:20000});
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth)<=390,'no sideways scroll at 390px');
});

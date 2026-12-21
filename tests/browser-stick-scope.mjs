// Choosing a scene (or all scenes) shows the settings of every shot in it, without picking one shot.
import assert from 'node:assert/strict';
import test from 'node:test';
import {chromium} from 'playwright-core';
import {stickProject} from './helpers/stick-project.mjs';

test('a scene or all scenes shows every shot, and a shot can be picked alone',async t=>{
  const f=await stickProject(t,{shots:2});
  const browser=await chromium.launch({executablePath:process.env.WANDERER_BROWSER,args:['--no-sandbox','--disable-dev-shm-usage']});
  t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width:390,height:844}});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto(f.url+'/#project='+f.id,{waitUntil:'domcontentloaded'});
  await page.getByRole('navigation',{name:'Production steps'}).getByRole('button',{name:/Scene Production/}).click();
  await page.getByRole('group',{name:'Production workspaces'}).getByRole('button',{name:'Motion & Animation'}).click();
  const editors=page.getByRole('region',{name:'Shot staging'});
  const picked=page.locator('[data-shot-id][aria-pressed="true"]');
  const scene=page.getByRole('button',{name:'Open scene Walk'});
  const scope=page.getByRole('group',{name:'Playback scope'});
  const all=page.getByRole('button',{name:/^All scenes/}).first();
  await all.click();
  await editors.nth(1).waitFor({timeout:20000});
  assert.equal(await editors.count(),2,'all scenes lists every shot');
  await scene.click();
  await editors.nth(1).waitFor();
  assert.equal(await picked.count(),0,'a scene is chosen without choosing a shot');
  assert.equal(await scene.getAttribute('aria-pressed'),'true');
  assert.equal(await scope.getByRole('button',{name:'This shot'}).count(),0);
  // An unsaved change to one shot stays while the other shot is edited.
  await editors.nth(0).getByLabel('Location').selectOption('room');
  await editors.nth(1).getByLabel('Location').selectOption('village');
  assert.equal(await page.getByText('Previewing unsaved changes').count(),2);
  await page.getByRole('button',{name:'Open shot Walk 2'}).click();
  await page.waitForTimeout(500);
  assert.equal(await editors.count(),1,'one shot alone');
  assert.equal(await picked.count(),1);
  await scope.getByRole('button',{name:'This shot'}).waitFor();
  assert.deepEqual(errors,[]);
});

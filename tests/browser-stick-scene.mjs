// Scene Production for drawn shots, against a real server and an offline fixture AI.
import assert from 'node:assert/strict';
import test from 'node:test';
import {chromium} from 'playwright-core';
import {stickProject} from './helpers/stick-project.mjs';

test('a drawn shot is staged, played, reviewed and approved in Scene Production',async t=>{
  const f=await stickProject(t);
  const browser=await chromium.launch({executablePath:process.env.WANDERER_BROWSER,args:['--no-sandbox','--disable-dev-shm-usage']});
  t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width:1440,height:900}});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto(f.url+'/#project='+f.id,{waitUntil:'domcontentloaded'});
  // A ready shot opens its approval popup by itself; the steps behind it can only be reached once it is closed.
  const dismiss=async()=>{const close=page.getByRole('dialog',{name:'Approve this shot'}).getByRole('button',{name:'Close'});if(await close.waitFor({timeout:8000}).then(()=>true,()=>false))await close.click();};
  const open=async()=>{await dismiss();await page.getByRole('navigation',{name:'Production steps'}).getByRole('button',{name:/Scene Production/}).click();await dismiss();};
  await open();
  const tabs=page.getByRole('group',{name:'Production workspaces'});
  await tabs.waitFor({timeout:20000});
  assert.deepEqual(await tabs.getByRole('button').allInnerTexts(),['References','Motion & Animation','Audio','Captions']);
  const shot=async name=>process.env.WANDERER_STICK_SCREENSHOT&&page.screenshot({path:process.env.WANDERER_STICK_SCREENSHOT+'-'+name+'.png'});

  await tabs.getByRole('button',{name:'References'}).click();
  await page.getByRole('img',{name:/Mira/}).or(page.locator('canvas[aria-label*="Mira"]')).first().waitFor();
  const references=page.locator('.stick-references');
  await references.getByRole('heading',{name:'Three.js references'}).waitFor();
  // A gallery: each card shows its picture with its buttons underneath, with nothing to open first.
  const card=references.getByRole('group',{name:'Mira'});
  await card.locator('canvas').waitFor();
  await card.getByText('Character',{exact:true}).waitFor();
  await card.getByRole('button',{name:'Enlarge Mira'}).click();
  const popup=page.getByRole('dialog',{name:'Mira'});
  assert.ok((await popup.locator('canvas').evaluate(c=>c.width))>320);
  await popup.getByRole('button',{name:'Close'}).click();
  await popup.waitFor({state:'detached'});
  await card.getByRole('button',{name:'Revoke'}).click();
  // Under the picture: take a ready-made look, or a character saved in the asset library.
  await card.getByRole('button',{name:'Save to library'}).click();
  await references.getByText(/Mira saved to the library/).waitFor();
  const picker=page.getByRole('dialog',{name:'Choose for Mira'});
  await card.getByRole('button',{name:'Choose for Mira'}).click();
  page.once('dialog',d=>d.accept());
  await picker.getByRole('button',{name:'Use Bun'}).click();
  await card.getByText('ready-made',{exact:true}).waitFor();
  await card.getByRole('button',{name:'Choose for Mira'}).click();
  await picker.getByRole('button',{name:'Use saved Mira'}).click();
  await card.getByText('draft',{exact:true}).waitFor();
  await references.getByRole('group',{name:'Forest'}).getByText('Environment',{exact:true}).waitFor();
  await references.getByText('draft',{exact:true}).first().waitFor({timeout:10000});
  // The checklist above the scenes counts what is still missing, and each step opens its tab.
  const checklist=page.getByRole('region',{name:'Before Video Production'}),video=page.getByRole('navigation',{name:'Production steps'}).getByRole('button',{name:/Video Production/});
  await checklist.getByText(/^Next: approve \d+ references?\.$/).waitFor();await checklist.getByText('Locked').waitFor();assert.equal(await video.isDisabled(),true);
  await checklist.getByRole('button',{name:/^Recordings/}).click();assert.equal(await tabs.getByRole('button',{name:'Audio'}).getAttribute('aria-pressed'),'true');await checklist.getByRole('button',{name:/^References/}).click();
  await references.getByRole('button',{name:'Approve all'}).click();
  await card.getByText('approved',{exact:true}).waitFor();
  await references.getByRole('button',{name:'Redesign all'}).click();
  const asked=page.getByRole('dialog',{name:'Design 2 references with AI?'});
  await asked.getByText(/one after another/).waitFor();
  await asked.getByRole('button',{name:'Cancel'}).click();
  await references.getByText('approved',{exact:true}).first().waitFor({timeout:10000});
  await card.getByRole('button',{name:'Redraw'}).click();
  await page.getByRole('dialog').getByRole('button',{name:/use AI/}).waitFor();
  await page.keyboard.press('Escape');
  await shot('references');

  await tabs.getByRole('button',{name:'Motion & Animation'}).click();
  const canvas=page.locator('.stick-player canvas').first();
  await canvas.waitFor({timeout:20000});await page.waitForTimeout(600);
  const every=page.getByRole('button',{name:/^All scenes/}).first();
  await every.click();await page.waitForTimeout(500);
  assert.equal(await every.getAttribute('aria-pressed'),'true','All scenes stays selected');
  const scope=page.getByRole('group',{name:'Playback scope'});
  assert.equal(await scope.getByRole('button',{name:'All scenes'}).getAttribute('aria-pressed'),'true');
  await canvas.waitFor({timeout:20000});
  await page.getByRole('button',{name:'Open scene Walk'}).click();
  await page.getByRole('button',{name:'Open shot Walk'}).click();await page.waitForTimeout(600);
  const before=await canvas.screenshot();
  const player=page.locator('.stick-player section.shot-player');
  await player.getByRole('button',{name:'Full screen'}).click();
  const full=await player.boundingBox(),view=page.viewportSize();
  assert.ok(full.width>=view.width-1&&full.height>=view.height-1,'the player fills the screen');
  await page.keyboard.press('Escape');
  assert.ok((await player.boundingBox()).height<view.height-1,'and Escape puts it back');
  const staging=page.getByRole('region',{name:'Shot staging'});
  await staging.getByLabel('Effect').selectOption('rain');
  await staging.getByLabel('Location').selectOption('room');
  await page.waitForTimeout(600);
  assert.notDeepEqual(await canvas.screenshot(),before,'the preview follows the inputs before saving');
  await staging.locator('.stage-action').first().getByLabel('Shot size').selectOption('close');
  await staging.getByRole('button',{name:'Save shot'}).click();
  await staging.getByRole('button',{name:'Return to the planned shot'}).waitFor({timeout:10000});
  await canvas.waitFor({timeout:20000});await page.waitForTimeout(600);
  assert.notDeepEqual(await canvas.screenshot(),before,'the edit changes the picture');
  await shot('motion');
  // The motion preview can be saved as a video: it records while it plays, then downloads an MP4.
  const [saved]=await Promise.all([page.waitForEvent('download',{timeout:60000}),page.getByRole('button',{name:'Download MP4'}).click()]);
  assert.match(saved.suggestedFilename(),/^preview\.mp4$/);
  assert.ok((await saved.createReadStream().then(r=>new Promise(ok=>{let n=0;r.on('data',c=>n+=c.length);r.on('end',()=>ok(n));}))>2000),'the saved video has content');
  await page.reload({waitUntil:'domcontentloaded'});
  await open();
  assert.equal(await staging.getByLabel('Location').inputValue(),'room');
  assert.equal(await staging.locator('.stage-action').first().getByLabel('Shot size').inputValue(),'close');

  // The approval popup opens by itself when the shot is ready; close it to use the tabs, then reopen it later.
  await tabs.getByRole('button',{name:'Audio'}).click();
  await page.getByText('Automatic sounds').waitFor();
  await shot('audio');

  await page.getByRole('button',{name:'Review and approve this shot'}).click();
  await page.getByRole('dialog',{name:'Approve this shot'}).waitFor({timeout:20000});
  const approve=page.getByRole('button',{name:'Approve shot'});
  assert.equal(await approve.isDisabled(),true);
  const reviewed=page.getByLabel(/I watched this shot/);
  await page.waitForFunction(()=>{const box=document.querySelector('[aria-label="Shot approval"] input');return box&&!box.disabled},null,{timeout:20000});
  await reviewed.check();
  await page.getByRole('button',{name:'Confirm motion review'}).click();
  await page.getByText('Ready to approve').waitFor({timeout:10000});
  await approve.click();
  await page.getByRole('dialog',{name:'Approve this shot'}).waitFor({state:'detached',timeout:10000});
  await checklist.getByText('Every shot is approved. Video Production is open.').waitFor({timeout:10000});await page.waitForFunction(()=>[...document.querySelectorAll('[aria-label="Production steps"] button')].some(b=>/Video Production/.test(b.textContent)&&!b.disabled),null,{timeout:10000});
  await shot('approval');
  for(const item of ['References','Motion & Animation','Audio','Captions']){
    await tabs.getByRole('button',{name:item}).click();
    assert.doesNotMatch(await page.locator('section.sequence-production-panel').innerText(),/keyframe|upload/i,item);
  }
  // The Captions tab shows the same preview player above its style and text controls.
  await tabs.getByRole('button',{name:'Captions'}).click();
  await page.getByLabel('Animated sequence').waitFor({timeout:20000});
  await page.locator('.caption-style').scrollIntoViewIfNeeded();await shot('captions');
  // On a phone nothing in the Captions tab pushes the page wider than the screen.
  await page.setViewportSize({width:390,height:844});
  await page.locator('.caption-style').scrollIntoViewIfNeeded();await shot('captions-phone');
  const overflow=await page.evaluate(()=>[...document.querySelectorAll('.caption-style,.caption-style *,.caption-shot-group,.caption-shot-group *')].filter(e=>!e.closest('.caption-presets')&&e.getBoundingClientRect().right>innerWidth+1).map(e=>(e.className||e.tagName)+' '+Math.round(e.getBoundingClientRect().left)+'-'+Math.round(e.getBoundingClientRect().right)).slice(0,8));
  assert.deepEqual(overflow,[],'nothing runs past the right edge');
  assert.deepEqual(errors,[]);
});

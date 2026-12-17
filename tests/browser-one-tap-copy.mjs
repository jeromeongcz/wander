import assert from 'node:assert/strict';
import test from 'node:test';
import {chromium} from 'playwright-core';
import {app} from './helpers/app-fixtures.mjs';
import {sequenceControlFixture} from './helpers/sequence-control-fixture.mjs';

// A button that says Copy copies when it is tapped. It also opens its popup, which says the prompt is copied.
async function open(t,{init,fixture={},tab='Scene Keyframes',before}={}){
  const f=await app(t);
  const setup=await sequenceControlFixture(f,{prepare:false,fullFrame:true,animated:true,shotLengths:[7,3],duration:10,...fixture});
  await before?.(f,setup);
  const browser=await chromium.launch({executablePath:process.env.WANDERER_BROWSER,args:['--no-sandbox']});
  t.after(()=>browser.close());
  const context=await browser.newContext({viewport:{width:390,height:844},hasTouch:true,isMobile:true});
  await context.grantPermissions(['clipboard-read','clipboard-write'],{origin:f.url()});
  const page=await context.newPage();
  if(init)await page.addInitScript(init);
  await page.goto(f.url()+'/#project='+setup.id);
  await page.getByRole('button',{name:tab}).first().click();
  await page.evaluate(()=>navigator.clipboard.writeText('nothing yet'));
  return {page,setup,read:()=>page.evaluate(()=>navigator.clipboard.readText())};
}
const said=(page,text)=>page.getByRole('dialog').getByRole('status').filter({hasText:text}).first().waitFor({timeout:15000});
/** The alert that says so, on top of the popup. */
const alerted=page=>page.locator('.copy-flash').filter({hasText:/^Copied/}).waitFor({timeout:2500});
/** The popup is open and says the prompt is already on the clipboard. */
async function copied(page){
  await said(page,/^Copied\. Paste it into your AI tool\.$/);
  await alerted(page);
  assert.equal(await page.locator('dialog[open]').count(),1,'the popup stays open');
}
/** What the owner’s iPhone did: writing a clipboard item works, the other ways of copying do not. */
const onlyItems=()=>{window.__realWriteText=navigator.clipboard.writeText.bind(navigator.clipboard);
  navigator.clipboard.writeText=text=>text==='nothing yet'?window.__realWriteText(text):new Promise(()=>{});
  document.execCommand=()=>false;};

/** What every prompt for making a picture or a clip has to say. */
function whole(text){
  for(const part of [/^Project Settings$/m,/^Artistic Direction$/m,/^(Reference Requirements|Required Approved References)$/m,/^Visual Continuity( Rules)?$/m,/^Output (Specifications|Requirements)$/m,/^Interactive Execution$/m])assert.match(text,part);
}

test('one reference’s Copy Prompt copies the complete interactive prompt',async t=>{
  const {page,read}=await open(t,{tab:'Scene References',fixture:{reference:true,character:true},
    before:async(f,setup)=>{assert.equal((await f.post('/projects/'+setup.id+'/asset-list/sync',{})).status,200);}});
  await page.getByRole('button',{name:'Copy Prompt',exact:true}).first().tap();
  await copied(page);
  const text=await read();
  whole(text);
  assert.match(text,/^Reference Artwork — Interactive Sequential Generation\n/);
  assert.equal(text.match(/^REFERENCE \d+ —/gm).length,1,'only this reference is requested');
});

test('All References copies the same complete interactive prompt',async t=>{
  const {page,read}=await open(t,{tab:'Scene References',fixture:{reference:true,character:true},
    before:async(f,setup)=>{assert.equal((await f.post('/projects/'+setup.id+'/asset-list/sync',{})).status,200);}});
  await page.locator('#ref-copy-all').tap();
  await copied(page);
  whole(await read());
});

for(const [name,id] of [['image','#shot-copy-prompt'],['video','#shot-copy-video-prompt']])test('the shot’s '+name+' prompt is interactive and complete',async t=>{
  const {page,read}=await open(t);
  await page.locator(id).tap();
  await copied(page);
  whole(await read());
  assert.equal(await page.getByText('Automatic Batch').count(),0);
});

test('one frame’s Copy Image Prompt is interactive and complete',async t=>{
  const {page,read}=await open(t);
  await page.locator('.frame-copy-direct').first().tap();
  await copied(page);
  whole(await read());
});

test('one tap on Copy Entire Shot Prompt (Video) copies the video prompt',async t=>{
  const {page,read}=await open(t);
  await page.locator('#shot-copy-video-prompt').tap();
  await copied(page);
  assert.match(await read(),/continuous 7 second video/);
});

test('it still copies when the prompt takes a few seconds to arrive',async t=>{
  const {page,read}=await open(t);
  await page.route('**/sequences/video-prompt/**',async route=>{await new Promise(r=>setTimeout(r,3000));await route.continue();});
  await page.locator('#shot-copy-video-prompt').tap();
  await page.getByRole('dialog').getByRole('button',{name:'Loading prompt…'}).waitFor({timeout:2500});
  await copied(page);
  assert.match(await read(),/continuous 7 second video/);
});

test('one tap on Copy Entire Shot Prompt (Image) copies the image prompt',async t=>{
  const {page,read}=await open(t);
  await page.locator('#shot-copy-prompt').tap();
  await copied(page);
  assert.ok((await read()).length>500);
});

test('one tap on Copy entire scene prompt copies it',async t=>{
  const {page,read}=await open(t);
  const scene=page.locator('#scene-copy-prompt');
  await page.locator('#shot-copy-prompt').waitFor();
  const item=page.locator('[data-scene-id]').first();
  if(!await item.isVisible())await page.getByRole('button',{name:/scene list|Scenes/}).first().click();
  await item.click();
  await scene.tap();
  await copied(page);
  assert.ok((await read()).length>500);
});

test('frame Copy Prompt opens directly and video is selected in the dialog',async t=>{
  const {page}=await open(t);
  await page.locator('.frame-copy-direct').first().tap();
  const dialog=page.getByRole('dialog',{name:/^External prompt/});
  await dialog.getByLabel('Prompt type',{exact:true}).selectOption('shot');
  await dialog.getByRole('button',{name:'Copy Prompt',exact:true}).waitFor();
  await dialog.getByRole('button',{name:'Copy Prompt',exact:true}).tap();
  // The external prompt dialog reports the copy with its own wording: references are attached separately.
  await dialog.getByText('Copied. Attach references separately.',{exact:true}).waitFor();
});

test('one tap on Copy All References Prompt copies it',async t=>{
  const {page,read}=await open(t,{tab:'Scene References',fixture:{reference:true,character:true},
    before:async(f,setup)=>{assert.equal((await f.post('/projects/'+setup.id+'/asset-list/sync',{})).status,200);}});
  await page.locator('#ref-copy-all').tap();
  await copied(page);
  assert.ok((await read()).length>200);
});

test('a browser that cannot copy while the prompt loads says which button to tap',async t=>{
  const {page,read}=await open(t,{init:()=>{navigator.clipboard.write=()=>Promise.reject(new Error('no'));}});
  await page.locator('#shot-copy-video-prompt').tap();
  await said(page,/Tap Copy Prompt/);
  assert.equal(await read(),'nothing yet');
});

test('a prompt that cannot be loaded opens the popup with Try again, and copies nothing',async t=>{
  const {page,read}=await open(t);
  await page.route('**/sequences/video-prompt/**',route=>route.abort());
  await page.locator('#shot-copy-video-prompt').tap();
  await page.getByRole('dialog',{name:/^External prompt/}).getByRole('button',{name:'Try again'}).waitFor();
  assert.equal(await read(),'nothing yet');
});

test('Copy Prompt inside the popup copies on a phone where only clipboard items work',async t=>{
  const {page,read}=await open(t,{init:onlyItems});
  await page.locator('#shot-copy-video-prompt').tap();
  await copied(page);
  await page.evaluate(()=>window.__realWriteText('something else'));
  await page.locator('.copy-flash').waitFor({state:'detached',timeout:8000});
  await page.getByRole('dialog').getByRole('button',{name:'Copy Prompt',exact:true}).tap();
  await said(page,/^Copied\. Attach references separately\.$/);
  await alerted(page);
  assert.match(await read(),/continuous 7 second video/);
});

test('Copy Entire Prompt inside the popup copies there too, and says so after the popup closes',async t=>{
  const {page,read}=await open(t,{init:onlyItems});
  await page.locator('#shot-copy-prompt').tap();
  await copied(page);
  await page.evaluate(()=>window.__realWriteText('something else'));
  await page.locator('.copy-flash').waitFor({state:'detached',timeout:8000});
  await page.getByRole('dialog').getByRole('button',{name:'Copy Entire Prompt'}).tap();
  await page.locator('dialog[open]').waitFor({state:'detached'});
  await page.locator('.copy-flash').filter({hasText:/^Copied/}).waitFor({timeout:15000});
  assert.equal(await page.locator('dialog[open]').count(),0);
  assert.ok((await read()).length>500);
});

test('a shot takes its video from Upload Video to This Shot',async t=>{
  const {page}=await open(t);
  assert.deepEqual(await page.locator('.shot-external-buttons').first().locator('button').evaluateAll(all=>all.map(b=>b.id)),['shot-copy-prompt','shot-copy-video-prompt','shot-upload-images','shot-upload-video']);
  const button=page.locator('#shot-upload-video');
  assert.equal(await button.getAttribute('aria-label'),'Upload Video to This Shot');
  await button.tap();
  const dialog=page.getByRole('dialog',{name:'Upload Video'});
  assert.equal(await dialog.getByLabel('Coverage').inputValue(),'shot');
  await dialog.getByText(/Required 7\.00 s/).waitFor();
});

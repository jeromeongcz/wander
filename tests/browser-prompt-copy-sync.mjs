import {interactivePrompt} from '../app/shared/interactive-prompt.ts';
import {keepCopyPopups} from './helpers/popup-copy.mjs';
import assert from 'node:assert/strict';
import test from 'node:test';
import {chromium} from 'playwright-core';
import {app} from './helpers/app-fixtures.mjs';
import {sequenceControlFixture} from './helpers/sequence-control-fixture.mjs';

test('current image/video editor, exact preview and clipboard stay synchronized across scope changes and delayed loads',async t=>{
 const f=await app(t),setup=await sequenceControlFixture(f,{prepare:false,fullFrame:true,animated:true,productionMode:'guided',shotLengths:[7,3],duration:10});
 const sheet=(await f.get(setup.scope)).body,opening=sheet.openingFrameApproval.openings[0].fingerprint,keyframe=sheet.assets.find(row=>row.fullFrame&&row.fingerprint!==opening).fingerprint;
 const browser=await chromium.launch({executablePath:process.env.WANDERER_BROWSER,args:['--no-sandbox','--disable-dev-shm-usage']});t.after(()=>browser.close());
 const context=await browser.newContext({viewport:{width:390,height:844}});await context.grantPermissions(['clipboard-read','clipboard-write'],{origin:f.url()});
 const page=await context.newPage();await keepCopyPopups(page);page.setDefaultTimeout(10000);
 let delayed='',delayedProfile='',release,started;
 const marker=(type,profile)=>`Current ${type} prompt for ${profile}. A traveler stands beside the stone doorway.`;
 await page.route('**/sequences/prompt/**',async route=>{
  const profile=new URL(route.request().url()).searchParams.get('profile');
  if(profile===delayedProfile){started?.();await new Promise(resolve=>{release=resolve;});}
  return route.fulfill({json:{positive:marker('image',profile),negative:'watermarks',warnings:[],attachments:[],assetType:'opening-frame'}});
 });
 await page.route('**/sequences/references/**',route=>route.fulfill({json:{attachments:[],warnings:[]}}));
 await page.route('**/sequences/video-prompt/**',async route=>{
  const url=new URL(route.request().url()),type=url.searchParams.get('coverage'),profile=url.searchParams.get('profile');
  if(type===delayed){started?.();await new Promise(resolve=>{release=resolve;});}
  await route.fulfill({json:{positive:marker(type,profile),negative:'watermarks',requiredSeconds:type==='shot'?7:2.4,warnings:[],attachments:[],assetType:'video'}});
 });
 await page.goto(f.url()+'/#project='+setup.id,{waitUntil:'domcontentloaded'});
 const menu=page.locator('#gallery-frame-'+opening+' .frame-copy-menu');await menu.locator('summary').click();await menu.getByRole('menuitem',{name:'Copy Image Prompt'}).click();
 const dialog=()=>page.getByRole('dialog',{name:/^External prompt/});
 const editor=()=>dialog().getByRole('textbox',{name:'Complete prompt instructions'});
 const waitText=async(type,profile)=>{await page.waitForFunction(expected=>document.querySelector('textarea[aria-label="Complete prompt instructions"]')?.value===expected,interactivePrompt(marker(type,profile),{kind:type==='image'?'image':'video',project:{name:'Sequence controls',aspectRatio:'9:16',renderingStyle:sheet.renderingStyle,artisticDirection:sheet.artisticDirection},references:[]})+'\n\nAvoid\nwatermarks');};
 const checkCopy=async()=>{
  const text=await editor().inputValue();assert.equal(await dialog().locator('.external-final-preview pre').textContent(),text);
  await dialog().getByRole('button',{name:'Copy Prompt',exact:true}).click();
  assert.equal(await page.evaluate(()=>navigator.clipboard.readText()),text);
 };
 await waitText('image','universal');await checkCopy();
 await dialog().getByLabel('Target generator').selectOption('gemini');await waitText('image','gemini');await checkCopy();
 await editor().fill('  Manually edited prompt.\nKeep exact spacing.  ');await checkCopy();
 await dialog().getByRole('button',{name:'Restore compiled prompt'}).click();await waitText('image','gemini');await checkCopy();
 for(const type of ['opening','shot','image']){
  await dialog().getByLabel('Prompt type',{exact:true}).selectOption(type);
  await waitText(type==='image'?'image':type,type==='image'?'gemini':'universal-video');await checkCopy();
 }
 // Complete-shot replaces an in-flight interval load; the late interval must not overwrite it.
 delayed='opening';const requestStarted=new Promise(resolve=>{started=resolve;});
 await dialog().getByLabel('Prompt type',{exact:true}).selectOption('opening');await requestStarted;
 assert.equal(await dialog().getByRole('button',{name:'Loading prompt…',exact:true}).isDisabled(),true);
 assert.equal(await dialog().getByRole('button',{name:'Copy Prompt',exact:true}).count(),0);
 await dialog().getByLabel('Prompt type',{exact:true}).selectOption('shot');await waitText('shot','universal-video');
 const oldResponse=page.waitForResponse(response=>response.url().includes('coverage=opening'));
 release();await oldResponse;await page.waitForTimeout(100);await checkCopy();
 assert.match(await editor().inputValue(),/Current shot prompt/);
 await editor().fill('Edited complete-shot video instructions');await checkCopy();
 await dialog().getByRole('button',{name:'Restore compiled prompt'}).click();await waitText('shot','universal-video');await checkCopy();
 // An image-generator load completing after switching to video must also be ignored.
 delayed='';await dialog().getByLabel('Prompt type',{exact:true}).selectOption('image');await waitText('image','gemini');
 delayedProfile='flux';const imageStarted=new Promise(resolve=>{started=resolve;});
 await dialog().getByLabel('Target generator').selectOption('flux');await imageStarted;
 await dialog().getByLabel('Prompt type',{exact:true}).selectOption('shot');await waitText('shot','universal-video');
 const imageResponse=page.waitForResponse(response=>response.url().includes('profile=flux'));
 release();await imageResponse;await page.waitForTimeout(100);await checkCopy();
 assert.match(await editor().inputValue(),/Current shot prompt/);
 assert.equal(await page.evaluate(()=>localStorage.getItem('wanderer.external-profile.image')),'gemini','a stale image load cannot change the saved profile');
 await dialog().getByLabel('Close',{exact:true}).click();
 const keyMenu=page.locator('#gallery-frame-'+keyframe+' .frame-copy-menu');await keyMenu.locator('summary').click();await keyMenu.getByRole('menuitem',{name:'Copy Video Prompt · Keyframe Interval'}).click();
 await waitText('keyframe','universal-video');await checkCopy();
});

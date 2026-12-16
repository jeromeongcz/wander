import {keepCopyPopups} from './helpers/popup-copy.mjs';
import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync,readdirSync} from 'node:fs';
import {chromium} from 'playwright-core';
import {app} from './helpers/app-fixtures.mjs';
import {sequenceControlFixture} from './helpers/sequence-control-fixture.mjs';

// The whole-shot video prompt, copied on a phone. Whatever happens to the copy has to be said where the thumb is.
async function open(t,{init,route}={}){
  const f=await app(t);
  const setup=await sequenceControlFixture(f,{prepare:false,fullFrame:true,animated:true,shotLengths:[7,3],duration:10});
  const browser=await chromium.launch({executablePath:process.env.WANDERER_BROWSER,args:['--no-sandbox']});
  t.after(()=>browser.close());
  const context=await browser.newContext({viewport:{width:390,height:640},hasTouch:true,isMobile:true});
  await context.grantPermissions(['clipboard-read','clipboard-write'],{origin:f.url()});
  const page=await context.newPage();await keepCopyPopups(page);
  if(init)await page.addInitScript(init);
  if(route)await route(page);
  await page.goto(f.url()+'/#project='+setup.id);
  await page.getByRole('button',{name:'Scene Keyframes'}).first().click();
  await page.locator('#shot-copy-video-prompt').tap();
  return {page,dialog:page.locator('.external-prompt-dialog')};
}
async function seen(dialog,text){
  const message=dialog.getByRole('status').filter({hasText:text});
  await message.waitFor({timeout:10000});
  const box=await message.boundingBox();
  const footer=await dialog.locator('.dialog-actions').boundingBox();
  assert.ok(box.y>=footer.y&&box.y+box.height<=footer.y+footer.height,'the message is beside the Copy button: '+JSON.stringify({box,footer}));
}

test('a shot offers its video prompt below its image prompt, and copying says so on screen',async t=>{
  const {page,dialog}=await open(t);
  const image=page.locator('#shot-copy-prompt'),video=page.locator('#shot-copy-video-prompt');
  assert.equal(await image.getAttribute('aria-label'),'Copy Entire Shot Prompt (Image)');
  assert.equal(await video.getAttribute('aria-label'),'Copy Entire Shot Prompt (Video)');
  assert.deepEqual(await page.locator('.shot-external-buttons').first().locator('button').evaluateAll(all=>all.map(b=>b.id)),['shot-copy-prompt','shot-copy-video-prompt','shot-upload-images','shot-upload-video']);
  assert.equal(await dialog.getByLabel('Prompt type').inputValue(),'shot');
  const copy=dialog.locator('.dialog-actions').getByRole('button',{name:'Copy Prompt'});
  await dialog.locator('.dialog-actions button.primary:enabled').waitFor();
  await dialog.locator('.dialog-form').evaluate(el=>{el.scrollTop=el.scrollHeight;});
  await copy.tap();
  await seen(dialog,/Copied/);
  assert.match(await page.evaluate(()=>navigator.clipboard.readText()),/continuous 7 second video/);
});

test('a phone that refuses to copy leaves the prompt selected and says how to copy it',async t=>{
  const {page,dialog}=await open(t,{init:()=>{navigator.clipboard.write=navigator.clipboard.writeText=()=>Promise.reject(new Error('no'));document.execCommand=()=>false;}});
  await dialog.locator('.dialog-actions button.primary:enabled').waitFor();
  await dialog.locator('.dialog-actions').getByRole('button',{name:'Copy Prompt'}).tap();
  await seen(dialog,/selected.*tap Copy/i);
  const selection=await dialog.getByLabel('Complete prompt instructions').evaluate(el=>({focused:el===document.activeElement,all:el.value.length>100&&el.selectionStart===0&&el.selectionEnd===el.value.length}));
  assert.deepEqual(selection,{focused:true,all:true});
});

test('while the prompt loads there is only a short message, and a failed load can be tried again',async t=>{
  let release,calls=0;
  const held=new Promise(resolve=>{release=resolve;});
  const {dialog}=await open(t,{route:page=>page.route('**/sequences/video-prompt/**',async route=>{
    if(++calls===1){await held;return route.abort();}
    return route.continue();
  })});
  // Until there is something to copy or to report, there is only the short message and no popup.
  await dialog.page().locator('.copy-flash').filter({hasText:'Copying prompt…'}).waitFor();
  assert.equal(await dialog.isVisible(),false);
  release();
  await dialog.locator('.dialog-actions').getByRole('button',{name:'Try again'}).tap();
  await dialog.locator('.dialog-actions').getByRole('button',{name:'Copy Prompt'}).waitFor();
  assert.ok((await dialog.getByLabel('Complete prompt instructions').inputValue()).length>100);
});

test('every copy button goes through the one helper that has a phone fallback',()=>{
  const root=new URL('../app/client/',import.meta.url);
  const direct=readdirSync(root,{recursive:true}).filter(name=>/\.tsx?$/.test(name)&&name!=='copy-text.ts')
    .filter(name=>/clipboard\??\.write/.test(readFileSync(new URL(name,root),'utf8')));
  assert.deepEqual(direct,[]);
});

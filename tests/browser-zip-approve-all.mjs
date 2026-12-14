import assert from 'node:assert/strict';
import test from 'node:test';
import {chromium} from 'playwright-core';
import {app,mockComfy,png} from './helpers/imagegen-fixtures.mjs';
import {sequenceControlFixture} from './helpers/sequence-control-fixture.mjs';

// Upload & Approve All: the pictures chosen for a shot are uploaded, prepared and approved in one go.
for(const width of [1280,390]){
  test('Upload & Approve All approves every picture chosen for the shot at '+width+'px',async t=>{
    const mock=await mockComfy();t.after(()=>mock.close());
    const f=await app(t,{mock});
    const setup=await sequenceControlFixture(f,{prepare:false,fullFrame:true,animated:true,productionMode:'guided',shotLengths:[7,3],duration:10});
    const browser=await chromium.launch({executablePath:process.env.WANDERER_BROWSER,args:['--no-sandbox']});
    t.after(()=>browser.close());
    const page=await (await browser.newContext({viewport:{width,height:844}})).newPage();
    const errors=[];page.on('pageerror',error=>errors.push(error.message));
    await page.goto(f.url()+'/#project='+setup.id);
    await page.getByRole('button',{name:'Artwork & Keyframes'}).first().click();
    const button=page.locator('#shot-upload-images');
    await button.waitFor({timeout:20000});
    await button.click();
    const dialog=page.getByRole('dialog',{name:'Upload Images to This Shot'});
    await dialog.locator('input[type=file]').setInputFiles([1,2,3].map(n=>({name:`IMAGE-${n}.png`,mimeType:'image/png',buffer:png(576,1024,{salt:n})})));
    const approve=dialog.getByRole('button',{name:'Upload & Approve All'});
    await approve.waitFor();
    assert.equal(await dialog.evaluate(el=>el.scrollWidth-el.clientWidth),0,'no sideways scrolling');
    await approve.click();
    await dialog.waitFor({state:'detached',timeout:40000}).catch(async error=>{throw new Error(error.message+'\n'+await dialog.innerText());});
    await page.getByRole('status').filter({hasText:'3 images uploaded and approved.'}).first().waitFor({timeout:20000});
    const sheet=(await f.get('/projects/'+setup.id+'/sequences')).body;
    assert.equal(sheet.assets.filter(asset=>asset.lifecycle.approved).length,3);
    assert.deepEqual(errors,[]);
  });
}

test('Upload & Approve All approves uploaded references',async t=>{
  const mock=await mockComfy();t.after(()=>mock.close());
  const f=await app(t,{mock});
  const setup=await sequenceControlFixture(f,{prepare:false,reference:true});
  const browser=await chromium.launch({executablePath:process.env.WANDERER_BROWSER,args:['--no-sandbox']});
  t.after(()=>browser.close());
  const page=await (await browser.newContext({viewport:{width:1280,height:844}})).newPage();
  await page.goto(f.url()+'/#project='+setup.id);
  await page.getByRole('button',{name:'Reference Artwork'}).first().click();
  await page.locator('#ref-upload-all').click();
  const dialog=page.getByRole('dialog',{name:'Upload References'});
  await dialog.locator('input[type=file]').setInputFiles({name:'picked.png',mimeType:'image/png',buffer:png(64,64,{salt:4})});
  const choose=dialog.getByRole('combobox',{name:'Reference for picked.png'});
  await choose.selectOption({index:2});
  await dialog.getByRole('button',{name:'Upload & Approve All'}).click();
  await dialog.waitFor({state:'detached',timeout:40000}).catch(async error=>{throw new Error(error.message+'\n'+await dialog.innerText());});
  await page.getByRole('status').filter({hasText:'1 reference uploaded and approved.'}).first().waitFor({timeout:20000});
});

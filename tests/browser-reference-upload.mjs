import assert from 'node:assert/strict';
import test from 'node:test';
import {chromium} from 'playwright-core';
import {app,png} from './helpers/app-fixtures.mjs';
import {sequenceControlFixture} from './helpers/sequence-control-fixture.mjs';

// Phase 2 UI: Upload image and Copy prompt on each reference card. Works with ComfyUI offline (the mock here is never asked for anything).
for(const width of [1280,390]){
  test('reference cards offer equal Upload image and Copy prompt actions at '+width+'px',async t=>{
    const f=await app(t);
    const setup=await sequenceControlFixture(f,{prepare:false,reference:true});
    const browser=await chromium.launch({executablePath:process.env.WANDERER_BROWSER,args:['--no-sandbox']});
    t.after(()=>browser.close());
    const context=await browser.newContext({viewport:{width,height:844},permissions:[]});
    const page=await context.newPage();
    await page.goto(f.url()+'/#project='+setup.id);
    const card=page.locator('.reference-review-card').first();
    await card.waitFor({timeout:20000});
    const upload=card.getByRole('button',{name:'Upload image'});
    const copy=card.getByRole('button',{name:'Copy prompt'});
    const a=await upload.boundingBox(),b=await copy.boundingBox();
    assert.equal(Math.round(a.height),Math.round(b.height),'equal height');
    assert.equal(Math.round(a.y),Math.round(b.y),'same row');
    assert.ok(Math.abs(a.width-b.width)<2,'equal width');
    await card.getByRole('button',{name:'Generate reference candidate'}).or(card.getByRole('button',{name:'Generate another reference'})).first().waitFor();
    // Copy prompt: with no clipboard permission the text is shown in a box to copy by hand, or copied with a confirmation.
    await copy.click();
    const note=page.getByRole('status').filter({hasText:/prompt copied|Prompt text/});
    const fallback=page.getByRole('textbox',{name:'Prompt text to copy'});
    await note.or(fallback).first().waitFor({timeout:15000});
    if(await fallback.count()){
      const text=await fallback.inputValue();
      assert.ok(text.length>40,'the copied prompt has text');
      // Close the fallback box with its own × button, then check the page is usable again.
      await page.getByRole('dialog',{name:/· prompt$/}).getByRole('button',{name:'Close'}).click();
      await page.getByRole('dialog',{name:/· prompt$/}).waitFor({state:'detached',timeout:10000});
    }
    // Upload image: opening the shared upload dialog, picking a file, and confirming creates a candidate for review; nothing is approved.
    await upload.click();
    const dialog=page.getByRole('dialog',{name:/^Upload Image/});
    await dialog.waitFor({timeout:10000});
    await dialog.locator('input[type=file]').setInputFiles({name:'picked.png',mimeType:'image/png',buffer:png(64,64,{salt:9})});
    await dialog.getByRole('button',{name:'Upload',exact:true}).click();
    await page.getByRole('status').filter({hasText:/uploaded as a candidate/}).waitFor({timeout:20000});
    const review=card.getByRole('button',{name:/Review draft/});
    await review.waitFor({timeout:20000});
    await review.click();
    // The candidate is listed in the review popup: it says it was uploaded, not generated.
    await page.getByText('Uploaded image · not generated').first().waitFor({timeout:20000});
    assert.equal(await page.getByText(/Candidate · seed null/).count(),0,'an uploaded picture never shows an empty seed');
  });
}

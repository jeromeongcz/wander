import {keepCopyPopups} from './helpers/popup-copy.mjs';
import assert from 'node:assert/strict';
import test from 'node:test';
import {chromium} from 'playwright-core';
import {app,png} from './helpers/app-fixtures.mjs';
import {sequenceControlFixture} from './helpers/sequence-control-fixture.mjs';
import {appearanceFixture} from './fixtures/external-prompt-v2.1.1-appearance.mjs';

test('appearance Copy Prompt stays internally within mobile widths and Review deduplicates and revalidates',async t=>{
  const f=await app(t),setup=await sequenceControlFixture(f,{prepare:false,reference:true});
  const names=appearanceFixture(),satoOptions=(await import('../app/shared/external-prompts/appearance.ts')).externalAppearanceStateOptions(names.draft,names.satoId,names.satoIdentity).map(({sequenceId,stateId,state,appearance,clothing})=>({sequenceId,stateId,state,appearanceDetails:[appearance&&`Appearance: ${appearance}`,clothing&&`Clothing: ${clothing}`].filter(Boolean).join(' · ')}));
  const attachment={entryId:'approved-sato-reference',assetId:'sato-reference-asset',versionId:'v4',filename:'sato-ren-approved-reference.png',label:'Sato Ren approved character reference',subject:'Sato Ren',role:'identity reference',approvalStatus:'approved',purpose:'Preserve Sato Ren’s approved identity without copying the studio background or pose.',title:'Sato Ren approved reference',available:true};
  const longPrompt='Create a full-body close-up character reference of a youthful elderly woman in her early 30s with gray hair and grey hair. '+('Approved composition and identity details remain fully editable and wrap within the available prompt editor. '.repeat(36));
  const response={positive:longPrompt,negative:'No extra lettering or additional people.',assetType:'character-reference',generatorProfile:'universal',renderingStyle:'Illustrated',aspectRatio:'9:16',compilerVersion:'external-prompt-v2.6',provenance:'Approved character reference plan',
    appearanceStates:satoOptions,attachments:[attachment],warnings:[
      {code:'ambiguous-appearance-state',level:'review',message:'The approved details describe incompatible age states.',action:'Select the approved character appearance state.'},
      {code:'conflicting-age',level:'review',message:'The character prompt contains incompatible age descriptions.',action:'Resolve the character age wording.'},
      {code:'conflicting-framing',level:'review',message:'The prompt asks for full-body and close-up framing at the same time.',action:'Choose the intended framing.'},
      {code:'prompt-note',level:'info',message:'The prompt was compiled from the approved plan.',action:'This note is informational.'},
    ]};
  const browser=await chromium.launch({executablePath:process.env.WANDERER_BROWSER,args:['--no-sandbox','--disable-dev-shm-usage']});t.after(()=>browser.close());
  const context=await browser.newContext({viewport:{width:1280,height:900},acceptDownloads:true});await context.grantPermissions(['clipboard-read','clipboard-write'],{origin:f.url()});
  await context.route('**/asset-list/*/external-prompt*',route=>{const state=new URL(route.request().url()).searchParams.get('stateId');return route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({...response,positive:response.positive+(state?'\nSelected appearance '+state:'')})});});
  await context.route('**/api/assets/sato-reference-asset',route=>route.fulfill({status:200,contentType:'image/png',body:png(2,2)}));
  const page=await context.newPage();await keepCopyPopups(page);page.setDefaultTimeout(15000);await page.goto(f.url()+'/#project='+setup.id,{waitUntil:'domcontentloaded'});
  const panel=page.getByRole('region',{name:'Automatic sequence production'});await panel.getByRole('button',{name:'Scene References',exact:true}).click();
  await panel.locator('.reference-review-card').first().getByRole('button',{name:'Copy Prompt',exact:true}).click();
  const dialog=page.getByRole('dialog',{name:/^External prompt/});await dialog.getByRole('textbox',{name:'Prompt instructions'}).waitFor();
  const review=dialog.locator('.external-review');
  assert.equal(await review.count(),1,await dialog.innerText());assert.equal(await review.getAttribute('open'),null,'nonblocking Review starts collapsed');
  assert.match(await review.locator('summary').innerText(),/^Review \(2\)$/,'duplicate age findings become one unique finding');
  assert.equal(await review.locator('.external-review-items p').count(),2);
  assert.equal(await review.locator('.external-review-items p').first().isVisible(),false,'collapsed Review hides nonblocking findings');
  await page.setViewportSize({width:390,height:844});
  const darkSurfaces=await dialog.evaluate(node=>[node,node.querySelector('.dialog-title'),node.querySelector('.external-prompt-content'),node.querySelector('textarea'),node.querySelector('.dialog-actions')].map(element=>({background:getComputedStyle(element).backgroundColor,opacity:getComputedStyle(element).opacity})));
  assert.ok(darkSurfaces.every(surface=>surface.background!=='rgba(0, 0, 0, 0)'&&surface.background!=='transparent'&&Number(surface.opacity)===1),`dark dialog surfaces remain opaque: ${JSON.stringify(darkSurfaces)}`);
  assert.equal(await dialog.evaluate(node=>node.querySelector('.dialog-actions').parentElement===node),true,'footer is outside the independently scrolling content');
  await page.screenshot({path:'docs/EXTERNAL-PROMPT-V2.1.1-after-mobile.png'});
  await dialog.getByRole('button',{name:'Download all (ZIP)'}).waitFor();
  const state=dialog.getByLabel('Character appearance state');
  assert.equal(await state.locator('option').count(),3,'arrival, transformed, and approved reference choices are concise options');
  for(const label of await state.locator('option').allTextContents())assert.ok(label.length<=60,`dropdown label is concise: ${label.length} chars`);
  await dialog.locator('.external-prompt-details').locator('summary').click();
  assert.match(await dialog.locator('.external-prompt-details').innerText(),/informational/i,'informational notes live in Details');
  await dialog.locator('.external-prompt-details').locator('summary').click();
  await review.locator('summary').click();assert.equal(await review.locator('.external-review-items p').count(),2,'one age and one framing issue appear');
  await review.locator('summary').click();assert.equal(await review.getAttribute('open'),null,'Review can collapse again');

  const prompt=dialog.getByRole('textbox',{name:'Prompt instructions'});
  for(const selected of ['sato-arrival|sato-arrival-state-1','sato-transformed|sato-transformed-state-1']){
    await state.selectOption(selected);
    await page.waitForFunction(stateId=>document.querySelector('textarea[aria-label="Complete prompt instructions"]')?.value.includes('Selected appearance '+stateId),selected.split('|')[1]);
    const visible=await prompt.inputValue();
    assert.equal(await dialog.locator('.external-final-preview pre').textContent(),visible,'appearance preview matches the current editor');
    await dialog.getByRole('button',{name:'Copy Prompt',exact:true}).click();
    assert.equal(await page.evaluate(()=>navigator.clipboard.readText()),visible,'appearance selection copies the latest displayed prompt');
  }

  await state.selectOption('');
  await page.waitForFunction(()=>!document.querySelector('textarea[aria-label="Complete prompt instructions"]')?.disabled);
  await prompt.fill('Create one full-body character reference for an elderly woman in her late 70s with grey hair.');
  assert.equal(await review.count(),0,'temporary edit removes stale age/framing findings and hides empty Review');
  page.once('dialog',confirmation=>confirmation.accept());
  await state.selectOption('sato-transformed|sato-transformed-state-1');
  await dialog.getByText(/Appearance: A person in their late 70s, white hair, deep wrinkles/).waitFor();
  await prompt.fill('Create one full-body character reference for an elderly woman in her late 70s with grey hair.');
  await dialog.getByText('sato-ren-approved-reference.png',{exact:false}).waitFor();
  assert.equal(await dialog.getByText('Version v4',{exact:true}).count(),1,'profile/state reload retains the approved attachment version');
  await dialog.getByLabel('Target generator').selectOption('gemini');
  assert.equal(await dialog.locator('.prompt-reference-item').count(),1,'profile switch retains the attachment manifest');
  await prompt.fill('');
  const blockingReview=dialog.locator('.external-review');
  await blockingReview.waitFor();
  await page.waitForFunction(()=>document.querySelector('.external-review')?.open===true,'blocking validation expands Review');
  assert.match(await blockingReview.locator('summary').innerText(),/^Review \(1\)$/,'count excludes the blocking issue but retains the actionable identity warning');
  assert.equal(await dialog.getByRole('button',{name:'Copy Prompt'}).isDisabled(),true,'blocking empty prompt remains enforced');
  await dialog.getByRole('button',{name:'Restore compiled prompt'}).click();
  assert.equal(await dialog.getByRole('button',{name:'Copy Prompt'}).isDisabled(),false);
  const expected=await dialog.locator('.external-final-preview pre').textContent();
  await dialog.getByRole('button',{name:'Copy Prompt'}).click();
  await dialog.getByText('Copied. Attach references separately.',{exact:true}).waitFor();
  assert.equal(await page.evaluate(()=>navigator.clipboard.readText()),expected,'clipboard still matches the displayed prompt');
  assert.equal(await dialog.isVisible(),true,'successful copy keeps the popup open');

  for(const width of [375,390,430]){
    await page.setViewportSize({width,height:844});
    const measure=await dialog.evaluate(node=>{
      const content=node.querySelector('.external-prompt-content'),select=node.querySelectorAll('.external-prompt-content select')[1],title=node.querySelector('.dialog-title'),footer=node.querySelector('.dialog-actions');
      content.scrollTop=content.scrollHeight;
      const rect=node.getBoundingClientRect(),contentRect=content.getBoundingClientRect();
      const offenders=[...content.querySelectorAll('*')].map(element=>({element,rect:element.getBoundingClientRect()})).filter(({rect:r})=>r.width>0&&(r.left<contentRect.left-1||r.right>contentRect.right+1)).map(({element})=>element.tagName+'.'+element.className);
      return {dialogWidth:rect.width,dialogRight:rect.right,contentWidth:content.clientWidth,contentHeight:content.clientHeight,contentScrollHeight:content.scrollHeight,contentScrollWidth:content.scrollWidth,selectWidth:select.getBoundingClientRect().width,selectScrollWidth:select.scrollWidth,offenders,titleTop:title.getBoundingClientRect().top,footerBottom:footer.getBoundingClientRect().bottom,height:innerHeight};
    });
    assert.ok(measure.dialogRight<=width+1,`${width}px: dialog is inside the viewport (${JSON.stringify(measure)})`);
    assert.ok(measure.contentScrollWidth<=measure.contentWidth+1,`${width}px: internal content has no horizontal overflow (${JSON.stringify(measure)})`);
    assert.ok(measure.contentScrollHeight>measure.contentHeight,`${width}px: content scrolls internally while header/footer remain fixed`);
    assert.ok(measure.selectScrollWidth<=measure.contentWidth+1,`${width}px: appearance select fits (${JSON.stringify(measure)})`);
    assert.deepEqual(measure.offenders,[],`${width}px: no dialog child crosses the content edge`);
    assert.ok(measure.titleTop>=0&&measure.footerBottom<=measure.height,`${width}px: header and footer remain visible`);
    assert.equal(await dialog.getByLabel('Close',{exact:true}).isVisible(),true,`${width}px: Close stays accessible while content is scrolled`);
    assert.equal(await dialog.getByRole('button',{name:'Copy Prompt'}).isVisible(),true,`${width}px: Copy Prompt stays accessible while content is scrolled`);
    console.log(`Verified ${width}px internal layout: content scroll width ${measure.contentScrollWidth}px / ${measure.contentWidth}px; appearance select ${measure.selectWidth}px.`);
    if(width===390)await page.screenshot({path:'docs/EXTERNAL-PROMPT-V2.1.1-after-mobile-scrolled.png'});
    await state.selectOption('sato-arrival|sato-arrival-state-1');
    await state.selectOption('sato-transformed|sato-transformed-state-1');
  }
  await dialog.getByLabel('Close',{exact:true}).waitFor();
  await dialog.getByLabel('Close',{exact:true}).click();

  await page.setViewportSize({width:1024,height:768});
  await panel.locator('.reference-review-card').first().getByRole('button',{name:'Copy Prompt',exact:true}).click();
  const tablet=page.getByRole('dialog',{name:/^External prompt/});await tablet.getByRole('textbox',{name:'Prompt instructions'}).waitFor();
  const tabletMeasure=await tablet.evaluate(node=>({width:node.getBoundingClientRect().width,scrollWidth:node.scrollWidth,clientWidth:node.clientWidth,formScrollWidth:node.querySelector('.external-prompt-content').scrollWidth,formWidth:node.querySelector('.external-prompt-content').clientWidth}));
  assert.ok(tabletMeasure.scrollWidth<=tabletMeasure.clientWidth+1&&tabletMeasure.formScrollWidth<=tabletMeasure.formWidth+1,`tablet has no internal horizontal overflow: ${JSON.stringify(tabletMeasure)}`);
  await page.screenshot({path:'docs/EXTERNAL-PROMPT-V2.1.1-after-tablet.png'});
  await tablet.getByLabel('Close',{exact:true}).click();

  await page.setViewportSize({width:1440,height:900});
  await panel.locator('.reference-review-card').first().getByRole('button',{name:'Copy Prompt',exact:true}).click();
  const desktop=page.getByRole('dialog',{name:/^External prompt/});await desktop.getByRole('textbox',{name:'Prompt instructions'}).waitFor();
  await page.screenshot({path:'docs/EXTERNAL-PROMPT-V2.1.1-after-desktop.png'});
  await desktop.getByLabel('Close',{exact:true}).click();
  assert.equal((await f.state()).jobs.filter(job=>['imagegen','creative'].includes(job.process)).length,0,'copy and prompt formatting dispatch no generation or AI work');

  await page.evaluate(()=>localStorage.setItem('wanderer.appearance',JSON.stringify({theme:'light',accent:'#9560f5',compact:false,sidebar:false,reduced:false})));
  await page.reload({waitUntil:'domcontentloaded'});await page.goto(f.url()+'/#project='+setup.id,{waitUntil:'domcontentloaded'});
  await page.locator('html[data-theme="light"]').waitFor();
  await panel.getByRole('button',{name:'Scene References',exact:true}).click();await panel.locator('.reference-review-card').first().getByRole('button',{name:'Copy Prompt',exact:true}).click();
  const light=page.getByRole('dialog',{name:/^External prompt/});await light.getByRole('textbox',{name:'Prompt instructions'}).waitFor();
  const lightSurfaces=await light.evaluate(node=>[node,node.querySelector('.dialog-title'),node.querySelector('.external-prompt-content'),node.querySelector('textarea'),node.querySelector('.dialog-actions')].map(element=>getComputedStyle(element).backgroundColor));
  assert.ok(lightSurfaces.every(color=>color!=='rgba(0, 0, 0, 0)'&&color!=='transparent'),`light theme remains opaque: ${lightSurfaces.join(', ')}`);
  await page.screenshot({path:'docs/EXTERNAL-PROMPT-V2.1.1-after-light.png'});
  await light.getByLabel('Close',{exact:true}).click();
});

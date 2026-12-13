import assert from 'node:assert/strict';
import test from 'node:test';
import {chromium} from 'playwright-core';
import {app,mockComfy,until} from './helpers/imagegen-fixtures.mjs';
import {sequenceControlFixture} from './helpers/sequence-control-fixture.mjs';

test('reference Copy Prompt opens the shared editable workspace',async t=>{
  const f=await app(t),setup=await sequenceControlFixture(f,{prepare:false,reference:true});
  const browser=await chromium.launch({executablePath:process.env.WANDERER_BROWSER,args:['--no-sandbox','--disable-dev-shm-usage']});t.after(()=>browser.close());
  const context=await browser.newContext({viewport:{width:1280,height:900}});await context.grantPermissions(['clipboard-read','clipboard-write'],{origin:f.url()});
  const page=await context.newPage();await page.goto(f.url()+'/#project='+setup.id,{waitUntil:'domcontentloaded'});
  const panel=page.getByRole('region',{name:'Automatic sequence production'});await panel.getByRole('button',{name:'Reference Artwork',exact:true}).click();
  const card=panel.locator('.reference-review-card').first();
  assert.equal(await card.getByRole('button',{name:'Copy Prompt',exact:true}).count(),1,'each reference has one external prompt control');
  assert.equal(await card.getByRole('button',{name:/Inspect & edit prompt/}).count(),0,'the duplicate external inspection control is absent');
  await card.getByRole('button',{name:'Copy Prompt',exact:true}).click();
  const dialog=page.getByRole('dialog',{name:/^External prompt/});await dialog.getByRole('textbox',{name:'Prompt instructions'}).waitFor();
  assert.ok(await dialog.getByLabel('Target generator').count()===1);
  assert.ok(await dialog.getByRole('button',{name:'Restore compiled prompt'}).count()===1);
  assert.ok(await dialog.getByRole('button',{name:'Copy Prompt'}).count()===1);
  await dialog.getByLabel('Close',{exact:true}).click();
});

for(const width of [1280,390]){
  test('missing references start on one click at '+width+'px',async t=>{
    const mock=await mockComfy();
    t.after(()=>mock.close());
    const f=await app(t,{mock});
    const setup=await sequenceControlFixture(f,{prepare:false,reference:true});
    const browser=await chromium.launch({executablePath:process.env.WANDERER_BROWSER,args:['--no-sandbox']});
    t.after(()=>browser.close());
    const page=await browser.newPage({viewport:{width,height:844}});
    await page.goto(f.url()+'/#project='+setup.id);
    const group=page.locator('.reference-generation-actions');
    const generate=group.getByRole('button',{name:/^Generate \d+ missing required reference/});
    const regenerate=group.getByRole('button',{name:/^Regenerate all required references/});
    assert.equal(await page.getByRole('button',{name:/^Generate all (\d+ )?missing references/}).count(),0,'the duplicate project-wide reference action is removed');
    await generate.waitFor();
    const left=await generate.boundingBox(),right=await regenerate.boundingBox();
    assert.equal(left.y,right.y);
    assert.ok(right.x>=left.x+left.width);
    await generate.click();
    await until(()=>mock.state.submissions>0,'generation did not start',15000);
    assert.equal(await page.getByRole('region',{name:'Confirm reference batch'}).count(),0);
    assert.equal(await page.getByRole('dialog',{name:'Check reference prompts'}).count(),0);
    const none=group.getByRole('button',{name:'Generate missing required references (none missing)'});
    await none.waitFor({timeout:20000});
    assert.equal(await none.isDisabled(),true);
  });
}

test('a completed AI reference review is visible in the draft layout',async t=>{
  const mock=await mockComfy();t.after(()=>mock.close());
  const reviewAdapter={catalog:async()=>[{id:'review-fixture',label:'Review fixture',reasoning:['default']}],generate:async()=>({result:{
    verdict:'usable',followedPrompt:'yes',summary:'The image clearly matches the saved reference direction.',
    checks:[{asked:'A quiet forest',status:'met',seen:'A quiet, tree-lined forest path.'}],reasons:[],suggestedPrompt:'',suggestedNegative:''
  }})};
  const creativeAdapters={Codex:reviewAdapter,'Claude Code':reviewAdapter,'OpenRouter Free':reviewAdapter};
  const f=await app(t,{mock,creativeAdapters}),setup=await sequenceControlFixture(f,{prepare:false,reference:true});
  const route=await f.post('/ai/routes',{default:{provider:'Codex',model:'review-fixture',reasoning:'default'},overrides:{}});
  assert.equal(route.status,200,JSON.stringify(route.body));
  const browser=await chromium.launch({executablePath:process.env.WANDERER_BROWSER,args:['--no-sandbox','--disable-dev-shm-usage']});
  t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width:1280,height:900}});
  await page.goto(f.url()+'/#project='+setup.id,{waitUntil:'domcontentloaded'});
  const panel=page.getByRole('region',{name:'Automatic sequence production'});
  await panel.getByRole('button',{name:'Reference Artwork',exact:true}).click();
  const generate=panel.locator('.reference-generation-actions').getByRole('button',{name:/^Generate \d+ missing required reference/});
  await generate.click();
  await until(async()=>mock.state.submissions===1,'reference generation did not start',15000);
  await panel.getByRole('button',{name:'Review draft (1)',exact:true}).waitFor({timeout:20000});
  const review=panel.getByRole('button',{name:/^Review references \(1\)$/i});
  await review.click();
  const confirmation=page.getByRole('dialog',{name:'Send pictures for review?'});
  await confirmation.getByRole('button',{name:'Send for review',exact:true}).click();
  await until(async()=>{
    const state=await f.state();
    return state.jobs.find(j=>j.process==='review'&&j.state==='completed');
  },'AI reference review did not finish',15000);
  await page.reload({waitUntil:'domcontentloaded'});
  await panel.getByRole('button',{name:'Reference Artwork',exact:true}).click();
  await panel.getByRole('button',{name:'Review draft (1)',exact:true}).click();
  const draft=page.getByRole('dialog',{name:/review draft/});
  await draft.getByText('Usable',{exact:true}).waitFor();
  const summary='The image clearly matches the saved reference direction.';
  assert.equal(await draft.getByText(summary,{exact:true}).count(),0,'the card shows only the verdict');
  const layout=draft.locator('.reference-candidate-layout');
  const preview=layout.locator('.reference-candidate-preview'),content=layout.locator('.reference-candidate-content');
  let imageBox=await preview.boundingBox(),contentBox=await content.boundingBox();
  assert.ok(imageBox.x+imageBox.width<=contentBox.x,'desktop places review details beside the image');
  await draft.getByRole('button',{name:/^AI review/}).click();
  const ai=page.getByRole('dialog',{name:/^AI review/});
  await ai.getByText(summary,{exact:true}).waitFor();
  await ai.getByRole('button',{name:'Re-review'}).waitFor();
  await ai.getByRole('button',{name:'View result',exact:true}).click();
  await page.getByRole('dialog',{name:'Review result'}).getByText('A quiet, tree-lined forest path.').waitFor();
  await page.getByRole('dialog',{name:'Review result'}).getByRole('button',{name:'Close'}).click();
  await page.setViewportSize({width:390,height:844});
  imageBox=await preview.boundingBox();contentBox=await content.boundingBox();
  assert.ok(contentBox.y>=imageBox.y+imageBox.height,'mobile stacks review details below the image');
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),390);
});

test('closing a regeneration confirmation keeps the review draft open',async t=>{
  const mock=await mockComfy();t.after(()=>mock.close());
  const reviewAdapter={catalog:async()=>[{id:'review-fixture',label:'Review fixture',reasoning:['default']}],generate:async()=>({result:{
    verdict:'redo',followedPrompt:'partly',summary:'The image clearly matches the saved reference direction.',
    checks:[{asked:'A quiet forest',status:'met',seen:'A quiet, tree-lined forest path.'}],reasons:['The path is missing.'],suggestedPrompt:'quiet forest path',suggestedNegative:'rooms'
  }})};
  const creativeAdapters={Codex:reviewAdapter,'Claude Code':reviewAdapter,'OpenRouter Free':reviewAdapter};
  const f=await app(t,{mock,creativeAdapters}),setup=await sequenceControlFixture(f,{prepare:false,reference:true});
  const route=await f.post('/ai/routes',{default:{provider:'Codex',model:'review-fixture',reasoning:'default'},overrides:{}});
  assert.equal(route.status,200,JSON.stringify(route.body));
  const browser=await chromium.launch({executablePath:process.env.WANDERER_BROWSER,args:['--no-sandbox','--disable-dev-shm-usage']});
  t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width:1280,height:900}});
  await page.goto(f.url()+'/#project='+setup.id,{waitUntil:'domcontentloaded'});
  const panel=page.getByRole('region',{name:'Automatic sequence production'});
  await panel.getByRole('button',{name:'Reference Artwork',exact:true}).click();
  const generate=panel.locator('.reference-generation-actions').getByRole('button',{name:/^Generate \d+ missing required reference/});
  await generate.click();
  await until(async()=>mock.state.submissions===1,'reference generation did not start',15000);
  await panel.getByRole('button',{name:'Review draft (1)',exact:true}).waitFor({timeout:20000});
  const review=panel.getByRole('button',{name:/^Review references \(1\)$/i});
  await review.click();
  const confirmation=page.getByRole('dialog',{name:'Send pictures for review?'});
  await confirmation.getByRole('button',{name:'Send for review',exact:true}).click();
  await until(async()=>{
    const state=await f.state();
    return state.jobs.find(j=>j.process==='review'&&j.state==='completed');
  },'AI reference review did not finish',15000);
  await panel.getByRole('button',{name:'Review draft (1)',exact:true}).click();
  const draft=page.getByRole('dialog',{name:/review draft/});
  const confirm=page.getByRole('dialog',{name:'Check reference prompts'});
  for(const close of [()=>confirm.getByRole('button',{name:'Close'}).click(),()=>page.keyboard.press('Escape')]){
    await draft.getByRole('button',{name:/^AI review/}).click();
    await page.getByRole('dialog',{name:/^AI review/}).getByRole('button',{name:'Regenerate with suggestion'}).click();
    await confirm.getByRole('button',{name:'Confirm generation'}).click({trial:true});
    assert.equal(await page.locator('dialog.regenerate-dialog').count(),0,'no second dialog covers the confirmation');
    await close();
    await confirm.waitFor({state:'hidden'});
    assert.equal(await draft.isVisible(),true);
  }
});

for(const width of [1280,390])test('Regenerate with these settings sends the saved settings, and offers choices when they no longer fit at '+width+'px',async t=>{
  const mock=await mockComfy();t.after(()=>mock.close());
  const f=await app(t,{mock}),setup=await sequenceControlFixture(f,{prepare:false,reference:true,renderingStyle:'Anime'});
  const row=(await f.get(setup.scope)).body.references[0];
  const base='/projects/'+setup.id;
  const first=await f.post(base+'/imagegen/plan',{scope:'selected',requirementIds:[row.id]});
  const started=await f.post(base+'/imagegen/batch',{inspectionId:first.body.inspectionId,confirm:true});
  await until(async()=>(await f.state()).jobs.find(j=>j.id===started.body.id)?.state==='completed','reference was not generated',20000);
  const meta=(await f.state()).imagegen.results.find(r=>r.requirement_id===row.id).meta;
  const browser=await chromium.launch({executablePath:process.env.WANDERER_BROWSER,args:['--no-sandbox','--disable-dev-shm-usage']});
  t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width,height:900}});
  const plans=[];page.on('request',r=>{if(r.method()==='POST'&&r.url().endsWith('/imagegen/plan'))plans.push(r.postDataJSON());});
  await page.goto(f.url()+'/#project='+setup.id,{waitUntil:'domcontentloaded'});
  const panel=page.getByRole('region',{name:'Automatic sequence production'});
  const confirm=page.getByRole('dialog',{name:'Check reference prompts'});
  await panel.getByRole('button',{name:'Reference Artwork',exact:true}).click();
  await panel.getByRole('button',{name:'Review draft (1)',exact:true}).click();
  await page.getByRole('dialog',{name:/review draft/}).getByRole('button',{name:'Regenerate with these settings'}).click();
  await confirm.getByRole('button',{name:'Confirm generation'}).click({trial:true});
  const used=plans.at(-1).overrides[row.id];
  for(const key of ['seed','model','width','height','steps','cfg','sampler','scheduler','positive'])assert.equal(used[key],meta[key],key+' is the saved one');
  await confirm.getByRole('button',{name:'Close'}).click();

  const plan=async()=>(await f.state()).creative[setup.id];
  assert.equal((await f.post(base+'/creative/unlock',{version:(await plan()).version})).status,200);
  const current=await plan();
  assert.equal((await f.post(base+'/creative/config',{version:current.version,config:{...current.config,renderingStyle:'Watercolor'}})).status,200);
  assert.equal((await f.post(base+'/creative/approve',{version:(await plan()).version,continue:true})).status,200);
  await page.reload({waitUntil:'domcontentloaded'});
  await panel.getByRole('button',{name:'Reference Artwork',exact:true}).click();
  await panel.getByRole('button',{name:/^Version history/}).first().click();
  await page.getByRole('dialog',{name:/version history/}).getByRole('button',{name:'Regenerate with these settings'}).click();
  const keep=confirm.getByRole('region',{name:'Reuse compatible settings'});
  await keep.getByText(/Image model: animagine → sdxl/).waitFor();
  await confirm.getByRole('region',{name:'Use current project style'}).waitFor();
  assert.equal(await confirm.getByRole('button',{name:'Confirm generation'}).isEnabled(),false,'nothing can be generated before choosing');
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth)<=width);
  await keep.getByRole('button',{name:'Reuse compatible settings'}).click();
  await confirm.getByRole('button',{name:'Confirm generation'}).click({trial:true});
  assert.deepEqual([plans.at(-1).overrides[row.id].model,plans.at(-1).overrides[row.id].seed],['sdxl',meta.seed]);
});

for(const width of [1280,390])test('the recipe and the evidence are readable where the picture is, at '+width+'px',async t=>{
  const mock=await mockComfy();t.after(()=>mock.close());
  const f=await app(t,{mock}),setup=await sequenceControlFixture(f,{prepare:false,reference:true,renderingStyle:'Anime'});
  const [row]=(await f.get(setup.scope)).body.references,base='/projects/'+setup.id;
  const first=await f.post(base+'/imagegen/plan',{scope:'selected',requirementIds:[row.id]});
  const started=await f.post(base+'/imagegen/batch',{inspectionId:first.body.inspectionId,confirm:true});
  await until(async()=>(await f.state()).jobs.find(j=>j.id===started.body.id)?.state==='completed','reference was not generated',20000);
  const browser=await chromium.launch({executablePath:process.env.WANDERER_BROWSER,args:['--no-sandbox','--disable-dev-shm-usage']});
  t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width,height:900}});
  await page.goto(f.url()+'/#project='+setup.id,{waitUntil:'domcontentloaded'});
  const panel=page.getByRole('region',{name:'Automatic sequence production'});
  await panel.getByRole('button',{name:'Reference Artwork',exact:true}).click();
  await panel.getByRole('button',{name:'Review draft (1)',exact:true}).click();
  const draft=page.getByRole('dialog',{name:/review draft/});
  await draft.getByRole('button',{name:'Generation Evidence'}).click();
  const evidence=page.getByRole('dialog',{name:'Generation Evidence'});
  for(const text of [/Confirmed dispatched ComfyUI workflow/,/1\. Requested style: Anime · matches the project/,/2\. Style wording sent: style guidance sent/,/3\. Look reviewed by you: not reviewed/,/Made as: First picture · Not approved/])await evidence.getByText(text).waitFor();
  const fits=async dialog=>assert.ok(await dialog.evaluate(el=>el.scrollWidth<=el.clientWidth+1),'the dialog scrolls sideways');
  await fits(evidence);
  await evidence.getByRole('button',{name:'Close'}).click();
  await draft.getByRole('button',{name:'Regenerate with these settings'}).click();
  const confirm=page.getByRole('dialog',{name:'Check reference prompts'});
  await confirm.getByText('Full recipe and exact prompt').click();
  await confirm.getByText('Protected by the project').waitFor();
  await confirm.getByText('Exact positive prompt sent').waitFor();
  await fits(confirm);
});

for(const width of [1280,390])test('Regenerate all and Update outdated act on exactly their references at '+width+'px',async t=>{
  const mock=await mockComfy();t.after(()=>mock.close());
  const f=await app(t,{mock}),setup=await sequenceControlFixture(f,{prepare:false,reference:true,renderingStyle:'Anime'});
  const [row]=(await f.get(setup.scope)).body.references,base='/projects/'+setup.id;
  const finished=count=>until(async()=>mock.state.submissions===count&&!(await f.state()).jobs.some(j=>j.state==='running'),'generation did not finish',30000);
  const first=await f.post(base+'/imagegen/plan',{scope:'selected',requirementIds:[row.id]});
  await f.post(base+'/imagegen/batch',{inspectionId:first.body.inspectionId,confirm:true});await finished(1);
  const draft=(await f.state()).imagegen.results[0];
  assert.equal((await f.post('/asset-list/'+row.id+'/approve',{resultId:draft.id})).status,200);
  const browser=await chromium.launch({executablePath:process.env.WANDERER_BROWSER,args:['--no-sandbox','--disable-dev-shm-usage']});
  t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width,height:900}});
  await page.goto(f.url()+'/#project='+setup.id,{waitUntil:'domcontentloaded'});
  const panel=page.getByRole('region',{name:'Automatic sequence production'});
  // Starting opens the prompt check; nothing is generated until it is confirmed there.
  const start=async()=>{await panel.getByRole('region',{name:'Confirm reference batch'}).getByRole('button',{name:'Start 1 reference image'}).click();
    await page.getByRole('dialog',{name:'Check reference prompts'}).getByRole('button',{name:'Confirm generation'}).click();};
  await panel.getByRole('button',{name:'Reference Artwork',exact:true}).click();
  await panel.getByRole('button',{name:/^Regenerate all required references \(1\)$/}).click();await start();await finished(2);

  const plan=async()=>(await f.state()).creative[setup.id];
  assert.equal((await f.post(base+'/creative/unlock',{version:(await plan()).version})).status,200);
  const current=await plan();
  assert.equal((await f.post(base+'/creative/config',{version:current.version,config:{...current.config,renderingStyle:'Watercolor'}})).status,200);
  assert.equal((await f.post(base+'/creative/approve',{version:(await plan()).version,continue:true})).status,200);
  await page.reload({waitUntil:'domcontentloaded'});
  await panel.getByRole('button',{name:'Reference Artwork',exact:true}).click();
  await panel.getByText('More actions',{exact:true}).click();
  await panel.getByRole('button',{name:'Update outdated references (1)'}).click();await start();await finished(3);
  assert.match([...mock.state.jobs.values()].at(-1).workflow[2].inputs.text,/watercolor/i);
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth)<=width);
});

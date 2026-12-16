import {keepCopyPopups} from './helpers/popup-copy.mjs';
import assert from 'node:assert/strict';
import test from 'node:test';
import {chromium} from 'playwright-core';
import {join} from 'node:path';
import {createStore} from '../app/server/store.mjs';
import {resolveRenderingStyle} from '../app/shared/rendering-styles.ts';
import {app,png,until,uploadReference} from './helpers/app-fixtures.mjs';
import {sequenceControlFixture} from './helpers/sequence-control-fixture.mjs';

test('reference Copy Prompt opens the shared editable workspace',async t=>{
  const f=await app(t),setup=await sequenceControlFixture(f,{prepare:false,reference:true});
  const browser=await chromium.launch({executablePath:process.env.WANDERER_BROWSER,args:['--no-sandbox','--disable-dev-shm-usage']});t.after(()=>browser.close());
  const context=await browser.newContext({viewport:{width:1280,height:900}});await context.grantPermissions(['clipboard-read','clipboard-write'],{origin:f.url()});
  const page=await context.newPage();await keepCopyPopups(page);await page.goto(f.url()+'/#project='+setup.id,{waitUntil:'domcontentloaded'});
  const panel=page.getByRole('region',{name:'Automatic sequence production'});await panel.getByRole('button',{name:'Scene References',exact:true}).click();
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

// A reference picture made elsewhere, added the way the card's upload button adds it.
async function uploadDraft(f,setup){
  const [row]=(await f.get(setup.scope)).body.references;
  const uploaded=await fetch(f.url()+'/api/asset-list/'+row.id+'/upload',{method:'POST',
    headers:{'Content-Type':'image/png','X-Wanderer':'1','X-File-Name':'reference.png'},body:png(576,1024)});
  assert.equal(uploaded.status,201,await uploaded.clone().text());
  return row;
}

for(const width of [1280,390]){
  test('missing references offer their prompts and uploads at '+width+'px',async t=>{
    const f=await app(t);
    const setup=await sequenceControlFixture(f,{prepare:false,reference:true});
    const browser=await chromium.launch({executablePath:process.env.WANDERER_BROWSER,args:['--no-sandbox']});
    t.after(()=>browser.close());
    const page=await browser.newPage({viewport:{width,height:844}});await keepCopyPopups(page);
    await page.goto(f.url()+'/#project='+setup.id);
    await page.getByRole('button',{name:'Copy Missing Reference Prompts (1)'}).first().click();
    await page.getByRole('dialog').waitFor();
    await page.keyboard.press('Escape');
    const panel=page.getByRole('region',{name:'Automatic sequence production'});
    await panel.getByRole('button',{name:'Upload image',exact:true}).first().waitFor();
    assert.equal(await panel.getByRole('button',{name:/^(Generate|Regenerate)/}).count(),0,'no reference can be generated');
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth)<=width);
  });
}

test('a completed AI reference review is visible in the draft layout',async t=>{
  const reviewAdapter={catalog:async()=>[{id:'review-fixture',label:'Review fixture',reasoning:['default']}],generate:async()=>({result:{
    verdict:'usable',followedPrompt:'yes',summary:'The image clearly matches the saved reference direction.',
    checks:[{asked:'A quiet forest',status:'met',seen:'A quiet, tree-lined forest path.'}],reasons:[],suggestedPrompt:'',suggestedNegative:''
  }})};
  const creativeAdapters={Codex:reviewAdapter,'Claude Code':reviewAdapter,'OpenRouter Free':reviewAdapter};
  const f=await app(t,{creativeAdapters}),setup=await sequenceControlFixture(f,{prepare:false,reference:true});
  await uploadDraft(f,setup);
  const route=await f.post('/ai/routes',{default:{provider:'Codex',model:'review-fixture',reasoning:'default'},overrides:{}});
  assert.equal(route.status,200,JSON.stringify(route.body));
  const browser=await chromium.launch({executablePath:process.env.WANDERER_BROWSER,args:['--no-sandbox','--disable-dev-shm-usage']});
  t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width:1280,height:900}});await keepCopyPopups(page);
  await page.goto(f.url()+'/#project='+setup.id,{waitUntil:'domcontentloaded'});
  const panel=page.getByRole('region',{name:'Automatic sequence production'});
  await panel.getByRole('button',{name:'Scene References',exact:true}).click();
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
  await panel.getByRole('button',{name:'Scene References',exact:true}).click();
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

test('a redo review offers its suggested wording to copy, never a regeneration',async t=>{
  const reviewAdapter={catalog:async()=>[{id:'review-fixture',label:'Review fixture',reasoning:['default']}],generate:async()=>({result:{
    verdict:'redo',followedPrompt:'partly',summary:'The image clearly matches the saved reference direction.',
    checks:[{asked:'A quiet forest',status:'met',seen:'A quiet, tree-lined forest path.'}],reasons:['The path is missing.'],suggestedPrompt:'quiet forest path',suggestedNegative:'rooms'
  }})};
  const creativeAdapters={Codex:reviewAdapter,'Claude Code':reviewAdapter,'OpenRouter Free':reviewAdapter};
  const f=await app(t,{creativeAdapters}),setup=await sequenceControlFixture(f,{prepare:false,reference:true});
  await uploadDraft(f,setup);
  const route=await f.post('/ai/routes',{default:{provider:'Codex',model:'review-fixture',reasoning:'default'},overrides:{}});
  assert.equal(route.status,200,JSON.stringify(route.body));
  const browser=await chromium.launch({executablePath:process.env.WANDERER_BROWSER,args:['--no-sandbox','--disable-dev-shm-usage']});
  t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width:1280,height:900}});await keepCopyPopups(page);
  await page.goto(f.url()+'/#project='+setup.id,{waitUntil:'domcontentloaded'});
  const panel=page.getByRole('region',{name:'Automatic sequence production'});
  await panel.getByRole('button',{name:'Scene References',exact:true}).click();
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
  await draft.getByRole('button',{name:/^AI review/}).click();
  const ai=page.getByRole('dialog',{name:/^AI review/});
  await ai.getByRole('button',{name:'Copy suggested prompt'}).waitFor();
  assert.equal(await ai.getByRole('button',{name:/Regenerate/}).count(),0);
  assert.equal(await draft.isVisible(),true);
});

for(const width of [1280,390])test('the recorded evidence is readable where the picture is, at '+width+'px',async t=>{
  const f=await app(t),setup=await sequenceControlFixture(f,{prepare:false,reference:true,renderingStyle:'Anime'});
  // A picture made before WanderHub stopped generating them keeps its record; this stamps an upload the same way.
  const row=await uploadDraft(f,setup);
  const store=createStore(join(f.dir,'wanderer.sqlite'));
  const saved=store.get('SELECT id,meta FROM imagegen_results WHERE requirement_id=?',row.id);
  store.run('UPDATE imagegen_results SET meta=? WHERE id=?',JSON.stringify({...JSON.parse(saved.meta),model:'sdxl',renderingStyle:'Anime',reason:'First picture',dispatchEvidence:'confirmed',dispatchedPositive:resolveRenderingStyle('Anime').positive}),saved.id);
  store.close();
  const browser=await chromium.launch({executablePath:process.env.WANDERER_BROWSER,args:['--no-sandbox','--disable-dev-shm-usage']});
  t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width,height:900}});await keepCopyPopups(page);
  await page.goto(f.url()+'/#project='+setup.id,{waitUntil:'domcontentloaded'});
  const panel=page.getByRole('region',{name:'Automatic sequence production'});
  await panel.getByRole('button',{name:'Scene References',exact:true}).click();
  await panel.getByRole('button',{name:'Review draft (1)',exact:true}).click();
  const draft=page.getByRole('dialog',{name:/review draft/});
  await draft.getByRole('button',{name:'Generation Evidence'}).click();
  const evidence=page.getByRole('dialog',{name:'Generation Evidence'});
  for(const text of [/Confirmed: the workflow that made this picture was recorded/,/1\. Requested style: Anime · matches the project/,/2\. Style wording sent: style guidance sent/,/3\. Look reviewed by you: not reviewed/,/Made as: First picture · Not approved/])await evidence.getByText(text).waitFor();
  const fits=async dialog=>assert.ok(await dialog.evaluate(el=>el.scrollWidth<=el.clientWidth+1),'the dialog scrolls sideways');
  await fits(evidence);
  await evidence.getByRole('button',{name:'Close'}).click();
});

test('the missing-reference prompt asks for exactly the references the button counts',async t=>{
  const f=await app(t);
  const setup=await sequenceControlFixture(f,{prepare:false,reference:true,character:true});
  assert.equal((await f.post('/projects/'+setup.id+'/asset-list/sync',{})).status,200);
  const rows=(await f.get(setup.scope)).body.references.filter(row=>!row.identity_source);
  assert.ok(rows.length>1,'the plan has more than one reference');
  const browser=await chromium.launch({executablePath:process.env.WANDERER_BROWSER,args:['--no-sandbox']});
  t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width:1280,height:844}});await keepCopyPopups(page);
  await page.goto(f.url()+'/#project='+setup.id);
  const button=page.getByRole('button',{name:/^Copy Missing Reference Prompts \(\d+\)$/}).first();
  const counted=Number((await button.innerText()).match(/\((\d+)\)/)[1]);
  assert.ok(counted>0&&counted<rows.length,'the scene needs fewer references than the project has: '+counted+' of '+rows.length);
  await button.click();
  const dialog=page.getByRole('dialog',{name:'Reference prompt'});
  await dialog.getByText(new RegExp('^'+counted+' references? requested\\.')).waitFor();
  // Widening is still possible, on purpose.
  await dialog.getByLabel('Which').selectOption('missing');
  await dialog.getByText(new RegExp('^'+rows.length+' references? requested\\.')).waitFor();
});

test('an uploaded reference version shows no empty seed label',async t=>{
  const f=await app(t),setup=await sequenceControlFixture(f,{prepare:false,reference:true});
  assert.equal((await f.post('/projects/'+setup.id+'/asset-list/sync',{})).status,200);
  const [row]=(await f.get(setup.scope)).body.references;
  const draft=await uploadReference(f,row.id);
  const approved=await f.post('/asset-list/'+row.id+'/approve',{resultId:draft.id});
  assert.equal(approved.status,200,JSON.stringify(approved.body));
  const browser=await chromium.launch({executablePath:process.env.WANDERER_BROWSER,args:['--no-sandbox']});
  t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width:1280,height:844}});await keepCopyPopups(page);
  await page.goto(f.url()+'/#project='+setup.id);
  const panel=page.getByRole('region',{name:'Automatic sequence production'});
  await panel.getByRole('button',{name:'Scene References',exact:true}).click();
  await panel.getByRole('button',{name:/^Version history/}).first().click();
  const label=page.getByRole('dialog',{name:/version history/}).locator('.version-item small').first();
  assert.equal((await label.innerText()).trim(),'v1');
});

for(const width of [1280,390])test('the interactive prompt button takes its own full row at '+width+'px',async t=>{
  const f=await app(t),setup=await sequenceControlFixture(f,{prepare:false,reference:true});
  const browser=await chromium.launch({executablePath:process.env.WANDERER_BROWSER,args:['--no-sandbox']});
  t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width,height:844}});await keepCopyPopups(page);
  await page.goto(f.url()+'/#project='+setup.id);
  const card=page.locator('.reference-review-card').first();
  const button=card.getByRole('button',{name:'Copy interactive prompt'});
  await button.waitFor();
  const own=await button.boundingBox(),row=await card.locator('.reference-secondary-actions').boundingBox();
  assert.ok(Math.abs(own.width-row.width)<=1,'it spans the row: '+own.width+' of '+row.width);
  assert.ok(own.height<50,'its label stays on one line: '+own.height);
});

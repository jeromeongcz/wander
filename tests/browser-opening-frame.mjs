import assert from 'node:assert/strict';
import test from 'node:test';
import {chromium} from 'playwright-core';
import {app,mockComfy,png,job,until} from './helpers/imagegen-fixtures.mjs';
import {sequenceControlFixture} from './helpers/sequence-control-fixture.mjs';

test('opening and keyframe cards expose their reference-style actions without generating locally',async t=>{
  const mock=await mockComfy();t.after(()=>{mock.release();return mock.close();});mock.hold();
  const f=await app(t,{mock}),setup=await sequenceControlFixture(f,{prepare:false,fullFrame:true,animated:true,productionMode:'guided',shotLengths:[7,3],duration:10});
  const report=(await f.get(setup.scope)).body;
  const opening=report.openingFrameApproval.openings[0].fingerprint;
  const keyframe=report.assets.find(item=>item.fingerprint!==opening&&item.fullFrame)?.fingerprint;
  assert.ok(keyframe,'fixture has an opening frame and a subsequent keyframe');
  const browser=await chromium.launch({executablePath:process.env.WANDERER_BROWSER,args:['--no-sandbox','--disable-dev-shm-usage']});t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width:1280,height:900}});page.setDefaultTimeout(10000);
  await page.goto(f.url()+'/#project='+setup.id,{waitUntil:'domcontentloaded'});
  const panel=page.getByRole('region',{name:'Automatic sequence production'});
  const scene=panel.getByRole('button',{name:'Scene Assets',exact:true});
  if(await scene.count())await scene.click();else await panel.getByRole('button',{name:'Artwork & Keyframes',exact:true}).click();
  const shelf=panel.locator('.seq-frames');
  assert.equal(await shelf.count(),0,'Artwork & Keyframes does not duplicate the frame gallery');

  const openingCard=page.locator('#gallery-frame-'+opening),openingActions=openingCard.locator('.frame-card-actions');
  await openingActions.getByRole('button',{name:/Generate opening frame/}).waitFor();
  assert.equal(await panel.getByText('Positive prompt',{exact:true}).filter({visible:true}).count(),0,'raw positive prompts are absent from cards');
  assert.equal(await panel.getByText('Negative prompt',{exact:true}).filter({visible:true}).count(),0,'raw negative prompts are absent from cards');
  await openingActions.getByRole('button',{name:'Upload Image'}).waitFor();
  assert.equal(await openingCard.getByText('Active production source',{exact:true}).count(),0);
  assert.equal(await openingCard.getByText('Model for this frame',{exact:true}).count(),0);
  assert.equal(await openingCard.getByText('Prompt inspector and targeted correction',{exact:true}).count(),0);
  let finishHistory;
  const historyHold=new Promise(resolve=>{finishHistory=resolve;});
  await page.route('**/history/**',async route=>{await historyHold;await route.continue();});
  await openingCard.getByRole('button',{name:/^Version history(?: \(\d+\))?$/}).click();
  const historyPopup=page.getByRole('dialog',{name:/version history/});await historyPopup.waitFor();
  await historyPopup.getByLabel('Close',{exact:true}).click();
  finishHistory();
  await page.waitForResponse(response=>response.url().includes('/history/'));
  await page.waitForTimeout(150);
  assert.equal(await page.getByRole('dialog').count(),0,'late history response does not reopen the closed popup');
  await page.unroute('**/history/**');

  await openingActions.getByRole('button',{name:'Upload Video'}).waitFor();
  await openingCard.screenshot({path:'/tmp/wanderhub-frame-card-actions.png'});
  const openingMenu=openingActions.locator('.frame-copy-menu');
  await openingMenu.locator('summary').click();
  assert.deepEqual((await openingMenu.getByRole('menuitem').allTextContents()).map(text=>text.trim()),[
    'Copy Image Prompt','Copy Video Prompt · Opening Interval','Copy Video Prompt · Entire Shot'
  ]);
  await openingMenu.getByRole('menuitem',{name:'Copy Image Prompt'}).click();
  const workspace=page.getByRole('dialog',{name:/^External prompt/});
  await workspace.getByRole('textbox',{name:'Prompt instructions'}).waitFor();
  await workspace.getByLabel('Close',{exact:true}).click();
  await openingActions.getByRole('button',{name:'Upload Image'}).click();
  const image=page.getByRole('dialog',{name:/^Upload Image/});await image.waitFor();
  assert.match(await image.locator('input[type=file]').getAttribute('accept'),/image\/jpeg/);
  await image.locator('input[type=file]').setInputFiles({name:'external-frame.png',mimeType:'image/png',buffer:png(320,180)});
  await image.getByRole('button',{name:'Upload',exact:true}).click();
  await image.waitFor({state:'detached'});
  await openingActions.getByRole('button',{name:'Upload Image'}).waitFor();
  const uploadedRow=(await f.get(setup.scope)).body.assets.find(row=>row.fingerprint===opening);
  const candidate=uploadedRow.candidates.at(-1);
  assert.ok(candidate,'external artwork upload creates a candidate before any local image generation');
  await openingCard.getByRole('button',{name:'Review draft (1)',exact:true}).click();
  const drafts=page.getByRole('dialog',{name:/Review drafts/});await drafts.waitFor();
  await drafts.getByRole('button',{name:'Prepare for approval',exact:true}).waitFor();
  await drafts.getByLabel('Close',{exact:true}).click();

  const prepare=await f.post(setup.scope+'/prepare',{fingerprint:opening,candidateId:candidate.id});
  assert.equal(prepare.status,202,JSON.stringify(prepare.body));
  await until(async()=>(await job(f,prepare.body.id))?.state==='completed','prepare uploaded opening artwork',30000);
  const prepared=(await f.get(setup.scope)).body.assets.find(row=>row.fingerprint===opening).candidates.find(item=>item.id===candidate.id);
  assert.ok(prepared.prepared,'the uploaded candidate can be prepared without ComfyUI generation');
  const approved=await f.post(setup.scope+'/approve-frames',{fingerprint:opening,candidateId:candidate.id});
  assert.equal(approved.status,200,JSON.stringify(approved.body));
  await page.reload({waitUntil:'domcontentloaded'});
  const reopenedScene=panel.getByRole('button',{name:'Scene Assets',exact:true});
  if(await reopenedScene.count())await reopenedScene.click();else await panel.getByRole('button',{name:'Artwork & Keyframes',exact:true}).click();
  const reopenedShelf=panel.locator('.seq-frames');
  assert.equal(await reopenedShelf.count(),0,'approved artwork stays in the same gallery');
  await page.locator('#gallery-frame-'+opening).getByRole('button',{name:/Generate another opening frame/}).waitFor();
  await openingCard.getByRole('button',{name:'Version history (1)',exact:true}).click();
  const approvedHistory=page.getByRole('dialog',{name:/version history/});await approvedHistory.waitFor();
  assert.equal(await approvedHistory.locator('.version-history .version-item').count(),1,'history uses the reference version-card layout');
  assert.equal(await approvedHistory.getByRole('button',{name:'Currently used in the shot',exact:true}).isDisabled(),true,'current approved version is marked and cannot be restored over itself');
  await approvedHistory.getByLabel('Close',{exact:true}).click();

  await openingActions.getByRole('button',{name:'Upload Video'}).click();
  const video=page.getByRole('dialog',{name:/^Upload Video/});await video.waitFor();
  assert.deepEqual(await video.getByLabel('Coverage').locator('option').allTextContents(),['Entire shot','Opening interval']);
  await video.getByRole('button',{name:'Cancel',exact:true}).click();

  const keyframeCard=page.locator('#gallery-frame-'+keyframe),keyframeActions=keyframeCard.locator('.frame-card-actions');
  await keyframeActions.getByRole('button',{name:/Generate (another )?keyframe/}).waitFor();
  await keyframeActions.getByRole('button',{name:'Upload Image'}).waitFor();
  await keyframeActions.getByRole('button',{name:'Upload Video'}).waitFor();
  const keyframeMenu=keyframeActions.locator('.frame-copy-menu');await keyframeMenu.locator('summary').click();
  assert.deepEqual((await keyframeMenu.getByRole('menuitem').allTextContents()).map(text=>text.trim()),[
    'Copy Image Prompt','Copy Video Prompt · Keyframe Interval'
  ]);
  await keyframeMenu.getByRole('menuitem',{name:'Copy Video Prompt · Keyframe Interval'}).click();
  const interval=page.getByRole('dialog',{name:/^External prompt/});await interval.getByText(/Target duration:/).waitFor();
  await interval.getByLabel('Close',{exact:true}).click();
  assert.equal(mock.state.submissions,0,'rendering, uploading and copying are not gated on prior ComfyUI generation');
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),1280,'desktop page has no horizontal overflow');
  for(const width of [375,390,430]){
    await page.setViewportSize({width,height:844});
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),width,`page fits ${width}px mobile viewport`);
    const card=page.locator('#gallery-frame-'+opening),bounds=await card.boundingBox();
    assert.ok(bounds&&bounds.x>=0&&bounds.x+bounds.width<=width,`opening card fits ${width}px viewport`);
    assert.ok(await card.locator('.frame-card-actions').evaluate(el=>el.scrollWidth<=el.clientWidth),`opening actions do not overflow internally at ${width}px`);
  }
});

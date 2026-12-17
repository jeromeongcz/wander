import assert from 'node:assert/strict';
import test from 'node:test';
import {chromium} from 'playwright-core';
import {execFileSync} from 'node:child_process';
import {app,png} from './helpers/app-fixtures.mjs';
import {sequenceControlFixture} from './helpers/sequence-control-fixture.mjs';

test('frame image and video Browse Files opens the native chooser at mobile and desktop widths',async t=>{
 const f=await app(t),setup=await sequenceControlFixture(f,{prepare:false,fullFrame:true,animated:true,productionMode:'guided',shotLengths:[7,3],duration:10});
 const sheet=(await f.get(setup.scope)).body,opening=sheet.openingFrameApproval.openings[0].fingerprint;
 const browser=await chromium.launch({executablePath:process.env.WANDERER_BROWSER,args:['--no-sandbox','--disable-dev-shm-usage']});t.after(()=>browser.close());
 const page=await browser.newPage({viewport:{width:390,height:844},hasTouch:true});page.setDefaultTimeout(10000);
 await page.goto(f.url()+'/#project='+setup.id,{waitUntil:'domcontentloaded'});
 const keyframe=sheet.assets.find(row=>row.fullFrame&&row.fingerprint!==opening).fingerprint;
 const video=execFileSync('ffmpeg',['-v','error','-f','lavfi','-i','color=c=navy:s=64x48:d=0.3','-an','-c:v','libvpx','-f','webm','pipe:1']);
 for(const frame of [opening,keyframe])for(const width of [390,1280]){
  const card=page.locator('#gallery-frame-'+frame);
  await page.setViewportSize({width,height:900});
  for(const kind of ['Image','Video']){
   await card.getByRole('button',{name:'Upload '+kind,exact:true}).click();
   const dialog=page.getByRole('dialog',{name:new RegExp('^Upload '+kind)});await dialog.waitFor();
   assert.equal(await page.locator('dialog[open]').count(),1,'one active upload modal');
   assert.equal(await dialog.getByRole('button',{name:'Upload & Approve',exact:true}).isDisabled(),true,'no approval before a file is chosen');
   if(process.env.UNIFIED_UI_SCREENSHOTS)await page.screenshot({path:process.env.UNIFIED_UI_SCREENSHOTS+'/'+kind.toLowerCase()+'-upload-'+frame.slice(0,12)+'-'+width+'.png'});
   const hit=await dialog.locator('.upload-browse').evaluate(label=>{const r=label.getBoundingClientRect();return document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)?.tagName;});
   assert.equal(hit,'INPUT','the native file input directly receives the Browse Files tap');
   const [picker]=await Promise.all([page.waitForEvent('filechooser'),width===390?dialog.locator('.upload-browse').tap():dialog.locator('.upload-browse').click()]);
   assert.equal(await picker.element().getAttribute('accept'),kind==='Image'?'image/png,image/jpeg,image/webp':'video/mp4,video/webm');
   await picker.setFiles({name:kind==='Image'?'selected-image.png':'selected-video.webm',mimeType:kind==='Image'?'image/png':'video/webm',buffer:kind==='Image'?png(64,48):video});
   if(kind==='Image')await dialog.getByRole('img',{name:'Selected image'}).waitFor();
   else await dialog.locator('video.upload-preview').waitFor();
   await dialog.getByRole('button',{name:'Cancel',exact:true}).click();
   assert.equal(await page.locator('dialog[open]').count(),0);
  }
 }
});

test('a refused single-image approval retains the exact uploaded candidate without a second upload',async t=>{
 const f=await app(t),setup=await sequenceControlFixture(f,{prepare:false,fullFrame:true,animated:true,productionMode:'guided',shotLengths:[7,3],duration:10});
 const sheet=(await f.get(setup.scope)).body,opening=sheet.openingFrameApproval.openings[0].fingerprint;
 const browser=await chromium.launch({executablePath:process.env.WANDERER_BROWSER,args:['--no-sandbox','--disable-dev-shm-usage']});t.after(()=>browser.close());
 const page=await browser.newPage({viewport:{width:1280,height:900}});page.setDefaultTimeout(20000);
 let uploadedId,uploadCount=0;const approvals=[];
 await page.route('**/sequences/import/**',async route=>{
  const response=await route.fetch();const body=await response.json();
  uploadCount++;uploadedId=body.id;await route.fulfill({response});
 });
 await page.route('**/sequences/approve-frames',async route=>{
  approvals.push(route.request().postDataJSON());await route.fulfill({status:409,json:{error:'Fixture: artwork review required'}});
 });
 await page.goto(f.url()+'/#project='+setup.id,{waitUntil:'domcontentloaded'});
 const card=page.locator('#gallery-frame-'+opening);
 await card.getByRole('button',{name:'Upload Image',exact:true}).click();
 const dialog=page.getByRole('dialog',{name:/^Upload Image/});
 await dialog.locator('input[type=file]').setInputFiles({name:'opening.png',mimeType:'image/png',buffer:png(576,1024,{salt:61})});
 await dialog.getByRole('button',{name:'Upload & Approve',exact:true}).click();
 await dialog.getByText(/Uploaded as a candidate, not approved:.*Fixture: artwork review required/).waitFor({timeout:60000});
 assert.ok(uploadedId,'the upload returned its candidate ID');
 assert.deepEqual(approvals,[{fingerprint:opening,candidateId:uploadedId}]);
 assert.equal(await dialog.getByRole('button',{name:'Upload & Approve',exact:true}).isDisabled(),true);
 assert.equal(await dialog.getByRole('button',{name:'Upload',exact:true}).isDisabled(),true);
 await dialog.getByRole('button',{name:'Done',exact:true}).click();
 assert.equal(uploadCount,1,'approval refusal cannot cause another upload');
 const saved=(await f.get(setup.scope)).body.assets.find(row=>row.fingerprint===opening);
 assert.ok(saved.candidates.some(candidate=>candidate.id===uploadedId));
 assert.equal(saved.lifecycle.approved,false,'the server approval gate was not bypassed');
});

test('a refused approval can be retried from the dialog on the saved candidate, without uploading again',async t=>{
 const f=await app(t),setup=await sequenceControlFixture(f,{prepare:false,fullFrame:true,animated:true,productionMode:'guided',shotLengths:[7,3],duration:10});
 const sheet=(await f.get(setup.scope)).body,opening=sheet.openingFrameApproval.openings[0].fingerprint;
 const browser=await chromium.launch({executablePath:process.env.WANDERER_BROWSER,args:['--no-sandbox','--disable-dev-shm-usage']});t.after(()=>browser.close());
 const page=await browser.newPage({viewport:{width:1280,height:900}});page.setDefaultTimeout(20000);
 let uploadedId,uploadCount=0;const approvals=[];
 await page.route('**/sequences/import/**',async route=>{
  const response=await route.fetch();const body=await response.json();
  uploadCount++;uploadedId=body.id;await route.fulfill({response});
 });
 // The first approval is refused; the second is accepted.
 await page.route('**/sequences/approve-frames',async route=>{
  approvals.push(route.request().postDataJSON());
  if(approvals.length===1)await route.fulfill({status:409,json:{error:'Fixture: artwork review required'}});
  else await route.fulfill({status:200,json:{approved:1}});
 });
 await page.goto(f.url()+'/#project='+setup.id,{waitUntil:'domcontentloaded'});
 await page.locator('#gallery-frame-'+opening).getByRole('button',{name:'Upload Image',exact:true}).click();
 const dialog=page.getByRole('dialog',{name:/^Upload Image/});
 await dialog.locator('input[type=file]').setInputFiles({name:'opening.png',mimeType:'image/png',buffer:png(576,1024,{salt:62})});
 await dialog.getByRole('button',{name:'Upload & Approve',exact:true}).click();
 await dialog.getByText(/Uploaded as a candidate, not approved:.*Fixture: artwork review required/).waitFor({timeout:60000});
 await dialog.getByRole('button',{name:'Approve Saved Candidate',exact:true}).click();
 await dialog.waitFor({state:'detached',timeout:60000});
 assert.equal(uploadCount,1,'the retry does not upload the picture again');
 assert.deepEqual(approvals,[{fingerprint:opening,candidateId:uploadedId},{fingerprint:opening,candidateId:uploadedId}],'both approvals name the same saved candidate');
});

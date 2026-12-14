import assert from 'node:assert/strict';
import test from 'node:test';
import {execFileSync} from 'node:child_process';
import {mkdtemp,readFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {chromium} from 'playwright-core';
import {app,mockComfy} from './helpers/imagegen-fixtures.mjs';
import {sequenceControlFixture} from './helpers/sequence-control-fixture.mjs';

test('saved video coverage switches both ways with trim, retained original selection and no upload',async t=>{
 const mock=await mockComfy();mock.hold();t.after(()=>{mock.release();return mock.close();});const f=await app(t,{mock});
 const setup=await sequenceControlFixture(f,{prepare:true,distinct:true,fullFrame:true,animated:true,shotLengths:[6,2],duration:8});
 const base='/projects/'+setup.id,sheet=(await f.get(setup.scope)).body,opening=sheet.openingFrameApproval.openings[0].fingerprint;
 const key=sheet.assets.find(row=>row.fingerprint!==opening&&row.uses[0].shotId===setup.shot.id).fingerprint;
 const dir=await mkdtemp(join(tmpdir(),'coverage-browser-'));t.after(()=>rm(dir,{recursive:true,force:true}));const file=join(dir,'original.mp4');
 execFileSync('ffmpeg',['-v','error','-y','-f','lavfi','-i','testsrc2=s=320x180:r=24:d=6','-c:v','libx264','-pix_fmt','yuv420p','-an',file]);const bytes=await readFile(file);
 const upload=async(kind,fingerprint,coverage)=>{const r=await fetch(f.url()+'/api'+base+'/media-candidates?target='+encodeURIComponent(kind+':'+fingerprint)+'&coverage='+coverage,{method:'POST',headers:{'Content-Type':'video/mp4','X-Wanderer':'1','X-File-Name':'original-long-descriptive-uploaded-scene-footage-to-reuse-without-uploading-again.mp4'},body:bytes});assert.equal(r.status,201);return r.json();};
 const original=await upload('opening',opening,'shot');await f.post(base+'/media-candidates/'+original.id+'/approve');await f.post(base+'/shots/'+setup.shot.id+'/source-video',{candidateId:original.id});
 const browser=await chromium.launch({executablePath:process.env.WANDERER_BROWSER,args:['--no-sandbox','--disable-dev-shm-usage']});t.after(()=>browser.close());
 const page=await browser.newPage({viewport:{width:390,height:844}});page.setDefaultTimeout(15000);const errors=[],uploads=[];
 page.on('pageerror',e=>errors.push(e.message));page.on('request',r=>{if(r.method()==='POST'&&new URL(r.url()).pathname.endsWith('/media-candidates'))uploads.push(r.url());});
 await page.goto(f.url()+'/#project='+setup.id,{waitUntil:'domcontentloaded'});
 const openingCard=page.locator('#gallery-frame-'+opening),keyCard=page.locator('#gallery-frame-'+key);
 const dialog=page.getByRole('dialog',{name:'Switch Video Coverage',exact:true});
 await openingCard.getByRole('button',{name:'Switch coverage',exact:true}).click();await dialog.waitFor();
 assert.equal(await dialog.locator('input[type=file]').count(),0,'saved-file editor has no media picker');
 assert.equal(await dialog.getByLabel('Coverage',{exact:true}).inputValue(),'opening');
 await page.waitForFunction(()=>document.querySelector('.video-upload-dialog video')?.readyState>=1);
 assert.match(await dialog.locator('video').getAttribute('src'),new RegExp(original.id+'/file$'));
 // The trim range follows the stored clip length, so the browser's own reading of the file cannot push it past the end.
 assert.ok(!(typeof original.duration==='number')||Number(await dialog.getByLabel('Trim end (s)',{exact:true}).getAttribute('max'))===original.duration,'trim end is limited to the stored clip length');
 const save=dialog.getByRole('button',{name:'Approve & switch',exact:true});assert.equal(await save.isDisabled(),true,'mismatching duration cannot switch');
 await dialog.getByRole('button',{name:'Auto Fit Duration',exact:true}).click();await dialog.getByText(/Auto Fit needs .*supported speed/).waitFor();
 await dialog.getByRole('button',{name:'Trim Ending',exact:true}).click();await dialog.getByText(/Clip fits the required duration/).waitFor();
 for(const width of [375,390,430,768,1280]){
  await page.setViewportSize({width,height:844});
  assert.ok(await dialog.evaluate(el=>el.scrollWidth<=el.clientWidth&&el.getBoundingClientRect().left>=0&&el.getBoundingClientRect().right<=innerWidth));
  assert.equal(await dialog.evaluate(el=>getComputedStyle(el).opacity),'1');
 }
 await page.setViewportSize({width:390,height:844});await dialog.screenshot({path:'/tmp/wanderhub-switch-coverage.png'});
 await page.route('**/media-candidates/*/coverage',route=>route.fulfill({status:503,contentType:'application/json',body:JSON.stringify({error:'Conversion temporarily unavailable'})}));
 await save.click();await dialog.getByText('Conversion temporarily unavailable',{exact:true}).waitFor();
 assert.equal((await f.get(base+'/shots/'+setup.shot.id+'/source-video')).body.candidateId,original.id);await page.unroute('**/media-candidates/*/coverage');
 await save.click();await dialog.waitFor({state:'detached'});
 const interval=(await f.get(base+'/shots/'+setup.shot.id+'/source-intervals')).body.intervals[0];assert.ok(interval);assert.equal((await f.get(base+'/shots/'+setup.shot.id+'/source-video')).body.active,false);
 await openingCard.locator('.uploaded-video-preview[data-video-id="'+interval.candidateId+'"]').waitFor();
 await openingCard.getByText('Coverage version · Opening interval',{exact:true}).waitFor();
 await openingCard.getByRole('button',{name:'Switch coverage',exact:true}).click();await dialog.getByLabel('Source version',{exact:true}).waitFor();
 assert.equal(await dialog.getByLabel('Coverage',{exact:true}).inputValue(),'shot');
 assert.ok(await dialog.evaluate(el=>[...el.querySelectorAll('label,select,input,video')].every(child=>child.scrollWidth<=child.clientWidth+1)),'source-version controls stay within the dialog');
 await dialog.getByRole('button',{name:'Auto Fit Duration',exact:true}).click();await dialog.getByText(/Auto Fit needs .*supported speed/).waitFor();
 await dialog.getByLabel('Source version',{exact:true}).selectOption(original.id);await dialog.getByText(/Source 6\.00 s/).waitFor();
 await dialog.getByText(/Clip fits the required duration/).waitFor();await save.click();await dialog.waitFor({state:'detached'});
 const whole=(await f.get(base+'/shots/'+setup.shot.id+'/source-video')).body;assert.equal(whole.active,true);assert.notEqual(whole.candidateId,original.id);assert.deepEqual((await f.get(base+'/shots/'+setup.shot.id+'/source-intervals')).body.intervals,[]);
 // Selecting a saved keyframe clip for Entire shot targets the opening frame and refreshes its card automatically.
 const keySource=await upload('keyframe',key,'keyframe');await page.reload({waitUntil:'domcontentloaded'});
 // The keyframe's picture is approved and the clip is not in use, so the card shows the picture.
 await keyCard.getByRole('button',{name:/^Video versions/}).click();assert.equal(await keyCard.locator('.frame-media-preview>.uploaded-video-preview').count(),0);
 await page.getByRole('dialog',{name:'Uploaded video versions',exact:true}).getByRole('button',{name:'Switch coverage',exact:true}).click();await dialog.waitFor();assert.equal(await dialog.getByLabel('Coverage',{exact:true}).inputValue(),'shot');
 await dialog.getByText(/Clip fits the required duration/).waitFor();await save.click();await dialog.waitFor({state:'detached'});
 const keyWhole=(await f.get(base+'/shots/'+setup.shot.id+'/source-video')).body;assert.notEqual(keyWhole.candidateId,whole.candidateId);
 await openingCard.locator('.uploaded-video-preview[data-video-id="'+keyWhole.candidateId+'"]').waitFor();
 const copy=(await f.get(base+'/media-candidates/'+keyWhole.candidateId)).body;assert.equal(copy.targetKey,opening);assert.equal(copy.provenance.derivedFrom,keySource.id);
 assert.deepEqual(await f.file(base+'/media-candidates/'+original.id+'/file'),bytes);assert.equal(uploads.length,0,'switching never uploads video bytes');assert.equal(mock.state.submissions,0);assert.deepEqual(errors,[]);
});

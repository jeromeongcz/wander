import assert from 'node:assert/strict';
import test from 'node:test';
import {execFileSync} from 'node:child_process';
import {mkdtemp,readFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {chromium} from 'playwright-core';
import {app,mockComfy} from './helpers/imagegen-fixtures.mjs';
import {sequenceControlFixture} from './helpers/sequence-control-fixture.mjs';

// Phase 6–7 in the browser: a timed copy is made from the video panel, a clip in use makes the shot Hybrid, and the production
// screen does not scroll sideways at phone width. ComfyUI is held and never used.
test('the video panel makes a timed copy, names the shot’s source, and fits a phone screen',async t=>{
  const dir=await mkdtemp(join(tmpdir(),'wanderer-phase67-'));t.after(()=>rm(dir,{recursive:true,force:true}));
  const mock=await mockComfy();t.after(()=>{mock.release();return mock.close();});mock.hold();
  const f=await app(t,{mock});
  const setup=await sequenceControlFixture(f,{distinct:true,fullFrame:true,animated:true,productionMode:'guided',shotLengths:[7,3],duration:10,renderingStyle:'Anime'});
  const base='/projects/'+setup.id;
  const report=(await f.get(base+'/sequences')).body;
  const opening=report.openingFrameApproval.openings[0].fingerprint;
  const shotId=report.assets.find(a=>a.fingerprint===opening).uses[0].shotId;
  const path=join(dir,'long.mp4');
  execFileSync('ffmpeg',['-v','error','-y','-f','lavfi','-i','testsrc2=s=160x120:r=24:d=9','-c:v','libx264','-pix_fmt','yuv420p','-an',path]);
  const long=await (await fetch(f.url()+'/api'+base+'/media-candidates?target='+encodeURIComponent('opening:'+opening)+'&coverage=shot',
    {method:'POST',headers:{'Content-Type':'video/mp4','X-Wanderer':'1','X-File-Name':'long.mp4'},body:await readFile(path)})).json();
  const browser=await chromium.launch({executablePath:process.env.WANDERER_BROWSER,args:['--no-sandbox','--disable-dev-shm-usage']});
  t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width:1280,height:900}});
  page.setDefaultTimeout(15000);
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto(f.url()+'/#project='+setup.id,{waitUntil:'domcontentloaded'});
  await page.locator('summary',{hasText:/^Copy ▾$/}).first().waitFor({state:'attached',timeout:30000});
  await page.evaluate(()=>document.querySelectorAll('details:not(.copy-menu)').forEach(d=>{d.open=true;}));
  // The long clip offers a timed copy that fits the shot; making it saves a new candidate and keeps the source.
  const makeCopy=page.getByRole('button',{name:'Make timed copy',exact:true}).first();
  await makeCopy.waitFor();
  await makeCopy.click();
  await page.getByText('Timed copy saved as a candidate.').waitFor();
  const list=await (await fetch(f.url()+'/api'+base+'/media-candidates?target='+encodeURIComponent('opening:'+opening),{headers:{'X-Wanderer':'1'}})).json();
  assert.equal(list.length,2,'the source and its timed copy');
  const copy=list.find(c=>c.id!==long.id);
  assert.equal(copy.coverage.fit,'fits');
  // Approving the copy and using it as the shot's video names the shot's source as the full-shot video.
  await fetch(f.url()+'/api'+base+'/media-candidates/'+copy.id+'/approve',{method:'POST',headers:{'X-Wanderer':'1','Content-Type':'application/json'},body:'{}'});
  const use=await fetch(f.url()+'/api'+base+'/shots/'+shotId+'/source-video',{method:'POST',headers:{'Content-Type':'application/json','X-Wanderer':'1'},body:JSON.stringify({candidateId:copy.id})});
  assert.equal(use.status,200,await use.clone().text());
  await page.reload({waitUntil:'domcontentloaded'});
  await page.locator('summary',{hasText:/^Copy ▾$/}).first().waitFor({state:'attached',timeout:30000});
  await page.evaluate(()=>document.querySelectorAll('details:not(.copy-menu)').forEach(d=>{d.open=true;}));
  const label=page.locator('.source-line strong').first();
  await label.waitFor();
  assert.equal((await label.textContent()).trim(),'Full-Shot Video');
  // At phone width the production screen fits the page without sideways scrolling.
  await page.setViewportSize({width:375,height:812});
  await page.reload({waitUntil:'domcontentloaded'});
  await page.locator('summary',{hasText:/^Copy ▾$/}).first().waitFor({state:'attached',timeout:30000});
  await page.evaluate(()=>document.querySelectorAll('details:not(.copy-menu)').forEach(d=>{d.open=true;}));
  await page.locator('.source-line').first().waitFor();
  const overflow=await page.evaluate(()=>document.documentElement.scrollWidth-window.innerWidth);
  assert.ok(overflow<=2,`the page is ${overflow}px wider than the phone screen`);
  // At tablet width (768px) the page also fits without sideways scrolling.
  await page.setViewportSize({width:768,height:1024});
  await page.reload({waitUntil:'domcontentloaded'});
  await page.locator('summary',{hasText:/^Copy ▾$/}).first().waitFor({state:'attached',timeout:30000});
  await page.evaluate(()=>document.querySelectorAll('details:not(.copy-menu)').forEach(d=>{d.open=true;}));
  await page.locator('.source-line').first().waitFor();
  const tabletOverflow=await page.evaluate(()=>document.documentElement.scrollWidth-window.innerWidth);
  assert.ok(tabletOverflow<=2,`the page is ${tabletOverflow}px wider than the tablet screen`);
  assert.deepEqual(errors,[],'the page reports no errors');
});

test('an interval clip on one keyframe names the shot Hybrid and shows the keyframe’s video thumbnail',async t=>{
  const dir=await mkdtemp(join(tmpdir(),'wanderer-hybrid-'));t.after(()=>rm(dir,{recursive:true,force:true}));
  const mock=await mockComfy();t.after(()=>{mock.release();return mock.close();});mock.hold();
  const f=await app(t,{mock});
  const setup=await sequenceControlFixture(f,{prepare:true,distinct:true,fullFrame:true,animated:true,productionMode:'guided',shotLengths:[7,3],duration:10,renderingStyle:'Anime'});
  const base='/projects/'+setup.id;
  const report=(await f.get(base+'/sequences')).body;
  const opening=report.openingFrameApproval.openings[0].fingerprint;
  const shotId=report.assets.find(a=>a.fingerprint===opening).uses[0].shotId;
  const keyframes=report.assets.filter(a=>a.fingerprint!==opening&&a.uses[0].shotId===shotId).map(a=>a.fingerprint);
  assert.ok(keyframes.length>=1,'the shot has a keyframe after the opening');
  const key=keyframes[0];
  const probeFile=join(dir,'probe.mp4');
  execFileSync('ffmpeg',['-v','error','-y','-f','lavfi','-i','testsrc2=s=160x120:r=24:d=2','-c:v','libx264','-pix_fmt','yuv420p','-an',probeFile]);
  const probe=await (await fetch(f.url()+'/api'+base+'/media-candidates?target='+encodeURIComponent('keyframe:'+key)+'&coverage=keyframe',
    {method:'POST',headers:{'Content-Type':'video/mp4','X-Wanderer':'1','X-File-Name':'k.mp4'},body:await readFile(probeFile)})).json();
  const exactFile=join(dir,'exact.mp4');
  execFileSync('ffmpeg',['-v','error','-y','-f','lavfi','-i',`testsrc2=s=160x120:r=24:d=${Math.round(probe.coverage.requiredSeconds*24)/24}`,'-c:v','libx264','-pix_fmt','yuv420p','-an',exactFile]);
  const made=await (await fetch(f.url()+'/api'+base+'/media-candidates?target='+encodeURIComponent('keyframe:'+key)+'&coverage=keyframe',
    {method:'POST',headers:{'Content-Type':'video/mp4','X-Wanderer':'1','X-File-Name':'k.mp4'},body:await readFile(exactFile)})).json();
  await fetch(f.url()+'/api'+base+'/media-candidates/'+made.id+'/approve',{method:'POST',headers:{'X-Wanderer':'1','Content-Type':'application/json'},body:'{}'});
  const use=await fetch(f.url()+'/api'+base+'/shots/'+shotId+'/source-intervals',{method:'POST',headers:{'Content-Type':'application/json','X-Wanderer':'1'},body:JSON.stringify({candidateId:made.id})});
  assert.equal(use.status,200,await use.clone().text());
  const browser=await chromium.launch({executablePath:process.env.WANDERER_BROWSER,args:['--no-sandbox','--disable-dev-shm-usage']});
  t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width:1280,height:900}});
  page.setDefaultTimeout(15000);
  await page.goto(f.url()+'/#project='+setup.id,{waitUntil:'domcontentloaded'});
  await page.locator('summary',{hasText:/^Copy ▾$/}).first().waitFor({state:'attached',timeout:30000});
  await page.evaluate(()=>document.querySelectorAll('details:not(.copy-menu)').forEach(d=>{d.open=true;}));
  const label=page.locator('.source-line strong').first();
  await label.waitFor();
  assert.equal((await label.textContent()).trim(),'Hybrid');
  await page.locator('.interval-in-use .video-thumb img').first().waitFor();
  await page.locator('.interval-in-use .play-badge').first().waitFor();
});

test('the Upload Video dialog trims and retimes before confirming, so the uploaded result already fits',async t=>{
  const dir=await mkdtemp(join(tmpdir(),'wanderer-dialog-upload-'));t.after(()=>rm(dir,{recursive:true,force:true}));
  const mock=await mockComfy();t.after(()=>{mock.release();return mock.close();});mock.hold();
  const f=await app(t,{mock});
  const setup=await sequenceControlFixture(f,{fullFrame:true,animated:true,productionMode:'guided',shotLengths:[7],duration:7,renderingStyle:'Anime'});
  const base='/projects/'+setup.id;
  const report=(await f.get(base+'/sequences')).body;
  const opening=report.openingFrameApproval.openings[0].fingerprint;
  const path=join(dir,'long.mp4');
  execFileSync('ffmpeg',['-v','error','-y','-f','lavfi','-i','testsrc2=s=160x120:r=24:d=9','-c:v','libx264','-pix_fmt','yuv420p','-an',path]);
  const bytes=await readFile(path);
  const browser=await chromium.launch({executablePath:process.env.WANDERER_BROWSER,args:['--no-sandbox','--disable-dev-shm-usage']});
  t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width:1280,height:900}});
  page.setDefaultTimeout(15000);
  await page.goto(f.url()+'/#project='+setup.id,{waitUntil:'domcontentloaded'});
  await page.locator('summary',{hasText:/^Copy ▾$/}).first().waitFor({state:'attached',timeout:30000});
  await page.evaluate(()=>document.querySelectorAll('details:not(.copy-menu)').forEach(d=>{d.open=true;}));
  await page.getByRole('button',{name:'Upload Video',exact:true}).first().click();
  const dialog=page.getByRole('dialog',{name:/^Upload Video/});
  await dialog.waitFor();
  await dialog.locator('input[type=file]').setInputFiles({name:'long.mp4',mimeType:'video/mp4',buffer:bytes});
  await dialog.locator('small.dialog-meta').filter({hasText:/Required 7\.00 s/}).waitFor({timeout:10000});
  await dialog.locator('small.dialog-meta').filter({hasText:/Source 9\.00 s/}).waitFor({timeout:10000});
  // Gate (6.3): a mismatched clip (the whole 9 s source, longer than the required 7 s) keeps Upload disabled.
  await dialog.locator('small',{hasText:'longer than required'}).waitFor({timeout:10000});
  assert.equal(await dialog.getByRole('button',{name:'Upload',exact:true}).isEnabled(),false,'Upload is disabled until the mismatch is resolved');
  // Half speed over 3.5 s of the 9 s source is 7 s: exactly the shot.
  await dialog.getByLabel('Trim end (s)').fill('3.5');
  await dialog.getByLabel('Playback speed').selectOption('0.5');
  await dialog.locator('small',{hasText:'✓ Clip fits the required duration.'}).waitFor({timeout:10000});
  assert.equal(await dialog.getByRole('button',{name:'Upload',exact:true}).isEnabled(),true,'Upload is enabled once the clip fits');
  await dialog.getByRole('button',{name:'Upload',exact:true}).click();
  await dialog.waitFor({state:'detached',timeout:20000});
  const list=await (await fetch(f.url()+'/api'+base+'/media-candidates?target='+encodeURIComponent('opening:'+opening),{headers:{'X-Wanderer':'1'}})).json();
  const fitting=list.find(c=>c.coverage?.fit==='fits');
  assert.ok(fitting,'the dialog produced a candidate that already fits the shot');
  assert.ok(Math.abs(fitting.coverage.clipSeconds-7)<1/24);
});

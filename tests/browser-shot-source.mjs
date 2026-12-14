import assert from 'node:assert/strict';
import test from 'node:test';
import {execFileSync} from 'node:child_process';
import {mkdtemp,readFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {chromium} from 'playwright-core';
import {app} from './helpers/app-fixtures.mjs';
import {sequenceControlFixture} from './helpers/sequence-control-fixture.mjs';

// Phase 8 UI: an approved entire-shot clip is used for its shot from the opening panel, and stopped again.
// ComfyUI is held and never used.
test('an approved clip can be used for its shot and stopped again from the opening panel',async t=>{
  const dir=await mkdtemp(join(tmpdir(),'wanderer-shot-browser-'));t.after(()=>rm(dir,{recursive:true,force:true}));
  const f=await app(t);
  const setup=await sequenceControlFixture(f,{prepare:false,fullFrame:true,animated:true,productionMode:'guided',shotLengths:[7,3],duration:10,renderingStyle:'Anime'});
  const base='/projects/'+setup.id;
  const report=(await f.get(base+'/sequences')).body;
  const opening=report.openingFrameApproval.openings[0].fingerprint;
  const shotId=report.assets.find(a=>a.fingerprint===opening).uses[0].shotId;
  const path=join(dir,'full.mp4');
  execFileSync('ffmpeg',['-v','error','-y','-f','lavfi','-i','testsrc2=s=160x120:r=24:d=7','-c:v','libx264','-pix_fmt','yuv420p','-an',path]);
  const made=await (await fetch(f.url()+'/api'+base+'/media-candidates?target='+encodeURIComponent('opening:'+opening)+'&coverage=shot',
    {method:'POST',headers:{'Content-Type':'video/mp4','X-Wanderer':'1','X-File-Name':'full.mp4'},body:await readFile(path)})).json();
  await fetch(f.url()+'/api'+base+'/media-candidates/'+made.id+'/approve',{method:'POST',headers:{'X-Wanderer':'1','Content-Type':'application/json'},body:'{}'});
  const browser=await chromium.launch({executablePath:process.env.WANDERER_BROWSER,args:['--no-sandbox','--disable-dev-shm-usage']});
  t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width:1280,height:900}});
  page.setDefaultTimeout(15000);
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto(f.url()+'/#project='+setup.id,{waitUntil:'domcontentloaded'});
  await page.locator('details.frame-advanced').first().waitFor({state:'attached'});
  await page.evaluate(()=>document.querySelectorAll('details:not(.copy-menu)').forEach(d=>{d.open=true;}));
  const use=page.getByRole('button',{name:'Use for this shot',exact:true}).first();
  await use.waitFor();
  await use.click();
  await page.getByText('The shot now shows this clip in preview and export.').waitFor();
  assert.equal((await f.get(base+'/shots/'+shotId+'/source-video')).body.active,true);
  // Phase 7: an active full-shot video is named as the source, its keyframes are covered, and the switch action is offered.
  await page.getByText('Full-Shot Video Active.').first().waitFor();
  assert.ok(await page.getByText('Covered by active video').count()>=1,'keyframes of the shot are covered, not missing');
  const stop=page.getByRole('button',{name:'Switch production source',exact:true}).first();
  await stop.waitFor();
  await stop.click();
  await page.getByText('The shot shows its native picture again.').waitFor();
  assert.equal((await f.get(base+'/shots/'+shotId+'/source-video')).body.active,false);
  assert.deepEqual(errors,[],'the page reports no errors');
});

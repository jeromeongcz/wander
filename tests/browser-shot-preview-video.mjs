import assert from 'node:assert/strict';
import test from 'node:test';
import {execFileSync} from 'node:child_process';
import {mkdtemp,readFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {chromium} from 'playwright-core';
import {app,mockComfy,png} from './helpers/imagegen-fixtures.mjs';
import {sequenceControlFixture} from './helpers/sequence-control-fixture.mjs';

test('Artwork Shot Preview automatically plays active video with a separate responsive timeline',async t=>{
 const dir=await mkdtemp(join(tmpdir(),'wanderhub-shot-preview-'));t.after(()=>rm(dir,{recursive:true,force:true}));
 const mock=await mockComfy();mock.hold();t.after(()=>{mock.release();return mock.close();});
 const f=await app(t,{mock});
 const setup=await sequenceControlFixture(f,{prepare:false,fullFrame:true,animated:true,productionMode:'guided',audio:true,shotLengths:[6,2],duration:8,
  visualStates:Array.from({length:7},(_,i)=>`${i*.75}s - Traveler advances along the trail, planned position ${i+1}`)});
 const base='/projects/'+setup.id,report=(await f.get(setup.scope)).body;
 const opening=report.openingFrameApproval.openings[0].fingerprint;
 const openingImage=await fetch(f.url()+'/api'+setup.scope+'/import/'+opening,{method:'POST',headers:{'Content-Type':'image/png','X-Wanderer':'1','X-File-Name':'unprepared-opening.png'},body:png(320,180)});
 assert.equal(openingImage.status,201);
 const file=join(dir,'shot.mp4');
 execFileSync('ffmpeg',['-v','error','-y','-f','lavfi','-i','testsrc2=s=640x360:r=24:d=6','-c:v','libx264','-pix_fmt','yuv420p','-an',file]);
 const uploaded=await fetch(f.url()+'/api'+base+'/media-candidates?target='+encodeURIComponent('opening:'+opening)+'&coverage=shot',
  {method:'POST',headers:{'Content-Type':'video/mp4','X-Wanderer':'1','X-File-Name':'shot.mp4'},body:await readFile(file)});
 assert.equal(uploaded.status,201);const candidate=await uploaded.json();
 assert.equal((await f.post(base+'/media-candidates/'+candidate.id+'/approve')).status,200);
 const browser=await chromium.launch({executablePath:process.env.WANDERER_BROWSER,args:['--no-sandbox','--disable-dev-shm-usage']});t.after(()=>browser.close());
 const page=await browser.newPage({viewport:{width:390,height:844}});page.setDefaultTimeout(15000);
 const errors=[],streams=[];page.on('pageerror',e=>errors.push(e.message));page.on('request',r=>{if(r.url().endsWith(candidate.id+'/file'))streams.push(r.url());});
 const select=async()=>{
  await page.locator('[data-scene-id="'+setup.sceneId+'"]').click();
  await page.locator('[data-shot-id="'+setup.shot.id+'"]').click();
  await page.getByRole('button',{name:'Artwork & Keyframes',exact:true}).click();
 };
 await page.goto(f.url()+'/#project='+setup.id,{waitUntil:'domcontentloaded'});await select();
 const player=page.getByRole('region',{name:'Shot preview',exact:true});await player.waitFor();
 assert.equal(streams.length,0,'approval alone does not change production selection');
 assert.equal((await f.get(base+'/shots/'+setup.shot.id+'/source-video')).body.active,false);
 const card=page.locator('#gallery-frame-'+opening);
 await card.getByRole('button',{name:'Video versions (1)',exact:true}).click();
 const history=page.getByRole('dialog',{name:'Uploaded video versions',exact:true});
 await history.locator('.video-candidate-actions>summary').click();
 await history.getByRole('button',{name:'Use for this shot',exact:true}).click();
 await history.getByLabel('Close',{exact:true}).click();
 await page.getByText('Uploaded video playback',{exact:true}).waitFor();
 await page.getByText('Entire-shot video active · 7/7 states covered',{exact:true}).waitFor();
 await page.getByText(/Visual preview only · Audio pending:/).waitFor();
 await page.getByRole('group',{name:'Artwork actions',exact:true}).getByRole('button',{name:'Prepare shot audio',exact:true}).waitFor();
 assert.equal(await page.getByRole('button',{name:'Prepare Opening Frame',exact:true}).count(),0);
 assert.equal(await page.getByRole('list',{name:'Visual states'}).getByText('Covered by active video',{exact:true}).count(),7);
 assert.equal(await page.getByRole('button',{name:'Approve Shot',exact:true}).isDisabled(),true,'pending audio still blocks final approval');

 await player.locator('canvas:not([hidden])').waitFor();
 await player.getByRole('button',{name:'Play',exact:true}).click();
 await page.waitForFunction(()=>Number(document.querySelector('.shot-player [aria-label="Preview timeline"]').value)>.5);
 const first=await player.locator('canvas').evaluate(c=>c.toDataURL());
 await page.waitForTimeout(350);
 const second=await player.locator('canvas').evaluate(c=>c.toDataURL());assert.notEqual(first,second,'the video is moving in Shot Preview');
 await player.getByRole('button',{name:'Pause',exact:true}).click();
 assert.ok(streams.length>0);assert.equal(await player.getByText(/Artwork missing/).count(),0);
 assert.equal(await player.getByRole('group',{name:'Keyframe positions'}).getByRole('button').count(),7);
 const change=async value=>player.getByRole('slider',{name:'Preview timeline'}).evaluate((input,value)=>{Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(input,String(value));input.dispatchEvent(new Event('input',{bubbles:true}));},value);
 await change(3);await page.waitForTimeout(250);
 assert.match(await player.getByLabel('Playback time').textContent(),/3\.00 \/ 6\.00s/);
 await player.getByRole('button',{name:'Next keyframe',exact:true}).click();
 assert.ok(Math.abs(Number(await player.getByRole('slider',{name:'Preview timeline'}).inputValue())-3.75)<=1/30,'next keyframe uses its frame-aligned presentation time');
 for(const width of [375,390,430,768,1280]){
  await page.setViewportSize({width,height:900});
  const geometry=await player.evaluate(el=>{
   const bounds=el.getBoundingClientRect(),mode=el.querySelector('.shot-mode-switch').getBoundingClientRect(),timeline=el.querySelector('.shot-timeline').getBoundingClientRect();
   const outside=[...el.querySelectorAll('*')].filter(x=>{const r=x.getBoundingClientRect();return r.width>0&&(r.left<bounds.left-1||r.right>bounds.right+1||x.scrollWidth>x.clientWidth+1);}).map(x=>x.className);
   return {left:bounds.left,right:bounds.right,outside,modeBottom:mode.bottom,timelineTop:timeline.top};
  });
  assert.ok(geometry.left>=0&&geometry.right<=width,JSON.stringify(geometry));assert.deepEqual(geometry.outside,[]);
  assert.ok(geometry.timelineTop>=geometry.modeBottom+4,'timeline markers have their own row below mode tabs');
 }
 await page.locator('.shot-artwork-body').screenshot({path:'/tmp/wanderhub-video-coverage-desktop.png'});
 await page.setViewportSize({width:390,height:844});await player.screenshot({path:'/tmp/wanderhub-shot-preview-after.png'});
 await page.getByRole('group',{name:'Artwork actions',exact:true}).getByRole('button',{name:'Prepare shot audio',exact:true}).click();
 await page.getByLabel('Planned audio timeline',{exact:true}).waitFor();
 await page.getByRole('button',{name:'Artwork & Keyframes',exact:true}).click();
 await page.getByText('Uploaded video playback',{exact:true}).waitFor();
 // A failed reload is visible and retryable, and a late response for this shot cannot populate another shot.
 await page.route('**/sequences/preview',route=>route.fulfill({status:503,contentType:'application/json',body:JSON.stringify({error:'Preview temporarily unavailable'})}));
 await page.reload({waitUntil:'domcontentloaded'});await page.getByText('Preview temporarily unavailable',{exact:true}).waitFor();
 await page.unroute('**/sequences/preview');
 let release;const held=new Promise(resolve=>{release=resolve;});let requested;
 const started=new Promise(resolve=>{requested=resolve;});
 await page.route('**/sequences/preview',async route=>{const response=await route.fetch();requested();await held;await route.fulfill({response});});
 await page.getByRole('button',{name:'Retry shot preview',exact:true}).click();await started;
 await page.locator('[data-shot-id="'+setup.other.id+'"]').click();release();
 await page.waitForTimeout(300);
 assert.equal(await page.getByText('Uploaded video playback',{exact:false}).count(),0,'late prior-shot response cannot replace the selected shot');
 assert.equal(await player.locator('canvas:not([hidden])').count(),0,'missing-artwork shot remains its own preview');
 assert.equal((await f.get(base+'/shots/'+setup.shot.id+'/source-video')).body.candidateId,candidate.id);
 assert.equal(mock.state.submissions,0);assert.deepEqual(errors,[]);
});

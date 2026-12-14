import assert from 'node:assert/strict';
import test from 'node:test';
import {execFileSync} from 'node:child_process';
import {mkdtemp,readFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {chromium} from 'playwright-core';
import {app,mockComfy,png} from './helpers/imagegen-fixtures.mjs';
import {sequenceControlFixture} from './helpers/sequence-control-fixture.mjs';

test('uploaded original/trimmed/retimed videos show lazy thumbnails, playable downloadable versions and live upload refresh',async t=>{
 const dir=await mkdtemp(join(tmpdir(),'wanderhub-video-preview-'));t.after(()=>rm(dir,{recursive:true,force:true}));
 const make=async(name,seconds)=>{const path=join(dir,name);execFileSync('ffmpeg',['-v','error','-y','-f','lavfi','-i',`testsrc2=s=160x120:r=24:d=${seconds}`,'-f','lavfi','-i',`sine=frequency=440:duration=${seconds}`,'-c:v','libx264','-pix_fmt','yuv420p','-c:a','aac','-shortest',path]);return readFile(path);};
 const bytes=await make('original.mp4',8),mock=await mockComfy();t.after(()=>mock.close());
 const f=await app(t,{mock}),setup=await sequenceControlFixture(f,{prepare:false,fullFrame:true,animated:true,productionMode:'guided',shotLengths:[6],duration:6});
 const base='/projects/'+setup.id,sheet=(await f.get(setup.scope)).body,opening=sheet.openingFrameApproval.openings[0].fingerprint,keyframe=sheet.assets.find(row=>row.fullFrame&&row.fingerprint!==opening).fingerprint;
 const upload=async(target,coverage,buffer,name)=>{const response=await fetch(f.url()+'/api'+base+'/media-candidates?target='+encodeURIComponent(target)+'&coverage='+coverage,{method:'POST',headers:{'Content-Type':'video/mp4','X-Wanderer':'1','X-File-Name':name},body:buffer});assert.equal(response.status,201,await response.clone().text());return response.json();};
 const imageResponse=await fetch(f.url()+'/api'+setup.scope+'/import/'+opening,{method:'POST',headers:{'Content-Type':'image/png','X-Wanderer':'1','X-File-Name':'opening.png'},body:png(160,120)});assert.equal(imageResponse.status,201);
 const original=await upload('opening:'+opening,'shot',bytes,'original.mp4');
 const trim=(await f.post(base+'/media-candidates/'+original.id+'/retime',{startSeconds:1,endSeconds:7,speed:1})).body;
 const retimed=(await f.post(base+'/media-candidates/'+original.id+'/retime',{startSeconds:0,endSeconds:8,speed:8/6})).body;
 assert.ok(trim.id&&retimed.id);
 assert.equal((await f.post(base+'/media-candidates/'+retimed.id+'/approve')).status,200);
 const keyCoverage=(await f.get(setup.scope+'/video-prompt/'+keyframe+'?coverage=keyframe&profile=universal-video')).body;
 const keyVideo=await upload('keyframe:'+keyframe,'keyframe',await make('keyframe.mp4',keyCoverage.requiredSeconds),'keyframe.mp4');
 const browser=await chromium.launch({executablePath:process.env.WANDERER_BROWSER,args:['--no-sandbox','--disable-dev-shm-usage']});t.after(()=>browser.close());
 const page=await browser.newPage({viewport:{width:1280,height:900},acceptDownloads:true});page.setDefaultTimeout(15000);
 const streams=[];page.on('request',request=>{if(/\/media-candidates\/[^/]+\/file$/.test(request.url()))streams.push(request.url());});
 await page.goto(f.url()+'/#project='+setup.id,{waitUntil:'domcontentloaded'});
 const card=page.locator('#gallery-frame-'+opening),keyCard=page.locator('#gallery-frame-'+keyframe);
 const mainPreview=card.locator(':scope>.frame-media-preview');
 await mainPreview.locator('.uploaded-video-preview[data-video-id="'+retimed.id+'"]').waitFor();
 assert.equal(await card.getByRole('button',{name:'Prepare for approval',exact:true}).count(),0,'hidden image approval actions must not appear under a video preview');
 assert.equal(await mainPreview.locator('.frame-open').count(),0,'uploaded video replaces the existing image preview');
 assert.equal(await card.locator('.frame-card-actions .uploaded-video-preview').count(),0);
 await card.getByRole('button',{name:'Video versions (3)',exact:true}).click();
 const history=page.getByRole('dialog',{name:'Uploaded video versions',exact:true});
 for(const id of [original.id,trim.id,retimed.id]){
  const thumbnail=history.locator('.uploaded-video-preview[data-video-id="'+id+'"]');await thumbnail.scrollIntoViewIfNeeded();
  await thumbnail.locator('img').evaluate(image=>image.decode());assert.ok(await thumbnail.locator('.video-duration').innerText());
 }
 await history.getByRole('button',{name:'Show image preview',exact:true}).click();
 await mainPreview.locator('.frame-open').waitFor();
 assert.equal(await card.locator('.uploaded-video-preview').count(),0,'showing image does not leave another video container below it');
 await keyCard.locator('.uploaded-video-preview[data-video-id="'+keyVideo.id+'"] img').evaluate(image=>image.decode());
 assert.equal(await keyCard.locator('.v2-missing-picture').count(),0,'uploaded video also replaces a missing placeholder');
 assert.equal(streams.length,0,'thumbnail galleries never fetch video content');
 const selectVersion=async id=>{
  await card.getByRole('button',{name:/^Video versions/}).click();
  const row=history.locator('.opening-video-row').filter({has:page.locator('.uploaded-video-preview[data-video-id="'+id+'"]')});
  await row.getByRole('button',{name:'Show on frame',exact:true}).click();
 };
 const open=async(id)=>{await selectVersion(id);await mainPreview.locator('.uploaded-video-preview[data-video-id="'+id+'"] button').click();const popup=page.getByRole('dialog',{name:/^Video preview/});await popup.waitFor();await page.waitForFunction(()=>document.querySelector('.candidate-video-player')?.readyState>=1);return popup;};
 let popup=await open(original.id);
 assert.match(await popup.locator('video').getAttribute('src'),new RegExp(original.id+'/file$'));
 await popup.getByText('8.00 s',{exact:true}).waitFor();
 await popup.getByRole('button',{name:'Play',exact:true}).click();await popup.getByRole('button',{name:'Pause',exact:true}).waitFor();
 await popup.getByRole('button',{name:'Pause',exact:true}).click();
 const changeRange=async(input,value)=>input.evaluate((element,value)=>{Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(element,String(value));element.dispatchEvent(new Event('input',{bubbles:true}));},value);
 await changeRange(popup.getByRole('slider',{name:'Seek video'}),2);await page.waitForFunction(()=>Math.abs(document.querySelector('.candidate-video-player').currentTime-2)<0.1);
 await changeRange(popup.getByRole('slider',{name:'Video volume'}),0.35);assert.equal(await popup.locator('video').evaluate(video=>video.volume),0.35);
 await popup.getByRole('button',{name:'Mute',exact:true}).click();assert.equal(await popup.locator('video').evaluate(video=>video.muted),true);
 await popup.getByRole('button',{name:'Unmute',exact:true}).click();assert.equal(await popup.locator('video').evaluate(video=>video.muted),false);
 // Headless Chrome may refuse fullscreen itself, so check that the button asks for it on the player.
 await popup.locator('video').evaluate(video=>{video.requestFullscreen=async()=>{video.dataset.fullscreenAsked='yes';};});
 await popup.getByRole('button',{name:'Fullscreen',exact:true}).click();await page.waitForFunction(()=>document.querySelector('.candidate-video-player').dataset.fullscreenAsked==='yes');
 const [download]=await Promise.all([page.waitForEvent('download'),popup.getByRole('link',{name:'Download video'}).click()]);assert.deepEqual(await readFile(await download.path()),bytes,'download selects the exact original video');
 const player=await popup.locator('video').elementHandle();await popup.getByRole('button',{name:'Play',exact:true}).click();await popup.getByRole('button',{name:'Pause',exact:true}).waitFor();
 await popup.getByLabel('Close',{exact:true}).click();assert.equal(await player.evaluate(video=>video.paused),true,'closing pauses playback');assert.equal(await player.evaluate(video=>video.getAttribute('src')),null,'closing detaches the stream');
 popup=await open(trim.id);assert.match(await popup.locator('video').getAttribute('src'),new RegExp(trim.id+'/file$'));await popup.getByText('Trimmed video',{exact:true}).waitFor();await popup.getByLabel('Close',{exact:true}).click();
 popup=await open(retimed.id);await popup.getByText('Retimed video',{exact:true}).waitFor();await popup.getByText('Approved',{exact:true}).waitFor();
 assert.match(await popup.locator('video').getAttribute('src'),new RegExp(retimed.id+'/file$'));
 const [adaptedDownload]=await Promise.all([page.waitForEvent('download'),popup.getByRole('link',{name:'Download video'}).click()]);
 assert.deepEqual(await readFile(await adaptedDownload.path()),await f.file(base+'/media-candidates/'+retimed.id+'/file'),'download selects the adapted video rather than its original');

 for(const width of [375,768,1280]){
  await page.setViewportSize({width,height:844});
  const geometry=await popup.evaluate(dialog=>{const r=dialog.getBoundingClientRect();return {left:r.left,right:r.right,scroll:dialog.scrollWidth,client:dialog.clientWidth,bg:getComputedStyle(dialog).backgroundColor,opacity:getComputedStyle(dialog).opacity};});
  assert.ok(geometry.left>=0&&geometry.right<=width);assert.ok(geometry.scroll<=geometry.client);assert.notEqual(geometry.bg,'rgba(0, 0, 0, 0)');assert.equal(geometry.opacity,'1');
 }
 await popup.getByRole('button',{name:'Play',exact:true}).click();await popup.getByRole('button',{name:'Pause',exact:true}).waitFor();await popup.getByRole('button',{name:'Pause',exact:true}).click();
 await page.setViewportSize({width:375,height:844});await popup.screenshot({path:'/tmp/wanderhub-video-player.png'});await popup.getByLabel('Close',{exact:true}).click();
 await card.getByRole('button',{name:/^Video versions/}).click();
 const row=history.locator('.opening-video-row').filter({has:page.locator('.uploaded-video-preview[data-video-id="'+retimed.id+'"]')});
 await row.locator('.video-candidate-actions>summary').click();await row.getByRole('button',{name:'Use for this shot',exact:true}).click();
 await card.locator('.uploaded-video-preview[data-video-id="'+retimed.id+'"] .pill').getByText('Active in production',{exact:true}).waitFor();
 assert.equal((await f.get(base+'/shots/'+setup.shot.id+'/source-video')).body.candidateId,retimed.id);
 await history.getByLabel('Close',{exact:true}).click();
 const adaptedBytes=await f.file(base+'/media-candidates/'+trim.id+'/file');
 await card.getByRole('button',{name:'Upload Video',exact:true}).click();
 const uploadDialog=page.getByRole('dialog',{name:'Upload Video',exact:true});await uploadDialog.locator('input[type=file]').setInputFiles({name:'fresh-upload.mp4',mimeType:'video/mp4',buffer:adaptedBytes});await uploadDialog.getByText(/Clip fits the required duration/).waitFor();await uploadDialog.getByRole('button',{name:'Upload',exact:true}).click();await uploadDialog.waitFor({state:'detached'});
 await card.getByRole('button',{name:'Video versions (4)',exact:true}).waitFor();await mainPreview.getByRole('button',{name:'Play fresh-upload.mp4',exact:true}).waitFor();
 assert.equal(await card.locator('.opening-videos').count(),0,'version list is not automatically appended below the frame');
 assert.equal(await mainPreview.locator('.uploaded-video-preview').count(),1,'one primary preview after upload');
 await card.screenshot({path:'/tmp/wanderhub-frame-primary-video.png'});
 assert.equal(mock.state.submissions,0);assert.equal((await f.get(base+'/shots/'+setup.shot.id+'/source-video')).body.candidateId,retimed.id,'new upload does not replace the active approved clip');
});

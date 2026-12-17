import {keepCopyPopups} from './helpers/popup-copy.mjs';
import assert from 'node:assert/strict';
import test from 'node:test';
import {execFileSync} from 'node:child_process';
import {mkdtemp,readFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {chromium} from 'playwright-core';
import {app,until,job,png} from './helpers/app-fixtures.mjs';
import {sequenceControlFixture} from './helpers/sequence-control-fixture.mjs';

// Scene Production V3, Phase 3: Scene Keyframes and Scene Editor share one preview and one compact keyframe panel.
const launch=()=>chromium.launch({executablePath:process.env.WANDERER_BROWSER,args:['--no-sandbox','--disable-dev-shm-usage']});

// Two shots; the first has three keyframes. Every frame has a prepared picture and none is approved.
async function seed(f){
  const setup=await sequenceControlFixture(f,{prepare:false,fullFrame:true,animated:true,productionMode:'guided',shotLengths:[7,3],duration:10});
  for(const [index,row] of (await f.get(setup.scope)).body.assets.entries()){
    const uploaded=await fetch(f.url()+'/api'+setup.scope+'/import/'+row.fingerprint,{method:'POST',
      headers:{'Content-Type':'image/png','X-Wanderer':'1','X-File-Name':'fixture.png'},body:png(90,160,{salt:index})});
    assert.equal(uploaded.status,201,await uploaded.clone().text());
  }
  const prep=await f.post(setup.scope+'/prepare',{});
  await until(async()=>(await job(f,prep.body.id))?.state==='completed');
  return setup;
}
async function open(t,{viewport={width:1440,height:900},before}={}){
  const f=await app(t,{creativeAdapters:{}}),setup=await seed(f);
  await before?.(f,setup);
  const browser=await launch();t.after(()=>browser.close());
  const page=await browser.newPage({viewport});await keepCopyPopups(page);page.setDefaultTimeout(15000);
  const errors=[],posts=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto(f.url()+'/#project='+setup.id,{waitUntil:'domcontentloaded'});
  const panel=page.getByRole('region',{name:'Automatic sequence production'});
  const scene=()=>page.locator('[data-scene-id="'+setup.sceneId+'"]').click();
  const shot=()=>page.locator('[data-shot-id="'+setup.shot.id+'"]').click();
  await scene();await shot();
  const workspace=name=>panel.getByLabel('Production workspaces',{exact:true}).getByRole('button',{name,exact:true});
  await workspace('Scene Keyframes').click();
  const rows=panel.locator('.keyframe-row');
  await rows.first().waitFor();
  const layout=name=>panel.getByRole('group',{name:'Display Layout'}).getByRole('button',{name,exact:true});
  const player=panel.locator('.playback-workspace .shot-player');
  const position=player.getByLabel('Preview timeline',{exact:true});
  const action=(kind,frame)=>panel.getByRole('button',{name:kind+' '+frame,exact:true});
  const names=()=>rows.locator('.shot-state-name strong').allTextContents();
  const record=()=>page.on('request',r=>{if(r.method()==='POST')posts.push(r.url());});
  return {f,setup,page,panel,errors,posts,record,workspace,rows,layout,player,position,action,names,scene,shot};
}
const opening='Shot 1 · Opening Frame',second='Shot 1 · State 2';

test('Scene Keyframes and Scene Editor show the same rows with status, preview, prompt, upload and history in one line',async t=>{
  const ui=await open(t);
  const describe=()=>ui.rows.evaluateAll(list=>list.map(row=>[row.querySelector('.shot-state-name strong').textContent,
    ...[...row.querySelectorAll('button[data-action]')].filter(b=>b.offsetParent).map(b=>b.dataset.action)]));
  const keyframes=await describe();
  assert.deepEqual(keyframes.map(row=>row.slice(1)),Array(3).fill(['preview','prompt','upload','history']));
  for(let i=0;i<3;i++){
    const boxes=await ui.rows.nth(i).locator('.vi-pill,button[data-action]:visible').evaluateAll(list=>list.map(el=>el.getBoundingClientRect()).map(r=>({x:r.x,y:r.y+r.height/2,right:r.right})));
    assert.equal(boxes.length,5);
    for(let at=1;at<boxes.length;at++){assert.ok(boxes[at].x>=boxes[at-1].right-1,'status, then the four icons');assert.ok(Math.abs(boxes[at].y-boxes[0].y)<6,'one line');}
    assert.ok((await ui.rows.nth(i).boundingBox()).height<=64,'a compact row');
  }
  await ui.workspace('Scene Editor').click();
  await ui.panel.getByRole('tablist',{name:'Scene Editor sections'}).waitFor();
  await ui.rows.first().waitFor();
  assert.deepEqual(await describe(),keyframes);
  // The tabs sit in the same workspace as the preview, and the preview stays in view while they scroll.
  const tabs=ui.panel.locator('.playback-workspace').getByRole('tablist',{name:'Scene Editor sections'});
  await tabs.waitFor();
  const player=ui.panel.locator('.playback-workspace .shot-player');
  await tabs.scrollIntoViewIfNeeded();
  await ui.page.evaluate(()=>window.scrollBy(0,400));await ui.page.waitForTimeout(200);
  const seen=await player.boundingBox();
  assert.ok(seen.y>=0&&seen.y<300,'the preview is still in view after scrolling the tabs ('+seen.y+')');
  assert.equal(await ui.panel.locator('.camera-presets .camera-demo').count(),9,'each camera preset shows how it moves');
  assert.deepEqual(ui.errors,[]);
});

test('Display Layout resizes the columns, is shared and remembered, and never restarts the player or sends anything',async t=>{
  const ui=await open(t);
  const share=()=>ui.panel.locator('.playback-workspace').evaluate(el=>{const a=el.querySelector('.shot-preview-column').getBoundingClientRect(),b=el.querySelector('.shot-keyframes');
    return b.offsetParent?a.width/(a.width+b.getBoundingClientRect().width):1;});
  assert.deepEqual(await ui.panel.getByRole('group',{name:'Display Layout'}).getByRole('button').allTextContents(),['4:8','6:6','8:4','12:0']);
  assert.equal(await ui.layout('4:8').getAttribute('aria-pressed'),'true');
  assert.ok(Math.abs(await share()-1/3)<.04);
  await ui.position.fill('2.5');
  const canvas=await ui.player.locator('canvas').elementHandle();
  ui.record();
  for(const [name,expected] of [['6:6',.5],['8:4',2/3],['12:0',1],['4:8',1/3],['6:6',.5]]){
    await ui.layout(name).click();
    assert.ok(Math.abs(await share()-expected)<.04,name+' '+await share());
    assert.equal(await canvas.evaluate(el=>el.isConnected),true,name+' keeps the player');
    assert.equal(Number(await ui.position.inputValue()),2.5,name+' keeps the playhead');
  }
  await ui.layout('12:0').click();
  assert.equal(await ui.rows.first().isVisible(),false,'12:0 hides the keyframe panel');
  await ui.workspace('Scene Editor').click();
  assert.equal(await ui.layout('12:0').getAttribute('aria-pressed'),'true','one choice for both workspaces');
  assert.equal(await canvas.evaluate(el=>el.isConnected),true,'the player is shared between the two workspaces');
  assert.equal(Number(await ui.position.inputValue()),2.5);
  assert.deepEqual(ui.posts,[],'changing the layout starts no work');
  await ui.page.reload({waitUntil:'domcontentloaded'});
  await ui.layout('12:0').waitFor();
  assert.equal(await ui.layout('12:0').getAttribute('aria-pressed'),'true','remembered');
  await ui.layout('4:8').click();
  await ui.rows.first().waitFor();
  assert.deepEqual(ui.errors,[]);
});

test('a row seeks the preview; its icons open the preview, prompt, upload and history without seeking',async t=>{
  const ui=await open(t);
  await ui.rows.nth(2).locator('.shot-state-link').click();
  await until(async()=>Number(await ui.position.inputValue())>4,'the row did not seek');
  const at=Number(await ui.position.inputValue());
  const unchanged=async()=>assert.equal(Number(await ui.position.inputValue()),at);

  await ui.action('Preview',opening).click();
  const viewer=ui.page.getByRole('dialog',{name:'Keyframe preview'});
  await viewer.locator('img').waitFor();
  for(const text of [opening,'Full-body tracking','0 s','Ready to review'])await viewer.getByText(text,{exact:false}).first().waitFor();
  await viewer.getByRole('button',{name:'Next frame',exact:true}).click();
  await viewer.getByText(second,{exact:false}).first().waitFor();
  await viewer.getByRole('button',{name:'Previous frame',exact:true}).click();
  await viewer.getByRole('button',{name:'Close',exact:true}).click();
  await unchanged();

  await ui.action('Copy prompt for',second).click();
  const prompts=ui.page.getByRole('dialog',{name:'Copy prompt · '+second});
  await prompts.getByRole('button',{name:'Copy Image Prompt',exact:true}).click();
  const prompt=ui.page.getByRole('dialog').filter({hasText:'Traveler crosses the trail'});
  await prompt.waitFor();
  assert.equal(await prompt.getByText('Traveler reaches the clearing',{exact:false}).count(),0,'no other frame');
  await ui.page.keyboard.press('Escape');
  await unchanged();

  await ui.action('Upload for',second).click();
  const upload=ui.page.getByRole('dialog',{name:'Upload · '+second});
  await upload.getByRole('button',{name:'Upload Video',exact:true}).waitFor();
  await upload.getByRole('button',{name:'Upload Image',exact:true}).click();
  const picker=ui.page.getByRole('dialog',{name:/^Upload Image · /});
  await picker.waitFor();
  await picker.getByRole('button',{name:'Close',exact:true}).click();
  await unchanged();

  await ui.action('Version history for',second).click();
  await ui.page.getByRole('dialog',{name:/version history$/}).locator('.version-item').first().waitFor();
  await ui.page.keyboard.press('Escape');
  await unchanged();

  // The same actions work from Scene Editor.
  await ui.workspace('Scene Editor').click();
  await ui.action('Version history for',opening).click();
  await ui.page.getByRole('dialog',{name:/version history$/}).locator('.version-item').first().waitFor();
  assert.deepEqual(ui.errors,[]);
});

test('approval stays explicit and moves into the preview popup; all scenes and a scene group rows by shot',async t=>{
  const ui=await open(t);
  const approved=async()=>(await ui.f.get(ui.setup.scope)).body.assets.filter(row=>row.lifecycle.approved).length;
  await ui.action('Preview',opening).click();
  const viewer=ui.page.getByRole('dialog',{name:'Keyframe preview'});
  assert.equal(await approved(),0,'previewing approves nothing');
  await viewer.getByRole('button',{name:'Approve',exact:true}).click();
  await until(async()=>await approved()===1,'approval was not saved');
  await viewer.getByText('Approved',{exact:false}).first().waitFor();
  await viewer.getByRole('button',{name:'Close',exact:true}).click();

  await ui.scene();
  await ui.panel.getByRole('list',{name:'Scene keyframes'}).waitFor();
  const groups=ui.panel.locator('.keyframe-group');
  assert.equal(await groups.count(),2);
  assert.match(await groups.first().locator('.keyframe-group-counts').textContent(),/3 frames · 1 approved/);
  // In a scene, shot 2 starts after shot 1's seven seconds.
  await groups.nth(1).locator('.shot-state-link').first().click();
  await until(async()=>Math.abs(Number(await ui.position.inputValue())-7)<.1,'cumulative seek');
  await ui.action('Preview','Shot 2 · Opening Frame').waitFor();
  assert.deepEqual(ui.errors,[]);
});

test('an active video previews as video for the frames it covers',async t=>{
  const dir=await mkdtemp(join(tmpdir(),'wanderhub-keyframes-'));t.after(()=>rm(dir,{recursive:true,force:true}));
  const file=join(dir,'shot.mp4');
  execFileSync('ffmpeg',['-v','error','-y','-f','lavfi','-i','testsrc2=s=180x320:r=24:d=7','-c:v','libx264','-pix_fmt','yuv420p','-an',file]);
  const ui=await open(t,{before:async(f,setup)=>{
    const base='/projects/'+setup.id,fingerprint=(await f.get(setup.scope)).body.openingFrameApproval.openings[0].fingerprint;
    const uploaded=await fetch(f.url()+'/api'+base+'/media-candidates?target='+encodeURIComponent('opening:'+fingerprint)+'&coverage=shot',
      {method:'POST',headers:{'Content-Type':'video/mp4','X-Wanderer':'1','X-File-Name':'shot.mp4'},body:await readFile(file)});
    assert.equal(uploaded.status,201);const candidate=await uploaded.json();
    assert.equal((await f.post(base+'/media-candidates/'+candidate.id+'/approve')).status,200);
    assert.equal((await f.post(base+'/shots/'+setup.shot.id+'/source-video',{candidateId:candidate.id})).status,200);
  }});
  await ui.action('Preview',second).click();
  const player=ui.page.getByRole('dialog',{name:'Video preview · shot.mp4'});
  await player.locator('video').waitFor();
  await player.getByText(second,{exact:false}).first().waitFor();
  assert.deepEqual(ui.errors,[]);
});

test('on a phone the workspace stacks, the list folds away and every action stays reachable',async t=>{
  const ui=await open(t,{viewport:{width:375,height:800}});
  const preview=await ui.panel.locator('.shot-preview-column').boundingBox(),list=await ui.panel.locator('.shot-keyframes').boundingBox();
  assert.ok(list.y>=preview.y+preview.height-1,'stacked');
  for(const layout of ['4:8','8:4','6:6']){
    await ui.layout(layout).click();
    assert.ok((await ui.panel.locator('.shot-preview-column').boundingBox()).width>=preview.width-1,'the preview keeps the full width');
  }
  await ui.action('Preview',opening).waitFor();
  if(await ui.action('More actions for',opening).isVisible()){
    await ui.action('More actions for',opening).click();
    const more=ui.page.getByRole('dialog',{name:'Actions · '+opening});
    for(const name of ['Copy Prompt','Upload','Version history'])await more.getByRole('button',{name,exact:true}).waitFor();
    await ui.page.keyboard.press('Escape');
  }else for(const kind of ['Copy prompt for','Upload for','Version history for'])await ui.action(kind,opening).waitFor();
  await ui.panel.locator('.keyframe-panel>summary').click();
  assert.equal(await ui.rows.first().isVisible(),false,'the list folds away');
  assert.equal(await ui.page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+2),true,'no sideways scrolling');
  assert.deepEqual(ui.errors,[]);
});

for(const height of [700,900])test(`Display Layout sizes a wide video's picture itself, within a ${height}px window`,async t=>{
  const f=await app(t,{creativeAdapters:{}}),setup=await sequenceControlFixture(f,{fullFrame:true,distinct:true});
  const browser=await launch();t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width:1440,height}});await keepCopyPopups(page);page.setDefaultTimeout(15000);
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto(f.url()+'/#project='+setup.id,{waitUntil:'domcontentloaded'});
  const panel=page.getByRole('region',{name:'Automatic sequence production'});
  await page.locator('[data-scene-id="'+setup.sceneId+'"]').click();
  await page.locator('[data-shot-id="'+setup.shot.id+'"]').click();
  await panel.getByRole('button',{name:'Scene Editor',exact:true}).click();
  const player=panel.locator('.playback-workspace .shot-player'),canvas=player.locator('canvas');
  await canvas.waitFor();
  const widths=[];
  for(const name of ['4:8','6:6','8:4','12:0']){
    await panel.getByRole('group',{name:'Display Layout'}).getByRole('button',{name,exact:true}).click();await page.waitForTimeout(150);
    const size=await player.evaluate(el=>{const column=el.closest('.shot-preview-column').getBoundingClientRect(),picture=el.querySelector('canvas').getBoundingClientRect();
      return {column:column.width,player:el.getBoundingClientRect().width,picture:picture.width,tall:picture.height,window:window.innerHeight};});
    widths.push(Math.round(size.picture));
    assert.ok(size.player>size.column-2,`${name}: the player fills its column (${size.player} of ${size.column})`);
    assert.ok(Math.abs(size.picture/size.tall-16/9)<.02,`${name}: the picture keeps its shape`);
    assert.ok(size.tall<=size.window-150,`${name}: the picture and its controls fit the window (${size.tall} of ${size.window})`);
    assert.ok(size.picture>size.column-60||size.tall>=size.window-200,`${name}: as wide as the column or as tall as the window allows (${size.picture}x${size.tall})`);
  }
  assert.ok(widths[0]<widths[1]&&widths[1]<widths[2]&&widths[2]<widths[3],'each layout gives a bigger picture: '+widths.join(' < '));
  assert.deepEqual(errors,[]);
});

test('a tall video stays within the window and keeps its shape in every layout',async t=>{
  const ui=await open(t,{viewport:{width:1440,height:800}});
  const picture=ui.player.locator('.sequence-preview:not([hidden]),.shot-preview-picture').first();
  await picture.waitFor();
  for(const name of ['4:8','12:0']){
    await ui.layout(name).click();await ui.page.waitForTimeout(150);
    const box=await picture.boundingBox();
    assert.ok(Math.abs(box.width/box.height-9/16)<.02,`${name}: the picture keeps its shape (${box.width}x${box.height})`);
    assert.ok(box.height<=650&&box.height>=400,`${name}: as tall as the window allows (${box.height})`);
  }
  assert.deepEqual(ui.errors,[]);
});

test('in Scene Editor the Display Layout sits on the heading row, at the right edge',async t=>{
  const ui=await open(t);
  await ui.workspace('Scene Editor').click();
  const card=ui.panel.getByRole('region',{name:'Scene Editor playback'});
  const group=card.getByRole('group',{name:'Display Layout'});
  await group.waitFor();
  const title=await card.getByRole('heading',{name:'Scene Editor',exact:true}).boundingBox();
  const box=await group.boundingBox(),body=await card.locator('.selection-layout').boundingBox();
  assert.ok(box.y<title.y+title.height&&box.y+box.height>title.y,`on the heading's row (${JSON.stringify({title,box})})`);
  assert.ok(Math.abs(box.x+box.width-(body.x+body.width))<2,'at the right edge of the card');
  await ui.layout('8:4').click();
  assert.equal(await card.locator('.playback-workspace').getAttribute('data-layout'),'8:4');
  assert.equal(await group.count(),1,'one selector only');
  assert.deepEqual(ui.errors,[]);
});

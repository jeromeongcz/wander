import {keepCopyPopups} from './helpers/popup-copy.mjs';
import assert from 'node:assert/strict';
import test from 'node:test';
import {chromium} from 'playwright-core';
import {app,png} from './helpers/app-fixtures.mjs';
import {sequenceControlFixture} from './helpers/sequence-control-fixture.mjs';

// The whole artwork workflow with pictures made elsewhere: plan, references, face reference, frames, approval.
// No image generator exists, and the page must never ask for a generation.
for(const width of [1280,390]){
  test('a planned project reaches approved artwork with uploads only at '+width+'px',async t=>{
    const f=await app(t);
    const setup=await sequenceControlFixture(f,{prepare:false,reference:true,character:true,fullFrame:true,animated:true,productionMode:'guided',shotLengths:[7,3],duration:10});
    const project='/projects/'+setup.id;
    assert.equal((await f.post(project+'/asset-list/sync',{})).status,200);
    const listed=async()=>(await f.state()).imagegen.requirements.filter(row=>row.project_id===setup.id);
    const character=(await listed()).find(row=>row.kind==='character');
    assert.ok(character,'the plan has a character reference');

    const browser=await chromium.launch({executablePath:process.env.WANDERER_BROWSER,args:['--no-sandbox']});
    t.after(()=>browser.close());
    const page=await (await browser.newContext({viewport:{width,height:844}})).newPage();await keepCopyPopups(page);
    const errors=[],generations=[];
    page.on('pageerror',error=>errors.push(error.message));
    page.on('request',request=>{if(/\/imagegen\/(plan|batch|generate)$/.test(new URL(request.url()).pathname))generations.push(request.url());});

    // Every listed reference, uploaded and approved.
    let salt=0;
    const uploadReferences=async()=>{
      await page.goto(f.url()+'/#project='+setup.id);
      await page.reload();
      await page.getByRole('button',{name:'Scene References'}).first().click();
      const waiting=(await listed()).filter(row=>!row.identity_source&&row.referenceStatus!=='approved');
      await page.locator('#ref-upload-all').click();
      const dialog=page.getByRole('dialog',{name:'Upload References'});
      await dialog.locator('input[type=file]').setInputFiles(waiting.map(row=>({name:`pick-${++salt}.png`,mimeType:'image/png',buffer:png(576,1024,{salt})})));
      for(const [index,row] of waiting.entries()){
        const choose=dialog.getByRole('combobox',{name:`Reference for pick-${salt-waiting.length+index+1}.png`});
        await choose.selectOption('ref:'+row.id);
      }
      await dialog.getByRole('button',{name:'Upload & Approve All'}).click();
      await dialog.waitFor({state:'detached',timeout:40000}).catch(async error=>{throw new Error(error.message+'\n'+await dialog.innerText());});
    };
    await uploadReferences();
    assert.deepEqual((await listed()).filter(row=>row.referenceStatus!=='approved').map(row=>row.name),[]);

    // A face reference is made from the approved character picture, so its prompt brings that picture along.
    const added=await f.post('/asset-list/'+character.id+'/face',{});
    assert.equal(added.status,200,JSON.stringify(added.body));
    const prompt=(await f.get('/asset-list/'+added.body.id+'/external-prompt?profile=universal')).body;
    const body=(await listed()).find(row=>row.id===character.id);
    assert.deepEqual(prompt.attachments.map(item=>item.assetId),[body.chosen_asset_id]);
    await uploadReferences();

    // Every frame of each shot, uploaded and approved.
    await page.goto(f.url()+'/#project='+setup.id);
    await page.reload();
    await page.getByRole('button',{name:'Scene Keyframes'}).first().click();
    const sheet=async()=>(await f.get(project+'/sequences')).body;
    const shots=[setup.shot,setup.other];
    const openShot=async shot=>{
      const item=page.locator('[data-shot-id="'+shot.id+'"]');
      if(!await item.isVisible()){
        const expand=page.getByRole('button',{name:'Expand scene list'});
        if(await expand.count())await expand.first().click();
        await page.locator('[data-scene-id="'+setup.sceneId+'"]').click();
      }
      await item.click();
    };
    for(const [pass,shot] of shots.entries()){
      await openShot(shot);
      const before=(await sheet()).assets.filter(asset=>asset.lifecycle.approved).length;
      const button=page.locator('#shot-upload-images');
      await button.waitFor({timeout:20000});
      await button.click();
      const dialog=page.getByRole('dialog',{name:'Upload Images to This Shot'});
      const count=await dialog.getByText(/IMAGE-\d/).count();
      await dialog.locator('input[type=file]').setInputFiles(Array.from({length:Math.max(count,3)},(_,n)=>({name:`IMAGE-${n+1}.png`,mimeType:'image/png',buffer:png(576,1024,{salt:++salt})})));
      await dialog.getByRole('button',{name:'Upload & Approve All'}).click();
      await dialog.waitFor({state:'detached',timeout:40000}).catch(async error=>{throw new Error(error.message+'\n'+await dialog.innerText());});
      assert.ok((await sheet()).assets.filter(asset=>asset.lifecycle.approved).length>before,'shot '+(pass+1)+' approved its pictures');
    }
    // Pictures for separate layers are not part of a shot upload: each is added and approved on its own card.
    await openShot(setup.shot);
    const card=fingerprint=>page.locator('#gallery-frame-'+fingerprint);
    for(const asset of (await sheet()).assets.filter(row=>!row.lifecycle.approved)){
      await card(asset.fingerprint).getByRole('button',{name:'Upload Image'}).click();
      const dialog=page.getByRole('dialog',{name:/^Upload Image/});
      await dialog.locator('input[type=file]').setInputFiles({name:'layer.png',mimeType:'image/png',buffer:png(576,1024,{salt:++salt})});
      await dialog.getByRole('button',{name:'Upload',exact:true}).click();
      await dialog.waitFor({state:'detached',timeout:30000}).catch(async error=>{throw new Error(error.message+'\n'+await dialog.innerText());});
      await card(asset.fingerprint).getByRole('button',{name:/^Review draft/}).click();
      const review=page.getByRole('dialog').last();
      await review.getByRole('button',{name:'Prepare for approval'}).click();
      // Once prepared, the card itself offers the approval.
      const approveButton=card(asset.fingerprint).getByRole('button',{name:/^Approve|^Use this version/}).first();
      await approveButton.waitFor({timeout:30000}).catch(async error=>{throw new Error(error.message+'\n'+await card(asset.fingerprint).innerText());});
      await approveButton.click();
      const confirm=page.getByRole('button',{name:'Approve artwork'});
      if(await confirm.count())await confirm.click();
      for(let tries=0;!(await sheet()).assets.find(row=>row.fingerprint===asset.fingerprint).lifecycle.approved;tries++){
        assert.ok(tries<100,'the layer picture became approved: '+JSON.stringify(await page.getByRole('dialog').allInnerTexts()));
        await page.waitForTimeout(100);
      }
      const close=page.getByRole('dialog').getByRole('button',{name:/^Close/});
      if(await close.count())await close.last().click();
    }
    assert.deepEqual((await sheet()).assets.filter(asset=>!asset.lifecycle.approved&&!asset.covered).map(asset=>asset.label??asset.fingerprint),[]);
    assert.deepEqual(generations,[]);
    assert.equal((await f.state()).jobs.filter(job=>/imagegen/.test(job.kind)).length,0);
    assert.deepEqual(errors,[]);
  });
}

test('a keyframe can be compared with the state before it',async t=>{
  const f=await app(t);
  const setup=await sequenceControlFixture(f,{prepare:false,fullFrame:true,animated:true,shotLengths:[7,3],duration:10});
  const frames=(await f.get(setup.scope)).body.assets.filter(row=>row.fullFrame&&row.uses[0]?.shotId===setup.shot.id);
  const keyframe=frames.find(row=>row.uses[0].frame===1);
  assert.ok(keyframe,'the shot has a second visual state');
  for(const [n,frame] of frames.entries()){
    const uploaded=await fetch(f.url()+'/api'+setup.scope+'/import/'+frame.fingerprint,{method:'POST',headers:{'Content-Type':'image/png','X-Wanderer':'1','X-File-Name':'state.png'},body:png(576,1024,{salt:n+1})});
    assert.equal(uploaded.status,201,await uploaded.clone().text());
  }
  const browser=await chromium.launch({executablePath:process.env.WANDERER_BROWSER,args:['--no-sandbox']});
  t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width:1280,height:844}});await keepCopyPopups(page);
  await page.goto(f.url()+'/#project='+setup.id);
  await page.getByRole('button',{name:'Scene Keyframes'}).first().click();
  await page.locator('#gallery-frame-'+keyframe.fingerprint).getByRole('button',{name:/^Version history/}).click();
  const dialog=page.getByRole('dialog',{name:/version history/});
  await dialog.getByText('Compare physical progression with preceding state').click();
  const compare=dialog.locator('.preceding-compare');
  await compare.getByRole('button',{name:/Preceding visual state/}).waitFor();
  await compare.getByRole('button',{name:/Current visual state/}).waitFor();
});

for(const width of [1280,390])test('a shot’s pictures are prepared and approved all at once at '+width+'px',async t=>{
  const f=await app(t);
  const setup=await sequenceControlFixture(f,{prepare:false,fullFrame:true,animated:true,shotLengths:[7,3],duration:10});
  const frames=async()=>(await f.get(setup.scope)).body.assets.filter(row=>row.uses.some(use=>use.shotId===setup.shot.id));
  const all=await frames();
  for(const [n,frame] of all.entries()){
    const uploaded=await fetch(f.url()+'/api'+setup.scope+'/import/'+frame.fingerprint,{method:'POST',headers:{'Content-Type':'image/png','X-Wanderer':'1','X-File-Name':'state.png'},body:png(576,1024,{salt:n+1})});
    assert.equal(uploaded.status,201,await uploaded.clone().text());
  }
  const browser=await chromium.launch({executablePath:process.env.WANDERER_BROWSER,args:['--no-sandbox']});
  t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width,height:844}});await keepCopyPopups(page);
  await page.goto(f.url()+'/#project='+setup.id);
  await page.getByRole('button',{name:'Scene Keyframes'}).first().click();
  const actions=page.getByRole('group',{name:'Artwork actions'});
  await page.locator('#gallery-frame-'+all[0].fingerprint).getByRole('button',{name:/^Version history/}).waitFor();
  assert.equal(await page.locator('.scene-asset-card').getByRole('button',{name:'Generation Evidence'}).count(),0,'the frame cards no longer carry generation evidence');
  assert.ok(await actions.getByRole('button',{name:'Approve All Artworks (0)'}).isDisabled(),'nothing is prepared yet');
  await actions.getByRole('button',{name:'Prepare All Artwork ('+all.length+')'}).click();
  const approve=actions.getByRole('button',{name:'Approve All Artworks ('+all.length+')'});
  await approve.waitFor({timeout:30000});
  await approve.click();
  const confirm=page.getByRole('dialog',{name:'Approve all artworks?'});
  await confirm.getByRole('button',{name:'Approve '+all.length}).click();
  await actions.getByRole('button',{name:'Approve All Artworks (0)'}).waitFor({timeout:30000});
  assert.deepEqual((await frames()).filter(row=>!row.lifecycle.approved).map(row=>row.fingerprint),[]);
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth)<=width);
});

for(const refused of [false,true])test(refused?'the shot popup stays open when copying is refused':'copying the entire shot prompt closes the popup with a short message',async t=>{
  const f=await app(t);
  const setup=await sequenceControlFixture(f,{prepare:false,fullFrame:true,animated:true,shotLengths:[7,3],duration:10});
  const browser=await chromium.launch({executablePath:process.env.WANDERER_BROWSER,args:['--no-sandbox']});
  t.after(()=>browser.close());
  const context=await browser.newContext({viewport:{width:390,height:844}});
  await context.grantPermissions(['clipboard-read','clipboard-write'],{origin:f.url()});
  const page=await context.newPage();await keepCopyPopups(page);
  if(refused)await page.addInitScript(()=>{navigator.clipboard.write=navigator.clipboard.writeText=()=>Promise.reject(new Error('no'));document.execCommand=()=>false;});
  await page.goto(f.url()+'/#project='+setup.id);
  await page.getByRole('button',{name:'Scene Keyframes'}).first().click();
  await page.locator('#shot-copy-prompt').click();
  const dialog=page.getByRole('dialog',{name:'Copy Entire Shot'});
  await dialog.getByRole('button',{name:'Copy Entire Prompt'}).click();
  if(refused){
    await dialog.getByText(/clipboard is not available/).waitFor();
    assert.equal(await page.locator('.copy-flash').count(),0);
    return;
  }
  await dialog.waitFor({state:'detached',timeout:5000});
  const flash=page.locator('.copy-flash');
  assert.match(await flash.innerText(),/^Copied the interactive prompt for \d+ pictures?\.$/);
  assert.ok((await page.evaluate(()=>navigator.clipboard.readText())).length>500);
  await flash.waitFor({state:'detached',timeout:6000});
});

for(const width of [1280,390])test('the upload progress bar stays in view beside the buttons at '+width+'px',async t=>{
  const f=await app(t);
  const setup=await sequenceControlFixture(f,{prepare:false,fullFrame:true,animated:true,shotLengths:[7,3],duration:10});
  const browser=await chromium.launch({executablePath:process.env.WANDERER_BROWSER,args:['--no-sandbox']});
  t.after(()=>browser.close());
  const height=560,page=await browser.newPage({viewport:{width,height}});await keepCopyPopups(page);
  // Each upload waits to be let through, so the bar can be read part way.
  const held=[];
  await page.route('**/sequences/import/**',route=>{held.push(route);});
  const release=async()=>{for(let n=0;!held.length&&n<200;n++)await page.waitForTimeout(25);await held.shift().continue();};
  await page.goto(f.url()+'/#project='+setup.id);
  await page.getByRole('button',{name:'Scene Keyframes'}).first().click();
  await page.locator('#shot-upload-images').click();
  const dialog=page.getByRole('dialog',{name:'Upload Images to This Shot'});
  await dialog.locator('input[type=file]').setInputFiles([1,2,3].map(n=>({name:`IMAGE-${n}.png`,mimeType:'image/png',buffer:png(576,1024,{salt:n})})));
  await dialog.getByRole('button',{name:'Upload 3 images'}).click();
  const bar=dialog.locator('.dialog-actions').getByRole('progressbar');
  await bar.waitFor({timeout:5000});
  assert.equal(await bar.getAttribute('aria-label'),'Uploading 1 of 3…');
  await release();
  await dialog.locator('.dialog-actions').getByRole('progressbar',{name:'Uploading 2 of 3…'}).waitFor();
  assert.equal(await bar.getAttribute('aria-valuenow'),'33');
  // Every picture says where it has got to, and the three states look different.
  const states=()=>dialog.locator('.batch-list li .batch-state').evaluateAll(all=>all.map(el=>[el.dataset.state,el.textContent]));
  assert.deepEqual(await states(),[['done','Saved as a candidate'],['working','Uploading…'],['waiting','Waiting']]);
  for(const top of [0,100000]){
    await dialog.evaluate((el,y)=>{el.scrollTop=y;},top);
    const box=await bar.boundingBox();
    assert.ok(box.y>=0&&box.y+box.height<=height,'in view at scroll '+top+': '+JSON.stringify(box));
    assert.ok(box.height>=10,'thick enough to see: '+box.height);
  }
  await release();await release();
  await dialog.waitFor({state:'detached',timeout:20000});
});

test('approving after the upload has its own measured progress bar',async t=>{
  const f=await app(t);
  const setup=await sequenceControlFixture(f,{prepare:false,fullFrame:true,animated:true,shotLengths:[7,3],duration:10});
  const browser=await chromium.launch({executablePath:process.env.WANDERER_BROWSER,args:['--no-sandbox']});
  t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width:390,height:844}});await keepCopyPopups(page);
  const held=[];
  await page.route('**/sequences/approve-frames',route=>{held.push(route);});
  const release=async()=>{for(let n=0;!held.length&&n<600;n++)await page.waitForTimeout(25);await held.shift().continue();};
  await page.goto(f.url()+'/#project='+setup.id);
  await page.getByRole('button',{name:'Scene Keyframes'}).first().click();
  await page.locator('#shot-upload-images').click();
  const dialog=page.getByRole('dialog',{name:'Upload Images to This Shot'});
  await dialog.locator('input[type=file]').setInputFiles([1,2,3].map(n=>({name:`IMAGE-${n}.png`,mimeType:'image/png',buffer:png(576,1024,{salt:n})})));
  await dialog.getByRole('button',{name:'Upload & Approve All'}).click();
  const actions=dialog.locator('.dialog-actions');
  await actions.getByRole('progressbar',{name:'Approving 1 of 3…'}).waitFor({timeout:30000});
  // Preparing was the first half of the work.
  assert.equal(await actions.getByRole('progressbar').getAttribute('aria-valuenow'),'50');
  await release();
  await actions.getByRole('progressbar',{name:'Approving 2 of 3…'}).waitFor();
  assert.equal(await actions.getByRole('progressbar').getAttribute('aria-valuenow'),'67');
  await release();await release();
  await dialog.waitFor({state:'detached',timeout:20000});
});

for(const width of [1280,390])test('shot preview has its keyframe dots on the progress bar and a compact keyframe list at '+width+'px',async t=>{
  const f=await app(t);
  const setup=await sequenceControlFixture(f,{prepare:false,fullFrame:true,animated:true,shotLengths:[7,3],duration:10});
  const browser=await chromium.launch({executablePath:process.env.WANDERER_BROWSER,args:['--no-sandbox']});
  t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width,height:900}});await keepCopyPopups(page);
  await page.goto(f.url()+'/#project='+setup.id);
  await page.getByRole('button',{name:'Scene Keyframes'}).first().click();
  await page.locator('#shot-upload-images').click();
  const dialog=page.getByRole('dialog',{name:'Upload Images to This Shot'});
  await dialog.locator('input[type=file]').setInputFiles([1,2,3].map(n=>({name:`IMAGE-${n}.png`,mimeType:'image/png',buffer:png(576,1024,{salt:n})})));
  await dialog.getByRole('button',{name:'Upload 3 images'}).click();
  await dialog.waitFor({state:'detached',timeout:30000});
  const player=page.getByRole('region',{name:'Shot preview',exact:true});
  const list=page.getByRole('list',{name:'Visual states'});
  await list.locator('img').nth(2).waitFor();
  assert.equal(await player.getByRole('group',{name:'Preview mode'}).count(),0,'no Play, Compare and Difference tabs');
  for(const row of await list.getByRole('listitem').all())assert.ok((await row.boundingBox()).height<=60,'compact row: '+(await row.boundingBox()).height);
  // Fonts differ between machines: rows stay compact with a wide one on a narrow phone too.
  if(width<500){
    await page.setViewportSize({width:360,height:900});
    const wide=await page.addStyleTag({content:'.shot-keyframes *{font-family:Verdana,"DejaVu Sans",sans-serif!important}'});
    for(const row of await list.getByRole('listitem').all())assert.ok((await row.boundingBox()).height<=60,'compact with a wide font: '+(await row.boundingBox()).height);
    await wide.evaluate(el=>el.remove());await page.setViewportSize({width,height:900});
  }
  const slider=player.getByRole('slider',{name:'Preview timeline'});
  const track=await slider.boundingBox(),seconds=Number(await slider.getAttribute('max'));
  const dots=player.getByRole('group',{name:'Keyframe positions'}).getByRole('button');
  assert.equal(await dots.count(),3);
  for(const dot of await dots.all()){
    const box=await dot.locator('span').boundingBox();
    const at=Number((await dot.getAttribute('aria-label')).match(/at ([\d.]+) seconds/)[1]);
    const x=box.x+box.width/2,y=box.y+box.height/2,expected=track.x+8+(track.width-16)*at/seconds;
    assert.ok(Math.abs(x-expected)<=1.5,`dot at ${at}s is at ${x}, thumb is at ${expected}`);
    assert.ok(Math.abs(y-(track.y+track.height/2))<=1.5,`dot at ${at}s is on the bar: ${y} against ${track.y+track.height/2}`);
    assert.equal(await dot.locator('span').evaluate(el=>getComputedStyle(el).backgroundColor),'rgb(255, 182, 72)');
  }
  await dots.nth(1).click();
  const second=Number((await dots.nth(1).getAttribute('aria-label')).match(/at ([\d.]+) seconds/)[1]);
  assert.ok(Math.abs(Number(await slider.inputValue())-second)<.05,'a dot still jumps to its keyframe');
});

for(const [ready,width] of [[true,1280],[false,390]])test('a scene plays all its shots, '+(ready?'finished':'unfinished')+', at '+width+'px',async t=>{
  const f=await app(t);
  const setup=await sequenceControlFixture(f,{prepare:ready,distinct:true,fullFrame:true,animated:true,shotLengths:[7,3],duration:10});
  const browser=await chromium.launch({executablePath:process.env.WANDERER_BROWSER,args:['--no-sandbox']});
  t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width,height:900}});await keepCopyPopups(page);
  const errors=[];page.on('pageerror',error=>errors.push(error.message));
  await page.goto(f.url()+'/#project='+setup.id);
  await page.getByRole('button',{name:'Scene Keyframes'}).first().click();
  await page.locator(`[data-scene-id="${setup.sceneId}"]`).first().click();
  const player=page.getByRole('region',{name:'Scene preview',exact:true});
  const slider=player.getByRole('slider',{name:'Preview timeline'});
  await slider.waitFor({timeout:20000});
  assert.equal(Number(await slider.getAttribute('max')),10,'both shots');
  const dots=player.getByRole('group',{name:'Keyframe positions'}).getByRole('button');
  assert.equal(await dots.count(),4);
  const canvas=player.locator('canvas');
  const picture=()=>canvas.evaluate(el=>el.toDataURL());
  await page.waitForTimeout(600);
  const first=await picture();
  await dots.nth(3).click();
  assert.ok(Math.abs(Number(await slider.inputValue())-7)<.05,'the second shot starts after the first');
  await page.waitForTimeout(600);
  if(ready)assert.notEqual(await picture(),first,'the second shot has its own picture');
  // The scene's keyframes are listed beside the player on a wide screen, below it on a narrow one.
  const list=page.getByRole('list',{name:'Scene keyframes'});
  const rows=list.locator('.shot-state-link');
  assert.equal(await rows.count(),4);
  const [playerBox,listBox]=[await player.boundingBox(),await list.boundingBox()];
  if(width>760)assert.ok(listBox.x>=playerBox.x+playerBox.width-1,'right of the player: '+JSON.stringify([playerBox,listBox]));
  else assert.ok(listBox.y>=playerBox.y+playerBox.height-1,'below the player');
  await rows.nth(0).click();
  // A row moves the player through its props, so wait for the slider to follow.
  const reaches=seconds=>page.waitForFunction(at=>Math.abs(Number(document.querySelector('[aria-label="Scene preview"] [aria-label="Preview timeline"]').value)-at)<.05,seconds,{timeout:5000});
  await rows.nth(0).click();
  await reaches(0);
  await rows.nth(3).click();
  await reaches(7);
  await dots.nth(0).click();
  await player.getByLabel('Playback speed').selectOption('2');
  await player.getByRole('button',{name:'Play',exact:true}).click();
  await page.waitForFunction(()=>Number(document.querySelector('[aria-label="Scene preview"] [aria-label="Preview timeline"]').value)>7.5,null,{timeout:20000});
  assert.equal(await player.evaluate(el=>el.scrollWidth-el.clientWidth),0,'no sideways scrolling');
  assert.deepEqual(errors,[]);
});

test('a scene shows its pictures at once and is not rebuilt when opened again',async t=>{
  const f=await app(t);
  const setup=await sequenceControlFixture(f,{prepare:true,distinct:true,fullFrame:true,animated:true,shotLengths:[7,3],duration:10});
  const browser=await chromium.launch({executablePath:process.env.WANDERER_BROWSER,args:['--no-sandbox']});
  t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width:1280,height:900}});await keepCopyPopups(page);
  // Scene-wide requests wait until let through, so what shows meanwhile can be seen.
  const held=[];let asked=0,open=false;
  await page.route('**/sequences/preview',route=>{
    if(!route.request().postDataJSON().sceneId)return route.continue();
    asked++;if(open)return route.continue();held.push(route);
  });
  await page.goto(f.url()+'/#project='+setup.id);
  await page.getByRole('button',{name:'Scene Keyframes'}).first().click();
  const openScene=()=>page.locator(`[data-scene-id="${setup.sceneId}"]`).first().click();
  await openScene();
  const player=page.getByRole('region',{name:'Scene preview',exact:true});
  const adding=page.getByRole('progressbar',{name:'Adding motion'});
  await player.getByRole('slider',{name:'Preview timeline'}).waitFor({timeout:10000});
  await adding.waitFor();
  open=true;for(const route of held)await route.continue();
  await adding.waitFor({state:'detached',timeout:20000});
  const before=asked;
  await page.locator(`[data-shot-id="${setup.shot.id}"]`).first().click();
  await player.waitFor({state:'detached'});
  await openScene();
  await player.getByRole('slider',{name:'Preview timeline'}).waitFor();
  await page.waitForTimeout(500);
  assert.equal(asked,before,'no new request for a scene already built');
  assert.equal(await adding.count(),0);
});

for(const width of [1280,390])test('a scene copies one prompt for all its shots and uploads and approves their artwork at '+width+'px',async t=>{
  const f=await app(t);
  const setup=await sequenceControlFixture(f,{prepare:false,fullFrame:true,animated:true,shotLengths:[7,3],duration:10});
  const browser=await chromium.launch({executablePath:process.env.WANDERER_BROWSER,args:['--no-sandbox']});
  t.after(()=>browser.close());
  const context=await browser.newContext({viewport:{width,height:900},permissions:['clipboard-read','clipboard-write']});
  const page=await context.newPage();await keepCopyPopups(page);
  const errors=[];page.on('pageerror',error=>errors.push(error.message));
  await page.goto(f.url()+'/#project='+setup.id);
  await page.getByRole('button',{name:'Scene Keyframes'}).first().click();
  await page.locator(`[data-scene-id="${setup.sceneId}"]`).first().click();
  const actions=page.getByRole('group',{name:'Artwork actions',exact:true});
  await actions.getByRole('button',{name:'Copy entire scene prompt'}).click();
  const prompt=page.getByRole('dialog',{name:'Copy Entire Scene'});
  await prompt.getByRole('button',{name:'Copy Entire Prompt'}).click();
  await prompt.waitFor({state:'detached'});
  const text=await page.evaluate(()=>navigator.clipboard.readText());
  assert.ok(text.startsWith('Entire Scene — Interactive Sequential Image Generation'),text.slice(0,80));
  const names=[...new Set(text.match(/[a-z0-9]{5}-scene1-shot\d-img-\d\.png/g))];
  assert.equal(names.length,4,names.join());
  await actions.getByRole('button',{name:'Upload Scene Artwork'}).click();
  const dialog=page.getByRole('dialog',{name:'Upload Scene Artwork'});
  await dialog.locator('input[type=file]').setInputFiles(names.reverse().map((name,n)=>({name,mimeType:'image/png',buffer:png(576,1024,{salt:n+1})})));
  assert.equal(await dialog.getByText('Ready · from name').count(),4);
  await dialog.getByRole('button',{name:'Upload & Approve All'}).click();
  await dialog.waitFor({state:'detached',timeout:60000}).catch(async error=>{throw new Error(error.message+'\n'+await dialog.innerText());});
  await page.getByRole('status').filter({hasText:'4 images uploaded and approved.'}).first().waitFor({timeout:20000});
  // Laid out as the shot view: player first, then keyframes with the actions under them.
  const player=page.getByRole('region',{name:'Scene preview',exact:true});
  const list=page.getByRole('list',{name:'Scene keyframes'});
  await list.waitFor();
  const [a,b,c]=[await player.boundingBox(),await list.boundingBox(),await actions.boundingBox()];
  assert.ok(c.y>=b.y+b.height-1,'actions under the keyframes: '+JSON.stringify([b,c]));
  assert.ok(width>760?c.x>=a.x+a.width-1&&b.width>a.width:b.y>=a.y+a.height-1,'same columns as a shot: '+JSON.stringify([a,b,c]));
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth-document.documentElement.clientWidth),0);
  assert.deepEqual(errors,[]);
});

for(const [ready,width] of [[true,1280],[false,390]])test('all scenes plays every shot and adds motion only when asked, at '+width+'px',async t=>{
  const f=await app(t);
  const setup=await sequenceControlFixture(f,{prepare:ready,distinct:true,fullFrame:true,animated:true,shotLengths:[7,3],duration:10});
  const browser=await chromium.launch({executablePath:process.env.WANDERER_BROWSER,args:['--no-sandbox']});
  t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width,height:900}});await keepCopyPopups(page);
  const errors=[];page.on('pageerror',error=>errors.push(error.message));
  let asked=0;page.on('request',request=>{if(request.url().endsWith('/sequences/preview'))asked++;});
  await page.goto(f.url()+'/#project='+setup.id);
  await page.getByRole('button',{name:'Scene Keyframes'}).first().click();
  // It opens on an unfinished shot, so All scenes has to be chosen.
  await page.getByRole('button',{name:/^All scenes/}).first().click();
  asked=0;
  const player=page.getByRole('region',{name:'All Scenes preview',exact:true});
  const slider=player.getByRole('slider',{name:'Preview timeline'});
  await slider.waitFor({timeout:20000});
  assert.equal(Number(await slider.getAttribute('max')),10,'every shot');
  const list=page.getByRole('list',{name:'All scenes keyframes'});
  assert.equal(await list.locator('.shot-state-link').count(),4);
  await page.waitForTimeout(600);
  assert.equal(asked,0,'nothing is built until asked');
  const actions=page.getByRole('group',{name:'Artwork actions',exact:true});
  const [a,b,c]=[await player.boundingBox(),await list.boundingBox(),await actions.boundingBox()];
  assert.ok(c.y>=b.y+b.height-1,'actions under the keyframes: '+JSON.stringify([b,c]));
  assert.ok(width>760?c.x>=a.x+a.width-1:b.y>=a.y+a.height-1,'same columns as a shot: '+JSON.stringify([a,b,c]));
  assert.equal(await page.getByRole('button',{name:/Add missing/i}).count(),0);
  const bar=actions.getByRole('progressbar',{name:'Pictures approved'});
  assert.equal(await bar.getAttribute('aria-valuenow'),ready?'4':'0');
  await page.getByRole('button',{name:'Add motion and sound',exact:true}).click();
  await page.getByRole('button',{name:'Add motion and sound',exact:true}).waitFor({state:'detached',timeout:20000});
  await page.getByRole('status').filter({hasText:ready?'All 2 shots play in order.':'2 are not ready yet'}).waitFor({timeout:20000});
  assert.equal(asked>0,ready,'only shots that can play are built');
  await list.locator('.shot-state-link').nth(3).click();
  await page.waitForFunction(()=>Math.abs(Number(document.querySelector('[aria-label="All Scenes preview"] [aria-label="Preview timeline"]').value)-7)<.05,null,{timeout:5000});
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth-document.documentElement.clientWidth),0);
  assert.deepEqual(errors,[]);
});

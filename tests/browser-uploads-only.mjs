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
    const page=await (await browser.newContext({viewport:{width,height:844}})).newPage();
    const errors=[],generations=[];
    page.on('pageerror',error=>errors.push(error.message));
    page.on('request',request=>{if(/\/imagegen\/(plan|batch|generate)$/.test(new URL(request.url()).pathname))generations.push(request.url());});

    // Every listed reference, uploaded and approved.
    let salt=0;
    const uploadReferences=async()=>{
      await page.goto(f.url()+'/#project='+setup.id);
      await page.reload();
      await page.getByRole('button',{name:'Reference Artwork'}).first().click();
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
    await page.getByRole('button',{name:'Artwork & Keyframes'}).first().click();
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
  const page=await browser.newPage({viewport:{width:1280,height:844}});
  await page.goto(f.url()+'/#project='+setup.id);
  await page.getByRole('button',{name:'Artwork & Keyframes'}).first().click();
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
  const page=await browser.newPage({viewport:{width,height:844}});
  await page.goto(f.url()+'/#project='+setup.id);
  await page.getByRole('button',{name:'Artwork & Keyframes'}).first().click();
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
  const page=await context.newPage();
  if(refused)await page.addInitScript(()=>{navigator.clipboard.writeText=()=>Promise.reject(new Error('no'));document.execCommand=()=>false;});
  await page.goto(f.url()+'/#project='+setup.id);
  await page.getByRole('button',{name:'Artwork & Keyframes'}).first().click();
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

import assert from 'node:assert/strict';
import test from 'node:test';
import {chromium} from 'playwright-core';
import {app,job,mockComfy,png,until} from './helpers/imagegen-fixtures.mjs';
import {sequenceControlFixture} from './helpers/sequence-control-fixture.mjs';

for(const viewport of [{width:1280,height:900},{width:390,height:844}]){
  test('Shot Selection follows opening approval and timestamp order at '+viewport.width+'px',async t=>{
    const mock=await mockComfy();t.after(()=>{mock.release();return mock.close();});
    mock.hold();
    const f=await app(t,{mock});
    const setup=await sequenceControlFixture(f,{prepare:false,fullFrame:true,animated:true,productionMode:'guided',shotLengths:[7,3],duration:10});
    const browser=await chromium.launch({executablePath:process.env.WANDERER_BROWSER,args:['--no-sandbox','--disable-dev-shm-usage']});
    t.after(()=>browser.close());
    const page=await browser.newPage({viewport});
    page.setDefaultTimeout(10000);
    await page.goto(f.url()+'/#project='+setup.id,{waitUntil:'domcontentloaded'});
    const panel=page.getByRole('region',{name:'Automatic sequence production'});
    const card=panel.getByRole('region',{name:'Generate artwork for selection'});
    const action=name=>card.getByRole('button',{name,exact:true});
    const reviewKeyframes=()=>card.getByRole('button',{name:/^Review Keyframes \(\d\)$/});
    const gallery=panel.getByRole('region',{name:'Scene Assets gallery'});
    const frames=gallery.locator('.scene-assets-grid article .frame-n');
    const saved=async()=>(await f.get(setup.scope)).body.assets.filter(row=>row.uses.some(use=>use.shotId===setup.shot.id));
    const rows=await saved();
    const keys=rows.map(row=>row.fingerprint);
    // The shot player replaced the separate opening image: it keeps the project's 9:16 shape beside the keyframes.
    const first=await card.locator('.shot-preview-column').boundingBox();
    const second=await card.locator('.shot-keyframes').boundingBox();
    const picture=await card.locator('.shot-preview-column .shot-preview-picture').first().boundingBox();
    // Nothing in the player is cut off by its own edge.
    const clipped=await card.locator('.shot-viewer').evaluate(viewer=>{const edge=viewer.getBoundingClientRect().right;return [...viewer.querySelectorAll('.shot-preview-picture,button,select,input')].filter(e=>e.getBoundingClientRect().right>edge+1).map(e=>e.className||e.tagName);});
    assert.deepEqual(clipped,[],'the shot player is clipped');
    // On a wide screen the picture keeps the 9:16 project shape; on a phone its height is capped and the image is letterboxed inside.
    if(viewport.width>600)assert.ok(Math.abs(picture.width/picture.height-9/16)<0.02,JSON.stringify(picture));
    else assert.ok(picture.height<=viewport.height*0.6,JSON.stringify(picture));
    if(viewport.width>600)assert.ok(second.x>=first.x+first.width);
    else assert.ok(second.y>=first.y+first.height);
    assert.deepEqual(await frames.allTextContents(),['Frame 1 · 0 s','Frame 2 · 2.4 s','Frame 3 · 5 s']);
    assert.deepEqual(await card.locator('ol li small').allTextContents(),['0s','2.4s','5s']);
    assert.equal(await panel.getByText('Selection & image options',{exact:true}).count(),0);
    assert.equal(await panel.getByRole('button',{name:/^Generate All Keyframes/}).count(),0);
    // The opening card has its own button; the two later keyframes wait for the opening frame.
    assert.equal(await gallery.getByRole('button',{name:'Generate opening frame',exact:true}).isDisabled(),false);
    assert.deepEqual(await gallery.getByRole('button',{name:'Generate keyframe',exact:true}).evaluateAll(buttons=>buttons.map(b=>b.disabled)),[true,true]);
    const use=rows[1].uses[0];
    const blocked=await f.post(setup.scope,{...use,confirm:true});
    assert.equal(blocked.status,409);
    assert.match(blocked.body.error,/approve the opening frame/i);
    const before=await f.post(setup.scope+'/production-assets',{...use,confirm:true});
    assert.equal(before.body.awaitingOpeningApproval,true);
    assert.equal(mock.state.submissions,0);

    await action('Generate Opening Frame').click();
    await page.getByRole('button',{name:'Confirm generation',exact:true}).click();
    await action('Generating…').waitFor();
    mock.release();
    await action('Prepare Opening Frame').waitFor({timeout:30000});
    const openingId=(await saved())[0].candidates[0].id;
    // The opening frame is opened full size from its gallery card.
    await gallery.locator('#gallery-frame-'+keys[0]).getByRole('button',{name:/full size/}).click();
    const viewer=page.getByRole('dialog',{name:'Full size frame'});
    assert.equal(await viewer.locator('img').getAttribute('src'),'/api/assets/'+openingId);
    await viewer.getByRole('button',{name:'Close',exact:true}).click();

    await action('Prepare Opening Frame').click();
    await action('Review Opening Frame').click({timeout:30000});
    await page.getByRole('dialog',{name:'Review Opening Frame'}).getByRole('button',{name:'Accept Opening Frame'}).click();
    await action('Approve Opening Frame').waitFor();
    assert.equal((await f.post(setup.scope,{...use,confirm:true})).status,409,'visual acceptance alone does not unlock generation');
    await action('Approve Opening Frame').click();
    await action('Generate Missing Keyframes (2)').waitFor();
    assert.match(await card.innerText(),/1\/3 images approved\s+1 generated · 2 missing/);
    assert.match(await page.locator('.seq-stats').innerText(),/1 approved of 3\s+keyframes approved \/ covered/);
    assert.deepEqual(await frames.allTextContents(),['Frame 1 · 0 s','Frame 2 · 2.4 s','Frame 3 · 5 s']);
    await action('Generate Missing Keyframes (2)').click();
    const dialog=page.getByRole('dialog');
    await dialog.getByText(/2 images for .*Existing drafts and approved artwork are kept\./).waitFor();
    if(viewport.width>600){
      mock.hold(3);
      await dialog.getByRole('button',{name:'Confirm generation',exact:true}).click();
      await action('Generating keyframes…').waitFor();
      await gallery.locator('#gallery-frame-'+keys[1]+' img').waitFor({timeout:30000});
      assert.match(await card.innerText(),/2 generated · 1 missing/);
      assert.equal(await gallery.locator('#gallery-frame-'+keys[2]+' img').count(),0);
      mock.release();
      await reviewKeyframes().waitFor({timeout:30000});
    }else{
      await dialog.getByRole('button',{name:'Cancel',exact:true}).click();
      // Import in reverse order to exercise saved versions and missing placeholders together.
      for(const index of [2,1]){
        const uploaded=await fetch(f.url()+'/api'+setup.scope+'/import/'+keys[index],{method:'POST',
          headers:{'Content-Type':'image/png','X-Wanderer':'1','X-File-Name':'fixture.png'},body:png(90,160,{salt:index})});
        assert.equal(uploaded.status,201,await uploaded.clone().text());
        await (index===2?action('Generate Missing Keyframes (1)'):reviewKeyframes()).waitFor();
        assert.deepEqual(await frames.allTextContents(),['Frame 1 · 0 s','Frame 2 · 2.4 s','Frame 3 · 5 s']);
      }
    }
    await reviewKeyframes().click();
    const prep=await f.post(setup.scope+'/prepare',{shotId:setup.shot.id});
    assert.equal(prep.status,202,JSON.stringify(prep.body));
    await until(async()=>(await job(f,prep.body.id))?.state==='completed','Prepare both keyframes',30000);
    for(const key of keys.slice(1)){
      await gallery.locator('#gallery-frame-'+key).getByRole('button',{name:'Approve',exact:true}).click();
    }
    // With every state approved, the next step is reviewing the shot's motion before it can be approved.
    await action('Review Shot Motion').waitFor();
    const after=await saved();
    assert.equal(after[0].binding.original_id,openingId);
    assert.ok(after.every(row=>row.candidates.length===1&&row.binding.approved));
    assert.equal(mock.state.submissions,viewport.width>600?3:1);
  });
}

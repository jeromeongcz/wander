import assert from 'node:assert/strict';
import test from 'node:test';
import {chromium} from 'playwright-core';
import {app,until,job,uploadReference,png} from './helpers/app-fixtures.mjs';
import {sequenceControlFixture} from './helpers/sequence-control-fixture.mjs';

test('V2 execution workspace layout, real missing frames and sticky primary action at six widths',async t=>{
  const f=await app(t),setup=await sequenceControlFixture(f,{prepare:false,fullFrame:true});
  const browser=await chromium.launch({executablePath:process.env.WANDERER_BROWSER,args:['--no-sandbox','--disable-dev-shm-usage']});
  t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width:1280,height:900}});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto(f.url()+'/#project='+setup.id,{waitUntil:'domcontentloaded'});
  const panel=page.getByRole('region',{name:'Automatic sequence production'});
  const sticky=page.getByRole('region',{name:'Scene Production actions'}).locator('.v2-primary-action');
  const stage=name=>panel.locator('.seq-views.is-steps').getByRole('button',{name,exact:true});
  // The preview is pinned, so a tab is brought below the pinned preview before it is clicked.
  const editor=async name=>{await stage('Scene Editor').click();const tab=panel.getByRole('tab',{name,exact:true});await tab.evaluate(el=>window.scrollBy(0,el.getBoundingClientRect().top-window.innerHeight*.65));await tab.evaluate(el=>el.click());};
  await page.locator('[data-scene-id="'+setup.sceneId+'"]').click();
  await page.locator('[data-shot-id="'+setup.shot.id+'"]').click();
  for(const width of [375,390,430,768,1280,1440]){
    await page.setViewportSize({width,height:900});
    assert.equal(await page.locator('.scene-navigator').isVisible(),true);
    await stage('Scene References').click();
    await panel.getByRole('group',{name:'Reference tools'}).waitFor();
    assert.equal(await sticky.isVisible(),true);
    await stage('Scene Keyframes').click();
    await panel.locator('.v2-missing-frame').first().waitFor();
    // The shot card points to the keyframe row instead of repeating the upload button.
    await panel.getByText(/upload the opening image from its keyframe row/i).waitFor();
    assert.equal(await sticky.count(),0,'the shot card owns the primary artwork action');
    const player=panel.getByRole('region',{name:'Shot preview',exact:true});
    await player.waitFor();
    assert.equal(await panel.getByRole('button',{name:/Regenerate|^Generate (Opening|Missing)/}).count(),0,'no artwork is generated here');
    const columns=await player.locator('../..').evaluate(el=>getComputedStyle(el).gridTemplateColumns.split(/\s+/).length);
    // The columns follow the workspace's own width, so a narrow panel stacks even in a wider window.
    assert.equal(columns,(await panel.locator('.playback-workspace').boundingBox()).width<=620?1:2);
    await editor('Motion & Animation');
    await panel.getByRole('button',{name:'Generate motion preview',exact:true}).waitFor();
    assert.equal(await panel.getByLabel('Sequence',{exact:true}).count(),0);
    assert.equal(await panel.getByLabel('Image model',{exact:true}).count(),0);
    await panel.getByText('Advanced motion settings',{exact:true}).waitFor();
    assert.equal(await panel.getByLabel('Planned audio timeline',{exact:true}).isVisible(),false);
    await editor('Audio & Effects');
    await panel.getByText('Cue timing',{exact:true}).evaluate(el=>el.click());
    await panel.getByLabel('Planned audio timeline',{exact:true}).waitFor();
    assert.equal(await panel.getByLabel('Sequence',{exact:true}).count(),0);
    assert.equal(await panel.getByLabel('Image model',{exact:true}).count(),0);
    assert.equal(await panel.getByText('Advanced motion settings',{exact:true}).isVisible(),false);
    await stage('Scene Preview').click();
    await panel.getByLabel('Scene readiness',{exact:true}).waitFor();
    assert.equal(await panel.getByLabel('Sequence',{exact:true}).count(),0);
    assert.equal(await panel.getByLabel('Image model',{exact:true}).count(),0);
    assert.equal(await panel.getByRole('button',{name:'Approve selected shot',exact:true}).isDisabled(),true);
    assert.equal(await page.locator('[data-scene-id="'+setup.sceneId+'"]').getAttribute('aria-pressed'),'true');
    assert.equal(await page.locator('[data-shot-id="'+setup.shot.id+'"]').getAttribute('aria-pressed'),'true');
    const viewportFits=await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+2);
    assert.ok(viewportFits,'page overflows at '+width+'px');
  }
  assert.deepEqual(errors,[]);
});

test('motion clip selection, camera controls, actual playhead and waveform cue editing',async t=>{
  const f=await app(t),setup=await sequenceControlFixture(f,{ambience:true});
  for(const a of (await f.get(setup.scope)).body.audio){
    const prepared=await f.post(setup.scope+'/audio',{sequenceId:a.id});
    assert.equal(prepared.status,202,JSON.stringify(prepared.body));
    await until(async()=>(await job(f,prepared.body.id))?.state!=='running','ambience did not finish',60000);
    assert.equal((await job(f,prepared.body.id)).state,'completed');
  }
  const browser=await chromium.launch({executablePath:process.env.WANDERER_BROWSER,args:['--no-sandbox','--disable-dev-shm-usage']});
  t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width:1280,height:900}});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto(f.url()+'/#project='+setup.id,{waitUntil:'domcontentloaded'});
  const panel=page.getByRole('region',{name:'Automatic sequence production'});
  await page.locator('[data-scene-id="'+setup.sceneId+'"]').click();
  await page.locator('[data-shot-id="'+setup.shot.id+'"]').click();
  await panel.getByRole('button',{name:'Scene Editor',exact:true}).click();await panel.getByRole('tab',{name:'Motion & Animation',exact:true}).click();
  await panel.getByRole('button',{name:'Generate motion preview',exact:true}).click();
  const player=panel.getByRole('region',{name:'Sequence preview'});
  await player.waitFor();
  await panel.getByText('Advanced motion settings',{exact:true}).click();
  const timeline=panel.getByRole('region',{name:'Motion timeline'});
  await timeline.getByRole('button',{name:'track camera',exact:true}).click();
  await timeline.getByLabel(/Timeline playhead/).fill('1.25');
  await page.waitForFunction(()=>Math.abs(Number(document.querySelector('[aria-label="Preview position"]')?.value)-1.25)<.02);
  await panel.getByRole('checkbox',{name:/Override automatic camera movement/}).check();
  await panel.getByLabel('Pan (% width)',{exact:true}).fill('-8');
  await panel.getByRole('combobox',{name:'Camera easing'}).selectOption('linear');
  await panel.getByRole('button',{name:'Save motion adjustment',exact:true}).click();
  await until(async()=>(await f.get(setup.scope)).body.adjustments[setup.camera]?.camera?.pan===-.08);
  await panel.getByRole('button',{name:'Scene Editor',exact:true}).click();await panel.getByRole('tab',{name:'Audio & Effects',exact:true}).click();
  const cue=panel.locator('.v2-cue-card').first();
  await cue.locator('summary').filter({hasText:'Advanced'}).click();
  await cue.locator('summary').filter({hasText:'Waveform, volume'}).click();
  await cue.getByRole('button',{name:'Load recording waveform',exact:true}).click();
  await cue.getByRole('img',{name:/sampled audio waveform/}).waitFor();
  await cue.getByLabel('Fade in (s)',{exact:true}).fill('0.2');
  await cue.getByLabel('Fade out (s)',{exact:true}).fill('0.3');
  await cue.getByRole('button',{name:'Save cue mix',exact:true}).click();
  await until(async()=>(await f.get(setup.scope)).body.audio.some(a=>a.shotId===setup.shot.id&&a.mix.fadeIn===.2&&a.mix.fadeOut===.3));
  assert.deepEqual(errors,[]);
});

test('mobile reference headings stay readable and production dock stays compact',async t=>{
  const f=await app(t),setup=await sequenceControlFixture(f,{prepare:false,reference:true});
  const sheet=await f.get(setup.scope);
  assert.equal(sheet.status,200,JSON.stringify(sheet.body));
  const reference=sheet.body.references.find(r=>r.kind==='background');
  assert.ok(reference,'fixture must contain an environment reference');
  const result=await uploadReference(f,reference.id);
  assert.equal((await f.post('/asset-list/'+reference.id+'/approve',{resultId:result.id})).status,200);
  const browser=await chromium.launch({executablePath:process.env.WANDERER_BROWSER,args:['--no-sandbox','--disable-dev-shm-usage']});
  t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width:430,height:760},isMobile:true,hasTouch:true});
  await page.goto(f.url()+'/#project='+setup.id,{waitUntil:'domcontentloaded'});
  const panel=page.getByRole('region',{name:'Automatic sequence production'});
  await page.locator('[data-scene-id="'+setup.sceneId+'"]').click();
  await panel.getByRole('button',{name:'Scene References',exact:true}).click();
  const card=panel.locator('.reference-review-card').filter({has:page.getByRole('heading',{name:reference.name,exact:true})});
  if(!await card.count())await panel.getByRole('button',{name:'Show all references',exact:true}).click();
  await card.getByText('Approved and reusable',{exact:true}).waitFor();
  const dock=page.getByRole('region',{name:'Scene Production actions'});
  const check=async(width)=>{
    await page.setViewportSize({width,height:760});
    await dock.locator('.v2-primary-action').waitFor();
    const m=await dock.evaluate(el=>{
      const box=el.getBoundingClientRect(),rect=selector=>el.querySelector(selector).getBoundingClientRect();
      const back=rect('.plan-bar-back'),primary=rect('.v2-primary-action'),next=rect('.plan-bar-continue'),status=rect('.plan-bar-status');
      return {height:box.height,width:box.width,left:box.left,right:box.right,back:back.width,next:next.width,
        primary:primary.width,primaryHeight:primary.height,statusHeight:status.height,
        viewport:document.documentElement.clientWidth,pageWidth:document.documentElement.scrollWidth};
    });
    assert.ok(m.height<=120,'dock exceeds 120 CSS px at '+width+': '+JSON.stringify(m));
    assert.equal(m.back,0,'mobile dock must not show redundant Back navigation');
    assert.equal(m.next,0,'mobile dock must not show redundant Next navigation');
    assert.ok(m.primary>=m.width-65&&m.primaryHeight>=44,'primary action must fill the compact dock and remain tappable');
    assert.ok(m.statusHeight<=36,'long progress status must not grow the dock');
    assert.ok(m.left>=-1&&m.right<=m.viewport+1&&m.pageWidth<=m.viewport+2,'no horizontal overflow');
    const ref=await card.evaluate(el=>{
      const role=el.querySelector('header small'),title=el.querySelector('header h4'),grid=el.parentElement;
      const range=document.createRange();range.selectNodeContents(role);
      return {columns:getComputedStyle(grid).gridTemplateColumns.split(/\s+/).length,roleLines:range.getClientRects().length,titleWrap:getComputedStyle(title).whiteSpace,cardWidth:el.getBoundingClientRect().width,gridWidth:grid.getBoundingClientRect().width};
    });
    assert.equal(ref.columns,1,'phone reference cards must be single column');
    assert.ok(ref.roleLines<=2,'reference role wraps into individual letters');
    assert.equal(ref.titleWrap,'normal','long reference names must be allowed to wrap');
    assert.ok(ref.cardWidth>=ref.gridWidth-2,'card does not use available phone width');
  };
  for(const width of [320,375,390,430,480,620])await check(width);
});

test('required reference approval gates every downstream workspace and reference controls stay in Scene References',async t=>{
  const f=await app(t),setup=await sequenceControlFixture(f,{prepare:false,reference:true});
  const initial=(await f.get(setup.scope)).body;
  const required=initial.referenceReadiness.filter(r=>r.stage!=='approved');
  assert.ok(required.length>0,'fixture must have required unapproved references');
  assert.ok(required.every(r=>r.id));
  const browser=await chromium.launch({executablePath:process.env.WANDERER_BROWSER,args:['--no-sandbox','--disable-dev-shm-usage']});
  t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width:390,height:844}});
  await page.goto(f.url()+'/#project='+setup.id,{waitUntil:'domcontentloaded'});
  const panel=page.getByRole('region',{name:'Automatic sequence production'});
  const stage=name=>panel.getByRole('button',{name,exact:true});
  const gate=async()=>{
    await panel.getByRole('group',{name:'Reference tools'}).waitFor();
    assert.equal(await stage('Scene References').getAttribute('aria-pressed'),'true');
    for(const name of ['Scene Keyframes','Scene Editor','Scene Preview'])assert.equal(await stage(name).isDisabled(),true,name+' should be locked');
    assert.equal(await panel.getByRole('button',{name:'Next workspace',exact:true}).isDisabled(),true);
    assert.equal(await panel.getByRole('group',{name:'Artwork actions'}).count(),0);
    assert.equal(await panel.locator('.scene-assets-gallery').count(),0);
  };
  await page.locator('[data-scene-id="'+setup.sceneId+'"]').click();
  await page.locator('[data-shot-id="'+setup.shot.id+'"]').click();
  await gate();
  // Reopening a saved downstream workspace may not bypass the reference gate.
  await page.evaluate(id=>{
    localStorage.setItem('wanderer.view.'+id+'.production.view',JSON.stringify('Visuals'));
    localStorage.setItem('wanderer.view.'+id+'.production.tab',JSON.stringify('Scene Assets'));
  },setup.id);
  await page.reload();
  await gate();
  for(const reference of required)await uploadReference(f,reference.id);
  await page.reload();
  await gate();
  for(const reference of required){
    const candidate=(await f.state()).imagegen.results.find(r=>r.requirement_id===reference.id);
    assert.ok(candidate);
    assert.equal((await f.post('/asset-list/'+reference.id+'/approve',{resultId:candidate.id})).status,200);
  }
  await page.reload();
  await panel.getByRole('group',{name:'Reference tools'}).waitFor();
  await stage('Scene Keyframes').click();
  await panel.getByRole('group',{name:'Artwork actions'}).waitFor();
  assert.equal(await panel.getByRole('group',{name:'Reference tools'}).count(),0);
  assert.equal(await panel.locator('.reference-review-card').count(),0);
  assert.equal(await stage('Scene Keyframes').getAttribute('aria-pressed'),'true');
  await stage('Scene References').click();
  await panel.getByRole('group',{name:'Reference tools'}).waitFor();
  assert.equal(await panel.getByRole('group',{name:'Artwork actions'}).count(),0);
});


test('Across the Road preview uses planned state timestamps and keeps artwork controls beneath review',async t=>{
  const f=await app(t),setup=await sequenceControlFixture(f,{
    prepare:false,fullFrame:true,animated:true,shotLengths:[7,2,2,1],duration:12,
  });
  const sheet=await f.get(setup.scope);
  const rows=sheet.body.assets.filter(row=>row.uses.some(use=>use.shotId===setup.shot.id));
  for(const [index,row] of rows.entries()){
    const uploaded=await fetch(f.url()+'/api'+setup.scope+'/import/'+row.fingerprint,{
      method:'POST',headers:{'Content-Type':'image/png','X-Wanderer':'1','X-File-Name':'fixture.png'},body:png(32,32,{salt:index+1}),
    });
    assert.equal(uploaded.status,201,await uploaded.clone().text());
    if(index===0){
      const prepare=await f.post(setup.scope+'/prepare',{fingerprint:row.fingerprint});
      assert.equal(prepare.status,202);
      await until(async()=>(await job(f,prepare.body.id))?.state==='completed');
      assert.equal((await f.post(setup.scope+'/approve-frames',{fingerprint:row.fingerprint})).status,200);
    }
  }
  const browser=await chromium.launch({executablePath:process.env.WANDERER_BROWSER,args:['--no-sandbox','--disable-dev-shm-usage']});
  t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width:1280,height:900}});
  await page.goto(f.url()+'/#project='+setup.id,{waitUntil:'domcontentloaded'});
  const panel=page.getByRole('region',{name:'Automatic sequence production'});
  await page.locator('[data-scene-id="'+setup.sceneId+'"]').click();
  await page.locator('[data-shot-id="'+setup.shot.id+'"]').click();
  await panel.getByRole('button',{name:'Scene Keyframes',exact:true}).click();
  const actions=panel.getByRole('group',{name:'Artwork actions',exact:true});
  const primary=actions.getByRole('button',{name:'Review Keyframes (2)',exact:true});
  await primary.waitFor();
  const labels=await actions.getByRole('button').allTextContents();
  assert.deepEqual(labels,['Review Keyframes (2)','Prepare All Artwork2 ready to prepare','Approve All ArtworksNothing to approve','Copy Entire Shot Prompt (Image)Paste it into your AI chat','Copy Entire Shot Prompt (Video)Paste it into your AI video tool','Upload Images to This ShotPictures or a ZIP','Upload Video to This ShotAn MP4 or WebM clip']);
  const preview=panel.getByRole('region',{name:'Shot preview',exact:true});
  const columns=()=>panel.locator('.shot-artwork-body').evaluate(el=>getComputedStyle(el).gridTemplateColumns.split(/\s+/).length);
  assert.equal(await columns(),2);
  const sticky=await panel.locator('.shot-preview-column').evaluate(el=>getComputedStyle(el).position);
  assert.equal(sticky,'sticky');
  await page.setViewportSize({width:390,height:844});
  assert.equal(await columns(),1);
  await page.setViewportSize({width:1280,height:900});
  await panel.getByRole('list',{name:'Visual states'}).locator('.shot-state-link').filter({hasText:'State 2'}).click();
  await page.waitForFunction(()=>Math.abs(Number(document.querySelector('[aria-label="Preview timeline"]').value)-2.4)<.02);
  assert.equal(await preview.getByRole('img',{name:'State 2',exact:true}).isVisible(),true);
  await preview.getByRole('button',{name:'Next keyframe',exact:true}).click();
  await preview.getByRole('img',{name:'State 3',exact:true}).waitFor();
  await preview.getByRole('button',{name:'Loop',exact:true}).click();
  await preview.getByLabel('Playback speed').selectOption('1.5');
  await preview.getByRole('button',{name:'Play',exact:true}).click();
  await preview.getByRole('button',{name:'Pause',exact:true}).click();
  assert.equal(await panel.getByRole('button',{name:'Request Motion Correction',exact:true}).count(),0);
  const approveShot=panel.getByRole('button',{name:'Approve Shot',exact:true});
  assert.equal(await approveShot.isDisabled(),true);
  await panel.getByText(/look nearly identical in a local pixel comparison/).waitFor();
  const preparation=await f.post(setup.scope+'/prepare',{shotId:setup.shot.id});
  assert.equal(preparation.status,202);
  await until(async()=>(await job(f,preparation.body.id))?.state==='completed');
  assert.equal((await f.post(setup.scope+'/approve-frames',{shotId:setup.shot.id})).status,200);
  await page.reload({waitUntil:'domcontentloaded'});
  await panel.getByRole('button',{name:'Review Shot Motion',exact:true}).click();
  await panel.getByText('Native keyframe playback',{exact:true}).waitFor();
  const confirm=panel.getByRole('button',{name:'Confirm Motion & Continuity',exact:true});
  assert.equal(await confirm.isDisabled(),true);
  await panel.getByRole('checkbox',{name:/I reviewed the intended movement/}).check();
  await confirm.click();
  await panel.getByText('Confirmed',{exact:true}).waitFor();
  await approveShot.click();
  await until(async()=>(await f.get(setup.scope)).body.approvals.shots.find(row=>row.id===setup.shot.id)?.approved);
});

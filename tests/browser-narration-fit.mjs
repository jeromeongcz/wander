// Fixing a narration line that is too long, from the Audio & Effects tab: Fix all, one line by hand, and a whole scene.
import assert from 'node:assert/strict';
import test from 'node:test';
import {mkdtemp,rm,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {chromium} from 'playwright-core';
import {app,until} from './helpers/app-fixtures.mjs';
import {sequenceControlFixture} from './helpers/sequence-control-fixture.mjs';
import {wavOf} from './helpers/synthetic-recording.mjs';

for(const [width,height] of [[1280,900],[390,844]])
  test(`a too-long line is fitted, adjusted by hand and put back at ${width}px`,async t=>{
    const f=await app(t,{creativeAdapters:{}}),setup=await sequenceControlFixture(f,{fullFrame:true,distinct:true,audio:true});
    const cue=async()=>(await f.get(setup.scope)).body.audio.find(a=>a.kind==='narration'&&a.shotId===setup.shot.id);
    const cueId=(await cue()).id,slot=(await f.get(setup.scope)).body.syncReport.rows.find(r=>r.cueId===cueId).slot;
    const dir=await mkdtemp(join(tmpdir(),'wanderhub-fit-'));t.after(()=>rm(dir,{recursive:true,force:true}));
    const file=join(dir,'line.wav');
    await writeFile(file,wavOf([['quiet',1.2],[220,slot-.6],['quiet',.1]]));
    const browser=await chromium.launch({executablePath:process.env.WANDERER_BROWSER,args:['--no-sandbox','--disable-dev-shm-usage']});t.after(()=>browser.close());
    const page=await browser.newPage({viewport:{width,height}});page.setDefaultTimeout(20000);
    const errors=[];page.on('pageerror',e=>errors.push(e.message));
    const shot=async name=>{if(process.env.WANDERER_FIT_SCREENSHOT)await page.screenshot({path:`${process.env.WANDERER_FIT_SCREENSHOT}-${name}-${width}.png`});};
    await page.goto(f.url()+'/#project='+setup.id,{waitUntil:'domcontentloaded'});
    const panel=page.getByRole('region',{name:'Automatic sequence production'});
    await page.locator('[data-scene-id="'+setup.sceneId+'"]').click();
    await page.locator('[data-shot-id="'+setup.shot.id+'"]').click();
    await panel.getByRole('button',{name:'Scene Editor',exact:true}).click();
    await panel.getByRole('tab',{name:'Audio & Effects',exact:true}).click();
    const audio=panel.getByRole('tabpanel',{name:'Audio & Effects'});
    const card=audio.locator('.audio-cue').first();
    await card.getByLabel(/^Upload recording/).setInputFiles(file);
    await until(async()=>(await cue()).overlong===true,'the upload was not too long',30000);
    const original=(await cue()).assetId;

    const report=audio.locator('details.sync-report');await report.locator('summary').click();
    await report.getByRole('button',{name:'Fix all Too Long lines (1)'}).click();
    await until(async()=>(await cue()).fit?.speed===1,'the line was not fitted',30000);
    assert.equal((await cue()).overlong,false);
    await card.getByText('Trimmed',{exact:false}).first().waitFor();

    await card.getByRole('button',{name:'Trim and speed'}).click();
    const dialog=page.getByRole('dialog',{name:'Trim and speed'});
    await dialog.getByRole('slider',{name:'Speed'}).waitFor();
    await dialog.getByRole('button',{name:'Cut the dead air'}).click();
    await dialog.getByRole('slider',{name:'Speed'}).fill('1.1');
    await dialog.getByText('1.10x').waitFor();
    assert.equal(await dialog.getByText(/cuts into the voice/).count(),0);
    await dialog.getByRole('slider',{name:'Start'}).fill('2');
    await dialog.getByText(/cuts into the voice/).waitFor();
    await dialog.getByRole('button',{name:'Cut the dead air'}).click();
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+2));
    await shot('line');
    await dialog.getByRole('button',{name:'Use this'}).click();
    await until(async()=>(await cue()).fit?.speed===1.1,'the hand adjustment was not saved',30000);
    await dialog.waitFor({state:'hidden'});

    const scene=audio.getByRole('group',{name:'All lines in scene 1'});
    await scene.locator('summary').click();
    await scene.getByRole('slider',{name:'Speed for scene 1'}).fill('1.2');
    await shot('scene');
    await scene.getByRole('button',{name:'Set speed'}).click();
    await until(async()=>(await cue()).fit?.speed===1.2,'the scene speed was not saved',30000);

    await card.getByRole('button',{name:'Trim and speed'}).click();
    await dialog.getByRole('button',{name:'Back to original'}).click();
    await until(async()=>(await cue()).assetId===original,'the original was not restored');
    assert.equal((await cue()).fit,null);
    assert.deepEqual(errors,[]);
  });

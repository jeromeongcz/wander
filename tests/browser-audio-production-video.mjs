import assert from 'node:assert/strict';
import test from 'node:test';
import {chromium} from 'playwright-core';
import {app,until} from './helpers/app-fixtures.mjs';
import {sequenceControlFixture} from './helpers/sequence-control-fixture.mjs';
import {multiSpeakerRecording} from './helpers/synthetic-recording.mjs';

// Phase 7: a recording kept in Audio Production is chosen from the video's own recording card, at two widths (the scene editor itself already scrolls sideways at 320 px).
test('a library recording is added to a video from its recording card',async t=>{
  const f=await app(t,{creativeAdapters:{}}),setup=await sequenceControlFixture(f,{fullFrame:true,distinct:true,audio:true,ambience:true,effects:true});
  const plan=(await f.get(setup.scope)).body.audioPlan.scenes.flatMap(x=>x.shots.flatMap(q=>q.cues));
  const bytes=multiSpeakerRecording(plan,12,cue=>cue.speaker==='Narrator'?220:330);
  const made=await (await fetch(f.url()+'/api/audio-production/library',{method:'POST',headers:{'x-wanderer':'1','content-type':'audio/wav','x-file-name':encodeURIComponent('my narration.wav')},body:bytes})).json();
  await until(async()=>(await f.state()).jobs.every(j=>j.state!=='running'),'analysis did not finish',30000);
  const browser=await chromium.launch({executablePath:process.env.WANDERER_BROWSER,args:['--no-sandbox','--disable-dev-shm-usage']});t.after(()=>browser.close());
  for(const [width,height] of [[1280,900],[390,844]]){
    const page=await (await browser.newContext({viewport:{width,height}})).newPage();page.setDefaultTimeout(15000);
    const errors=[];page.on('pageerror',e=>errors.push(e.message));
    await page.goto(f.url()+'/#project='+setup.id,{waitUntil:'domcontentloaded'});
    const panel=page.getByRole('region',{name:'Automatic sequence production'});
    await page.locator('[data-scene-id="'+setup.sceneId+'"]').click();
    await page.locator('[data-shot-id="'+setup.shot.id+'"]').click();
    await panel.getByRole('button',{name:'Scene Editor',exact:true}).click();
    await panel.getByRole('tab',{name:'Audio & Effects',exact:true}).click();
    const card=panel.locator('.recording-sources');
    await card.locator('summary').click();
    const sources=(await f.get('/projects/'+setup.id+'/audio-sources')).body;
    if(sources.length===0){
      await card.getByLabel('Audio Production recording').selectOption(made.id);
      await card.getByRole('button',{name:'Use this recording'}).click();
      await card.locator('.vi-pill',{hasText:'From Audio Production'}).waitFor();
    }else await card.locator('.vi-pill',{hasText:'From Audio Production'}).waitFor();
    assert.ok(await page.evaluate(w=>document.documentElement.scrollWidth<=w,width),'the card overflows at '+width+'px: '+await page.evaluate(w=>[...document.querySelectorAll('.recording-sources *')].filter(e=>e.getBoundingClientRect().right>w+1).slice(0,4).map(e=>e.tagName+'.'+e.className+' L'+Math.round(e.getBoundingClientRect().left)+' R'+Math.round(e.getBoundingClientRect().right)+' sw'+document.documentElement.scrollWidth).join(' | '),width));
    assert.deepEqual(errors,[]);await page.close();
  }
  assert.equal((await f.get('/projects/'+setup.id+'/audio-sources')).body.length,1);
});

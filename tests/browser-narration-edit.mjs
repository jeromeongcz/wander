// Changing what a narration line says, from the line itself: write, regenerate, listen, use or reject. A fake voice speaks.
import assert from 'node:assert/strict';
import test from 'node:test';
import {DatabaseSync} from 'node:sqlite';
import {join} from 'node:path';
import {chromium} from 'playwright-core';
import {app,until} from './helpers/app-fixtures.mjs';
import {sequenceControlFixture} from './helpers/sequence-control-fixture.mjs';
import {synthAmbience} from '../app/server/audio/engine.mjs';

for(const [width,height] of [[1280,900],[390,844]])
  test(`a narration line is rewritten, regenerated, used and put back at ${width}px`,async t=>{
    const spoken=[];
    const cloneSpeech=async({text})=>{spoken.push(text);return {bytes:synthAmbience(1),duration:1,phones:[],visemes:[],engine:'ZONOS3-Mini'};};
    const f=await app(t,{creativeAdapters:{},cloneSpeech}),setup=await sequenceControlFixture(f,{fullFrame:true,distinct:true,audio:true});
    await f.stop();
    const db=new DatabaseSync(join(f.dir,'wanderer.sqlite'));
    db.prepare("INSERT INTO voice_profiles(id,name,language,state,created,updated) VALUES ('test-profile','Jerome','en','approved',1,1)").run();
    db.prepare("INSERT INTO voice_profile_versions(id,profile_id,version,state,engine,created,approved_at,revoked_at) VALUES ('test-version','test-profile',1,'approved','zonos3-mini',1,1,NULL)").run();
    db.prepare("INSERT INTO sequence_voices VALUES (?,'@narrator','clone:test-version') ON CONFLICT(project_id,identity) DO UPDATE SET voice=excluded.voice").run(setup.id);
    db.close();
    await f.restart();
    const sheet=async()=>(await f.get(setup.scope)).body;
    const cue=async()=>(await sheet()).audio.find(a=>a.kind==='narration'&&a.shotId===setup.shot.id);
    const id=(await cue()).id;
    const words=async()=>(await sheet()).shots.flatMap(q=>q.sequences).find(q=>q.id===id).description;
    const script=await words();
    const browser=await chromium.launch({executablePath:process.env.WANDERER_BROWSER,args:['--no-sandbox','--disable-dev-shm-usage']});t.after(()=>browser.close());
    const page=await browser.newPage({viewport:{width,height}});page.setDefaultTimeout(20000);
    const errors=[];page.on('pageerror',e=>errors.push(e.message));
    const fits=async()=>assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+2));
    const shot=async name=>{if(process.env.WANDERER_FIT_SCREENSHOT)await page.screenshot({path:`${process.env.WANDERER_FIT_SCREENSHOT}-${name}-${width}.png`});};
    await page.goto(f.url()+'/#project='+setup.id,{waitUntil:'domcontentloaded'});
    const panel=page.getByRole('region',{name:'Automatic sequence production'});
    await page.locator('[data-scene-id="'+setup.sceneId+'"]').click();
    await page.locator('[data-shot-id="'+setup.shot.id+'"]').click();
    await panel.getByRole('button',{name:'Scene Editor',exact:true}).click();
    await panel.getByRole('tab',{name:'Audio & Effects',exact:true}).click();
    const card=panel.getByRole('tabpanel',{name:'Audio & Effects'}).locator('.audio-cue').first();

    await card.getByRole('button',{name:'Edit narration'}).click();
    const dialog=page.getByRole('dialog',{name:'Edit narration'});
    const box=dialog.getByRole('textbox',{name:'What this line says'});
    assert.equal(await box.inputValue(),script,'the current words are there to edit');
    await box.fill('');
    assert.ok(await dialog.getByRole('button',{name:'Regenerate'}).isDisabled());
    await box.fill('The traveler finds a hidden village.');
    await fits();
    await shot('edit');
    await dialog.getByRole('button',{name:'Regenerate'}).click();
    await dialog.waitFor({state:'hidden'});

    let draft=card.getByRole('group',{name:'New words for this line'});
    await draft.getByText('The traveler finds a hidden village.').waitFor();
    assert.deepEqual(spoken,['The traveler finds a hidden village.']);
    assert.equal(await words(),script,'nothing changes before it is used');
    await draft.evaluate(e=>e.scrollIntoView({block:'center'}));
    await fits();
    await shot('draft');
    await draft.getByRole('button',{name:'Reject'}).click();
    await draft.waitFor({state:'hidden'});
    assert.equal(await words(),script);

    await card.getByRole('button',{name:'Edit narration'}).click();
    await box.fill('The traveler finds a hidden village.');
    await dialog.getByRole('button',{name:'Regenerate'}).click();
    draft=card.getByRole('group',{name:'New words for this line'});
    await draft.getByRole('button',{name:'Use this'}).click();
    await until(async()=>await words()==='The traveler finds a hidden village.','the new words were not used');
    assert.ok((await cue()).hasAudio);
    await card.locator('.audio-words').getByText('The traveler finds a hidden village.').waitFor();
    await card.getByRole('button',{name:"Use the script's words again"}).click();
    await until(async()=>await words()===script,'the script words did not come back');
    assert.deepEqual(errors,[]);
  });

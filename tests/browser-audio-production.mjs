import {openProductionSettings} from './helpers/production-settings-page.mjs';
// Audio Production: the navigation entry, the five sections, detected tools and voice profiles at desktop, tablet and phone widths.
import assert from 'node:assert/strict';
import test from 'node:test';
import {chromium} from 'playwright-core';
import {app} from './helpers/app-fixtures.mjs';

const recognizer={status:async()=>({engine:{name:'whisper.cpp',found:true},model:{installed:true,name:'small'},languages:['English'],download:{state:'idle'},ready:true})};

test('the Audio Production page shows local resources and keeps voice profiles across a reload, at every width',async t=>{
  const f=await app(t,{recognizer});
  const chrome=await chromium.launch({executablePath:process.env.WANDERER_BROWSER,args:['--no-sandbox']});
  t.after(()=>chrome.close());
  for(const [width,height] of [[1280,900],[800,900],[390,844],[320,700]]){
    const page=await chrome.newPage({viewport:{width,height}}),errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    await page.goto(f.url()+'/',{waitUntil:'domcontentloaded'});
    const nav=page.getByRole('navigation',{name:'Main navigation'});
    await nav.getByRole('button',{name:'Audio Production'}).click();
    await page.getByRole('heading',{name:'Audio Production',level:1}).waitFor();
    // Local Resources reports state only: whisper is ready, and no voice engine is connected.
    await openProductionSettings(page);
    await page.getByRole('tab', { name: 'Host & resources', exact: true }).click();
    const resources=page.locator('.audio-resources');
    await resources.getByText('Speech recognition (whisper.cpp)').waitFor();
    assert.equal(await resources.locator('.pill[data-state=ready]').count(),1);
    assert.match(await resources.locator('li:has(.pill[data-state=none])').innerText(),/No voice-cloning engine is connected/);
    await page.getByRole('tab', { name: 'Storage', exact: true }).click();
    await page.getByRole('heading',{name:'Storage and location'}).waitFor();
    await page.getByText(/Safe cache cleanup is unavailable/i).waitFor();
    await page.getByRole('tab', { name: 'Speech recognition', exact: true }).click();
    for(const filter of ['All','Installed','Available','Compatible','Incompatible','Benchmark required']) await page.getByRole('group',{name:'Speech model filter'}).getByRole('button',{name:filter,exact:true}).waitFor();
    // A profile is created, listed, and still there after a reload.
    const name=`My voice ${width}`;
    await nav.getByRole('button',{name:'Audio Production'}).click();
    await page.getByRole('tab', { name: 'My Voices', exact: true }).click();
    await page.getByRole('button',{name:/^All voice settings/}).click();
    await page.getByLabel('Name').fill(name);
    await page.getByRole('button',{name:'Create profile'}).click();
    await page.getByText(name,{exact:true}).waitFor();
    await page.reload({waitUntil:'domcontentloaded'});
    await nav.getByRole('button',{name:'Audio Production'}).click();
    await page.getByRole('tab', { name: 'My Voices', exact: true }).click();
    await page.locator('.my-voice-list').getByText(name,{exact:true}).waitFor();
    // Nothing overflows sideways and no navigation label is clipped.
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth)<=width,`the page overflows at ${width}px`);
    assert.deepEqual(await nav.getByRole('button').evaluateAll(buttons=>buttons.filter(b=>b.scrollWidth>b.clientWidth+1).map(b=>b.title)),[],`navigation is clipped at ${width}px`);
    assert.deepEqual(errors,[]);
    await page.close();
  }
  const profiles=await (await fetch(f.url()+'/api/audio-production/profiles')).json();
  assert.equal(profiles.length,4);
});

// Tabs and tags of saved audio, in Add music on a phone and in Assets on a desktop.
import assert from 'node:assert/strict';
import test from 'node:test';
import {chromium} from 'playwright-core';
import {stickProject} from './helpers/stick-project.mjs';
import {wavOf} from './helpers/synthetic-recording.mjs';

test('audio is found under tabs, tagged, moved and filtered',{timeout:100_000},async t=>{
  const f=await stickProject(t),ids={};
  for(const [name,seconds] of [['Kanta.wav',32],['Numbers.wav',4],['Yapak.wav',2]]){
    ids[name]=(await (await fetch(f.url+'/api/audio-production/library',{method:'POST',headers:{'x-wanderer':'1','content-type':'audio/wav','x-file-name':name},body:wavOf([['tone',seconds]])})).json()).id;}
  const browser=await chromium.launch({executablePath:process.env.WANDERER_BROWSER,args:['--no-sandbox']});t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width:390,height:844}}),errors=[];page.on('pageerror',e=>errors.push(e.message));page.setDefaultTimeout(15_000);
  const shot=async name=>{if(process.env.ACCEPT_OUT)await page.screenshot({path:`${process.env.ACCEPT_OUT}/labels-${name}.png`});},fits=()=>page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth);
  await page.goto(f.url+'/#project='+f.id,{waitUntil:'domcontentloaded'});
  await page.getByRole('navigation',{name:'Production steps'}).getByRole('button',{name:/Scene Production/}).click();
  await page.getByRole('group',{name:'Production workspaces'}).getByRole('button',{name:'Audio',exact:true}).click();
  const card=page.locator('details.audio-mixing');await card.waitFor();if(!await card.evaluate(e=>e.open))await card.locator('summary').click();
  await card.getByRole('button',{name:'Add / upload music'}).click();
  const picker=page.getByRole('dialog',{name:'Add music'}),tab=name=>picker.getByRole('tab',{name}),rows=()=>picker.locator('.mix-assets strong').allInnerTexts();
  await picker.locator('.mix-assets').waitFor();assert.deepEqual((await picker.getByRole('tab').allInnerTexts()).map(x=>x.replace(/\s+/g,' ')),['Background music 1','Intros & beats 2','Sound effects 7','Voices 0'],'the footsteps and rain of the app are sound effects');
  assert.deepEqual(await rows(),['Kanta.wav']);await tab(/Intros/).click();assert.deepEqual((await rows()).sort(),['Numbers.wav','Yapak.wav']);
  await picker.getByRole('button',{name:'Tags of Numbers.wav'}).click();const labels=picker.getByRole('group',{name:'Type and tags of Numbers.wav'});
  for(const name of ['Intro','Action beats']){await labels.getByRole('button',{name,exact:true}).click();await labels.locator('button[aria-pressed=true]',{hasText:new RegExp('^'+name+'$')}).waitFor();}
  await labels.getByLabel('Your own tag').fill('Lolo');await labels.getByRole('button',{name:'Add tag'}).click();await labels.locator('button[aria-pressed=true]',{hasText:'Lolo'}).waitFor();await labels.scrollIntoViewIfNeeded();assert.ok(await fits());await shot('editor');
  await picker.getByRole('button',{name:'Tags of Numbers.wav'}).click();
  await picker.getByRole('group',{name:'Show one tag'}).getByRole('button',{name:'Action beats'}).click();assert.deepEqual(await rows(),['Numbers.wav']);await picker.getByRole('group',{name:'Show one tag'}).getByRole('button',{name:'Action beats'}).click();
  // Moving a sound says where it went, and Find looks through every tab, tags too.
  await picker.getByRole('button',{name:'Tags of Yapak.wav'}).click();await picker.getByRole('group',{name:'Type and tags of Yapak.wav'}).getByLabel('Type').selectOption('effect');await picker.getByText('“Yapak.wav” is now in Sound effects.').waitFor();
  assert.deepEqual(await rows(),['Numbers.wav']);await tab(/Voices/).click();await picker.getByText(/^Nothing here yet/).waitFor();
  const saved=(await f.ok('/audio-production/library')).filter(e=>!e.name.startsWith('Built-in: ')).map(e=>[e.name,e.category,e.tags]).sort();assert.deepEqual(saved,[['Kanta.wav','music',[]],['Numbers.wav','intro',['Intro','Action beats','Lolo']],['Yapak.wav','effect',[]]]);
  await picker.getByRole('button',{name:'Close',exact:false}).first().click();
  // A sound tagged Intro is offered as an intro, whatever its type.
  assert.deepEqual(await card.locator('.mix-intro optgroup').evaluateAll(g=>g.map(x=>x.label+': '+x.children.length)),['Intros & beats: 1','Background music: 1','Sound effects: 8']);

  await page.setViewportSize({width:1366,height:900});await page.goto(f.url,{waitUntil:'domcontentloaded'});await page.reload();
  await page.getByRole('navigation',{name:'Main navigation'}).getByRole('button',{name:'Assets',exact:true}).click();await page.getByRole('tab',{name:'Audio',exact:true}).click();await page.getByRole('tab',{name:'Recordings & audio'}).click();
  const kinds=page.getByRole('tablist',{name:'Kinds of audio'}),list=()=>page.locator('.audio-entries>li summary>strong').allInnerTexts();await kinds.waitFor();
  assert.deepEqual((await kinds.getByRole('tab').allInnerTexts()).map(x=>x.replace(/\s+/g,' ')),['All 10','Background music 1','Intros & beats 1','Sound effects 8','Voices 0']);
  await kinds.getByRole('tab',{name:/Sound effects/}).click();assert.equal((await list()).length,8);assert.ok((await list()).includes('Yapak.wav'));await kinds.getByRole('tab',{name:/^All/}).click();
  await page.getByRole('searchbox',{name:'Find'}).fill('lolo');assert.deepEqual(await list(),['Numbers.wav']);await page.locator('.audio-entries summary').first().click();
  await page.getByRole('group',{name:'Type and tags of Numbers.wav'}).getByRole('button',{name:'Lolo'}).click();await page.getByText(/^Nothing matches/).waitFor();
  await page.setViewportSize({width:390,height:844});assert.ok(await fits());assert.deepEqual(errors,[]);
});

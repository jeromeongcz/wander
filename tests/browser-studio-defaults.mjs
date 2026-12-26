// What a new video starts with in Creative Studio.
import assert from 'node:assert/strict';
import test from 'node:test';
import {chromium} from 'playwright-core';
import {app} from './helpers/app-fixtures.mjs';

test('a new video starts as Cinematic Cartoon in Graphic Novel 3D and 9:16, and a choice already made is kept',async t=>{
  const f=await app(t),browser=await chromium.launch({executablePath:process.env.WANDERER_BROWSER,args:['--no-sandbox','--disable-dev-shm-usage']});
  t.after(()=>browser.close());
  const open=async(saved,config)=>{
    const context=await browser.newContext({viewport:{width:1440,height:1000}}),page=await context.newPage();
    if(saved)await page.addInitScript(([a,b])=>{if(sessionStorage.seeded)return;sessionStorage.seeded='1';localStorage.setItem('wanderer.newVideo',a);if(b)localStorage.setItem('wanderer.newVideo.config',b);},[JSON.stringify(saved),config&&JSON.stringify(config)]);
    await page.goto(f.url()+'/#create-video',{waitUntil:'domcontentloaded'});
    await page.getByRole('heading',{name:'New video',exact:true}).waitFor();
    const ratio=page.getByLabel('Aspect ratio'),style=page.getByRole('group',{name:'Artwork style'}).locator('[aria-pressed="true"]');
    return {page,ratio,now:async()=>[await ratio.inputValue(),((await style.first().textContent())??'').trim()]};
  };
  const wanted=['9:16','Cinematic Cartoon'],same=async(o,list,message)=>{const [ratio,style]=await o.now();assert.equal(ratio,list[0],message);assert.match(style,new RegExp('^'+list[1]),message);};
  const world=async o=>(await o.page.getByRole('group',{name:'3D world'}).locator('[aria-pressed="true"]').allTextContents()).map(s=>s.trim());
  const fresh=await open();
  assert.deepEqual(await world(fresh),['Graphic Novel 3D']);
  for(const [saved,want] of [[null,'Graphic Novel 3D'],['Neon Silhouette 3D','Graphic Novel 3D'],['Woodcut 3D','Woodcut 3D']])assert.deepEqual(await world(await open({title:'',premise:'Mira walks home.',kind:'Original short story',format:'16:9'},{renderingStyle:'Storytime Stickman',world3d:saved})),[want],'saved '+saved);
  await same(fresh,wanted,'nothing saved');
  const old={title:'',premise:'',kind:'Original short story',format:'16:9'};
  await same(await open(old),wanted,'an empty form from before');
  await same(await open(old,{renderingStyle:'Storytime Stickman'}),wanted,'an empty form that still holds the old default');
  await same(await open({...old,premise:'Mira walks home.'},{renderingStyle:'Storytime Stickman'}),['16:9','Storytime Stickman'],'an unfinished video');
  await same(await open({...old,premise:'Mira walks home.'},{renderingStyle:'Monochrome Stickman'}),['16:9','Cinematic Cartoon'],'an unfinished video in a removed style');
  await fresh.ratio.selectOption('16:9');
  await fresh.page.reload({waitUntil:'domcontentloaded'});
  await same(fresh,['16:9','Cinematic Cartoon'],'a ratio chosen on an empty form');
  await fresh.page.getByRole('group',{name:'Artwork style'}).getByRole('button',{name:/^Storytime Stickman/}).click();
  await fresh.page.reload({waitUntil:'domcontentloaded'});
  await same(fresh,['16:9','Storytime Stickman'],'a style chosen on an empty form');
  await fresh.page.getByRole('group',{name:'Artwork style'}).getByRole('button',{name:/^Cinematic Cartoon/}).click();
  await fresh.ratio.selectOption('9:16');
  await fresh.page.getByLabel('Story idea').fill('Mira walks home.');
  await fresh.page.getByRole('button',{name:/save project|save/i}).first().click();
  await fresh.page.waitForFunction(()=>location.hash.startsWith('#project='));
  const id=new URL(fresh.page.url()).hash.slice(9),state=await f.state();
  assert.equal(state.projects.find(p=>p.id===id).format,'9:16');
  assert.equal(state.creative[id].config.renderingStyle,'Cinematic Cartoon');assert.equal(state.creative[id].config.world3d,'Graphic Novel 3D');
});

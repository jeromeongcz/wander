// "Match reference view" as a person uses it: check the view in References, turn it on for a shot, move the frame and a person, save.
import assert from 'node:assert/strict';
import test from 'node:test';
import {readFile} from 'node:fs/promises';
import {chromium} from 'playwright-core';
import {cleanDesigns,designKey} from '../app/shared/stick/designs.mjs';
import {stickProject} from './helpers/stick-project.mjs';

const sala=JSON.parse(await readFile(new URL('./fixtures/sala-view.json',import.meta.url),'utf8'));
test('a shot is matched to its approved reference view',async t=>{
  const f=await stickProject(t,{format:'9:16'}),creative=`/projects/${f.id}/creative/`,draft=(await f.doc()).draft,place=draft.scenes[0].production.shots[0].stage.place;
  const flat={id:place,name:'Forest',category:'object',shapes:[{type:'rect',color:'#86b4cc',points:[-20,-12,20,18]}],parts:[],seats:[]},model=cleanDesigns({models:[{...flat,views:[sala]}]}).models[0];
  draft.stickDesigns={...draft.stickDesigns,models:[model],approved:{...draft.stickDesigns.approved,[place]:designKey(model)}};
  await f.ok(creative+'draft',{version:(await f.doc()).version,draft});
  const browser=await chromium.launch({executablePath:process.env.WANDERER_BROWSER,args:['--no-sandbox','--disable-dev-shm-usage']});t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width:1440,height:1000}}).then(p=>{p.setDefaultTimeout(8000);return p;}),errors=[];page.on('pageerror',e=>errors.push(e.message));
  const shot=async name=>process.env.WANDERER_STICK_SCREENSHOT&&page.screenshot({path:process.env.WANDERER_STICK_SCREENSHOT+'-'+name+'.png'});
  await page.goto(f.url+'/#project='+f.id,{waitUntil:'domcontentloaded'});
  await page.getByRole('navigation',{name:'Production steps'}).getByRole('button',{name:/Scene Production/}).click();
  const tabs=page.getByRole('group',{name:'Production workspaces'});await tabs.waitFor({timeout:20000});
  const views=async()=>(await f.doc()).draft.stickDesigns.models.find(m=>m.id===place).views,until=async(check,why)=>{for(let i=0;i<100;i++){if(await check())return;await new Promise(r=>setTimeout(r,50));}assert.fail(why);};

  await tabs.getByRole('button',{name:'References'}).click();
  const card=page.locator('.stick-references').getByRole('group',{name:'Forest'});await card.locator('canvas').first().waitFor();await shot('card');
  await card.getByRole('button',{name:'Reference view of Forest'}).click();
  const popup=page.getByRole('dialog',{name:'Reference view of Forest'});await popup.getByRole('img',{name:/Reference view/}).waitFor();await shot('view');
  assert.equal(await popup.getByRole('button',{name:'Save view'}).isDisabled(),true);
  await popup.getByLabel('Thing',{exact:true}).selectOption({label:sala.items.find(i=>i.kind==='door').name});
  await popup.getByRole('button',{name:new RegExp('^Move '+sala.items.find(i=>i.kind==='door').name.replace(/[()]/g,'.'))}).press('ArrowLeft');
  await popup.getByRole('tab',{name:'People'}).click();await shot('people');await popup.getByRole('tab',{name:'Room'}).click();await shot('room');
  await popup.getByRole('button',{name:'Save view'}).click();
  await until(async()=>JSON.stringify((await views())[0])!==JSON.stringify(model.views[0]),'the corrected view is saved');
  await popup.getByRole('button',{name:'Close'}).click();
  await card.getByText('draft',{exact:true}).waitFor();await card.getByRole('button',{name:/^Approve/}).click();await card.getByText('approved',{exact:true}).waitFor();

  await tabs.getByRole('button',{name:'Motion & Animation'}).click();
  await page.locator('.stick-player canvas').first().waitFor({timeout:20000});
  await page.getByRole('button',{name:'Open scene Walk'}).click();await page.getByRole('button',{name:'Open shot Walk'}).click();
  const match=page.getByRole('region',{name:'Reference view'}).first();await match.waitFor({timeout:20000});
  await match.getByRole('button',{name:'On'}).click();
  await match.getByRole('img',{name:'What the 9:16 video shows'}).waitFor();await match.scrollIntoViewIfNeeded();await shot('shot');
  assert.equal(await match.getByText(/Left out of the picture/).count(),0,'the whole room fits 9:16');
  await match.getByRole('button',{name:/^Move Mira/}).press('ArrowRight');
  await match.getByLabel('How close the picture is').fill('2.5');await match.getByText(/Left out of the picture/).waitFor();
  await match.getByLabel('How close the picture is').fill('1.2');
  await page.setViewportSize({width:390,height:844});await match.scrollIntoViewIfNeeded();await shot('phone');
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'nothing runs off a phone screen');
  await page.locator('.stick-stage-editor').first().getByRole('button',{name:/^Save/}).first().click();
  await until(async()=>(await f.ok(`/projects/${f.id}/sequences`)).shots[0].stage.matchView?.zoom===1.2,'the shot keeps its framing');
  const saved=(await f.ok(`/projects/${f.id}/sequences`)).shots[0].stage.matchView;assert.equal(saved.view,sala.id);assert.ok(saved.at[f.who]);
  assert.deepEqual(errors,[]);
});

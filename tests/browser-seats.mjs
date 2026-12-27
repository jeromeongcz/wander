// Seats, tables and things as a person uses them: check them in References, then seat somebody in a shot and let them take a mug.
import assert from 'node:assert/strict';
import test from 'node:test';
import {readFile} from 'node:fs/promises';
import {chromium} from 'playwright-core';
import {cleanDesigns,designKey} from '../app/shared/stick/designs.mjs';
import {stickProject} from './helpers/stick-project.mjs';
import {room} from './helpers/dining-room.mjs';

test('a seat is checked once and used in a shot',async t=>{
  const f=await stickProject(t,{format:'9:16'}),creative=`/projects/${f.id}/creative/`,draft=(await f.doc()).draft,place=draft.scenes[0].production.shots[0].stage.place;
  const own=process.env.WANDERER_SEAT_VIEW?JSON.parse(await readFile(process.env.WANDERER_SEAT_VIEW,'utf8')):room,flat={id:place,name:'Forest',category:'object',shapes:[{type:'rect',color:'#86b4cc',points:[-20,-12,20,18]}],parts:[],seats:[]},model=cleanDesigns({models:[{...flat,views:[own]}]}).models[0];
  draft.stickDesigns={...draft.stickDesigns,models:[model],approved:{...draft.stickDesigns.approved,[place]:designKey(model)}};
  await f.ok(creative+'draft',{version:(await f.doc()).version,draft});
  const browser=await chromium.launch({executablePath:process.env.WANDERER_BROWSER,args:['--no-sandbox','--disable-dev-shm-usage']});t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width:1440,height:1000}}).then(p=>{p.setDefaultTimeout(8000);return p;}),errors=[];page.on('pageerror',e=>errors.push(e.message));
  const shot=async name=>process.env.WANDERER_STICK_SCREENSHOT&&page.screenshot({path:process.env.WANDERER_STICK_SCREENSHOT+'-'+name+'.png'});
  await page.goto(f.url+'/#project='+f.id,{waitUntil:'domcontentloaded'});
  await page.getByRole('navigation',{name:'Production steps'}).getByRole('button',{name:/Scene Production/}).click();
  const tabs=page.getByRole('group',{name:'Production workspaces'});await tabs.waitFor({timeout:20000});
  const use=async()=>(await f.doc()).draft.stickDesigns.models.find(m=>m.id===place).views[0].use,until=async(check,why)=>{for(let i=0;i<100;i++){if(await check())return;await new Promise(r=>setTimeout(r,50));}assert.fail(why);};

  await tabs.getByRole('button',{name:'References'}).click();
  const card=page.locator('.stick-references').getByRole('group',{name:'Forest'});await card.locator('canvas').first().waitFor();
  await card.getByRole('button',{name:'Reference view of Forest'}).click();
  const popup=page.getByRole('dialog',{name:'Reference view of Forest'});await popup.getByRole('img',{name:/Reference view/}).waitFor();
  const waiting=model.views[0].use.seats.find(s=>s.state==='check');
  await popup.getByRole('tab',{name:/Seats and tables \(\d+ to check\)/}).click();await popup.getByLabel('Seat, table or thing').selectOption(waiting.id);
  await popup.getByText('Needs your check',{exact:true}).waitFor();await shot('found');
  await popup.getByLabel('Show somebody on it').check();await popup.getByRole('button',{name:'Approve'}).click();await popup.getByText('Approved',{exact:true}).waitFor();await shot('approved');
  await popup.getByRole('button',{name:'Seat',exact:true}).click();await popup.getByLabel('Name',{exact:true}).nth(0).fill('My chair');await popup.getByRole('button',{name:'Larger'}).click();await popup.getByRole('button',{name:'Turn left'}).click();
  await popup.getByRole('button',{name:/^Move My chair/}).press('ArrowRight');await popup.getByRole('button',{name:'Move its corners'}).click();assert.equal(await popup.getByRole('button',{name:/^Move Corner/}).count(),4);
  await popup.getByRole('button',{name:'Move its corners'}).click();await popup.getByRole('button',{name:'Not a seat'}).click();
  await page.setViewportSize({width:390,height:844});await shot('phone');assert.ok(await popup.evaluate(el=>el.scrollWidth<=el.clientWidth+1),'nothing runs off a phone screen');await page.setViewportSize({width:1440,height:1000});
  await popup.getByRole('button',{name:'Save view'}).click();
  await until(async()=>(await use())?.seats.some(s=>s.name==='My chair'&&s.state==='rejected'),'the review is saved with the place');
  assert.equal((await use()).seats.find(s=>s.id===waiting.id).state,'approved');
  await popup.getByRole('button',{name:'Close'}).click();await card.getByText('approved',{exact:true}).waitFor();

  await tabs.getByRole('button',{name:'Motion & Animation'}).click();await page.locator('.stick-player canvas').first().waitFor({timeout:20000});
  await page.getByRole('button',{name:'Open scene Walk'}).click();await page.getByRole('button',{name:'Open shot Walk'}).click();
  const editor=page.locator('.stick-stage-editor').first(),match=page.getByRole('region',{name:'Reference view'}).first();await match.waitFor({timeout:20000});
  await match.getByRole('button',{name:'On'}).click();await match.getByLabel('Where Mira is').waitFor();
  await match.getByRole('button',{name:'Seat everybody automatically'}).click();assert.equal(await match.getByLabel('Where Mira is').inputValue(),'auto');
  await match.getByLabel('Where Mira is').selectOption(waiting.id+':0');await match.getByLabel('Which way Mira is turned').selectOption('front');await match.scrollIntoViewIfNeeded();await shot('seated');
  const mug=model.views[0].use.things.find(q=>q.kind==='mug');
  await editor.getByRole('button',{name:'Add action'}).click();const action=editor.locator('.stage-action').last();if(await action.getAttribute('open')===null)await action.locator('summary').click();
  await action.getByRole('combobox',{name:/^Action/}).selectOption('drink');await action.getByLabel('Lasts (s)').fill('2');await action.getByLabel('Which thing').selectOption({label:mug.name});await action.scrollIntoViewIfNeeded();await shot('action');
  await editor.getByRole('button',{name:/^Save/}).first().click();
  const stage=async()=>(await f.ok(`/projects/${f.id}/sequences`)).shots[0].stage;await until(async()=>(await stage()).matchView?.sit?.[f.who]?.seat===waiting.id,'the shot keeps the seat');
  const saved=await stage();assert.equal(saved.matchView.sit[f.who].face,'front');assert.ok(saved.actions.some(a=>a.kind==='drink'&&a.object===mug.id));
  assert.deepEqual(errors,[]);
});

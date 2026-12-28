// At phone width: Choose offers the app's own fried chicken, first for chicken and last for anything else, and uses it without an AI.
import assert from 'node:assert/strict';
import test from 'node:test';
import {chromium} from 'playwright-core';
import {stickProject} from './helpers/stick-project.mjs';

test('a ready drawing is chosen for an object',async t=>{
  const asked=[],f=await stickProject(t,{format:'9:16',onPrompt:p=>asked.push(p),things:['Pirasong pritong manok','Kanin'].map(name=>({name,description:name}))}),chicken=(await f.doc()).draft.props[0].id;
  const browser=await chromium.launch({executablePath:process.env.WANDERER_BROWSER,args:['--no-sandbox','--disable-dev-shm-usage']});t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width:390,height:844}}),errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto(f.url+'/#project='+f.id,{waitUntil:'domcontentloaded'});
  await page.getByRole('navigation',{name:'Production steps'}).getByRole('button',{name:/Scene Production/}).click();
  await page.getByRole('group',{name:'Production workspaces'}).getByRole('button',{name:'References'}).click();
  const before=asked.length,open=async(name,tabs)=>{await page.getByRole('button',{name:'Choose for '+name}).click();const popup=page.getByRole('dialog',{name:'Choose for '+name});await popup.waitFor();assert.deepEqual(await popup.getByRole('tab').allInnerTexts(),tabs);return popup;};
  const rice=await open('Kanin',['My library','Ready-made']);await rice.getByText(/Nothing saved yet/).waitFor();await page.keyboard.press('Escape');await rice.waitFor({state:'detached'});
  const popup=await open('Pirasong pritong manok',['Ready-made','My library']);
  if(process.env.ACCEPT_OUT)await page.screenshot({path:process.env.ACCEPT_OUT+'/ready-choose.png'});
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  assert.ok(await popup.locator('canvas').evaluateAll(all=>all.length>0&&all.every(c=>Math.abs(c.width/c.height-16/9)<.01)),'wide pictures, so that a jeepney fits');
  await popup.getByRole('button',{name:'Use Fried chicken'}).click();await popup.waitFor({state:'detached'});
  const model=async()=>(await f.doc()).draft.stickDesigns.models.find(m=>m.id===chicken);
  for(let i=0;i<60&&!await model();i++)await page.waitForTimeout(250);
  assert.deepEqual([(await model())?.name,(await model())?.size],['Pirasong pritong manok','table']);assert.equal(asked.length,before,'no AI was asked');
  if(process.env.ACCEPT_OUT){await page.getByRole('img',{name:'Pirasong pritong manok reference'}).scrollIntoViewIfNeeded();await page.screenshot({path:process.env.ACCEPT_OUT+'/ready-card.png'});}
  assert.deepEqual(errors,[]);
});

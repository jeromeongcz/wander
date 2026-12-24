// Switching a finished project to Storybook Cartoon from Scene Production, at phone width.
import assert from 'node:assert/strict';
import test from 'node:test';
import {chromium} from 'playwright-core';
import {stickProject} from './helpers/stick-project.mjs';
import {readyLooks} from '../app/shared/stick/ready-looks.mjs';


test('the artwork style is changed in place, references explain it, and nothing is lost',async t=>{
  const f=await stickProject(t),browser=await chromium.launch({executablePath:process.env.WANDERER_BROWSER,args:['--no-sandbox','--disable-dev-shm-usage']});t.after(()=>browser.close());
  const {draft,version}=await f.doc();draft.stickDesigns.characters=[];await f.ok(`/projects/${f.id}/creative/draft`,{version,draft});
  const page=await browser.newPage({viewport:{width:390,height:844}}),errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto(f.url+'/#project='+f.id,{waitUntil:'domcontentloaded'});
  const dialog=page.getByRole('dialog',{name:'Approve this shot'}),dismiss=async()=>{if(await dialog.waitFor({timeout:6000}).then(()=>true,()=>false))await dialog.getByRole('button',{name:'Close'}).click();};
  await dismiss();await page.getByRole('navigation',{name:'Production steps'}).getByRole('button',{name:/Scene Production/}).click();await dismiss();
  const drawn=page.getByRole('group',{name:'How it is drawn'}),style=drawn.locator('select').first();
  await style.selectOption('Storybook Cartoon');
  for(let i=0;i<60&&(await f.ok(`/projects/${f.id}/sequences`)).renderingStyle!=='Storybook Cartoon';i++)await page.waitForTimeout(250);
  await dismiss();await page.getByRole('group',{name:'Production workspaces'}).getByRole('button',{name:'References'}).click();
  await page.getByText(/people are drawn from their descriptions.*Someone who has a design wears what the design shows/).waitFor({timeout:20000});await page.getByText('from description',{exact:true}).waitFor();
  assert.equal(await page.getByText(/Not designed yet/).count(),0);assert.equal(await style.inputValue(),'Storybook Cartoon');
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  if(process.env.ACCEPT_OUT)await page.screenshot({path:process.env.ACCEPT_OUT+'/ui-storybook.png',fullPage:true});
  assert.ok((await f.doc()).approved);
  // Choosing a look: a tab for each kind, one list at a time, and the look is used.
  await page.getByRole('button',{name:'Choose for Mira'}).click();const picker=page.getByRole('dialog',{name:'Choose for Mira'}),tab=name=>picker.getByRole('tab',{name,exact:true});
  assert.deepEqual((await picker.getByRole('tab').allInnerTexts()).sort(),['Comic men','Comic women','Men & boys','My library','Women & girls']);assert.equal(await picker.getByRole('tabpanel').count(),1);
  await tab('Men & boys').click();assert.equal(await picker.getByRole('button',{name:/^Use /}).count(),readyLooks.filter(l=>!l.look.fem&&!l.look.face).length);
  await tab('Comic women').click();assert.equal(await picker.getByRole('button',{name:/^Use Comic /}).count(),10);
  await tab('My library').click();await picker.getByText(/Nothing saved yet/).waitFor();assert.equal(await picker.getByRole('button',{name:/^Use /}).count(),0);
  await tab('Women & girls').click();assert.equal(await tab('Women & girls').getAttribute('aria-selected'),'true');assert.equal(await picker.getByRole('button',{name:/^Use /}).count(),readyLooks.filter(l=>l.look.fem&&!l.look.face).length);
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));await picker.getByRole('button',{name:'Use Two braids'}).click();
  await page.getByText('ready-made',{exact:true}).waitFor();const looks=async()=>Object.values((await f.doc()).draft.stickDesigns.looks??{});for(let i=0;i<40&&!(await looks()).length;i++)await page.waitForTimeout(250);
  assert.deepEqual(await looks(),[9]);assert.deepEqual(errors,[]);
});

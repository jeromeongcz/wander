// At phone width: suggestions, the automatic acting switch, hand actions, built-in sounds and the few-words captions.
import assert from 'node:assert/strict';
import test from 'node:test';
import {chromium} from 'playwright-core';
import {stickProject} from './helpers/stick-project.mjs';



test('suggestions, acting, hand actions, sounds and captions work on a phone screen',async t=>{
  const slip={id:'slip1',name:'Remittance receipt',category:'object',shapes:[{type:'rect',color:'#fff4de',points:[-1,0,1,2.6],width:0,glow:false}],parts:[],seats:[]};
  const f=await stickProject(t,{narration:'I walk home with the receipt today.'}),{draft,version}=await f.doc(),id=draft.scenes[0].production.shots[0].id;
  draft.stickDesigns.models.push(slip);await f.ok(`/projects/${f.id}/creative/draft`,{version,draft});
  const stage=draft.scenes[0].production.shots[0].stage;await f.ok(`/projects/${f.id}/sequences/stick-stage`,{shotId:id,stage:{...stage,props:[{model:'slip1',x:0,y:0,scale:1,front:true,motion:'none'}]}});
  const browser=await chromium.launch({executablePath:process.env.WANDERER_BROWSER,args:['--no-sandbox','--disable-dev-shm-usage']});t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width:390,height:844}}),errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto(f.url+'/#project='+f.id,{waitUntil:'domcontentloaded'});
  const dialog=page.getByRole('dialog',{name:'Approve this shot'}),dismiss=async()=>{if(await dialog.waitFor({timeout:6000}).then(()=>true,()=>false))await dialog.getByRole('button',{name:'Close'}).click();};
  await dismiss();await page.getByRole('navigation',{name:'Production steps'}).getByRole('button',{name:/Scene Production/}).click();await dismiss();
  const tab=name=>page.getByRole('group',{name:'Production workspaces'}).getByRole('button',{name}).click(),fits=async()=>assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)),shot=n=>process.env.ACCEPT_OUT&&page.screenshot({path:process.env.ACCEPT_OUT+`/ui-${n}.png`,fullPage:true});
  await tab('Motion & Animation');
  const notes=page.locator('.plan-notes');await notes.locator('summary').click();
  await notes.getByText(/Remittance receipt. matters to the story/).waitFor();await shot('notes');
  await notes.getByRole('button',{name:'Show it close up'}).click();await notes.getByText(/Remittance receipt. matters/).waitFor({state:'detached',timeout:20000});
  await fits();
  await page.getByRole('button',{name:'Open scene Walk'}).click();await page.getByRole('button',{name:'Open shot Walk'}).click();
  const staging=page.getByRole('region',{name:'Shot staging'}),acting=staging.getByRole('group',{name:'Automatic acting and camera'});
  await acting.getByRole('button',{name:'Off'}).click();
  await staging.getByRole('button',{name:'Add action'}).click();await staging.locator('label',{hasText:/^Action/}).locator('select').last().selectOption('write');
  const which=staging.locator('label',{hasText:/^Which thing/}).locator('select');await which.waitFor();assert.equal(await which.evaluate(e=>e.selectedOptions[0].textContent),'Remittance receipt');
  await staging.getByRole('button',{name:'Save shot'}).click();
  const saved=async()=>(await f.ok(`/projects/${f.id}/sequences`)).shots[0].stage;
  for(let i=0;i<40&&(await saved()).auto!==false;i++)await page.waitForTimeout(250);
  const now=await saved();assert.equal(now.auto,false);assert.equal(now.actions.at(-1).object,'slip1');assert.equal(now.inserts[0].model,'slip1');
  await fits();await tab('Audio');
  const card=page.locator('details',{has:page.getByText('Automatic sounds',{exact:true})}).last();await card.locator('summary').first().click();
  await card.getByText(/no background music yet/).waitFor();await card.getByRole('button',{name:'Use built-in sounds'}).click();
  await card.getByText('8 of 8 chosen').waitFor({timeout:20000});await shot('audio');await fits();
  await tab('Captions');await page.getByText('A few words').first().waitFor({state:'attached'});await fits();
  assert.deepEqual(errors,[]);
});

import assert from 'node:assert/strict';
import test from 'node:test';
import {chromium} from 'playwright-core';
import {app} from './helpers/app-fixtures.mjs';
import {sequenceControlFixture} from './helpers/sequence-control-fixture.mjs';
import {configDefault} from '../app/server/creative/schema.mjs';
import {forestPlan} from '../benchmarks/sequence-v3/plan.mjs';

const labels=['Creative Studio','Scene Production','Video Production','Publish & Export'];

// Four stages with gating: Scene Production stays closed until the Creative plan is approved. The walk-through then opens every
// stage on a project whose shots are approved and whose composition is approved, at 1440 and 390 px, with no horizontal overflow.
for(const width of [1440,390])test('four independent workflow stages at '+width+'px',async t=>{
  const f=await app(t);
  const browser=await chromium.launch({executablePath:process.env.WANDERER_BROWSER,args:['--no-sandbox']});
  t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width,height:900}});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto(f.url());
  await page.getByRole('navigation',{name:'Main navigation'}).getByRole('button',{name:'Create Video'}).click();
  const nav=page.getByRole('navigation',{name:'Production steps'});
  await page.getByLabel('Story idea').waitFor();
  assert.equal(await nav.getByRole('button').count(),4);
  assert.equal(await nav.locator('[aria-current=step]').innerText(),'1\nCreative Studio');
  assert.equal((await f.state()).projects.length,0,'Create Video does not save a project until the user does');

  // Gating on a saved project whose Creative plan is not approved yet.
  const made=await f.post('/projects',{title:'Workflow',kind:'Folklore',format:'16:9'}),id=made.body.id;
  const config={...configDefault,duration:12,generation:{characterConsistency:false,environmentConsistency:false,referenceGeneration:'manual'},details:{research:'disabled',fields:{'Production plan format':'Sequences'}}};
  const configured=await f.post(`/projects/${id}/creative/config`,{version:0,config});
  assert.equal(configured.status,200,JSON.stringify(configured.body).slice(0,200));
  const draft=forestPlan({shotLengths:[4,3,3,2]});draft.scenes[0].narration='';
  const saved=await f.post(`/projects/${id}/creative/draft`,{version:configured.body.version,draft});
  assert.equal(saved.status,200,JSON.stringify(saved.body).slice(0,200));
  await page.goto(f.url()+'/#project='+id);
  await nav.getByRole('button',{name:/Scene Production/}).waitFor();
  assert.equal(await nav.getByRole('button',{name:/Scene Production/}).isDisabled(),true);

  // An approved, composed project for the walk-through through every stage.
  const approved=await sequenceControlFixture(f,{shotLengths:[4,3,3,2],duration:12});
  const review=await f.post(`/projects/${approved.id}/sequences/preview`,{all:true,fps:30});
  assert.equal((await f.post(`/projects/${approved.id}/sequences/approve-shots`,{expectedVersions:review.body.reviewVersions,fps:30})).status,200);
  assert.equal((await f.post(`/projects/${approved.id}/compose/approve`,{fps:30})).status,200);
  await page.goto(f.url()+'/#project='+approved.id);
  await nav.getByRole('button',{name:/Scene Production/}).waitFor();
  assert.equal(await nav.getByRole('button',{name:/Scene Production/}).isDisabled(),false);
  for(const index of [2,1,0,1,2,3]){
    await nav.getByRole('button',{name:new RegExp(labels[index])}).click();
    await page.waitForFunction(i=>document.querySelector('.stepper button[aria-current=step]')?.textContent?.includes(['Creative Studio','Scene Production','Video Production','Publish & Export'][i]),index);
    assert.equal((await f.state()).projects.find(p=>p.id===approved.id).step,index);
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'no horizontal overflow');
  }
  assert.deepEqual(errors,[]);
});

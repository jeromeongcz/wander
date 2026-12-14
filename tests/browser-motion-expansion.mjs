// V3 Phase 5: request, preview and accept a movement-scoped AI expansion from the motion readout. The repair provider is
// mocked at the HTTP layer; no AI request is made. Checks that only the chosen movement is named, that the preview lists the
// states, and that accepting names exactly that movement.
import test from 'node:test';
import assert from 'node:assert/strict';
import {chromium} from 'playwright-core';
import {app} from './helpers/app-fixtures.mjs';
import {p,config,fixture,compile} from './fixtures/adaptive-motion-scene.mjs';
import {proposalBasis,proposalDiff,proposalStateRows,insertState} from '../app/shared/motion-review.ts';
import {stateProgression} from '../app/shared/sequences.ts';

for(const width of [1440,390])test(`movement expansion is requested, previewed and accepted from the readout at ${width}px`,async t=>{
  const f=await app(t),created=await f.post('/projects',{...p,config}),id=created.body.id,base='/projects/'+id;
  const draft=compile(fixture());draft.artDirection.approved=true;for(const c of [...draft.characters,...draft.environments])c.identity.approved=true;
  const saved=await f.post(base+'/creative/draft',{version:0,draft});assert.equal(saved.status,200,JSON.stringify(saved.body));
  const prepared=structuredClone(saved.body.draft);prepared.artDirection.approved=true;for(const c of [...prepared.characters,...prepared.environments])c.identity.approved=true;
  const approved=await f.post(base+'/creative/draft',{version:saved.body.version,draft:prepared});assert.equal(approved.status,200,JSON.stringify(approved.body));
  const stored=(await f.state()).creative[id].draft;
  const shot=stored.scenes[0].production.shots.find(s=>s.sequences.some(x=>x.fullFrame&&x.method==='frames'));
  const seq=shot.sequences.find(x=>x.fullFrame&&x.method==='frames');
  const route={provider:'Codex',model:'fixture',reasoning:'default'};
  const after=insertState(seq,{at:1.2,description:'Mateo lifts his left foot'}).sequence;
  // The same shape the server returns for a full-frame change, so the studio's own proposal list can render it.
  const proposal={sequenceId:seq.id,title:seq.name,from:'frames',to:'frames',before:seq.poses.join(' | '),after:after.poses.join(' | '),basis:proposalBasis(seq),diff:proposalDiff(seq,after),rows:proposalStateRows(seq,after),
    notes:[],actions:[{title:'Complete shot progression',type:'complete visual states',states:stateProgression(after).map(x=>({at:x.at,description:x.state}))}]};
  const requests={starts:[],applies:[]};
  let reviewed=false;
  const browser=await chromium.launch({executablePath:process.env.WANDERER_BROWSER??'/usr/bin/chromium',args:['--no-sandbox','--disable-dev-shm-usage']});t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width,height:900}});
  await page.route('**/creative/scoped-production-repair',async request=>{
    const body=request.request().postDataJSON();
    if(body.operation==='review'){
      // The server answers for the version the client asked about.
      return request.fulfill({json:{version:body.version,candidates:[{id:shot.id,title:shot.title,sequences:[{id:seq.id,name:seq.name,method:'frames'}]}],route,
        attempt:reviewed?{jobId:'job-1',proposal:[proposal],skipped:[],results:[{sequenceId:seq.id,index:0,title:seq.name,method:'frames',effect:'',usable:true,actions:[]}],recovered:false}:null}});
    }
    if(body.operation==='start'){requests.starts.push(body);reviewed=true;return request.fulfill({status:202,json:{id:'job-1'}});}
    if(body.operation==='apply'){requests.applies.push(body);return request.fulfill({status:409,json:{error:'This movement changed after the proposal was made. Request a new proposal for it.'}});}
    return request.continue();
  });
  await page.addInitScript(id=>localStorage.setItem('wanderer.view.'+id+'.planTab','"scenes"'),id);
  await page.goto(f.url()+'/#project='+id,{waitUntil:'domcontentloaded'});
  await page.getByRole('navigation',{name:'Production steps'}).getByRole('button',{name:/Creative Studio/}).click();
  await page.locator('.plan-tabs').getByRole('tab',{name:/Scene & Shot Planning/}).click();
  const report=page.locator('details[aria-label="Action-aware motion plan"]:visible');await report.locator('summary').click();
  const timeline=report.locator('section[aria-label="Visual-state timeline"]');
  await timeline.getByRole('button',{name:'Show artwork status for these states'}).click();
  // The plan is still an unapproved draft here, so the saved-artwork status is refused with the server's reason.
  await timeline.getByRole('alert').getByText('Approve a Creative Studio plan first.').waitFor();
  assert.ok(await timeline.locator('li').count()>=2,'the timeline lists the states');
  const expansion=page.locator('section[aria-label="AI movement expansion"]:visible');
  await expansion.getByRole('button',{name:'Check saved proposals · No AI'}).click();
  await expansion.getByRole('button',{name:'Request AI expansion for this movement'}).click();
  await page.getByRole('dialog',{name:/Request an AI expansion for this movement/}).getByRole('button',{name:'Yes, use AI'}).click();
  await page.waitForTimeout(300);
  assert.equal(requests.starts.length,1,'one confirmed request was sent');
  assert.deepEqual(requests.starts[0].shotIds,[shot.id]);assert.deepEqual(requests.starts[0].sequenceIds,[seq.id],'only the chosen movement is named');
  await expansion.getByRole('button',{name:'Check saved proposals · No AI'}).click();
  const preview=expansion.locator('[aria-label="Proposed states for this movement"]');
  await preview.getByText('Proposed change').waitFor();
  const states=preview.locator('[aria-label="States in this proposal"]');
  assert.match(await states.innerText(),/added/);assert.match(await states.innerText(),/1\.2s/);
  assert.match(await preview.innerText(),/1 added state/);assert.match(await preview.innerText(),/New artwork: 1 state/);
  assert.match(await preview.innerText(),/Changed states needing review: 1/);assert.match(await preview.innerText(),/Other shots are not changed/);
  await preview.getByRole('button',{name:"Accept this movement's change"}).click();
  await page.getByText(/This movement changed after the proposal was made/).first().waitFor();
  assert.equal(requests.applies.length,1);assert.equal(requests.applies[0].sequenceId,seq.id,'accept names only this movement');assert.equal(requests.applies[0].jobId,'job-1');
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth)<=width,'no horizontal overflow');
});

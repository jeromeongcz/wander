// Creative Studio saves the brief and then the plan before it asks the AI. A refused plan must stay on screen.
import assert from 'node:assert/strict';
import test from 'node:test';
import {join} from 'node:path';
import {DatabaseSync} from 'node:sqlite';
import {chromium} from 'playwright-core';
import {stickProject} from './helpers/stick-project.mjs';

test('plan edits stay on screen and in the browser when the brief is saved but the plan is refused',async t=>{
  const f=await stickProject(t),db=new DatabaseSync(join(f.dir,'wanderer.sqlite'));
  // A plan that is still being written: the script is approved, the plan is not.
  const plan=JSON.parse(db.prepare('SELECT draft FROM creative_plans WHERE project_id=?').get(f.id).draft);
  for(const v of [plan.artDirection,...[...plan.characters,...plan.environments].map(x=>x.identity)])v.approved=true;
  db.prepare('UPDATE creative_plans SET approved=NULL,draft=? WHERE project_id=?').run(JSON.stringify(plan),f.id);db.prepare('UPDATE projects SET step=0 WHERE id=?').run(f.id);db.close();
  const saved=await f.doc(),draft=structuredClone(saved.draft),key='wanderer.planEdits.'+f.id,edit='Edited but not saved';
  draft.scenes[0].title=edit;draft.scenes[0].narration='word '.repeat(200).trim();
  const stash=JSON.stringify({version:saved.version,baseConfig:saved.config,baseDraft:saved.draft,config:{...saved.config,captions:saved.config.captions===false},draft,editJson:null});
  const browser=await chromium.launch({executablePath:process.env.WANDERER_BROWSER,args:['--no-sandbox','--disable-dev-shm-usage']});t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width:1440,height:1000}}),sent=[];
  page.on('response',r=>{if(r.request().method()==='POST'&&r.url().includes('/creative/'))sent.push([r.url().split('/creative/')[1],r.status()]);});
  await page.addInitScript(([k,v])=>{if(!sessionStorage.seeded){sessionStorage.seeded='1';localStorage.setItem(k,v);}},[key,stash]);
  await page.goto(f.url+'/#project='+f.id,{waitUntil:'domcontentloaded'});
  await page.getByText('Your unsaved edits were restored').waitFor({timeout:20000});
  await page.getByRole('tab',{name:/Scene/}).first().click();
  await page.getByRole('button',{name:/Generate selected scene/}).first().click();
  await page.locator('dialog button.primary,[role=dialog] button.primary').last().click();
  await page.getByText(/more speech time than/).first().waitFor();
  assert.deepEqual(sent.filter(([to])=>['config','draft','generate'].includes(to)),[['config',200],['draft',409]],'nothing went to the AI');
  assert.ok((await page.evaluate(k=>localStorage.getItem(k)??'',key)).includes(edit),'kept in the browser');
  await page.getByRole('tab',{name:/Script/}).first().click();
  assert.ok(await page.evaluate(x=>document.body.innerText.includes(x)||[...document.querySelectorAll('input,textarea')].some(e=>e.value===x),edit),'still on screen');
  // The brief was saved, so saving again starts from the new version and is refused for the speech only.
  assert.equal((await f.doc()).config.captions,saved.config.captions===false);
});

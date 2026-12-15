import assert from 'node:assert/strict';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {DatabaseSync} from 'node:sqlite';
import test from 'node:test';
import {chromium} from 'playwright-core';
import {start} from '../app/server/index.mjs';
import {configDefault} from '../app/server/creative/schema.mjs';

test('manual and edited scripts require confirmation and survive a failed generation',async t=>{
  const dir=await mkdtemp(join(tmpdir(),'wanderer-manual-draft-'));
  const result={
    title:'Generated forest story',logline:'A traveler hears the forest.',storyArc:'She stops and listens.',
    script:[{key:'Setup',value:'A traveler enters the forest.'}],characters:[],props:[],
    environments:[{name:'Forest',description:'A quiet cedar forest.'}],
    scenes:[{title:'The Entrance',seconds:30,beat:'The traveler pauses.',narration:'She listens.',dialogue:[],
      characters:[],environment:'Forest',sourceIds:[]}],
  };
  const attempts=[];
  const server=await start({port:0,dir,creativeAdapters:{Codex:{
    catalog:async()=>[{id:'fixture',label:'Fixture',reasoning:['default']}],
    generate:async(_route,prompt)=>new Promise(resolve=>{
      attempts.push({prompt,finish:result=>resolve({result,actualModel:'fixture'})});
    }),
  }}});
  let browser;
  t.after(async()=>{
    await browser?.close();
    for(const attempt of attempts)attempt.finish(result);
    await server.close();
    await rm(dir,{recursive:true,force:true});
  });
  const url=`http://127.0.0.1:${server.port}`;
  const state=async()=>await (await fetch(url+'/api/state')).json();
  const post=async(path,body)=>{
    const r=await fetch(url+'/api'+path,{method:'POST',headers:{'content-type':'application/json','x-wanderer':'1'},body:JSON.stringify(body)});
    assert.ok(r.ok,await r.clone().text());
    return r.json();
  };
  const {id,version}=await post('/projects',{title:'Manual forest story',kind:'Original short story',format:'16:9',
    config:{...configDefault,duration:30,sceneCount:0,details:{research:'disabled',fields:{}}}});
  browser=await chromium.launch({executablePath:process.env.WANDERER_BROWSER,args:['--no-sandbox']});
  const page=await browser.newPage({viewport:{width:390,height:844}});
  page.setDefaultTimeout(8000);
  const assertFilled=async button=>{
    assert.match(await button.evaluate(el=>getComputedStyle(el).backgroundImage),/^linear-gradient/);
  };
  const next=page.getByRole('button',{name:'Next: Script Writing'});
  await page.goto(url);
  await page.getByRole('navigation',{name:'Main navigation'}).getByRole('button',{name:'Create Video'}).click();
  assert.equal(await next.getAttribute('title'),'Generate a creative plan to continue.');
  assert.equal(await next.isDisabled(),true);
  await page.goto(url+'/#project='+id);
  const research=page.getByRole('tab',{name:/Research & Ideas/});
  const script=page.getByRole('tab',{name:/Script Writing/});
  const manual=page.getByRole('button',{name:'Manual draft',exact:true});
  await research.waitFor();
  // Writing by hand needs no plan, so Next opens the same step as its tab.
  assert.equal(await next.isDisabled(),false);
  assert.equal(await page.getByText('To start manually').count(),0);
  await next.click();
  await manual.waitFor();
  await research.click();
  // With no saved script there is nothing for the later steps to show.
  for(const name of [/Visual Identity/,/Scene & Shot Planning/,/Speech & Timing/,/Review & Approval/])
    assert.equal(await page.getByRole('tab',{name}).isDisabled(),true,`${name} opens with no script`);
  assert.equal(await manual.isVisible(),false);
  const generation=page.getByRole('button',{name:'Generate Creative Plan',exact:true});
  await page.getByText('Choose a route for creative planning in AI settings.').waitFor();
  assert.equal(await generation.isDisabled(),true);
  await assertFilled(generation);

  await post('/ai/routes',{default:{provider:'Codex',model:'fixture',reasoning:'default'},overrides:{}});
  await script.click();
  await manual.click();
  const title=page.getByLabel('Plan title');
  const titleValue='My unsaved opening';
  await title.fill(titleValue);
  await research.click();
  assert.equal(await next.isDisabled(),false);
  const idea=page.getByLabel('Story idea');
  await idea.fill('New forest story notes.');
  await page.getByText('Save your story notes in Research & Ideas.').waitFor();
  assert.equal(await generation.isDisabled(),true);
  await page.getByRole('button',{name:'Save notes',exact:true}).click();
  await generation.click();

  const dialog=page.getByRole('dialog',{name:'Replace your unsaved draft with an AI-generated script?'});
  const replace=dialog.getByRole('button',{name:'Replace draft with AI'});
  await dialog.getByText(/Saved plan versions, project media and artwork history are kept/).waitFor();
  await dialog.getByRole('button',{name:'Cancel',exact:true}).click();
  assert.equal(attempts.length,0);
  assert.equal((await state()).creative[id].draft,null);
  await script.click();
  assert.equal(await title.inputValue(),titleValue);
  assert.equal(await generation.isEnabled(),true);

  await generation.click();
  await replace.click();
  await page.getByText('Wait for the active creative job to finish.',{exact:true}).waitFor();
  assert.equal(await title.inputValue(),titleValue);
  assert.equal((await state()).creative[id].version,version);
  await page.waitForFunction(async id=>(await (await fetch('/api/state')).json()).jobs.some(j=>j.project_id===id&&j.stage==='Waiting for Codex'),id);
  assert.equal(attempts.length,1);
  assert.ok(!attempts[0].prompt.includes(titleValue));
  attempts[0].finish({...result,scenes:[]});
  await page.getByText('Your unsaved draft is still available in Script Writing.').waitFor();
  assert.equal(await title.inputValue(),titleValue);
  assert.equal((await state()).creative[id].draft,null);

  await generation.click();
  await replace.click();
  await page.waitForFunction(async id=>(await (await fetch('/api/state')).json()).jobs.some(j=>j.project_id===id&&j.stage==='Waiting for Codex'),id);
  assert.equal(attempts.length,2);
  attempts[1].finish(result);
  await page.getByText('New script saved. Review it in Script Writing.').waitFor();
  assert.equal(await title.inputValue(),result.title);
  const saved=(await state()).creative[id];
  assert.equal(saved.version,version+1);
  await research.click();
  assert.equal(await next.isEnabled(),true);
  await next.click();
  assert.equal(await script.getAttribute('aria-selected'),'true');

  const {id:sceneId}=await post('/projects/'+id+'/scenes',{title:'Fixture artwork scene'});
  const db=new DatabaseSync(join(dir,'wanderer.sqlite'));
  t.after(()=>db.close());
  db.prepare("INSERT INTO assets (id,scene_id,name,mime,bytes,created) VALUES ('fixture-art',?,'Forest.png','image/png',10,1)").run(sceneId);
  db.prepare("INSERT INTO imagegen_results (id,job_id,scene_id,project_id,state,meta,created) VALUES ('fixture-art','fixture-job',?,?,'candidate','{}',1)").run(sceneId,id);
  const artwork=()=>db.prepare('SELECT r.*,a.name,a.mime,a.bytes FROM imagegen_results r JOIN assets a ON a.id=r.id WHERE r.project_id=?').all(id);
  const snapshot=()=>db.prepare('SELECT draft FROM creative_history WHERE project_id=? AND version=?').get(id,saved.version)?.draft;
  const beforeSnapshot=snapshot();
  assert.ok(beforeSnapshot);
  const beforeArtwork=artwork();
  await title.fill('Unsaved revision to the saved script');
  const regenerate=page.getByRole('button',{name:'Regenerate Script',exact:true});
  await assertFilled(regenerate);
  await regenerate.click();
  await replace.click();
  await page.waitForFunction(async id=>(await (await fetch('/api/state')).json()).jobs.some(j=>j.project_id===id&&j.stage==='Waiting for Codex'),id);
  assert.equal(attempts.length,3);
  assert.equal(await title.inputValue(),'Unsaved revision to the saved script');
  assert.equal((await state()).creative[id].draft.title,result.title);
  attempts[2].finish({...result,title:'Replacement script'});
  await page.getByText('New script saved. Review it in Script Writing.').waitFor();
  assert.equal(await title.inputValue(),'Replacement script');
  const after=(await state()).creative[id];
  assert.ok(after.history.some(item=>item.version===saved.version));
  assert.deepEqual(artwork(),beforeArtwork);
  assert.equal(snapshot(),beforeSnapshot);

  await page.setViewportSize({width:1440,height:800});
  await page.getByRole('button',{name:'Approve Script',exact:true}).click();
  await page.getByRole('tab',{name:/Visual Identity/}).and(page.locator('[aria-selected="true"]')).waitFor();
  const actions=page.getByRole('region',{name:'Creative plan actions'});
  const artDirection=page.getByText('Project Art Direction',{exact:true}).locator('..');
  const artPanel=artDirection.locator('..');
  const refineArt=artPanel.getByRole('button',{name:'Refine visual guidance with AI'});
  await artDirection.getByRole('heading',{name:'Project Art Direction'}).click();
  await refineArt.waitFor();
  for(const width of [1024,1738]){
    await page.setViewportSize({width,height:640});
    for(const scrollTo of [0,160]){
      const layout=await actions.evaluate((footer,top)=>{
        window.scrollTo(0,top);
        return {position:getComputedStyle(footer).position,scrollY:window.scrollY,
          bottom:Math.round(window.innerHeight-footer.getBoundingClientRect().bottom),
          fits:footer.scrollWidth<=footer.clientWidth};
      },scrollTo);
      assert.deepEqual(layout,{position:'sticky',scrollY:scrollTo,bottom:12,fits:true},`Visual Identity at ${width}px, scroll ${scrollTo}px`);
    }
  }
  await page.setViewportSize({width:390,height:844});
  assert.equal(await actions.evaluate(footer=>getComputedStyle(footer).position),'relative');
  await page.setViewportSize({width:1440,height:800});
  assert.equal(await actions.getByRole('button',{name:'Refine visual guidance with AI'}).count(),0);
  assert.equal(await artPanel.getByRole('button',{name:'Lock identity or style'}).isDisabled(),true);
  const approveAll=actions.getByRole('button',{name:'Approve all visual specifications'});
  await assertFilled(approveAll);
  await assertFilled(artDirection.getByRole('button',{name:'Approve',exact:true}));
  await approveAll.click();
  assert.equal(await approveAll.isDisabled(),true);
  await assertFilled(approveAll);
  await actions.getByRole('button',{name:'Save Visual Identity'}).click();
  await page.getByRole('tab',{name:/Scene & Shot Planning/}).click();
  for(const name of ['Generate missing scenes','Regenerate all scenes','Generate selected scene','Approve all scenes']){
    await assertFilled(page.getByRole('button',{name,exact:true}));
  }
  const scenePlan=page.getByRole('region',{name:'Scenes & Shots',exact:true});
  const selectedScene=scenePlan.getByRole('region',{name:'Selected scene plan approval'});
  const allScenes=scenePlan.getByRole('region',{name:'All scenes'});
  await selectedScene.getByRole('button',{name:'Generate selected scene'}).waitFor();
  await selectedScene.getByRole('button',{name:'Reuse saved response for selected scene'}).waitFor();
  await allScenes.getByRole('button',{name:'Generate missing scenes'}).waitFor();
  const panelPosition=async()=>({
    selected:await selectedScene.boundingBox(),
    all:await allScenes.boundingBox(),
  });
  const desktop=await panelPosition();
  assert.ok(desktop.all.x>=desktop.selected.x+desktop.selected.width);
  assert.ok(Math.abs(desktop.all.y-desktop.selected.y)<1);
  await page.setViewportSize({width:390,height:844});
  const phone=await panelPosition();
  assert.ok(phone.all.y>=phone.selected.y+phone.selected.height);
  assert.ok(await scenePlan.evaluate(el=>el.scrollWidth<=el.clientWidth));
});

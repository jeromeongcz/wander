// Check video: every shot with its own checklist, fixes, taking them back, the AI look, and approving, without leaving Video Production.
import assert from 'node:assert/strict';
import test from 'node:test';
import {chromium} from 'playwright-core';
import {synthAmbience} from '../app/server/audio/engine.mjs';
import {stickProject} from './helpers/stick-project.mjs';
import {shotSigns} from '../app/shared/video-check.ts';

for(const [where,viewport] of [['phone',{width:390,height:844}],['computer',{width:1366,height:850}]])test('the video is checked shot by shot and put right, on a '+where,{timeout:120_000},async t=>{
  const good={place:'good',subjects:'good',action:'good',clarity:'good',continuity:'good',details:'good',problems:[]};let looks=0,n=0;
  const f=await stickProject(t,{shots:2,narration:'Mira laughed on the long way home tonight',onLook:async()=>{looks++;return {shots:[{shot:1,...good},{shot:2,...good,details:'problem',problems:[{check:'details',what:'The tree is too small beside Mira.',fix:'Make the tree bigger.'}]}]};}});
  const base=`/projects/${f.id}/sequences`,stages=async()=>(await f.ok(base)).shots.map(q=>q.stage),laughs=async()=>(await stages()).flatMap(s=>s.actions).filter(a=>a.kind==='laugh').length,approved=async()=>(await f.ok(base)).approvals.shots.map(q=>q.approved);
  const local=(await f.ok('/state')).scenes.find(s=>s.project_id===f.id).id,send=async(path,type,name,body)=>{const r=await fetch(f.url+'/api'+path,{method:'POST',headers:{'x-wanderer':'1','content-type':type,'x-file-name':encodeURIComponent(name)},body});assert.equal(r.status,201);return r.json();};
  const record=async(sequenceId,seconds)=>{const known=new Set((await f.ok('/state')).assets.map(a=>a.id));await send('/scenes/'+local+'/sound/import/effect','audio/wav','take'+n,synthAmbience(seconds+(n++)*.001));
    const sourceId=(await f.ok('/state')).assets.find(a=>!known.has(a.id)&&a.mime==='audio/wav').id,{id}=await f.ok(base+'/audio',{sourceId,sequenceId},202);for(let i=0;i<400&&(await f.ok('/state')).jobs.find(j=>j.id===id)?.state==='running';i++)await new Promise(r=>setTimeout(r,25));};
  for(const a of (await f.ok(base)).audio)if(!a.hasAudio)await record(a.id,2);
  await f.compose();await f.ok(`/projects/${f.id}/video-check`,{kept:[]});const before=await stages();assert.equal(await laughs(),0);
  const browser=await chromium.launch({executablePath:process.env.WANDERER_BROWSER,args:['--no-sandbox']});t.after(()=>browser.close());
  const page=await browser.newPage({viewport}),errors=[];page.on('pageerror',e=>errors.push(e.message));page.setDefaultTimeout(15_000);const shot=async name=>{if(process.env.ACCEPT_OUT)await page.screenshot({path:`${process.env.ACCEPT_OUT}/video-check-${where}-${name}.png`});};
  await page.goto(f.url+'/#project='+f.id,{waitUntil:'domcontentloaded'});await page.getByRole('navigation',{name:'Production steps'}).getByRole('button',{name:/Video Production/}).click();
  await page.getByRole('button',{name:'Check video'}).click();const box=page.getByRole('dialog',{name:'Check video'}),rows=box.locator('.video-check-shot'),go=box.getByRole('button',{name:'Continue to Publish & Export'}),line=(n,name)=>rows.nth(n).getByRole('listitem',{name});
  // This little story has a place without a design and seconds without words. Both are meant, so they are kept and no longer counted.
  await box.getByText('2 shots of 2 could be better.').waitFor();for(const [n,text] of [[0,'has no design'],[1,'Nobody speaks']]){await rows.nth(n).locator('summary').click();await rows.nth(n).locator('.video-check-problems li').filter({hasText:text}).getByRole('button',{name:'Keep as it is'}).click();await rows.nth(n).locator('summary').click();}
  await box.getByText('1 shot of 2 could be better.').waitFor().catch(async e=>{await shot('failed');throw new Error((await box.innerText()).slice(0,900)+e.message);});assert.equal(await rows.count(),2);await shot('list');assert.ok(await go.isDisabled(),'Publish & Export waits for the check');
  // Each shot has the whole checklist and its own pictures; what only an AI can judge is not called good.
  await rows.nth(0).locator('summary').click();assert.equal(await rows.nth(0).locator('.check-line').count(),8);await line(0,'The place fits the story: Not checked').waitFor();await line(0,'Actions and feelings fit the words: Look again').getByText('nobody laughs').waitFor();
  assert.ok(await rows.nth(0).locator('.video-check-picture').evaluate(i=>i.naturalWidth>100));await shot('shot');

  // A fix keeps the popup open although the shot now waits for approval; taking it back gives the very same shot.
  await line(0,'Actions and feelings fit the words: Look again').getByRole('button',{name:'Fix',exact:true}).click();await box.getByText('Nothing wrong found on this device.').waitFor();assert.equal(await laughs(),1);assert.deepEqual(await approved(),[false,false],'the shot after it is looked at again too');
  await box.getByRole('button',{name:'Undo shot changes'}).click();await box.getByText('1 shot of 2 could be better.').waitFor();assert.deepEqual(await stages(),before);
  await box.getByRole('button',{name:'Fix all (1)'}).click();await box.getByText('Nothing wrong found on this device.').waitFor();assert.equal(await laughs(),1);

  // The AI is asked only after a yes. What it says about a size is on that shot's own line, with a way to change it.
  await box.getByRole('button',{name:/AI look \(1 request\)/}).click();const asked=page.getByRole('dialog',{name:'Let the AI look at your shots?'});await asked.getByRole('button',{name:'Yes, use AI'}).click();
  await box.getByText('1 shot of 2 could be better.').waitFor({timeout:30_000});assert.equal(looks,1);await rows.nth(1).locator('summary').click();await line(1,'Things are the right size: Look again').getByText('The tree is too small beside Mira.').waitFor();
  await line(1,'The place fits the story: Passed').waitFor();await line(1,'Things are the right size: Look again').getByRole('button',{name:'Fix with AI'}).waitFor();await shot('ai');
  await line(1,'Things are the right size: Look again').getByRole('button',{name:'Change by hand'}).click();await page.getByRole('button',{name:'Back to the list'}).click();

  // Approving here opens the way to the export again.
  await box.getByText('2 shots need your approval').waitFor();await box.getByRole('button',{name:'Watch and approve'}).click();for(const name of ['Walk','Walk 2']){await page.getByRole('dialog',{name,exact:true}).getByRole('button',{name:'Approve shot'}).click();}
  await rows.first().waitFor();await box.locator('.video-check-approve').waitFor({state:'detached'});assert.deepEqual(await approved(),[true,true]);

  // One thing is still open, so Publish & Export stays closed until it is fixed or kept. After that it opens, and next time it opens at once.
  assert.ok(await go.isDisabled());await shot('locked');if(!await rows.nth(1).evaluate(e=>e.open))await rows.nth(1).locator('summary').click();await line(1,'Things are the right size: Look again').getByRole('button',{name:'Keep as it is'}).click();await box.getByRole('button',{name:'Show what I kept (3)'}).waitFor();await go.click();
  const steps=page.getByRole('navigation',{name:'Production steps'}),at=name=>page.waitForFunction(name=>document.querySelector('.stepper button[aria-current=step]')?.textContent?.includes(name),name);await at('Publish & Export');await box.waitFor({state:'detached'});
  // The server knows it too, so the export is not refused for the check.
  const {passed}=await f.ok(`/projects/${f.id}/video-check`,{passed:[...shotSigns(await f.ok(base)).values()].join()});assert.equal(passed,true);
  await steps.getByRole('button',{name:/Video Production/}).click();await at('Video Production');await steps.getByRole('button',{name:/Publish & Export/}).click();await at('Publish & Export');assert.equal(looks,1);
  
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'nothing runs off the screen');assert.deepEqual(errors,[]);
});

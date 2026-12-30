// A video that already passed Check video, as after Create with AI, is not gone through again when its window is opened.
// Check video: every shot with its own checklist, fixes, taking them back, the AI look, and approving, without leaving Video Production.
import assert from 'node:assert/strict';
import test from 'node:test';
import {chromium} from 'playwright-core';
import {synthAmbience} from '../app/server/audio/engine.mjs';
import {stickProject} from './helpers/stick-project.mjs';
import {shotSigns} from '../app/shared/video-check.ts';

import {videoFindings,findingKey} from '../app/shared/video-check.ts';
test('passed stays passed',{timeout:120_000},async t=>{const viewport={width:1366,height:850};
  const good={place:'good',subjects:'good',action:'good',clarity:'good',continuity:'good',details:'good',problems:[]};let looks=0,n=0;
  const f=await stickProject(t,{shots:2,narration:'Mira laughed on the long way home tonight',onLook:async()=>{looks++;return {shots:[{shot:1,...good},{shot:2,...good,details:'problem',problems:[{check:'details',what:'The tree is too small beside Mira.',fix:'Make the tree bigger.'}]}]};}});
  const base=`/projects/${f.id}/sequences`,stages=async()=>(await f.ok(base)).shots.map(q=>q.stage),laughs=async()=>(await stages()).flatMap(s=>s.actions).filter(a=>a.kind==='laugh').length,approved=async()=>(await f.ok(base)).approvals.shots.map(q=>q.approved);
  const local=(await f.ok('/state')).scenes.find(s=>s.project_id===f.id).id,send=async(path,type,name,body)=>{const r=await fetch(f.url+'/api'+path,{method:'POST',headers:{'x-wanderer':'1','content-type':type,'x-file-name':encodeURIComponent(name)},body});assert.equal(r.status,201);return r.json();};
  const record=async(sequenceId,seconds)=>{const known=new Set((await f.ok('/state')).assets.map(a=>a.id));await send('/scenes/'+local+'/sound/import/effect','audio/wav','take'+n,synthAmbience(seconds+(n++)*.001));
    const sourceId=(await f.ok('/state')).assets.find(a=>!known.has(a.id)&&a.mime==='audio/wav').id,{id}=await f.ok(base+'/audio',{sourceId,sequenceId},202);for(let i=0;i<400&&(await f.ok('/state')).jobs.find(j=>j.id===id)?.state==='running';i++)await new Promise(r=>setTimeout(r,25));};
  for(const a of (await f.ok(base)).audio)if(!a.hasAudio)await record(a.id,2);
  await f.compose();await f.ok(`/projects/${f.id}/video-check`,{kept:[]});const before=await stages();assert.equal(await laughs(),0);
  const s=await f.ok(base);await f.ok('/projects/'+f.id+'/video-check',{kept:videoFindings(s,{}).map(findingKey)});
  await f.ok('/projects/'+f.id+'/video-check',{passed:[...shotSigns(await f.ok(base)).values()].join()});
  const browser=await chromium.launch({executablePath:process.env.WANDERER_BROWSER,args:['--no-sandbox']});t.after(()=>browser.close());
  const page=await browser.newPage({viewport});page.setDefaultTimeout(15_000);
  await page.goto(f.url+'/#project='+f.id,{waitUntil:'domcontentloaded'});await page.getByRole('navigation',{name:'Production steps'}).getByRole('button',{name:/Video Production/}).click();
  await page.getByRole('button',{name:'Check video'}).click();const box=page.getByRole('dialog',{name:'Check video'});
  await box.getByText('This video passed the check as it is now.').waitFor();await page.waitForTimeout(2000);
  assert.equal(await box.getByText('Not checked',{exact:true}).count(),0);assert.equal(await box.getByRole('progressbar').count(),0);
});

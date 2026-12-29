// Projects → Export the video: it only exports what was checked, and an export that finds something says so and changes nothing. The renderer is a stand-in.
import assert from 'node:assert/strict';
import test from 'node:test';
import {writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {DatabaseSync} from 'node:sqlite';
import {chromium} from 'playwright-core';
import {stickProject} from './helpers/stick-project.mjs';

test('a finished video is exported with one press, without the AI',{timeout:110_000},async t=>{
  const asked=[],renderer=async(manifest,{dir})=>{const destination=join(dir,'result.mp4');await writeFile(destination,JSON.stringify(manifest.scenes.length));return {destination,srt:null,width:1280,height:720,seconds:8,frames:240,audio:false};};
  const f=await stickProject(t,{shots:2,onPrompt:p=>asked.push(p),server:{renderer}});await f.compose();
  // A run that stopped before the export, as its row looks.
  const db=new DatabaseSync(join(f.dir,'wanderer.sqlite'));db.prepare('INSERT INTO autopilot_runs(project_id,state,step,detail,requests,budget,log,export_id,created,updated) VALUES (?,?,?,?,?,?,?,?,?,?)').run(f.id,'completed','approve','Every shot passed Check video.',3,9,'[]',null,1,1);db.close();
  const browser=await chromium.launch({executablePath:process.env.WANDERER_BROWSER,args:['--no-sandbox']});t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width:390,height:844}}),errors=[];page.on('pageerror',e=>errors.push(e.message));page.setDefaultTimeout(20_000);
  const before=asked.length,stages=JSON.stringify((await f.ok(`/projects/${f.id}/sequences`)).shots.map(q=>q.stage)),mine=async()=>(await f.ok('/state')).autopilot.find(r=>r.projectId===f.id);
  await page.goto(f.url+'/',{waitUntil:'domcontentloaded'});await page.getByRole('navigation',{name:'Main navigation'}).getByRole('button',{name:'Projects'}).click();
  const tile=page.locator('.project-tile').first();await tile.getByRole('button',{name:'Export the video'}).click();
  await tile.getByRole('link',{name:'Watch the video'}).waitFor();assert.equal(await page.getByRole('dialog').count(),0,'nothing to agree to: no AI is asked');assert.ok((await mine()).exportId);
  // Something is open again: it is said, nothing is exported or changed, and the same button tries again.
  await f.ok(`/projects/${f.id}/video-check`,{kept:[]});await tile.getByRole('button',{name:'Export again'}).click();
  await tile.getByText(/Not exported: .*press Export the video/).waitFor({timeout:60_000});await tile.getByRole('button',{name:'Export the video'}).waitFor();await tile.getByRole('button',{name:'Let the AI fix it'}).waitFor();
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'no sideways scrolling');
  if(process.env.ACCEPT_OUT)await tile.screenshot({path:process.env.ACCEPT_OUT+'/export-only-390.png'});
  assert.equal(asked.length,before);assert.equal(JSON.stringify((await f.ok(`/projects/${f.id}/sequences`)).shots.map(q=>q.stage)),stages);assert.deepEqual(errors,[]);
});

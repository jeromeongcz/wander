// Two videos made by the AI at the same time, to two real MP4s. The AI is a stand-in; the voices, the hidden browser and the exports are real.
import assert from 'node:assert/strict';
import test from 'node:test';
import {monitorEventLoopDelay} from 'node:perf_hooks';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {chromium} from 'playwright-core';
import {start} from '../app/server/index.mjs';
import {configDefault} from '../app/server/creative/schema.mjs';
import {stickAdapter} from './helpers/stick-project.mjs';

test('two videos are made together, and a third has to wait',{timeout:600_000},async t=>{
  const good={place:'good',subjects:'good',action:'good',clarity:'good',continuity:'good',details:'good',problems:[]},plain=stickAdapter({described:true,scenes:1,seconds:6,narration:'Umuwi si Mira.',onLook:async()=>({shots:[{shot:1,...good}]})});
  let now=0,most=0,both;const met=new Promise(r=>{both=r;});
  // The first two questions wait for each other, so they can only be answered when both videos may ask at once.
  const adapter={...plain,generate:async(...a)=>{now++;most=Math.max(most,now);if(now===2)both();try{await met;return await plain.generate(...a);}finally{now--;}}};
  const dir=await mkdtemp(join(tmpdir(),'two-videos-')),server=await start({port:0,dir,creativeAdapters:{Codex:adapter}});
  t.after(async()=>{await server.close();await rm(dir,{recursive:true,force:true}).catch(()=>{});});
  const url=`http://127.0.0.1:${server.port}`,ok=async(path,body)=>{const r=await fetch(url+'/api'+path,body===undefined?undefined:{method:'POST',headers:{'x-wanderer':'1','content-type':'application/json'},body:JSON.stringify(body)}),v=await r.json();assert.ok(r.status<300,path+' '+JSON.stringify(v).slice(0,300));return v;};
  await ok('/ai/routes',{default:{provider:'Codex',model:'fixture',reasoning:'default'},overrides:{}});
  const ids={};for(const title of ['Una','Ikalawa','Ikatlo'])ids[title]=(await ok('/projects',{title,kind:'Original short story',format:'16:9',premise:'Mira walks home.',config:{...configDefault,duration:6,sceneCount:1,renderingStyle:'Storytime Stickman',details:{research:'disabled',fields:{}}}})).id;
  const browser=await chromium.launch({executablePath:process.env.WANDERER_BROWSER,args:['--no-sandbox']});t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width:1280,height:900}}),errors=[];page.on('pageerror',e=>errors.push(e.message));page.setDefaultTimeout(30_000);
  await page.goto(url+'/',{waitUntil:'domcontentloaded'});await page.getByRole('navigation',{name:'Main navigation'}).getByRole('button',{name:'Projects'}).click();
  const tile=name=>page.locator('.project-tile').filter({hasText:name}),press=name=>tile(name).getByRole('button',{name:'Create with AI'});
  await press('Una').click();await page.getByRole('button',{name:'Yes, make it'}).click();await tile('Una').getByRole('button',{name:'Cancel'}).waitFor();
  assert.equal(await press('Ikalawa').isEnabled(),true,'a second video can start');
  await press('Ikalawa').click();await page.getByRole('button',{name:'Yes, make it'}).click();await tile('Ikalawa').getByRole('button',{name:'Cancel'}).waitFor();
  await page.waitForFunction(()=>[...document.querySelectorAll('.project-tile button')].some(b=>b.title==='Two videos are already being made.'&&b.disabled));
  if(process.env.ACCEPT_OUT)await page.screenshot({path:process.env.ACCEPT_OUT+'/two-running.png'});
  let runs,resets=0;const delay=monitorEventLoopDelay();delay.enable();t.after(()=>t.diagnostic(`longest pause ${Math.round(delay.max/1e6)} ms, connections read again ${resets}`));
  for(const end=Date.now()+500_000;Date.now()<end;await new Promise(r=>setTimeout(r,500))){
    // The server shares this process: after a long pause a kept connection may be closed just as it is used again. Reading once more is safe.
    runs=(await ok('/state').catch(e=>{if(e.cause?.code!=='ECONNRESET')throw e;resets++;return ok('/state');})).autopilot;if(runs.length===2&&runs.every(r=>r.state!=='running'))break;}
  for(const r of runs)assert.equal(r.state,'completed',JSON.stringify(r).slice(0,900));assert.equal(most,2);
  for(const r of runs)assert.equal((await fetch(url+'/api/exports/'+r.exportId+'/mp4')).status,200);
  assert.notEqual(runs[0].exportId,runs[1].exportId);await tile('Una').getByRole('link',{name:'Watch the video'}).waitFor();await tile('Ikalawa').getByRole('link',{name:'Watch the video'}).waitFor();
  if(process.env.ACCEPT_OUT)await page.screenshot({path:process.env.ACCEPT_OUT+'/two-done.png'});assert.deepEqual(errors,[]);
});

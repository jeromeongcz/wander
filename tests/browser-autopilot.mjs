// Create with AI: from only an idea to a rendered MP4. The AI is a stand-in; the voices, the hidden browser and the export are real.
import assert from 'node:assert/strict';
import test from 'node:test';
import {execFileSync} from 'node:child_process';
import {mkdtemp,rm,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {chromium} from 'playwright-core';
import {start} from '../app/server/index.mjs';
import {configDefault} from '../app/server/creative/schema.mjs';
import {stickAdapter} from './helpers/stick-project.mjs';

const route={provider:'Codex',model:'fixture',reasoning:'default'},good={place:'good',subjects:'good',action:'good',clarity:'good',continuity:'good',details:'good',problems:[]};
async function idea(t,{adapter,scenes=2,duration=12}={}){
  const dir=await mkdtemp(join(tmpdir(),'autopilot-')),server=await start({port:0,dir,creativeAdapters:{Codex:adapter}});
  t.after(async()=>{await server.close();await rm(dir,{recursive:true,force:true}).catch(()=>{});});
  const url=`http://127.0.0.1:${server.port}`,call=async(path,body)=>{const r=await fetch(url+'/api'+path,body===undefined?undefined:{method:'POST',headers:{'x-wanderer':'1','content-type':'application/json'},body:JSON.stringify(body)});return {status:r.status,body:await r.json()};};
  const ok=async(path,body)=>{const r=await call(path,body);assert.ok(r.status<300,path+' '+JSON.stringify(r.body).slice(0,300));return r.body;};
  await ok('/ai/routes',{default:route,overrides:{}});
  const {id}=await ok('/projects',{title:'Pauwi',kind:'Original short story',format:'16:9',premise:'Mira walks home for Christmas.',config:{...configDefault,duration,sceneCount:scenes,renderingStyle:'Storytime Stickman',details:{research:'disabled',fields:{}}}});
  const mine=async()=>(await ok('/state')).autopilot.find(r=>r.projectId===id);
  const settled=async(limit=240_000)=>{for(const until=Date.now()+limit;Date.now()<until;await new Promise(r=>setTimeout(r,500))){const run=await mine();if(run&&run.state!=='running')return run;}assert.fail('still running: '+JSON.stringify(await mine()));};
  return {url,call,ok,id,mine,settled,dir};
}

test('one press takes an idea to a finished video, fixing what the AI look found',{timeout:420_000},async t=>{
  const asked=[];let looks=0;
  const adapter=stickAdapter({wide:true,described:true,scenes:2,seconds:6,narration:'Umuwi si Mira.',onPrompt:p=>asked.push(p),onLook:async(_p,images)=>{looks++;assert.ok(images.length>=1);
    return {shots:[looks===1?{shot:1,...good,place:'problem',problems:[{check:'place',what:'She is in the wrong place.',fix:'Move her to the road.'}]}:{shot:1,...good}]};}});
  const f=await idea(t,{adapter}),browser=await chromium.launch({executablePath:process.env.WANDERER_BROWSER,args:['--no-sandbox']});t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width:390,height:844}}),errors=[];page.on('pageerror',e=>errors.push(e.message));page.setDefaultTimeout(20_000);
  const shot=async name=>{if(process.env.ACCEPT_OUT)await page.screenshot({path:process.env.ACCEPT_OUT+'/auto-'+name+'.png'});};
  // Nothing starts without the number of requests the person saw.
  const plan=await f.ok(`/projects/${f.id}/autopilot`);assert.equal(plan.problem,'');assert.equal(plan.scenes,2);assert.ok(plan.budget>=plan.likely);
  assert.equal((await f.call(`/projects/${f.id}/autopilot`,{budget:plan.budget})).status,400);assert.equal((await f.call(`/projects/${f.id}/autopilot`,{confirm:true,budget:1})).status,409);assert.equal(asked.length,0);

  await page.goto(f.url+'/',{waitUntil:'domcontentloaded'});await page.getByRole('navigation',{name:'Main navigation'}).getByRole('button',{name:'Projects'}).click();
  const tile=page.locator('.project-tile').filter({hasText:'Pauwi'});await tile.getByRole('button',{name:'Create with AI'}).click();
  const dialog=page.getByRole('dialog',{name:'Let the AI make this video?'});await dialog.getByText(`Up to ${plan.budget} AI requests`,{exact:false}).waitFor();await shot('ask');await dialog.getByRole('button',{name:'Cancel'}).click();assert.equal(asked.length,0);
  await tile.getByRole('button',{name:'Create with AI'}).click();await dialog.getByRole('button',{name:'Yes, make it'}).click();await tile.getByRole('button',{name:'Cancel'}).waitFor();await shot('running');
  // The run deals with each AI answer itself: no popup asks the person to do something about one.
  await page.evaluate(()=>{window.__popups=0;new MutationObserver(()=>{if(document.querySelector('.job-toast'))window.__popups++;}).observe(document.body,{childList:true,subtree:true});});
  const done=await f.settled();assert.equal(done.state,'completed',JSON.stringify(done));assert.ok(done.requests<=plan.budget);assert.equal(await page.evaluate(()=>window.__popups),0);
  await tile.getByRole('link',{name:'Watch the video'}).waitFor();await shot('done');assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);

  // The result is a real video with picture, sound and music, and everything on the way was approved.
  const file=join(f.dir,'out.mp4');await writeFile(file,Buffer.from(await (await fetch(f.url+'/api/exports/'+done.exportId+'/mp4')).arrayBuffer()));
  const info=JSON.parse(execFileSync('ffprobe',['-v','error','-show_streams','-show_format','-of','json',file]));assert.deepEqual(info.streams.map(s=>s.codec_type).sort(),['audio','video']);assert.ok(Math.abs(Number(info.format.duration)-(await f.ok('/state')).creative[f.id].config.duration)<1,info.format.duration);
  const state=await f.ok('/state');assert.deepEqual([state.gates[f.id].plan,state.gates[f.id].visuals,state.gates[f.id].compose],[true,true,true]);
  assert.match((await (await fetch(f.url+`/api/projects/${f.id}/music`)).json()).name,/Made by WanderHub · christmas/);
  assert.ok(asked.some(p=>/wrong place/.test(p)&&/Refine ONLY the selected shot/.test(p)),'the remark became a change request');assert.ok(done.log.some(l=>l.step==='look'&&/Changed/.test(l.text)),JSON.stringify(done.log));

  // Pressed again there is nothing to pay for: it only renders, and the same video is reused.
  const before=asked.length,again=await f.ok(`/projects/${f.id}/autopilot`);await f.ok(`/projects/${f.id}/autopilot`,{confirm:true,budget:again.budget});const second=await f.settled();
  assert.equal(second.state,'completed',JSON.stringify(second));assert.ok(asked.length-before<=1,'only the changed scene may be looked at again: '+(asked.length-before));
  assert.deepEqual(errors,[]);
});

test('a face the picture never shows is brought into view without asking the AI',{timeout:300_000},async t=>{
  // She floats above a wide picture, so only the sky and her feet are in it.
  const asked=[],adapter=stickAdapter({wide:true,described:true,scenes:1,seconds:6,onPrompt:p=>asked.push(p),onLook:async()=>({shots:[{shot:1,...good}]}),
    stageOf:stage=>({...stage,shot:'wide',actors:[{...stage.actors[0],x:0,y:4}],actions:[{subject:stage.actors[0].id,kind:'smile',start:0,duration:6}]})});
  const f=await idea(t,{adapter,scenes:1,duration:6}),plan=await f.ok(`/projects/${f.id}/autopilot`);await f.ok(`/projects/${f.id}/autopilot`,{confirm:true,budget:plan.budget,stopBeforeExport:true});
  const done=await f.settled();assert.equal(done.state,'completed',JSON.stringify(done));assert.ok(done.log.some(l=>l.step==='check'&&/Reframed 1 shot so the face can be seen/.test(l.text)),JSON.stringify(done.log));
  assert.ok(!asked.some(p=>/Refine ONLY/.test(p)),'no AI request was used for it');
});

test('a run stops with a reason, can be cancelled, and goes on from where it was',{timeout:240_000},async t=>{
  let broken=true,waiting=null;const asked=[];
  const adapter=stickAdapter({wide:true,described:true,scenes:1,seconds:6,onPrompt:p=>asked.push(p),onLook:async()=>({shots:[{shot:1,...good}]}),gate:async()=>{if(broken)throw new Error('offline');if(waiting)await waiting;}});
  const f=await idea(t,{adapter,scenes:1,duration:6}),go=async()=>{const plan=await f.ok(`/projects/${f.id}/autopilot`);await f.ok(`/projects/${f.id}/autopilot`,{confirm:true,budget:plan.budget,stopBeforeExport:true});};
  // A place that cannot be drawn does not end the run early, but the video does not pass Check video, and the run says which shot it is.
  await go();const first=await f.settled();assert.equal(first.state,'stopped',JSON.stringify(first));assert.equal(first.step,'video');assert.match(first.detail,/Not exported: .*has no design/);assert.ok(first.log.some(l=>/not drawn/.test(l.text)));
  const written=asked.filter(p=>/complete narrative and script/.test(p)).length;assert.equal(written,1);
  // Now the drawing works but never ends: Cancel stops it and keeps the rest.
  broken=false;let release;waiting=new Promise(r=>{release=r;});await go();
  for(let i=0;i<60&&(await f.mine()).step!=='references';i++)await new Promise(r=>setTimeout(r,200));await new Promise(r=>setTimeout(r,800));
  assert.deepEqual(await f.ok(`/projects/${f.id}/autopilot/cancel`,{}),{cancelled:true});release();waiting=null;const stopped=await f.settled();assert.equal(stopped.state,'cancelled');
  await go();assert.equal((await f.settled()).state,'completed');assert.equal(asked.filter(p=>/complete narrative and script/.test(p)).length,1,'the story is not written twice');
});

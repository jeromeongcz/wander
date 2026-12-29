// The teaser on a phone: the AI picks it on a tap, it plays first in Video Production and in the exported video, and nowhere else.
import assert from 'node:assert/strict';
import test from 'node:test';
import {execFileSync} from 'node:child_process';
import {join} from 'node:path';
import {chromium} from 'playwright-core';
import {stickProject} from './helpers/stick-project.mjs';
import {passVideoCheck} from './helpers/pass-video-check.mjs';

test('the AI picks a teaser, it plays before the story, and it can be changed or turned off',{timeout:300_000},async t=>{
  const asked=[];let answer={shot:99,reason:'x'};
  const f=await stickProject(t,{shots:4,onTeaser:async prompt=>{asked.push(prompt);return answer;}}),base=`/projects/${f.id}/sequences`,path=`/projects/${f.id}/teaser`,ids=(await f.ok(base)).shots.map(q=>q.id);
  const sheet=await f.ok(base);await f.ok(base+'/approve-all-shots',{fps:30,expectedVersions:Object.fromEntries(sheet.approvals.shots.map(q=>[q.id,q.fingerprint]))});
  const browser=await chromium.launch({executablePath:process.env.WANDERER_BROWSER,args:['--no-sandbox','--autoplay-policy=no-user-gesture-required']});t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width:390,height:844}}),errors=[];page.on('pageerror',e=>errors.push(e.message));page.setDefaultTimeout(20_000);
  const shot=async name=>{if(process.env.ACCEPT_OUT)await page.screenshot({path:process.env.ACCEPT_OUT+'/teaser-'+name+'.png'});};
  await page.goto(f.url+'/#project='+f.id,{waitUntil:'domcontentloaded'});const steps=page.getByRole('navigation',{name:'Production steps'});await steps.getByRole('button',{name:/Video Production/}).click();
  const card=page.getByRole('region',{name:'Teaser'});await card.getByText('No teaser').waitFor();
  // Without a confirmation nothing is sent.
  assert.equal((await f.call(path+'/pick',{route:(await f.ok(path)).route})).status,400);
  const pick=card.getByRole('button',{name:/Let AI pick/}),ask=page.getByRole('dialog',{name:'Let the AI pick a teaser?'});
  await pick.click();await ask.getByText(/1 request/).waitFor();await shot('ask');await ask.getByRole('button',{name:'Cancel'}).click();assert.equal(asked.length,0);
  // A shot that does not exist changes nothing and says so.
  await pick.click();await ask.getByRole('button',{name:'Yes, use AI'}).click();await card.getByRole('alert').getByText(/did not name one of the shots/).waitFor();assert.equal((await f.ok(path)).shotId,null);
  answer={shot:2,reason:'You do not know yet if she gets home.'};await pick.click();await ask.getByRole('button',{name:'Yes, use AI'}).click();
  await card.getByText('You do not know yet if she gets home.').waitFor();await card.getByText(/Scene 1 · Shot 3/).first().waitFor();assert.equal(asked.length,2);assert.deepEqual([(await f.ok(path)).shotId,(await f.ok(path)).picked],[ids[2],'ai']);
  assert.match(asked[1],/"shot":1/);assert.ok(!asked[1].includes('"shot":3'),'only shots that do not give the ending away are offered');await shot('picked');

  // One scene can be played by itself, without the teaser.
  const parts=page.getByRole('group',{name:'Choose what to play'});await parts.getByRole('button').nth(1).click();await page.getByRole('button',{name:'Preview selected scene'}).click();await page.getByText('/ 8.00s').waitFor();await parts.getByRole('button',{name:/Whole video/}).click();
  await page.getByRole('button',{name:'Preview all scenes'}).click();const player=page.locator('[aria-label="Sequence preview"]');await player.getByText('/ 10.00s').waitFor();
  assert.equal((await f.ok(base+'/preview',{all:true,fps:30})).seconds,8,'Scene Production plays the story only');
  const whole=await f.ok(base+'/preview',{all:true,fps:30,composition:true,titles:{intro:{text:'Pauwi',seconds:2},outro:{text:'',seconds:2}}});
  assert.deepEqual([whole.seconds,whole.shots[0].id,whole.shots[0].playStart,whole.titles.start,whole.titles.leadSeconds,whole.shots[1].playStart],[12,'teaser',0,2,2,4]);
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);

  await f.ok(`/projects/${f.id}/compose/approve`,{fps:30});
  await passVideoCheck(f.call,f.id);
  const made=async()=>{const {id}=await f.ok(`/projects/${f.id}/export`,{resolution:'720p',fps:30,quality:'draft',captions:'embedded',transition:'Cut',sceneId:null},202);
    for(let i=0;i<600;i++){const e=(await f.ok('/state')).exports.find(x=>x.id===id);if(e?.state==='completed')return {id,seconds:e.result.seconds};assert.ok(!['failed','cancelled'].includes(e?.state),JSON.stringify(e));await new Promise(r=>setTimeout(r,300));}assert.fail('the export did not finish');};
  const first=await made();assert.equal(first.seconds,10);
  // The video opens with the third shot and shows the same moment again in the story.
  const still=at=>execFileSync('ffmpeg',['-v','error','-ss',String(at),'-i',join(f.dir,'exports',first.id+'.mp4'),'-frames:v','1','-vf','scale=64:36,format=gray','-f','rawvideo','-']),differs=(a,b)=>a.reduce((n,v,i)=>n+Math.abs(v-b[i]),0)/a.length;
  assert.ok(differs(still(1),still(7))<2,'the same picture in the teaser and in the story');assert.ok([...still(1.95)].every(v=>v<70),'it ends in black');

  await card.getByRole('button',{name:'Change'}).click();await card.getByLabel('Teaser shot').selectOption(ids[1]);await card.getByText('Chosen by you').waitFor();assert.deepEqual([(await f.ok(path)).shotId,(await f.ok(path)).picked],[ids[1],'person']);
  await card.getByRole('button',{name:'Turn off'}).click();await card.getByText('No teaser').waitFor();assert.equal((await f.ok(path)).off,true);
  const second=await made();assert.equal(second.seconds,8);assert.equal(asked.length,2);assert.deepEqual(errors,[]);
});

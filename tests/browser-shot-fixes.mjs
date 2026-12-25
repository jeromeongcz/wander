// Fix with AI in Check shots, on a phone: one yes, progress, before and after, undo. The AI is a stand-in; the hidden check is the real one.
import assert from 'node:assert/strict';
import test from 'node:test';
import {chromium} from 'playwright-core';
import {stickProject} from './helpers/stick-project.mjs';

test('a remark of the AI look is fixed with one yes, shown before and after, and undone',{timeout:180_000},async t=>{
  const good={place:'good',subjects:'good',action:'good',clarity:'good',continuity:'good',details:'good',problems:[]},asked=[];
  const f=await stickProject(t,{shots:2,onPrompt:p=>asked.push(p),onLook:async()=>({shots:[{shot:1,...good,details:'problem',problems:[{check:'details',about:'shot',what:'Mira sits on nothing.',fix:'Put a bench under her.'}]},{shot:2,...good,details:'problem',problems:[{check:'details',about:'shot',what:'A cup floats.',fix:'Set it down.'}]}]})});
  const browser=await chromium.launch({executablePath:process.env.WANDERER_BROWSER,args:['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader']});t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width:390,height:844}}),errors=[];page.on('pageerror',e=>errors.push(e.message));page.setDefaultTimeout(20_000);
  const picture=async name=>{if(process.env.ACCEPT_OUT)await page.screenshot({path:process.env.ACCEPT_OUT+'/fix-'+name+'.png'});},stages=async()=>(await f.doc()).draft.scenes[0].production.shots.map(q=>q.stage);
  const was=await stages();
  await page.goto(f.url+'/#project='+f.id,{waitUntil:'domcontentloaded'});
  const first=page.getByRole('dialog',{name:'Approve this shot'});await first.waitFor();await first.getByRole('button',{name:'Close'}).click();
  const popup=page.getByRole('dialog',{name:'Ready for Video Production?'}),line=name=>popup.locator('.check-line').filter({hasText:name});
  await page.getByRole('region',{name:'Scene Production actions'}).getByRole('button',{name:'Check shots'}).click();await popup.getByRole('button',{name:'Check shots'}).click();
  await line('People stand apart').getByText('Passed').waitFor();await line('Everything shown is drawn').waitFor();
  await popup.getByRole('button',{name:/AI look \(1 request\)/}).click();await page.getByRole('dialog',{name:'Let the AI look at your shots?'}).getByRole('button',{name:'Yes, use AI'}).click();
  await line('The details look right').getByText('2 to look at').waitFor({timeout:30_000});await line('The details look right').locator('summary').click();await picture('remarks');

  // Nothing is sent before a yes, and the number of requests is shown.
  const all=popup.getByRole('button',{name:'Fix all with AI (3 requests)'}),sure=page.getByRole('dialog',{name:'Let the AI fix 3 things?'}),before=asked.length;
  await all.click();await sure.getByText('Up to 3 AI requests: 2 shots and 1 drawing.').waitFor();await picture('ask');await sure.getByRole('button',{name:'Cancel'}).click();assert.equal(asked.length,before);
  await all.click();await sure.getByRole('button',{name:'Yes, fix with AI'}).click();await popup.getByRole('button',{name:'Cancel'}).waitFor();await picture('running');
  assert.equal((await f.call(`/projects/${f.id}/autopilot`,{confirm:true,budget:1})).status,409,'Create with AI waits for it');
  const results=popup.locator('.fix-results');await results.getByText('0 fixed, 3 changed, 0 not fixed.').waitFor({timeout:45_000});
  assert.equal(asked.length,before+3);assert.ok((await f.doc()).draft.stickDesigns.models.some(m=>m.name==='Forest'),'the place nobody had designed is drawn');assert.ok(asked.some(p=>/Mira sits on nothing/.test(p)));assert.ok((await stages()).every((s,i)=>s.time==='sunset'&&was[i].time!=='sunset'));assert.ok((await f.doc()).approved,'the plan is approved again');

  await results.locator('summary').first().click();const one1=results.locator('li').filter({hasText:'Shot 1'});await one1.locator('summary').click();
  const look=name=>one1.getByRole('img',{name}).evaluate(c=>{const d=c.getContext('2d').getImageData(0,0,c.width,c.height).data;let n=0;for(let i=0;i<d.length;i+=40)n=(n*31+d[i])%1e9;return n;});
  await page.waitForTimeout(1500);const [one,two]=[await look(/before/),await look(/after/)];assert.ok(one&&two&&one!==two,'two different pictures');await picture('before-after');
  await one1.getByRole('button',{name:'Undo'}).click();await results.getByText('Undone',{exact:true}).waitFor({timeout:30_000});
  assert.deepEqual((await stages())[0],was[0]);assert.equal((await stages())[1].time,'sunset');assert.ok((await f.doc()).approved);
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);assert.deepEqual(errors,[]);
});

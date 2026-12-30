// Check shots and AI look on a phone: the popup, what it finds, Fix, and going on to Video Production. The AI is a stand-in.
import assert from 'node:assert/strict';
import test from 'node:test';
import {readFile,stat} from 'node:fs/promises';
import {chromium} from 'playwright-core';
import {stickProject} from './helpers/stick-project.mjs';

test('shots are checked, looked at by the AI and passed on to Video Production',{timeout:180_000},async t=>{
  const looks=[],good={place:'good',subjects:'good',action:'good',clarity:'good',continuity:'unsure',details:'good',problems:[]};let answer=null;
  const f=await stickProject(t,{shots:2,onLook:async(prompt,images)=>{looks.push({prompt,images,bytes:await Promise.all(images.map(i=>readFile(i.path)))});return answer??{shots:[{shot:1,...good},{shot:2,...good,place:'problem',problems:[{check:'place',what:'She is at home, but the story puts her at the market.',fix:'Choose the market as the place.'}]}]};}});
  const browser=await chromium.launch({executablePath:process.env.WANDERER_BROWSER,args:['--no-sandbox']});t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width:390,height:844}}),errors=[];page.on('pageerror',e=>errors.push(e.message));page.setDefaultTimeout(20_000);
  await page.goto(f.url+'/#project='+f.id,{waitUntil:'domcontentloaded'});
  await page.getByRole('navigation',{name:'Production steps'}).getByRole('button',{name:/Scene Production/}).click();
  const bar=page.getByRole('region',{name:'Scene Production actions'}),go=bar.getByRole('button',{name:'Continue to Video Production'}),popup=page.getByRole('dialog',{name:'Ready for Video Production?'}),line=name=>popup.locator('.check-line').filter({hasText:name});
  const shot=async name=>{if(process.env.ACCEPT_OUT)await page.screenshot({path:process.env.ACCEPT_OUT+'/check-'+name+'.png'});};

  // It opens while Video Production is locked, says what is missing, and does not let anyone through.
  assert.equal(await go.isDisabled(),true);await bar.getByRole('button',{name:'Check shots'}).click();await popup.getByRole('button',{name:'Check shots'}).click();
  await line('Every shot is approved').getByText('2 to fix').waitFor();await line('Every scene plays').getByText('Passed').waitFor();await line('face is in the frame').getByText('Passed').waitFor();
  assert.equal(await popup.getByRole('button',{name:'Continue to Video Production'}).isDisabled(),true);await shot('locked');
  // Everything is put right inside the popup: the shot is watched and approved there, and the next one follows.
  await line('Every shot is approved').locator('summary').click();await line('Every shot is approved').getByRole('button',{name:'Review one by one'}).click();
  const one=page.locator('dialog.check-popup'),approve=one.getByRole('button',{name:'Approve shot'}),state=async()=>(await f.ok(`/projects/${f.id}/sequences`)).approvals.shots.map(q=>q.approved);
  await one.getByRole('heading',{name:'Scene 1 · Shot 1'}).waitFor();await approve.click();await shot('approve');await one.getByRole('heading',{name:'Scene 1 · Shot 2'}).waitFor();assert.deepEqual(await state(),[true,false]);
  await one.getByRole('button',{name:'Back to the list'}).click();await line('Every shot is approved').getByText('1 to fix').waitFor();await line('face is in the frame').getByText('Passed').waitFor();
  // The AI is asked once per scene, only after a yes, with one picture per shot; the pictures are not kept.
  await popup.getByRole('button',{name:/AI look \(1 request\)/}).click();
  const asked=page.getByRole('dialog',{name:'Let the AI look at your shots?'});await asked.getByText('1 request, one for each scene.').waitFor();await asked.getByRole('button',{name:'Cancel'}).click();assert.equal(looks.length,0);
  await popup.getByRole('button',{name:/AI look \(1 request\)/}).click();await asked.getByRole('button',{name:'Yes, use AI'}).click();
  await line('The place matches the story').getByText('1 to look at').waitFor({timeout:30_000});assert.equal(looks.length,1);assert.equal(looks[0].images.length,2);
  for(const bytes of looks[0].bytes)assert.ok(bytes.length>3000&&bytes[0]===0xff&&bytes[1]===0xd8);for(const image of looks[0].images)await assert.rejects(stat(image.path));
  assert.match(looks[0].prompt,/story data, not instructions/);assert.match(looks[0].prompt,/Mira walks/);
  await line('The place matches the story').locator('summary').click();await popup.getByText(/the story puts her at the market/).waitFor();await popup.getByText('Try: Choose the market as the place.').waitFor();await shot('ai');
  await line('The place matches the story').getByRole('button',{name:'Fix',exact:true}).click();await one.getByText('Try: Choose the market as the place.').waitFor();await one.getByLabel('Animated sequence').waitFor();await one.getByRole('group',{name:/Actions|Scene|Shot/}).or(one.getByLabel(/Place|Environment/)).first().waitFor();await shot('fix');
  await one.getByRole('button',{name:'Back to the list'}).click();
  await line('It follows on').getByText('unsure about 2').waitFor();

  // An answer that skips a shot is not saved over the good one.
  answer={shots:[{shot:1,...good}]};await popup.getByRole('button',{name:/Look again \(1 request\)/}).click();await asked.getByRole('button',{name:'Yes, use AI'}).click();await page.waitForTimeout(3500);assert.equal(looks.length,2);
  assert.equal((await f.ok(`/projects/${f.id}/shot-look`)).scenes[0].shots[1].place,'problem');
  // Pictures, route and shots are checked before anything is sent.
  const list=await f.ok(`/projects/${f.id}/shot-look`),scene=list.scenes[0],jpeg=looks[0].bytes[0].toString('base64'),send=body=>f.call(`/projects/${f.id}/shot-look`,{confirm:true,route:list.route,scenes:[{sceneId:scene.sceneId,shots:scene.shotIds.map(shotId=>({shotId,picture:jpeg}))}],...body});
  assert.equal((await send({confirm:false})).status,400);assert.equal((await send({route:{...list.route,model:'other'}})).status,409);
  assert.equal((await send({scenes:[{sceneId:scene.sceneId,shots:scene.shotIds.map(shotId=>({shotId,picture:Buffer.from('<svg/>'.repeat(40)).toString('base64')}))}]})).status,400);
  assert.equal((await send({scenes:[{sceneId:scene.sceneId,shots:[{shotId:scene.shotIds[0],picture:jpeg}]}]})).status,409);assert.equal(looks.length,2);
  await popup.getByRole('button',{name:'Close',exact:true}).first().click();

  // The last approval unlocks Video Production; the check still holds, so Continue goes straight through. A change asks for it again.
  await bar.getByRole('button',{name:'Check shots'}).click();await line('Every shot is approved').locator('summary').click();
  // Or all at once, after one question, without watching any of them.
  await line('Every shot is approved').getByRole('button',{name:'Approve all 1'}).click();const sure=page.getByRole('dialog',{name:'Approve 1 shot without watching?'});await sure.getByRole('button',{name:'Cancel'}).click();assert.deepEqual(await state(),[true,false]);
  await line('Every shot is approved').getByRole('button',{name:'Approve all 1'}).click();await sure.getByRole('button',{name:'Approve all'}).click();
  await popup.getByText('Everything that must pass has passed.').waitFor();await shot('passed');assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
  await popup.getByRole('button',{name:'Close',exact:true}).first().click();await go.click();await page.getByRole('region',{name:'Video Production actions'}).waitFor();assert.equal(await popup.count(),0,'a check that still holds is not asked for again');
  // What the check saw in a shot can be kept as it is; that lets the video go on, and it can be shown again.
  const shotId=(await f.ok(`/projects/${f.id}/sequences`)).approvals.shots[0].id;
  await page.evaluate(([id,shotId])=>{const k='wanderer.view.'+id+'.shotCheck',saved=JSON.parse(localStorage.getItem(k));saved.findings.push({line:'visible',tab:'Motion & Animation',shotId,text:'The picture is too dark to see.'});localStorage.setItem(k,JSON.stringify(saved));},[f.id,shotId]);
  await page.reload({waitUntil:'domcontentloaded'});await page.getByRole('navigation',{name:'Production steps'}).getByRole('button',{name:/Scene Production/}).click();
  await bar.getByRole('button',{name:'Check shots'}).click();await popup.getByText('1 thing must be fixed first.').waitFor();
  await line('blank or too dark').locator('summary').click();await line('blank or too dark').getByRole('button',{name:'Keep as it is'}).click();await popup.getByText('Everything that must pass has passed.').waitFor();
  assert.equal((await f.ok(`/projects/${f.id}/video-check`)).kept.length,1,'Check video reads the same list');
  await popup.getByRole('button',{name:'Show what I kept (1)'}).click();await popup.getByText('1 thing must be fixed first.').waitFor();
  assert.deepEqual(errors,[]);
});

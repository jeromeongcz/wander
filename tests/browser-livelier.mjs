// At phone width: suggestions, the automatic acting switch, hand actions, built-in sounds and the few-words captions.
import assert from 'node:assert/strict';
import test from 'node:test';
import {chromium} from 'playwright-core';
import {stickProject} from './helpers/stick-project.mjs';



test('suggestions, acting, hand actions, sounds and captions work on a phone screen',async t=>{
  const slip={id:'slip1',name:'Remittance receipt',category:'object',shapes:[{type:'rect',color:'#fff4de',points:[-1,0,1,2.6],width:0,glow:false}],parts:[],seats:[]};
  const f=await stickProject(t,{narration:'I walk home with the receipt today.'}),{draft,version}=await f.doc(),id=draft.scenes[0].production.shots[0].id;
  draft.stickDesigns.models.push(slip);await f.ok(`/projects/${f.id}/creative/draft`,{version,draft});
  const stage=draft.scenes[0].production.shots[0].stage;await f.ok(`/projects/${f.id}/sequences/stick-stage`,{shotId:id,stage:{...stage,props:[{model:'slip1',x:0,y:0,scale:1,front:true,motion:'none'}]}});
  const browser=await chromium.launch({executablePath:process.env.WANDERER_BROWSER,args:['--no-sandbox','--disable-dev-shm-usage']});t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width:390,height:844}}),errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto(f.url+'/#project='+f.id,{waitUntil:'domcontentloaded'});
  await page.getByRole('navigation',{name:'Production steps'}).getByRole('button',{name:/Scene Production/}).click();
  const tab=name=>page.getByRole('group',{name:'Production workspaces'}).getByRole('button',{name}).click(),fits=async()=>assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)),shot=n=>process.env.ACCEPT_OUT&&page.screenshot({path:process.env.ACCEPT_OUT+`/ui-${n}.png`,fullPage:true});
  await tab('Motion & Animation');
  const notes=page.locator('.plan-notes');await notes.locator('summary').click();
  await notes.getByText(/Remittance receipt. matters to the story/).waitFor();await shot('notes');
  await notes.getByRole('button',{name:'Show it close up'}).click();await notes.getByText(/Remittance receipt. matters/).waitFor({state:'detached',timeout:20000});
  await fits();
  await page.getByRole('button',{name:'Open scene Walk'}).click();await page.getByRole('button',{name:'Open shot Walk'}).click();
  const staging=page.getByRole('region',{name:'Shot staging'}),acting=staging.getByRole('group',{name:'Automatic acting and camera'});
  await acting.getByRole('button',{name:'Off'}).click();
  await staging.getByRole('button',{name:'Add action'}).click();await staging.locator('label',{hasText:/^Action/}).locator('select').last().selectOption('write');
  const which=staging.locator('label',{hasText:/^Which thing/}).locator('select');await which.waitFor();assert.equal(await which.evaluate(e=>e.selectedOptions[0].textContent),'Remittance receipt');
  const floor=staging.getByLabel('Floor, for footsteps');assert.deepEqual([await floor.inputValue(),await floor.locator('option').count()],['wood',6]);await floor.selectOption('grass');await floor.scrollIntoViewIfNeeded();await shot('floor');
  await staging.getByRole('button',{name:'Save shot'}).click();
  const saved=async()=>(await f.ok(`/projects/${f.id}/sequences`)).shots[0].stage;
  for(let i=0;i<40&&(await saved()).auto!==false;i++)await page.waitForTimeout(250);
  const now=await saved();assert.equal(now.auto,false);assert.equal(now.floor,'grass');assert.equal(now.actions.at(-1).object,'slip1');assert.equal(now.inserts[0].model,'slip1');
  await fits();await tab('Audio');
  const card=page.locator('details',{has:page.getByText('Automatic sounds',{exact:true})}).last();await card.locator('summary').first().click();
  await card.getByText('2 of 8 chosen').waitFor();await card.getByText(/no background music yet/).waitFor();await card.getByRole('button',{name:'Use built-in sounds'}).click();
  await card.getByText('8 of 8 chosen').waitFor({timeout:20000});await shot('audio');await fits();
  // Background music for the whole video is kept with the rest of the music, in Audio Mixing.
  const samples=8000*3,wav=Buffer.alloc(44+samples*2);wav.write('RIFF',0);wav.writeUInt32LE(36+samples*2,4);wav.write('WAVEfmt ',8);wav.writeUInt32LE(16,16);wav.writeUInt16LE(1,20);wav.writeUInt16LE(1,22);wav.writeUInt32LE(8000,24);wav.writeUInt32LE(16000,28);wav.writeUInt16LE(2,32);wav.writeUInt16LE(16,34);wav.write('data',36);wav.writeUInt32LE(samples*2,40);
  for(let i=0;i<samples;i++)wav.writeInt16LE(Math.round(6000*Math.sin(i/6)),44+i*2);
  assert.equal((await fetch(f.url+`/api/projects/${f.id}/music`,{method:'POST',headers:{'x-wanderer':'1','content-type':'audio/wav','x-file-name':'Harana.wav'},body:wav})).status,201);
  await page.reload({waitUntil:'domcontentloaded'});await tab('Audio');
  const mixing=page.locator('details.audio-mixing'),bed=mixing.getByRole('listitem',{name:'Harana.wav, All scenes'}),music=()=>f.ok(`/projects/${f.id}/music`);
  await bed.waitFor();await mixing.getByText('1 placement',{exact:true}).waitFor();await bed.getByText(/25%.*repeats to the end.*lower while people speak/).waitFor();
  await page.route('**/music',async route=>{if(route.request().method()==='PATCH')await new Promise(done=>setTimeout(done,600));await route.continue();});
  await bed.getByRole('button',{name:'Edit'}).click();await bed.getByLabel('Lower while people speak').uncheck();const volume=bed.getByLabel('Volume');await volume.fill('40');await volume.press('ArrowRight');
  await bed.getByText(/41%/).first().waitFor();for(let i=0;i<20&&(await music()).settings.gain!==.41;i++)await page.waitForTimeout(150);
  assert.deepEqual([(await music()).settings.gain,(await music()).settings.duck],[.41,false]);await shot('music');await fits();
  // The whole video plays the music from one or two sounds, not from a new one for every step of its volume.
  await page.evaluate(()=>{const P=HTMLMediaElement.prototype,own=Object.getOwnPropertyDescriptor(P,'src');window.__music=0;Object.defineProperty(P,'src',{configurable:true,get:own.get,set(v){if(v.includes('/music/'))window.__music++;own.set.call(this,v);}});});
  await page.getByRole('button',{name:/^All scenes/}).first().click();await mixing.getByRole('button',{name:'Preview the mix'}).click();const player=page.locator('[aria-label="Sequence preview"]');await player.waitFor();await player.getByRole('button',{name:'Play',exact:true}).click();await page.waitForTimeout(2500);
  const opened=await page.evaluate(()=>window.__music);assert.ok(opened>=1&&opened<=3,'music opened '+opened+' times');
  await bed.getByRole('button',{name:'Remove'}).click();await bed.getByRole('button',{name:'Remove'}).click();await bed.waitFor({state:'detached'});assert.equal(await music(),null);await mixing.getByText('Nothing added').waitFor();
  await tab('Captions');await page.getByText('A few words').first().waitFor({state:'attached'});await fits();
  assert.deepEqual(errors,[]);
});

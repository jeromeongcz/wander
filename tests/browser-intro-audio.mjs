// Intro audio in Audio Mixing on a phone: choose it, hear it first, set its volume, give it to new videos, take it away.
import assert from 'node:assert/strict';
import test from 'node:test';
import {execFileSync} from 'node:child_process';
import {readFileSync} from 'node:fs';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {chromium} from 'playwright-core';
import {stickProject} from './helpers/stick-project.mjs';

test('an intro is chosen in Audio Mixing and plays at the start of the video',{timeout:120_000},async t=>{
  const work=await mkdtemp(join(tmpdir(),'intro-ui-'));t.after(()=>rm(work,{recursive:true,force:true}));
  const f=await stickProject(t,{shots:2}),ids={};
  for(const [name,hz,seconds] of [['Numbers.mp3',330,3],['Hey Kids.mp3',440,4],['Long song.mp3',220,40]]){execFileSync('ffmpeg',['-v','error','-f','lavfi','-i',`sine=f=${hz}:d=${seconds}`,'-c:a','libmp3lame',join(work,name)]);
    ids[name]=(await (await fetch(f.url+'/api/audio-production/library',{method:'POST',headers:{'x-wanderer':'1','content-type':'audio/mpeg','x-file-name':encodeURIComponent(name)},body:readFileSync(join(work,name))})).json()).id;}
  await f.ok(`/projects/${f.id}/sequences/audio-placement`,{scope:'all',assetId:ids['Long song.mp3'],start:0,sourceStart:0,sourceEnd:8,gain:.4,fadeIn:0,fadeOut:0});
  const browser=await chromium.launch({executablePath:process.env.WANDERER_BROWSER,args:['--no-sandbox','--autoplay-policy=no-user-gesture-required']});t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width:390,height:844}}),errors=[];page.on('pageerror',e=>errors.push(e.message));page.setDefaultTimeout(20_000);
  await page.addInitScript(()=>{const Real=window.Audio;window.__made=[];window.__opened=[];window.Audio=function(src){const a=new Real(src);window.__made.push(a);return a;};
    // The player fills empty sounds, so a file counts as opened when it is given to one.
    const P=HTMLMediaElement.prototype,own=Object.getOwnPropertyDescriptor(P,'src');Object.defineProperty(P,'src',{configurable:true,get:own.get,set(v){own.set.call(this,v);window.__opened.push(this.src);}});});
  await page.goto(f.url+'/#project='+f.id,{waitUntil:'domcontentloaded'});
  await page.getByRole('navigation',{name:'Production steps'}).getByRole('button',{name:/Scene Production/}).click();
  await page.getByRole('group',{name:'Production workspaces'}).getByRole('button',{name:'Audio',exact:true}).click();
  const card=page.locator('details.audio-mixing'),intro=card.getByRole('region',{name:'Intro audio'}),pick=intro.getByRole('combobox'),sheet=()=>f.ok(`/projects/${f.id}/sequences`),shot=async name=>{if(process.env.ACCEPT_OUT)await page.screenshot({path:process.env.ACCEPT_OUT+'/intro-'+name+'.png'});};
  await intro.waitFor();await page.waitForFunction(()=>document.querySelectorAll('.mix-intro option').length===11);
  assert.deepEqual(await intro.locator('optgroup').evaluateAll(g=>g.map(x=>x.label+': '+x.children.length)),['Intros & beats: 2','Background music: 1','Sound effects: 7']);
  await pick.selectOption({label:'Numbers.mp3 · 0:03.02'}).catch(()=>pick.selectOption(ids['Numbers.mp3']));
  await intro.getByLabel('Listen to the intro').waitFor();assert.equal((await sheet()).intro.assetId,ids['Numbers.mp3']);await card.getByText(/^Intro · 1 placement$/).waitFor();
  await intro.getByText(/“Long song.mp3” plays at the same time/).waitFor();
  const level=intro.getByRole('slider');await level.fill('50');await level.blur();await page.waitForFunction(()=>/Intro volume 50%/.test(document.querySelector('.mix-intro').textContent));await assert.doesNotReject(async()=>{for(let i=0;i<40&&(await sheet()).intro.gain!==.5;i++)await page.waitForTimeout(100);assert.equal((await sheet()).intro.gain,.5);});
  const every=intro.getByRole('checkbox',{name:'Start every new video with this intro'});assert.equal(await every.isChecked(),false);await every.click();await page.waitForFunction(()=>document.querySelector('.mix-intro input[type=checkbox]').checked);assert.equal((await sheet()).usualIntro.name,'Numbers.mp3');
  await intro.scrollIntoViewIfNeeded();await shot('chosen');assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'nothing runs off the phone');
  await card.getByRole('button',{name:'Preview the mix'}).click();const player=page.locator('[aria-label="Sequence preview"]');await player.waitFor();
  await page.waitForFunction(()=>!document.querySelector('[aria-label="Sequence preview"] button[aria-label="Play"]')?.disabled,null,{timeout:30_000});await player.getByRole('button',{name:'Play',exact:true}).click();
  await page.waitForFunction(id=>window.__made.some(a=>a.src.endsWith(id)&&!a.paused&&a.currentTime>.5&&a.volume===.5),ids['Numbers.mp3']);
  await page.waitForFunction(()=>+document.querySelector('[aria-label="Playback time"]').textContent.split(' / ')[0]>4);
  assert.equal(await page.evaluate(id=>window.__made.filter(a=>a.src.endsWith(id)&&!a.paused).length,ids['Numbers.mp3']),0,'it plays once');assert.equal(await page.evaluate(id=>window.__opened.filter(src=>src.endsWith(id)).length,ids['Numbers.mp3']),1,'and is opened once');
  await player.getByRole('button',{name:'Pause',exact:true}).click();
  await pick.selectOption(ids['Hey Kids.mp3']);await intro.getByText('New videos start with “Numbers.mp3”.').waitFor();await pick.selectOption('');await intro.getByLabel('Listen to the intro').waitFor({state:'detached'});assert.equal((await sheet()).intro,null);await shot('none');
  await intro.getByRole('button',{name:'Stop that'}).click();await intro.getByText(/New videos start with/).waitFor({state:'detached'});assert.equal((await sheet()).usualIntro,null);
  assert.deepEqual(errors,[]);
});

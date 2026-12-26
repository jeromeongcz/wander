// Video Production changes the sound and the captions of the finished video beside the picture: captions, voices, intro and music.
import assert from 'node:assert/strict';
import test from 'node:test';
import {chromium} from 'playwright-core';
import {synthAmbience} from '../app/server/audio/engine.mjs';
import {stickProject} from './helpers/stick-project.mjs';

for(const [where,viewport] of [['phone',{width:390,height:844}],['computer',{width:1366,height:850}]])test('captions, voices and mixing are changed beside the video, on a '+where,{timeout:150_000},async t=>{
  const f=await stickProject(t,{narration:'Mira walks home before the rain comes tonight'}),base=`/projects/${f.id}/sequences`,sheet=()=>f.ok(base);let n=0;
  const local=(await f.ok('/state')).scenes.find(s=>s.project_id===f.id).id,send=async(path,type,name,body)=>{const r=await fetch(f.url+'/api'+path,{method:'POST',headers:{'x-wanderer':'1','content-type':type,'x-file-name':encodeURIComponent(name)},body});assert.equal(r.status,201);return r.json();};
  const record=async(sequenceId,seconds)=>{const known=new Set((await f.ok('/state')).assets.map(a=>a.id));await send('/scenes/'+local+'/sound/import/effect','audio/wav','take'+n,synthAmbience(seconds+(n++)*.001));
    const sourceId=(await f.ok('/state')).assets.find(a=>!known.has(a.id)&&a.mime==='audio/wav').id,{id}=await f.ok(base+'/audio',{sourceId,sequenceId},202);for(let i=0;i<400&&(await f.ok('/state')).jobs.find(j=>j.id===id)?.state==='running';i++)await new Promise(r=>setTimeout(r,25));};
  const lines=(await sheet()).audio.filter(a=>a.kind==='narration');assert.ok(lines.length,'the story is told');for(const a of (await sheet()).audio)if(!a.hasAudio)await record(a.id,2);
  await f.compose();const beat=await send('/audio-production/library','audio/wav','Beat.wav',synthAmbience(3.3));
  const approved=async()=>{const {approvals:a}=await sheet();return a.visuals&&a.compose;};assert.ok(await approved());
  const browser=await chromium.launch({executablePath:process.env.WANDERER_BROWSER,args:['--no-sandbox','--autoplay-policy=no-user-gesture-required']});t.after(()=>browser.close());
  const page=await browser.newPage({viewport}),errors=[];page.on('pageerror',e=>errors.push(e.message));page.setDefaultTimeout(20_000);const shot=async name=>{if(process.env.ACCEPT_OUT)await page.screenshot({path:`${process.env.ACCEPT_OUT}/desk-${where}-${name}.png`});};
  await page.addInitScript(()=>{const Real=window.Audio;window.__made=[];window.Audio=function(src){const a=new Real(src);window.__made.push(a);return a;};});
  await page.goto(f.url+'/#project='+f.id,{waitUntil:'domcontentloaded'});await page.getByRole('navigation',{name:'Production steps'}).getByRole('button',{name:/Video Production/}).click();
  const side=page.locator('.vp-side'),player=page.locator('[aria-label="Sequence preview"]'),clock=()=>page.evaluate(()=>+document.querySelector('[aria-label="Playback time"]').textContent.split(' / ')[0]);
  await side.getByText('Captions',{exact:true}).waitFor();await shot('closed');
  const playing=async()=>{await player.waitFor();await page.waitForFunction(()=>{const b=document.querySelector('[aria-label="Sequence preview"] button[aria-label="Play"]');return b&&!b.disabled&&!/Buffering/.test(document.querySelector('.vp-screen').textContent);});};
  const picture=()=>page.evaluate(()=>{const c=document.querySelector('.sequence-preview'),d=c.getContext('2d').getImageData(0,0,c.width,c.height).data;let h=0;for(let i=0;i<d.length;i+=16)h=(h*31+d[i]+d[i+1]*3+d[i+2]*7)>>>0;return h;});
  await page.getByRole('button',{name:'Preview all scenes'}).click();await playing();await player.getByLabel('Preview position').fill('1');await page.waitForTimeout(500);

  // Captions: a style is seen on the picture before it is saved, and afterwards the video is back at the same moment, still approved.
  const captions=side.locator('details.vp-captions');await captions.locator('summary').first().click();const plain=await picture();
  await captions.getByRole('group',{name:'Caption style'}).getByRole('button',{name:'Boxed'}).click();await captions.getByText('Previewing an unsaved style.').waitFor();await page.waitForTimeout(500);
  assert.notEqual(await picture(),plain,'the new style shows at once');assert.ok(Math.abs(await clock()-1)<.05);await captions.scrollIntoViewIfNeeded();await shot('captions');
  if(where==='computer'){await captions.getByRole('button',{name:'Save style'}).scrollIntoViewIfNeeded();const seen=await page.locator('.sequence-preview').boundingBox();assert.ok(seen.y>0&&seen.y+seen.height<850,'the video stays in view: '+JSON.stringify(seen));}
  await captions.getByText('Your approvals are kept.').waitFor();await captions.getByRole('button',{name:'Save style'}).click();await captions.getByText('Previewing an unsaved style.').waitFor({state:'detached'});await playing();await page.waitForTimeout(300);
  assert.ok(Math.abs(await clock()-1)<.05,'the video is back where it was: '+await clock());assert.ok(await approved());assert.equal((await sheet()).captions.styles[0].style.preset,'boxed');
  await captions.getByRole('textbox',{name:'Text'}).first().fill('Umuuwi si Mira');await captions.getByRole('button',{name:'Save captions'}).first().click();await captions.getByText('Corrected').first().waitFor();assert.ok(await approved());await playing();
  await player.getByLabel('Preview position').fill('5');await page.waitForTimeout(300);await captions.getByRole('button',{name:'Go to'}).first().click();await page.waitForTimeout(400);assert.ok(await clock()<2,'Go to finds the caption in the whole video: '+await clock());
  await captions.locator('summary').first().click();

  // Voices: a new take waits, is heard, and is then in the video without another approval of the shot.
  const voices=side.locator('details.voice-generator-card');await voices.locator('summary').first().click();await voices.getByText('Narrator and character voices').waitFor();await voices.scrollIntoViewIfNeeded();await shot('voices');assert.ok(await voices.evaluate(e=>e.scrollWidth<=e.clientWidth+1),'the voices fit beside the video');await voices.locator('summary').first().click();
  await record(lines[0].id,1.5);await page.reload({waitUntil:'domcontentloaded'});const review=side.locator('details[aria-label="Waiting for Review"]');await review.getByText('1 line',{exact:true}).waitFor();
  await review.locator('summary').first().click();await review.locator('.cue-scene>summary').click();await review.locator('.cue-shot>summary').click();const take=(await sheet()).audio.find(a=>a.id===lines[0].id).pending.assetId;
  await page.getByRole('button',{name:'Preview all scenes'}).click();await playing();await review.scrollIntoViewIfNeeded();await shot('review');await review.getByRole('button',{name:'Approve',exact:true}).click();await review.getByText('Nothing waiting').waitFor();assert.ok(await approved(),'the shots stay approved');
  await playing();await player.getByLabel('Preview position').fill('0');await player.getByRole('button',{name:'Play',exact:true}).click();await page.waitForFunction(id=>window.__made.some(a=>a.src.endsWith(id)&&a.currentTime>.2),take);await player.getByRole('button',{name:'Pause',exact:true}).click();

  // Audio Mixing: the intro is chosen here and is heard in the same video.
  const mix=side.locator('details.audio-mixing');assert.equal(await mix.evaluate(e=>e.open),false,'closed until tapped');await mix.locator('summary').click();const intro=mix.getByRole('region',{name:'Intro audio'});await page.waitForFunction(()=>document.querySelectorAll('.mix-intro option').length>1);
  await intro.getByRole('combobox').selectOption(beat.id);await intro.getByLabel('Listen to the intro').waitFor();await playing();await mix.scrollIntoViewIfNeeded();await shot('mixing');assert.ok(await approved());
  await player.getByLabel('Preview position').fill('0');await player.getByRole('button',{name:'Play',exact:true}).click();await page.waitForFunction(id=>window.__made.some(a=>a.src.endsWith(id)&&!a.paused&&a.currentTime>.3),beat.id);await player.getByRole('button',{name:'Pause',exact:true}).click();
  // One scene starts from its own beginning, not from where the whole video was.
  await player.getByLabel('Preview position').fill('6');await page.getByRole('group',{name:'Choose what to play'}).getByRole('button').nth(1).click();await page.getByRole('button',{name:'Preview selected scene'}).click();await playing();assert.equal(await clock(),0);
  // The same settings in Scene Production: seen before saving, and the shot stays approved.
  if(where==='computer'){
    await page.getByRole('navigation',{name:'Production steps'}).getByRole('button',{name:/Scene Production/}).click();await page.getByRole('group',{name:'Production workspaces'}).getByRole('button',{name:'Captions'}).click();
    const style=page.locator('.caption-style');await style.waitFor();await page.locator('canvas.sequence-preview').first().waitFor();await page.waitForTimeout(1500);const was=await picture();
    await style.getByRole('group',{name:'Caption style'}).getByRole('button',{name:'Bold Social'}).click();await page.getByText('Previewing an unsaved style.').waitFor();await page.waitForTimeout(500);await shot('scene-production');assert.notEqual(await picture(),was,'the style shows here too');
    await page.getByRole('button',{name:'Save style'}).click();await page.getByText('Previewing an unsaved style.').waitFor({state:'detached'});assert.ok(await approved());assert.equal((await sheet()).captions.styles[0].style.preset,'boldSocial');
  }
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'nothing runs off the screen');assert.deepEqual(errors,[]);
});

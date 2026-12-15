import assert from 'node:assert/strict';
import test from 'node:test';
import {execFileSync} from 'node:child_process';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {chromium} from 'playwright-core';
import {app,until,job} from './helpers/app-fixtures.mjs';
import {sequenceControlFixture} from './helpers/sequence-control-fixture.mjs';

// Scene Production V3, Phase 5: audio and visual effects in compact groups over the existing audio and render services.
const launch=()=>chromium.launch({executablePath:process.env.WANDERER_BROWSER,args:['--no-sandbox','--disable-dev-shm-usage']});
async function open(t,{viewport={width:1280,height:900},prepareAmbience=false}={}){
  const f=await app(t,{creativeAdapters:{}}),setup=await sequenceControlFixture(f,{fullFrame:true,distinct:true,audio:true,ambience:true,effects:true});
  const cue=async kind=>(await f.get(setup.scope)).body.audio.find(a=>a.kind===kind&&a.shotId===setup.shot.id);
  if(prepareAmbience){const made=await f.post(setup.scope+'/audio',{sequenceId:(await cue('ambience')).id});
    await until(async()=>(await job(f,made.body.id))?.state!=='running','ambience did not finish',60000);}
  const browser=await launch();t.after(()=>browser.close());
  const context=await browser.newContext({viewport,permissions:['clipboard-read','clipboard-write']});
  const page=await context.newPage();page.setDefaultTimeout(15000);
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto(f.url()+'/#project='+setup.id,{waitUntil:'domcontentloaded'});
  const panel=page.getByRole('region',{name:'Automatic sequence production'});
  await page.locator('[data-scene-id="'+setup.sceneId+'"]').click();
  await page.locator('[data-shot-id="'+setup.shot.id+'"]').click();
  await panel.getByRole('button',{name:'Scene Editor',exact:true}).click();
  await panel.getByRole('tab',{name:'Audio & Effects',exact:true}).click();
  const audio=panel.getByRole('tabpanel',{name:'Audio & Effects'});
  const group=name=>audio.getByRole('group',{name,exact:true});
  return {f,setup,page,panel,audio,group,cue,errors};
}

test('only groups with cues are shown, with the approved words and a prompt for outside tools',async t=>{
  const ui=await open(t);
  await ui.group('Narration').waitFor();
  assert.deepEqual(await ui.audio.locator('.audio-group>summary strong').allTextContents(),
    ['Sound levels','Narration','Ambience','Sound Effects','Visual Effects']);
  await ui.audio.getByText(/Nothing planned for: Character Dialogue, Scene Music/).waitFor();
  const card=ui.group('Narration').locator('.v2-cue-card').first();
  await card.getByText('The forest grew quiet as the traveler followed the last light.',{exact:true}).waitFor();
  await card.getByText('Not prepared',{exact:false}).first().waitFor();
  assert.equal(await card.getByRole('button',{name:'Mute',exact:true}).count(),0,'approved speech cannot be muted');
  await card.getByRole('button',{name:'Copy Audio Prompt',exact:true}).click();
  const dialog=ui.page.getByRole('dialog',{name:/^Audio prompt/});
  const text=await dialog.getByLabel('Audio prompt text').inputValue();
  assert.match(text,/The forest grew quiet as the traveler followed the last light\./);
  assert.match(text,/Language: English/);assert.match(text,/Target duration: \d+\.\d seconds/);
  await dialog.getByRole('button',{name:'Copy prompt',exact:true}).click();
  await dialog.getByText('Copied.',{exact:true}).waitFor();
  assert.equal(await ui.page.evaluate(()=>navigator.clipboard.readText()),text);
  assert.deepEqual(ui.errors,[]);
});

test('a recording uploads onto its cue, and volume and mute save to the existing mix',async t=>{
  const dir=await mkdtemp(join(tmpdir(),'wanderhub-audio-'));t.after(()=>rm(dir,{recursive:true,force:true}));
  const file=join(dir,'wind.wav');
  execFileSync('ffmpeg',['-v','error','-y','-f','lavfi','-i','sine=frequency=220:duration=8',file]);
  const ui=await open(t);
  const card=ui.group('Ambience').locator('.v2-cue-card').first();
  await card.getByLabel(/^Upload recording/).setInputFiles(file);
  await until(async()=>(await ui.cue('ambience')).hasAudio,'the upload was not assigned to the cue',30000);
  await card.getByLabel(/recording$/).first().waitFor();
  await card.getByRole('slider',{name:/volume/i}).fill('40');
  await card.getByRole('button',{name:'Save volume',exact:true}).click();
  await until(async()=>Math.abs((await ui.cue('ambience')).mix.gain-.4)<1e-6,'volume was not saved');
  await card.getByRole('button',{name:'Mute',exact:true}).click();
  await until(async()=>(await ui.cue('ambience')).mix.gain===0,'mute was not saved');
  await card.getByRole('button',{name:'Unmute',exact:true}).waitFor();
  assert.deepEqual(ui.errors,[]);
});

test('sound levels set one level for each kind of sound and save it for the project',async t=>{
  const ui=await open(t);
  const levels=ui.audio.locator('details.sound-levels');
  await levels.locator('summary').click();
  await levels.getByRole('slider',{name:'Ambience level'}).fill('60');
  await levels.getByRole('button',{name:'Save levels',exact:true}).click();
  await until(async()=>(await ui.f.get(ui.setup.scope)).body.levels.ambience===.6,'the level was not saved');
  await levels.getByRole('button',{name:'Reset all to 100%',exact:true}).click();
  await until(async()=>(await ui.f.get(ui.setup.scope)).body.levels.ambience===1,'the level was not reset');
  await ui.audio.getByRole('button',{name:'Copy prompts for all cues',exact:true}).click();
  await ui.page.getByText(/Copied prompts for \d+ cues?\./).waitFor();
  assert.match(await ui.page.evaluate(()=>navigator.clipboard.readText()),/--- Cue 1 of \d+ ---/);
  assert.deepEqual(ui.errors,[]);
});

test('the narrator voice card sets pace and pauses for the project and plays a sample',async t=>{
  const ui=await open(t);
  const card=ui.panel.getByRole('region',{name:'Narrator voice',exact:true});
  await card.waitFor();
  const mac=await card.getByLabel('Voice').evaluate(el=>[...el.options].map(o=>o.value).find(v=>v.startsWith('mac:'))??null);
  if(!mac)return t.skip('No macOS voice is installed here.');
  await card.getByLabel('Voice').selectOption(mac);
  await card.getByLabel('Pace').fill('80');
  await card.getByLabel('Pause after sentences').selectOption({label:'Medium'});
  await card.getByRole('button',{name:'Hear a sample',exact:true}).click();
  await card.getByLabel('Narrator voice sample').waitFor({timeout:30000});
  await card.getByRole('button',{name:'Save narrator voice',exact:true}).click();
  await until(async()=>{const n=(await ui.f.get(ui.setup.scope)).body.audio.find(a=>a.kind==='narration');return n.voice===mac&&n.delivery.pace===.8&&n.delivery.pause===500;},'the voice and delivery were not saved');
  assert.deepEqual(ui.errors,[]);
});

test('a second recording waits to be accepted, and speech that is too long is kept and flagged',async t=>{
  const dir=await mkdtemp(join(tmpdir(),'wanderhub-audio-'));t.after(()=>rm(dir,{recursive:true,force:true}));
  const wind=join(dir,'wind.wav'),again=join(dir,'wind2.wav'),long=join(dir,'long.wav');
  execFileSync('ffmpeg',['-v','error','-y','-f','lavfi','-i','sine=frequency=220:duration=4',wind]);
  execFileSync('ffmpeg',['-v','error','-y','-f','lavfi','-i','sine=frequency=330:duration=4',again]);
  execFileSync('ffmpeg',['-v','error','-y','-f','lavfi','-i','sine=frequency=180:duration=30',long]);
  const ui=await open(t);
  const card=ui.group('Ambience').locator('.v2-cue-card').first();
  await card.getByLabel(/^Upload recording/).setInputFiles(wind);
  await until(async()=>(await ui.cue('ambience')).hasAudio,'the first recording was not assigned',30000);
  const first=(await ui.cue('ambience')).assetId;
  await card.getByLabel(/^Upload recording/).setInputFiles(again);
  await card.getByText('New recording waiting',{exact:true}).waitFor();
  assert.equal((await ui.cue('ambience')).assetId,first,'the recording in use is unchanged');
  await card.getByRole('button',{name:'Use this recording',exact:true}).click();
  await until(async()=>(await ui.cue('ambience')).assetId!==first&&!(await ui.cue('ambience')).pending,'the new recording was not accepted');
  const speech=ui.group('Narration').locator('.v2-cue-card').first();
  await speech.getByLabel(/^Upload recording/).setInputFiles(long);
  await speech.getByText('Too long',{exact:true}).waitFor();
  await speech.getByRole('alert').getByText(/longer than the/).waitFor();
  assert.deepEqual(ui.errors,[]);
});

test('playing a single recording pauses the shared preview, so two sounds never overlap',async t=>{
  const ui=await open(t,{prepareAmbience:true});
  const player=ui.panel.locator('.playback-workspace .shot-player');
  await player.getByRole('button',{name:'Play',exact:true}).click();
  await player.getByRole('button',{name:'Pause',exact:true}).waitFor();
  const recording=ui.group('Ambience').locator('.v2-cue-card audio').first();
  await recording.evaluate(el=>el.play());
  await player.getByRole('button',{name:'Play',exact:true}).waitFor();
  await player.getByRole('button',{name:'Play',exact:true}).click();
  await until(async()=>recording.evaluate(el=>el.paused),'the recording kept playing over the preview');
  assert.deepEqual(ui.errors,[]);
});

test('a visual effect is switched off and on with what the renderer really draws, on a phone too',async t=>{
  const ui=await open(t,{viewport:{width:375,height:800}});
  const sheet=async()=>(await ui.f.get(ui.setup.scope)).body;
  const fog=ui.group('Visual Effects').locator('.v2-cue-card').first();
  await fog.getByText('Morning fog',{exact:false}).first().waitFor();
  const canvas=ui.panel.locator('.playback-workspace canvas.sequence-preview');
  const picture=async()=>{await ui.page.waitForTimeout(600);return canvas.evaluate(c=>c.toDataURL());};
  await ui.panel.locator('.playback-workspace .shot-player').getByLabel('Preview timeline',{exact:true}).fill('2');
  const on=await picture();
  await fog.getByRole('checkbox',{name:'Enabled'}).uncheck();
  await until(async()=>(await sheet()).adjustments[ui.setup.shot.id+'-fog']?.intensity===0,'the effect was not switched off');
  await until(async()=>{await ui.panel.locator('.playback-workspace .shot-player').getByLabel('Preview timeline',{exact:true}).fill('2');return await picture()!==on;},'the preview still shows the effect',20000);
  await fog.getByRole('checkbox',{name:'Enabled'}).check();
  await until(async()=>(await sheet()).adjustments[ui.setup.shot.id+'-fog']===undefined,'the effect was not switched back on');
  assert.equal(await ui.page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+2),true,'no sideways scrolling');
  assert.deepEqual(ui.errors,[]);
});

import assert from 'node:assert/strict';
import test from 'node:test';
import {execFileSync} from 'node:child_process';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {chromium} from 'playwright-core';
import {app,until,job} from './helpers/app-fixtures.mjs';
import {sequenceControlFixture} from './helpers/sequence-control-fixture.mjs';
import {multiSpeakerRecording} from './helpers/synthetic-recording.mjs';

// Scene Production V3, Phase 5: audio and visual effects in compact groups over the existing audio and render services.
const launch=()=>chromium.launch({executablePath:process.env.WANDERER_BROWSER,args:['--no-sandbox','--disable-dev-shm-usage']});
async function open(t,{viewport={width:1280,height:900},prepareAmbience=false,recognizer}={}){
  const f=await app(t,{creativeAdapters:{},recognizer}),setup=await sequenceControlFixture(f,{fullFrame:true,distinct:true,audio:true,ambience:true,effects:true});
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
  const planned=(await ui.f.get(ui.setup.scope)).body.shots;
  const selected=planned.find(shot=>shot.id===ui.setup.shot.id);
  const allScene=planned.filter(shot=>shot.sceneId===selected.sceneId);
  const sceneSummary=ui.group('Narration').locator('.cue-scene>summary .cue-plan-summary').first();
  const shotSummary=ui.group('Narration').locator('.cue-shot>summary .cue-plan-summary').first();
  await sceneSummary.waitFor();
  assert.ok((await sceneSummary.textContent()).startsWith(Number(allScene.reduce((n,shot)=>n+shot.seconds,0).toFixed(3))+'s · '));
  assert.ok((await sceneSummary.textContent()).includes(allScene.length+' '+(allScene.length===1?'shot':'shots')),'scene total includes every planned shot, even when one shot is selected');
  assert.ok((await shotSummary.textContent()).startsWith(Number(selected.seconds.toFixed(3))+'s · '));
  assert.match(await shotSummary.textContent(),/Approved|Draft/);
  assert.match(await shotSummary.textContent(),/visual state|action state/);
  if(process.env.UNIFIED_UI_SCREENSHOTS)await ui.page.screenshot({path:process.env.UNIFIED_UI_SCREENSHOTS+'/audio-scene-shot-summaries.png'});
  assert.deepEqual(await ui.audio.locator('.audio-group>summary strong').allTextContents(),
    ['Voice profiles','Prompt for an outside audio tool','Upload a whole recording','Synchronization report','Sound levels','Narration','Ambience','Sound Effects','Visual Effects']);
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
  assert.deepEqual(ui.errors,[]);
});

test('one prompt covers the whole project, one scene or chosen scenes, and profiles and direction reach it',async t=>{
  const ui=await open(t);
  const card=ui.audio.locator('details.external-prompt');
  await card.getByRole('button',{name:'Copy Entire Project Audio Prompt',exact:true}).click();
  await card.getByText('Copied.',{exact:true}).waitFor();
  const text=await ui.page.evaluate(()=>navigator.clipboard.readText());
  assert.match(text,/^Entire Project — Time-Synchronized Audio Generation/);
  assert.match(text,/Total approved video duration: \d+\.\d{3} seconds/);
  assert.equal(text,await card.getByLabel('Audio prompt',{exact:true}).inputValue(),'the review box shows what was copied');
  // Choosing the only scene is the same as choosing everything; with several scenes it becomes a scene prompt.
  if(await card.getByRole('checkbox').count()>2){
    await card.getByRole('checkbox').nth(1).check();
    await card.getByRole('button',{name:/^Copy (Scene|Selected Scenes) Audio Prompt$/}).waitFor();
    await card.getByRole('checkbox',{name:'All scenes'}).check();
  }
  // A voice profile and a cue direction.
  const profiles=ui.audio.locator('details.voice-profiles');
  await profiles.locator('summary').click();
  const form=profiles.getByRole('region',{name:/^Voice profile Narrator/});
  await form.getByLabel('Voice description').fill('Warm, steady adult voice');
  await form.getByLabel(/^Pronunciations/).fill('Mizunoe = mee-zoo-no-eh');
  await form.getByRole('button',{name:'Save profile',exact:true}).click();
  await until(async()=>(await ui.f.get(ui.setup.scope)).body.audioPlan.profiles[0].description==='Warm, steady adult voice','profile not saved');
  const cue=ui.group('Narration').locator('.v2-cue-card').first();
  await cue.getByText('Voice direction',{exact:false}).click();
  await cue.getByLabel('Emotion').fill('Calm curiosity');
  await cue.getByRole('button',{name:'Save direction',exact:true}).click();
  await until(async()=>(await ui.f.get(ui.setup.scope)).body.audioPlan.scenes[0].shots.flatMap(q=>q.cues)[0].emotion==='Calm curiosity','direction not saved');
  await card.getByRole('button',{name:'Copy Entire Project Audio Prompt',exact:true}).click();
  // Copying finishes a moment after the tap.
  let after='';
  await until(async()=>/Warm, steady adult voice/.test(after=await ui.page.evaluate(()=>navigator.clipboard.readText())),'the new prompt was not copied');
  assert.match(after,/Warm, steady adult voice/);assert.match(after,/Emotion: Calm curiosity/);assert.match(after,/Mizunoe — say it as "mee-zoo-no-eh"/);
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

test('a whole recording is uploaded, analysed, cut into windows by the plan and used by the cue, on a phone too',async t=>{
  for(const viewport of [{width:1280,height:900},{width:390,height:844}]){
    const ui=await open(t,{viewport});
    const plan=(await ui.f.get(ui.setup.scope)).body.audioPlan,cues=plan.scenes.flatMap(x=>x.shots.flatMap(q=>q.cues));
    const group=ui.audio.locator('details.recording-sources');
    await group.locator('summary').click();
    await group.getByLabel('Choose a recording').setInputFiles({name:'session.wav',mimeType:'audio/wav',buffer:multiSpeakerRecording(cues,plan.seconds,()=>220)});
    await group.getByRole('button',{name:'Upload recording'}).click();
    const source=group.getByRole('region',{name:'Recording session.wav'});
    await source.getByText('Analysed',{exact:true}).waitFor();
    await source.getByRole('img',{name:/Waveform of session.wav/}).waitFor();
    await source.getByRole('button',{name:/Suggest windows from the plan/}).click();
    await source.getByRole('button',{name:'Save windows',exact:true}).click();
    await source.getByText(/Cuts fall in silence/).first().waitFor();
    await source.getByRole('checkbox',{name:/Cue 01/}).check();
    await source.getByRole('button',{name:/Create takes \(1\)/}).click();
    await source.getByText('In use',{exact:true}).waitFor();
    await until(async()=>(await ui.f.get(ui.setup.scope)).body.audio.find(a=>a.id===cues[0].id)?.hasAudio===true,'the cue has no take from the recording');
    assert.equal(await ui.page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+2),true,'no sideways scrolling at '+viewport.width);
    assert.deepEqual(ui.errors,[]);
  }
});

const standIn=(installed,box)=>({
  status:async()=>({engine:{found:true,hint:null},model:{id:'whisper-small',name:'Whisper small (multilingual)',file:'ggml-small.bin',source:'https://huggingface.co/ggerganov/whisper.cpp/resolve/main/ggml-small.bin',bytes:487601967,licence:'MIT',installed,usesOwnFile:false},download:{state:'idle',done:0,total:0,detail:null},languages:['English','Filipino'],ready:installed}),
  modelPlan:(modelId,action)=>({planId:'test-model-plan',modelId,name:'Whisper small (multilingual)',action,version:'test-revision',source:'https://huggingface.co/ggerganov/whisper.cpp/resolve/main/ggml-small.bin',filename:'ggml-small.bin',downloadBytes:487601967,installedBytes:null,sha256:'a'.repeat(64),license:'MIT',commercialEligibility:'Check upstream terms',minimumRamBytes:null,temporaryBytes:487601967,requiredFreeBytes:975203934,installLocation:'/models/whisper/ggml-small.bin',compatibility:{label:'Benchmark required',reason:'This test uses a simulated recognizer.',hostCompatible:true},active:false,activeJob:false,recordedTranscripts:0,consequence:'The fixture does not download anything.'}),
  recognize:async()=>({engine:'stand-in',model:'stand-in',language:'English',words:box.words}),install:async()=>{throw new Error('the test must never download');},cancelInstall:()=>({}),close(){}
});

test('speech recognition asks before downloading anything and shows exactly what it would fetch',async t=>{
  const ui=await open(t,{recognizer:standIn(false,{words:[]})});
  const group=ui.audio.locator('details.recording-sources');await group.locator('summary').click();
  const setup=group.getByRole('region',{name:'Speech recognition'});
  await setup.getByText('ggml-small.bin',{exact:false}).first().waitFor();
  await setup.getByText(/huggingface\.co/).waitFor();
  await setup.getByText(/466 MiB|465 MiB/).first().waitFor();
  const button=setup.getByRole('button',{name:'Review model and download'});
  await button.click();
  const confirm=ui.page.getByRole('dialog',{name:/Install /});
  await confirm.getByText('ggml-small.bin',{exact:true}).waitFor();
  await confirm.getByText(/huggingface\.co/).waitFor();
  await confirm.getByText(/465 MB|466 MB/).first().waitFor();
  const install=confirm.getByRole('button',{name:'Download and install'});
  assert.equal(await install.isDisabled(),true,'installation requires explicit license acknowledgement');
  await confirm.getByRole('checkbox').check();
  assert.equal(await install.isDisabled(),false);
  await confirm.getByRole('button',{name:'Cancel',exact:true}).click();
  assert.deepEqual(ui.errors,[]);
  assert.deepEqual(ui.errors,[]);
});

test('with the model available a recording is aligned to the script and the windows say how they were placed',async t=>{
  const box={words:[]};
  const ui=await open(t,{recognizer:standIn(true,box)});
  const plan=(await ui.f.get(ui.setup.scope)).body.audioPlan,cues=plan.scenes.flatMap(x=>x.shots.flatMap(q=>q.cues));
  box.words=cues.flatMap(c=>{const from=Math.min(c.start+.25,c.end-.1),to=Math.max(from+.1,c.end-.25),w=c.text.toLowerCase().replace(/[^\p{L}\p{N}' ]/gu,'').split(/\s+/).filter(Boolean),step=(to-from)/w.length;
    return w.map((text,i)=>({text,start:from+i*step,end:from+(i+1)*step-.02}));});
  const group=ui.audio.locator('details.recording-sources');await group.locator('summary').click();
  await group.getByLabel('Choose a recording').setInputFiles({name:'session.wav',mimeType:'audio/wav',buffer:multiSpeakerRecording(cues,plan.seconds,()=>220)});
  await group.getByRole('button',{name:'Upload recording'}).click();
  const source=group.getByRole('region',{name:'Recording session.wav'});
  await source.getByText('Analysed',{exact:true}).waitFor();
  await source.getByRole('button',{name:/Align to the script by listening/}).click();
  await source.getByText(/Placed by listening · 100% of the words matched/).first().waitFor();
  await source.getByText(/Cuts fall in silence/).first().waitFor();
  assert.deepEqual(ui.errors,[]);
});

test('the synchronization report lists every cue, disables the fix when nothing is safe, and jumps to a cue',async t=>{
  const ui=await open(t);
  const report=ui.audio.locator('details.sync-report');await report.locator('summary').click();
  await report.getByText('No recording:',{exact:false}).first().waitFor();
  assert.equal(await report.getByRole('button',{name:/Fix all Too Long lines \(0\)/}).isDisabled(),true);
  const table=report.getByRole('table',{name:'Synchronization report'});
  await table.getByText('No recording',{exact:true}).first().waitFor();
  await report.getByRole('button',{name:'Review next cue to look at'}).click();
  await ui.audio.locator('.audio-cue[data-selected="true"]').first().waitFor();
  assert.equal(await ui.page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+2),true);
  assert.deepEqual(ui.errors,[]);
});

import assert from 'node:assert/strict';
import test from 'node:test';
import {chromium} from 'playwright-core';
import {app,until} from './helpers/app-fixtures.mjs';
import {sequenceControlFixture} from './helpers/sequence-control-fixture.mjs';
import {recordCue} from './helpers/narration-recording.mjs';

// Scene Production V3, Phase 6: caption style and text, drawn on the shared preview the way the export draws them.
const launch=()=>chromium.launch({executablePath:process.env.WANDERER_BROWSER,args:['--no-sandbox','--disable-dev-shm-usage']});
async function open(t,{viewport={width:1280,height:900},record=true,pickShot=true}={}){
  const f=await app(t,{creativeAdapters:{}}),setup=await sequenceControlFixture(f,{fullFrame:true,distinct:true,audio:true});
  const sheet=async()=>(await f.get(setup.scope)).body;
  const voice=(await sheet()).audio.find(a=>a.kind==='narration'&&a.shotId===setup.shot.id);
  if(record)await recordCue(f,setup,voice.id);
  const browser=await launch();t.after(()=>browser.close());
  const page=await browser.newPage({viewport});page.setDefaultTimeout(15000);
  const errors=[],posts=[];page.on('pageerror',e=>errors.push(e.message));
  page.on('request',r=>{if(r.method()==='POST'&&/caption-(style|cues)$/.test(r.url()))posts.push(r.url());});
  await page.goto(f.url()+'/#project='+setup.id,{waitUntil:'domcontentloaded'});
  const panel=page.getByRole('region',{name:'Automatic sequence production'});
  await page.locator('[data-scene-id="'+setup.sceneId+'"]').click();
  if(pickShot)await page.locator('[data-shot-id="'+setup.shot.id+'"]').click();
  await panel.getByRole('button',{name:'Scene Editor',exact:true}).click();
  await panel.getByRole('tab',{name:'Caption & Style',exact:true}).click();
  const captions=panel.getByRole('tabpanel',{name:'Caption & Style'});
  const player=panel.locator('.playback-workspace .shot-player');
  const seek=at=>player.getByLabel('Preview timeline',{exact:true}).fill(String(at));
  const picture=async()=>{await page.waitForTimeout(500);return panel.locator('.playback-workspace canvas.sequence-preview').evaluate(c=>c.toDataURL());};
  return {f,setup,sheet,voice,page,captions,seek,picture,errors,posts};
}

test('a style choice previews on the shot without saving, then saves for the shot and resets to inherited',async t=>{
  const ui=await open(t);
  const presets=ui.captions.getByRole('group',{name:'Caption style'});
  await presets.waitFor();
  assert.deepEqual(await presets.getByRole('button').allTextContents(),['Classic','Cinematic','Bold Social','Minimal','Boxed','Outline','Storytime']);
  await ui.seek(1);
  const classic=await ui.picture();
  await presets.getByRole('button',{name:'Boxed',exact:true}).click();
  await ui.captions.getByLabel('Position',{exact:true}).selectOption('top');
  await ui.seek(1);
  assert.notEqual(await ui.picture(),classic,'the preview draws the chosen style');
  assert.equal(ui.posts.length,0);
  await ui.captions.getByText(/Affects this shot/).waitFor();
  await ui.captions.getByRole('button',{name:'Save style',exact:true}).click();
  await until(async()=>(await ui.sheet()).captions.styles.some(x=>x.scope==='shot'&&x.style.preset==='boxed'&&x.style.position==='top'),'style not saved');
  await ui.captions.getByRole('button',{name:'Reset to inherited',exact:true}).click();
  await until(async()=>!(await ui.sheet()).captions.styles.length,'style not reset');
  await ui.captions.getByLabel('Apply to',{exact:true}).selectOption('project');
  await ui.captions.getByRole('checkbox',{name:'Show captions'}).uncheck();
  await ui.captions.getByRole('button',{name:'Save style',exact:true}).click();
  await until(async()=>(await ui.sheet()).captions.styles.some(x=>x.scope==='project'&&x.style.enabled===false),'captions not switched off');
  assert.deepEqual(ui.errors,[]);
});

test('word by word and karaoke change the picture and save with the style',async t=>{
  const ui=await open(t);
  await ui.seek(1);
  const sentence=await ui.picture();
  await ui.captions.getByRole('radio',{name:/Word by word/}).check();
  await ui.seek(1);
  const word=await ui.picture();
  assert.notEqual(word,sentence,'one word is not the whole sentence');
  await ui.captions.getByRole('radio',{name:/Karaoke/}).check();
  await ui.captions.getByLabel('Highlight colour').waitFor();
  await ui.seek(1);
  assert.notEqual(await ui.picture(),sentence,'the highlighted word changes the line');
  await ui.captions.getByText(/estimate from word length/).waitFor();
  await ui.captions.getByRole('button',{name:'Save style',exact:true}).click();
  await until(async()=>(await ui.sheet()).captions.styles.some(x=>x.scope==='shot'&&x.style.mode==='karaoke'),'mode not saved');
  assert.deepEqual(ui.errors,[]);
});

test('captions can be listed for the shot, the scene or all scenes',async t=>{
  const ui=await open(t);
  const view=ui.captions.getByLabel('Show captions for',{exact:true}),cues=ui.captions.locator('.caption-cues');
  await cues.first().waitFor();
  const one=await cues.count();
  await view.selectOption('all');
  await until(async()=>(await cues.count())>one,'all scenes lists more captions than one shot');
  await ui.captions.locator('.caption-shot-group h5').first().waitFor();
  await view.selectOption('scene');
  assert.ok(await cues.count()>=one);
  await view.selectOption('shot');
  assert.equal(await cues.count(),one);
  assert.deepEqual(ui.errors,[]);
});

test('caption rows are corrected, checked and saved apart from the script, on a phone too',async t=>{
  const ui=await open(t,{viewport:{width:375,height:800}});
  const rows=ui.captions.locator('.caption-row');
  await rows.first().waitFor();
  await rows.first().getByLabel('Text',{exact:true}).fill('Corrected opening words');
  await rows.first().getByLabel('End (s)',{exact:true}).fill('0');
  await ui.captions.getByText('Caption 1 must end after it starts.').waitFor();
  const save=ui.captions.getByRole('button',{name:'Save captions',exact:true});
  assert.equal(await save.isDisabled(),true);
  await rows.first().getByLabel('End (s)',{exact:true}).fill('1.5');
  await save.click();
  await until(async()=>(await ui.sheet()).captions.cues.find(c=>c.sequenceId===ui.voice.id).edited,'captions not saved');
  await ui.seek(1);
  await ui.captions.getByRole('button',{name:'Reset to recording',exact:true}).click();
  await until(async()=>!(await ui.sheet()).captions.cues.find(c=>c.sequenceId===ui.voice.id).edited,'captions not reset');
  assert.equal(await ui.page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+2),true,'no sideways scrolling');
  assert.deepEqual(ui.errors,[]);
});

test('without a recording the timing is labelled as estimated and cannot be edited',async t=>{
  const ui=await open(t,{record:false});
  await ui.captions.getByText(/Estimated timing/).waitFor();
  assert.equal(await ui.captions.getByRole('button',{name:'Save captions',exact:true}).count(),0);
  assert.equal(await ui.captions.locator('.caption-row input').count(),0);
});

test('with only a scene chosen the style and the caption text and timing are both there, on one line per caption',async t=>{
  const ui=await open(t,{pickShot:false});
  await ui.captions.getByText('Caption style',{exact:true}).waitFor();
  assert.equal(await ui.captions.getByLabel('Apply to',{exact:true}).inputValue(),'scene');
  await ui.captions.getByRole('heading',{name:'Caption text and timing'}).waitFor();
  const row=ui.captions.locator('.caption-row').first();
  await row.waitFor();
  const boxes=await row.locator('input,button').evaluateAll(list=>list.map(e=>{const r=e.getBoundingClientRect();return [Math.round(r.top),Math.round(r.height)];}));
  assert.ok(boxes.length>=5&&boxes.every(([top])=>Math.abs(top-boxes[0][0])<=4),'start, end, text and both buttons share one line: '+JSON.stringify(boxes));
  await ui.captions.getByRole('button',{name:'Boxed',exact:true}).click();
  await ui.captions.getByText(/Affects \d+ shots?/).waitFor();
  await ui.captions.getByRole('button',{name:'Save style',exact:true}).click();
  await until(async()=>(await ui.sheet()).captions.styles.some(x=>x.scope==='scene'&&x.style.preset==='boxed'),'scene style not saved');
  assert.deepEqual(ui.errors,[]);
});

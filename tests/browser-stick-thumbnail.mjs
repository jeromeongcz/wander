// The thumbnail is drawn in the browser from the project's shots, kept with the project, and downloaded at the video's size.
import assert from 'node:assert/strict';
import test from 'node:test';
import {readFile,rm} from 'node:fs/promises';
import {join} from 'node:path';
import {chromium} from 'playwright-core';
import {stickProject} from './helpers/stick-project.mjs';

const answers={text:{opening:'Someone is at the door.',body:'Mara lives alone. Tonight she hears a knock.',question:'Would you open it?',hashtags:['#Mystery','Short Film','#Night']},hooks:{hooks:['Who is there?','Do not open it','Alone tonight','One last knock','She heard it']}};
test('a thumbnail is suggested, changed, kept with the project and downloaded; the AI only suggests',async t=>{
  const asked=[],format=process.env.WANDERER_FORMAT??'16:9',[w,h]=format==='9:16'?[1080,1920]:[1920,1080];
  const f=await stickProject(t,{format,shots:2,onWords:async(prompt,schema)=>{asked.push(prompt);return schema.properties.hooks?answers.hooks:answers.text;}});
  await f.compose();
  const browser=await chromium.launch({executablePath:process.env.WANDERER_BROWSER,args:['--no-sandbox','--disable-dev-shm-usage']});
  t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width:1440,height:1000}}),errors=[],shots=process.env.WANDERER_STICK_SCREENSHOT;page.on('pageerror',e=>errors.push(e.message));page.setDefaultTimeout(20000);
  await page.goto(f.url+'/#project='+f.id,{waitUntil:'domcontentloaded'});
  await page.getByRole('navigation',{name:'Production steps'}).getByRole('button',{name:/Publish/}).click();
  const maker=page.getByRole('region',{name:'Thumbnail',exact:true}),text=page.getByRole('region',{name:'Post text'}),tiles=maker.getByRole('button',{name:/^Suggestion/});
  await tiles.first().waitFor();assert.equal(await tiles.count(),6);
  assert.equal(asked.length,0,'suggestions are drawn without AI');
  const title=await text.getByLabel(/^Video title/).inputValue();assert.ok(title);
  if(shots){await page.waitForTimeout(900);await page.screenshot({path:shots+'-1.png',fullPage:true});}

  // The words come from the AI only after asking, and only as a suggestion.
  await maker.getByRole('button',{name:'Suggest words with AI'}).click();assert.equal(asked.length,0);
  await page.getByRole('button',{name:'Yes, use AI'}).click();
  await maker.getByRole('button',{name:'Who is there?'}).click();assert.equal(asked.length,1);
  assert.equal(await maker.getByLabel(/^Large words/).inputValue(),'Who is there?');
  await text.getByLabel('Tone').selectOption('short');await text.getByRole('button',{name:'Write with AI'}).click();await page.getByRole('button',{name:'Yes, use AI'}).click();
  const suggestion=text.getByRole('article',{name:'Suggested text'});await suggestion.waitFor();
  assert.doesNotMatch(await text.getByLabel(/^Description/).first().inputValue(),/at the door/,'nothing is replaced by itself');
  if(shots)await page.screenshot({path:shots+'-2.png',fullPage:true});
  await suggestion.getByRole('button',{name:'Use this'}).click();
  assert.match(await text.getByLabel(/^Description/).first().inputValue(),/^Someone is at the door\.\n\nMara[^]*open it\?$/);
  assert.match(await text.getByLabel(/^Facebook description/).inputValue(),/open it\?\n\n#Mystery #ShortFilm #Night$/);

  const use=maker.getByRole('button',{name:'Use for this post'});await use.click();await maker.getByText('Used for this post').waitFor();
  await page.getByRole('button',{name:'Thumbnail chosen'}).waitFor();
  await text.getByText('Saved').waitFor();
  const stored=Buffer.from(await (await fetch(f.url+`/api/projects/${f.id}/publish/thumbnail`)).arrayBuffer());
  assert.deepEqual([stored.readUInt32BE(16),stored.readUInt32BE(20)],[w,h]);
  const [file]=await Promise.all([page.waitForEvent('download'),maker.getByRole('button',{name:'Download'}).click()]);
  assert.deepEqual(await readFile(await file.path()),stored,'the same choices draw the same picture');

  // It is all still there after a reload, and a change makes it out of date until it is used again.
  await page.reload({waitUntil:'domcontentloaded'});await maker.getByText('Used for this post').waitFor();
  assert.equal(await maker.getByLabel(/^Large words/).inputValue(),'Who is there?');
  // A restored project comes without the picture. The same choice can then be used again.
  await rm(join(f.dir,'post-pictures',f.id+'.png'));await page.reload({waitUntil:'domcontentloaded'});await use.click();await maker.getByText('Used for this post').waitFor();assert.equal((await fetch(f.url+`/api/projects/${f.id}/publish/thumbnail`)).status,200);
  await maker.getByLabel('Expression').selectOption('surprised');await maker.getByText('Out of date').waitFor();
  for(const [width,name] of [[375,'phone'],[1440,'wide']]){
    await page.setViewportSize({width,height:900});await page.waitForTimeout(400);
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),name+' does not scroll sideways');
    if(shots)await page.screenshot({path:shots+'-3-'+name+'.png',fullPage:true});
  }
  await maker.getByText('Adjust the picture').click();
  if(shots){await page.evaluate(()=>{document.documentElement.dataset.theme='light';});await page.waitForTimeout(300);await maker.screenshot({path:shots+'-4.png'});}
  assert.deepEqual(errors,[]);
});

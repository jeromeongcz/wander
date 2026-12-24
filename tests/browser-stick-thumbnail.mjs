// The thumbnail is drawn in the browser from a shot and downloaded at the video's size.
import assert from 'node:assert/strict';
import test from 'node:test';
import {readFile} from 'node:fs/promises';
import {chromium} from 'playwright-core';
import {stickProject} from './helpers/stick-project.mjs';

test('a titled thumbnail downloads at export size with the title inside the frame',async t=>{
  const f=await stickProject(t);
  // Publish opens once the video is composed.
  const base=`/projects/${f.id}/sequences`,id=(await f.ok(base)).shots[0].id;
  const played=await f.ok(base+'/preview',{shotId:id,fps:30,visualOnly:true});
  await f.ok(base+'/confirm-shot-motion',{shotId:id,fps:30,basis:played.motionReviewVersions[id],confirmed:true});
  const fingerprint=(await f.ok(base)).approvals.shots[0].fingerprint;
  await f.ok(base+'/approve-shots',{shotId:id,fps:30,expectedVersions:{[id]:fingerprint}});
  await f.ok(`/projects/${f.id}/compose/approve`,{fps:30});
  const browser=await chromium.launch({executablePath:process.env.WANDERER_BROWSER,args:['--no-sandbox','--disable-dev-shm-usage']});
  t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width:1440,height:900}});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto(f.url+'/#project='+f.id,{waitUntil:'domcontentloaded'});
  const steps=page.getByRole('navigation',{name:'Production steps'});
  await steps.getByRole('button',{name:/Video Production/}).click();await page.getByRole('button',{name:/^Preview all scenes/}).waitFor();assert.equal(await page.getByLabel(/^Background music/).count(),0,'music is chosen in Audio Mixing');
  await steps.getByRole('button',{name:/Publish/}).click();
  // The publishing kit opens filled in, and the text for each platform follows the main text.
  const kit=page.getByRole('region',{name:'Publishing kit'}),title=await kit.getByLabel(/^Video title/).inputValue();
  assert.ok(title);assert.match(await kit.getByLabel(/^Hashtags/).inputValue(),/#Animation #AIVideo$/);
  assert.equal(await kit.getByLabel(/^Thumbnail/).count(),0,'no list of pictures when there are none');
  await kit.getByLabel(/^Description/).first().fill('A quiet walk home.');
  await kit.getByRole('tab',{name:'TikTok'}).click();
  assert.match(await kit.getByLabel(/^Caption/).inputValue(),/^A quiet walk home\.\n\n#/);
  await kit.getByRole('button',{name:'Save publishing kit'}).click();await kit.getByText('Publishing kit saved.').waitFor();
  const maker=page.getByRole('region',{name:'Thumbnail maker'});
  assert.equal(await maker.getByLabel('Thumbnail title').inputValue(),title);await maker.getByLabel('Thumbnail title').fill('');
  const button=maker.getByRole('button',{name:'Download PNG'});
  await button.waitFor({timeout:20000});
  await page.waitForFunction(()=>!document.querySelector('[aria-label="Thumbnail maker"] button').disabled,null,{timeout:20000});
  const save=async()=>{const [file]=await Promise.all([page.waitForEvent('download'),button.click()]);return readFile(await file.path())};
  await maker.getByLabel(/Moment/).fill('2');
  const clean=await save();
  assert.deepEqual([clean.readUInt32BE(16),clean.readUInt32BE(20)],[1920,1080]);
  await maker.getByLabel('Thumbnail title').fill('The quiet walk through the old cedar grove at the very end of a long winter evening');
  const titled=await save();
  assert.notDeepEqual(titled,clean);
  const changed=await page.evaluate(async([a,b])=>{
    const read=async data=>{const image=new Image();image.src='data:image/png;base64,'+data;await image.decode();const c=document.createElement('canvas');c.width=1920;c.height=1080;const x=c.getContext('2d');x.drawImage(image,0,0);return x.getImageData(0,0,1920,1080).data};
    const one=await read(a),two=await read(b),columns=new Set(),rows=new Set();
    for(let i=0;i<one.length;i+=4)if(one[i]!==two[i]||one[i+1]!==two[i+1]){columns.add((i/4)%1920);rows.add(Math.floor(i/4/1920))}
    return {left:Math.min(...columns),right:Math.max(...columns),top:Math.min(...rows),bottom:Math.max(...rows)};
  },[clean.toString('base64'),titled.toString('base64')]);
  assert.ok(changed.left>40&&changed.right<1880,JSON.stringify(changed));
  assert.ok(changed.top>540&&changed.bottom<1080&&changed.bottom-changed.top>150,'bottom, on more than one line '+JSON.stringify(changed));
  if(process.env.WANDERER_STICK_SCREENSHOT)await maker.screenshot({path:process.env.WANDERER_STICK_SCREENSHOT+'-thumbnail.png'});
  assert.deepEqual(errors,[]);
});

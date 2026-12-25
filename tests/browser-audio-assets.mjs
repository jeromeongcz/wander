import test from 'node:test';
import assert from 'node:assert/strict';
import {chromium} from 'playwright-core';
import {app} from './helpers/app-fixtures.mjs';
import {wavOf} from './helpers/synthetic-recording.mjs';
test('Assets shares saved voice profiles with Audio Production',async t=>{
 const f=await app(t),browser=await chromium.launch({executablePath:process.env.WANDERER_BROWSER,args:['--no-sandbox']});t.after(()=>browser.close());
 const page=await browser.newPage({viewport:{width:390,height:844}}),errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto(f.url());const nav=page.getByRole('navigation',{name:'Main navigation'});
 await nav.getByRole('button',{name:'Assets',exact:true}).click();await page.getByRole('tablist',{name:'Asset categories'}).getByRole('tab',{name:'Audio',exact:true}).click();
 const assets=page.getByRole('region',{name:'Audio assets',exact:true});await assets.getByLabel('Name',{exact:true}).fill('Asset voice');await assets.getByRole('button',{name:'Create profile',exact:true}).click();
 const row=assets.locator('details.audio-entry').filter({hasText:'Asset voice'}),shut=async()=>{await row.locator('summary').getByText('Asset voice',{exact:true}).waitFor();assert.equal(await row.getAttribute('open'),null,'closed until tapped');assert.equal(await row.locator('summary svg').count(),1);};
 await shut();assert.equal(await assets.getByRole('button',{name:'Rename'}).count(),0);await row.locator('summary').click();await assets.getByRole('button',{name:'Rename'}).waitFor();
 const profiles=(await f.get('/audio-production/profiles')).body;assert.equal(profiles.length,1);assert.equal(profiles[0].name,'Asset voice');
 await assets.getByRole('tab',{name:'Cloned voices',exact:true}).click();await shut();await row.locator('summary').click();await assets.getByRole('button',{name:'Voice Details'}).click();await assets.getByRole('button',{name:'Rename'}).waitFor();
 await nav.getByRole('button',{name:'Audio Production',exact:true}).click();await page.getByRole('tab',{name:'Voice Profiles',exact:true}).click();await page.getByText('Asset voice',{exact:true}).waitFor();
 assert.equal((await f.get('/audio-production/profiles')).body.length,1,'navigation does not duplicate the profile');
 assert.deepEqual(errors,[]);assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=390));
});
test('Add audio is on every tab, uploads the file and shows it among the recordings',async t=>{
 const f=await app(t),browser=await chromium.launch({executablePath:process.env.WANDERER_BROWSER,args:['--no-sandbox']});t.after(()=>browser.close());
 const page=await browser.newPage({viewport:{width:390,height:844}}),errors=[];page.on('pageerror',e=>errors.push(e.message));const shot=async name=>{if(process.env.ACCEPT_OUT)await page.screenshot({path:process.env.ACCEPT_OUT+'/add-audio-'+name+'.png'});};
 await page.goto(f.url());await page.getByRole('navigation',{name:'Main navigation'}).getByRole('button',{name:'Assets',exact:true}).click();await page.getByRole('tablist',{name:'Asset categories'}).getByRole('tab',{name:'Audio',exact:true}).click();
 const assets=page.getByRole('region',{name:'Audio assets',exact:true}),add=async file=>{const chooser=page.waitForEvent('filechooser');await assets.getByRole('button',{name:'Add audio',exact:true}).click();await (await chooser).setFiles(file);},tab=name=>assets.getByRole('tab',{name,exact:true});
 for(const name of ['Cloned voices','Recordings & audio','Reference samples','Generated audio','Voice profiles']){await tab(name).click();assert.ok(await assets.getByRole('button',{name:'Add audio',exact:true}).isEnabled(),name);}
 await shot('phone');const wav={name:'Awit.wav',mimeType:'audio/wav',buffer:wavOf([['tone',3]])};await add(wav);
 await assets.getByText('“Awit.wav” was added.').waitFor();assert.equal(await tab('Recordings & audio').getAttribute('aria-selected'),'true');await assets.locator('details.audio-entry').filter({hasText:'Awit.wav'}).waitFor();
 assert.equal((await f.get('/audio-production/library')).body.length,1,'uploaded once');await shot('added');await page.setViewportSize({width:1100,height:800});await shot('desktop');await page.setViewportSize({width:390,height:844});
 await add(wav);await assets.getByText(/already in the library/).waitFor();await add({name:'notes.txt',mimeType:'text/plain',buffer:Buffer.from('hello')});await assets.getByText(/Choose an audio file/).waitFor();
 assert.equal((await f.get('/audio-production/library')).body.length,1);assert.deepEqual(errors,[]);assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=390));
});
test('a sound in Assets is trimmed on its waveform into a new file',async t=>{
 const f=await app(t),browser=await chromium.launch({executablePath:process.env.WANDERER_BROWSER,args:['--no-sandbox','--autoplay-policy=no-user-gesture-required']});t.after(()=>browser.close());
 const page=await browser.newPage({viewport:{width:390,height:844}}),errors=[];page.on('pageerror',e=>errors.push(e.message));
 const sent=await fetch(f.url()+'/api/audio-production/library',{method:'POST',headers:{'x-wanderer':'1','content-type':'audio/wav','x-file-name':'Boses.wav'},body:wavOf([['tone',6]])});assert.equal(sent.status,201);
 await page.goto(f.url());await page.getByRole('navigation',{name:'Main navigation'}).getByRole('button',{name:'Assets',exact:true}).click();await page.getByRole('tablist',{name:'Asset categories'}).getByRole('tab',{name:'Audio',exact:true}).click();
 const assets=page.getByRole('region',{name:'Audio assets',exact:true});await assets.getByRole('tab',{name:'Recordings & audio',exact:true}).click();
 await assets.locator('.audio-entry-head').click();await assets.getByRole('button',{name:'Trim Boses.wav'}).click();
 const popup=page.getByRole('dialog',{name:'Trim Boses.wav'}),save=popup.getByRole('button',{name:'Save trimmed copy'}),to=popup.getByLabel('To',{exact:true});
 await popup.getByRole('img',{name:'Waveform of Boses.wav'}).waitFor();assert.ok(await save.isDisabled(),'nothing is cut yet');
 await popup.getByRole('slider',{name:'Selection start'}).press('Shift+ArrowRight');await to.fill('0:03.5');await to.blur();
 await popup.getByRole('button',{name:'Play selection'}).click();await popup.getByRole('button',{name:'Stop'}).click();
 assert.ok(await popup.evaluate(d=>d.querySelector('.artwork-results-body').scrollWidth<=d.querySelector('.artwork-results-body').clientWidth));if(process.env.ACCEPT_OUT)await page.screenshot({path:process.env.ACCEPT_OUT+'/trim-assets.png'});
 await save.click();await popup.waitFor({state:'detached'});await assets.getByText('“Boses trimmed 0-01 to 0-04.wav” was added.').waitFor();
 const files=(await f.get('/audio-production/library')).body,copy=files.find(e=>e.role==='trimmed');assert.equal(files.length,2);assert.equal(copy.duration,2.5);
 const row=assets.locator('details.audio-entry').filter({hasText:'Boses trimmed'});await row.locator('.audio-entry-head').click();await row.getByText('Trimmed copy',{exact:true}).waitFor();if(process.env.ACCEPT_OUT)await page.screenshot({path:process.env.ACCEPT_OUT+'/trim-list.png'});
 assert.deepEqual(errors,[]);assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=390));
});

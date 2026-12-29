// Audio Mixing on a phone: several files at once, a drop, the waveform popup, overlapping placements, and the preview playing them.
import assert from 'node:assert/strict';
import test from 'node:test';
import {execFileSync} from 'node:child_process';
import {mkdtemp,readFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {DatabaseSync} from 'node:sqlite';
import {chromium} from 'playwright-core';
import {stickProject} from './helpers/stick-project.mjs';

for(const iphone of [false,true])test('music is uploaded, dropped, trimmed on its waveform, laid over shots and heard in the preview'+(iphone?', on a phone that ignores volume':''),{timeout:180_000},async t=>{
  const work=await mkdtemp(join(tmpdir(),'mix-ui-'));t.after(()=>rm(work,{recursive:true,force:true}));const at=n=>join(work,n),ff=(...a)=>execFileSync('ffmpeg',['-v','error','-y',...a]);
  ff('-f','lavfi','-i','aevalsrc=0.6*sin(2*PI*330*t)*(0.3+0.7*abs(sin(t*2))):s=44100:d=20','-c:a','libmp3lame',at('Gitara.mp3'));
  ff('-f','lavfi','-i','color=c=blue:s=64x64:d=6','-f','lavfi','-i','sine=f=550:d=6','-shortest','-c:v','libx264','-c:a','aac',at('Kasal.mp4'));ff('-f','lavfi','-i','sine=f=220:d=4','-c:a','libmp3lame',at('Kampana.mp3'));
  const f=await stickProject(t,{shots:2}),browser=await chromium.launch({executablePath:process.env.WANDERER_BROWSER,args:['--no-sandbox','--autoplay-policy=no-user-gesture-required']});t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width:390,height:844}}),errors=[];page.on('pageerror',e=>errors.push(e.message));page.setDefaultTimeout(20_000);
  // Sounds in the player are not on the page, so each one made is remembered here.
  await page.addInitScript(()=>{const Real=window.Audio;window.__made=[];window.Audio=function(src){const a=new Real(src);window.__made.push(a);return a;};});
  // An iPhone ignores the volume a page sets on a sound: it reads as changed and is back at 1 a moment later. What really comes out is measured at the end of the sound's path.
  if(iphone)await page.addInitScript(()=>{
    Object.defineProperty(HTMLMediaElement.prototype,'volume',{configurable:true,get(){return this.__volume??1;},set(v){this.__volume=v;setTimeout(()=>{this.__volume=1;});}});
    const make=AudioContext.prototype.createGain;window.__levels=[];AudioContext.prototype.createGain=function(){const gain=make.call(this),meter=this.createAnalyser();gain.connect(meter);window.__levels.push({gain,meter,ctx:this});return gain;};
    // It also plays a sound only when that very sound was started or loaded inside a tap.
    const P=HTMLMediaElement.prototype,free=new WeakSet(),tap=el=>{if(window.event?.type==='click')free.add(el);return free.has(el);};
    for(const name of ['play','load']){const own=P[name];P[name]=function(){return tap(this)||name==='load'?own.call(this):Promise.reject(new DOMException('not in a tap','NotAllowedError'));};}
    const begin=AudioBufferSourceNode.prototype.start;window.__starts=0;AudioBufferSourceNode.prototype.start=function(...a){window.__starts++;return begin.apply(this,a);};
    window.__loud=()=>window.__levels.map(({gain,meter,ctx})=>{const d=new Float32Array(meter.fftSize);meter.getFloatTimeDomainData(d);return {gain:+gain.gain.value.toFixed(3),heard:Math.sqrt(d.reduce((n,v)=>n+v*v,0)/d.length),state:ctx.state};});
  });
  await page.goto(f.url+'/#project='+f.id,{waitUntil:'domcontentloaded'});
  await page.getByRole('navigation',{name:'Production steps'}).getByRole('button',{name:/Scene Production/}).click();
  await page.getByRole('group',{name:'Production workspaces'}).getByRole('button',{name:'Audio',exact:true}).click();
  await page.getByRole('group',{name:'Waiting for Review',exact:true}).getByText('Nothing waiting').waitFor();// always listed, even when empty
  const card=page.locator('details.audio-mixing');await card.waitFor();if(!await card.evaluate(e=>e.open))await card.locator('summary').click();
  const placements=async()=>(await f.ok(`/projects/${f.id}/sequences`)).placements,shot=async name=>{if(process.env.ACCEPT_OUT)await page.screenshot({path:process.env.ACCEPT_OUT+'/mix-'+name+'.png'});};

  await card.getByRole('button',{name:'Add / upload music'}).click();
  const picker=page.getByRole('dialog',{name:'Add music'});await picker.getByRole('tab',{name:'Sound effects 7'}).waitFor();// only the app's own sounds
  await picker.getByLabel('Choose audio or video files').setInputFiles([at('Gitara.mp3'),at('Kasal.mp4')]);
  await picker.getByText('Saved as an MP3. The video was removed.').waitFor();
  const bytes=(await readFile(at('Kampana.mp3'))).toString('base64'),data=await page.evaluateHandle(b=>{const d=new DataTransfer(),raw=Uint8Array.from(atob(b),c=>c.charCodeAt(0));d.items.add(new File([raw],'Kampana.mp3',{type:'audio/mpeg'}));d.items.add(new File(['x'],'notes.txt',{type:'text/plain'}));return d;},bytes);
  await picker.locator('.mix-drop').dispatchEvent('drop',{dataTransfer:data});await picker.getByRole('button',{name:'Use Kampana.mp3',exact:true}).waitFor();await picker.getByText('Use an MP3 or WAV, or an MP4, MOV or WebM video.').waitFor();
  assert.equal(await picker.getByRole('button',{name:/ from Assets$/}).count(),3);await shot('picker');
  // Trimming a song here keeps the part as another MP3, ready to use.
  await picker.getByRole('button',{name:'Trim Kampana.mp3'}).click();const cut=page.getByRole('dialog',{name:'Trim Kampana.mp3'});await cut.getByLabel('To',{exact:true}).fill('0:02');await cut.getByLabel('To',{exact:true}).blur();
  await cut.getByRole('button',{name:'Save trimmed copy'}).click();await cut.waitFor({state:'detached'});await picker.getByRole('button',{name:'Use Kampana trimmed 0-00 to 0-02.mp3 from Assets'}).waitFor();await shot('trimmed');

  await picker.getByRole('button',{name:'Use Gitara.mp3',exact:true}).click();
  const clip=page.getByRole('dialog',{name:'Choose the part to use'}),wave=clip.locator('.mix-wave');await clip.getByRole('img',{name:'Waveform of Gitara.mp3'}).waitFor();
  const from=clip.getByLabel('From',{exact:true}),to=clip.getByLabel('To',{exact:true}),apply=clip.getByRole('button',{name:'Apply'});
  const box=await wave.boundingBox(),drag=async(handle,seconds)=>{const h=await handle.boundingBox();await page.mouse.move(h.x+h.width/2,h.y+h.height/2);await page.mouse.down();await page.mouse.move(box.x+box.width*seconds/20,box.y+40,{steps:6});await page.mouse.up();};
  await drag(clip.getByRole('slider',{name:'Selection end'}),12);await drag(clip.getByRole('slider',{name:'Selection start'}),9);
  assert.match(await from.inputValue(),/^0:(08\.9|09\.0)/);assert.match(await to.inputValue(),/^0:(11\.9|12\.0)/);
  await clip.getByRole('slider',{name:'Selection start'}).press('ArrowRight');
  await from.fill('0:09.25');await from.blur();await to.fill('99');await to.blur();assert.match(await to.inputValue(),/^0:20\.0/,'never past the end of the file');
  await to.fill('nonsense');await to.blur();assert.match(await to.inputValue(),/^0:20\.0/);
  await clip.getByText(/past the end of the video/).waitFor();assert.ok(await apply.isDisabled());await clip.getByRole('button',{name:'Shorten to fit'}).click();
  await to.fill('0:12.25');await to.blur();await clip.getByLabel('Fade in (s)').fill('2');await clip.getByLabel('Fade out (s)').fill('2');await clip.getByText(/fades are longer/).waitFor();assert.ok(await apply.isDisabled());await clip.getByRole('button',{name:'Shorten the fades'}).click();
  await clip.getByRole('button',{name:'Play selection'}).click();await clip.getByRole('button',{name:'Stop'}).waitFor();await page.waitForFunction(()=>document.querySelector('.mix-clip audio').currentTime>9.4);await clip.getByRole('button',{name:'Stop'}).click();
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));assert.ok(await clip.evaluate(d=>d.querySelector('.artwork-results-body').scrollWidth<=d.querySelector('.artwork-results-body').clientWidth));await shot('clip');
  await clip.getByRole('button',{name:'Cancel'}).click();assert.deepEqual(await placements(),[],'cancelling saves nothing');

  const add=async(name,over,start,length)=>{
    await card.getByRole('button',{name:'Add / upload music'}).click();await picker.getByRole('button',{name:`Use ${name} from Assets`}).click();
    await clip.getByLabel('Over').selectOption({label:over});await clip.getByLabel('Starts at').fill(String(start));await clip.getByLabel('Starts at').blur();await from.fill('1');await from.blur();await to.fill(String(1+length));await to.blur();await apply.click();await clip.waitFor({state:'detached'});
  };
  await add('Gitara.mp3','All scenes',0,7);await add('Kasal.mp3','One scene',.5,3);await add('Kampana.mp3','One shot',.5,2);await add('Gitara.mp3','One shot',1,2);
  const saved=await placements();assert.deepEqual(saved.map(p=>[p.scope,p.start,p.sourceStart,p.sourceEnd]),[['all',0,1,8],['scene',.5,1,4],['shot',.5,1,3],['shot',1,1,3]]);assert.equal(saved[0].assetId,saved[3].assetId,'one file, two placements');
  const rows=card.locator('.mix-list>li');assert.equal(await rows.count(),4);await rows.nth(1).getByText(/Plays 0:00.50 to 0:03.50 · uses 0:01.00 to 0:04.00/).waitFor();await card.scrollIntoViewIfNeeded();await shot('list');

  await rows.nth(1).getByRole('button',{name:'Trim and edit'}).click();const edit=page.getByRole('dialog',{name:'Edit audio placement'});await edit.getByLabel('Volume').fill('25');await edit.getByRole('button',{name:'Apply'}).click();await edit.waitFor({state:'detached'});assert.equal((await placements())[1].gain,.25);
  await rows.nth(2).getByRole('button',{name:'Replace audio'}).click();await page.getByRole('dialog',{name:'Replace audio'}).getByRole('button',{name:'Use Kasal.mp3 from Assets'}).click();await edit.getByRole('button',{name:'Apply'}).click();await edit.waitFor({state:'detached'});
  const after=await placements();assert.equal(after[2].assetId,after[1].assetId);assert.equal(after.length,4);assert.equal(after[2].start,.5,'only the file changed');

  await card.getByRole('button',{name:'Add / upload music'}).scrollIntoViewIfNeeded();
  await card.getByRole('button',{name:'Preview the mix'}).click();await page.locator('[aria-label="Sequence preview"]').waitFor();
  await page.waitForFunction(()=>!document.querySelector('[aria-label="Sequence preview"] button[aria-label="Play"]')?.disabled,null,{timeout:30_000});
  // An iPhone plays them from memory, on one sound path; elsewhere each has a player of its own.
  const fourPlay=()=>page.waitForFunction(iphone=>(iphone?window.__loud().filter(p=>p.heard>.0005):window.__made.filter(a=>!a.paused&&/api\/assets/.test(a.src)&&a.currentTime>1)).length>=4,iphone,{timeout:20_000});
  await page.locator('[aria-label="Sequence preview"] button[aria-label="Play"]').click();
  await fourPlay();
  if(!iphone)assert.ok(await page.evaluate(()=>window.__made.some(a=>!a.paused&&a.volume===.25)),'the changed volume is used');
  else{
  await page.waitForFunction(()=>window.__loud().filter(p=>p.heard>.0005).length>=4,null,{timeout:5_000}).catch(()=>{});
  const loud=await page.evaluate(()=>window.__loud());assert.ok(loud.filter(p=>p.heard>.0005).length>=4,'all four are heard together: '+JSON.stringify(loud));assert.ok(loud.every(p=>p.state==='running'));
  assert.equal(await page.evaluate(()=>window.__made.filter(a=>/api\/assets/.test(a.src)&&!a.paused).length),0,'no separate players on an iPhone');assert.equal(await page.evaluate(()=>window.__starts),20,'the four and sixteen footsteps, each started once');
  const quarter=loud.find(p=>Math.abs(p.gain-.25)<.002);assert.ok(quarter,'the changed volume is used on an iPhone too: '+JSON.stringify(loud));assert.ok(quarter.heard<.6*.25,'and it is really quieter');
  }
  await page.locator('[aria-label="Sequence preview"] button[aria-label="Pause"]').click();

  // Play at the end starts over: every sound is then made after the tap.
  await page.getByLabel('Preview position').evaluate(e=>{Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(e,e.max);e.dispatchEvent(new Event('input',{bubbles:true}));});await page.waitForTimeout(500);
  await page.locator('[aria-label="Sequence preview"] button[aria-label="Play"]').click();
  await fourPlay();
  assert.equal(await page.getByText(/could not play/).count(),0);await page.locator('[aria-label="Sequence preview"] button[aria-label="Pause"]').click();

  // A slow phone draws only four pictures a second. The picture follows the sound; the sound is never pulled back to it, which is heard as stutter.
  const player=page.locator('[aria-label="Sequence preview"]'),clock=()=>page.evaluate(()=>+document.querySelector('[aria-label="Playback time"]').textContent.split(' / ')[0]);
  await page.evaluate(()=>{window.__raf=window.requestAnimationFrame;window.requestAnimationFrame=cb=>setTimeout(()=>cb(performance.now()),250);
    const P=HTMLMediaElement.prototype,own=Object.getOwnPropertyDescriptor(P,'currentTime');window.__jumps=0;Object.defineProperty(P,'currentTime',{configurable:true,get:own.get,set(v){if(!this.paused)window.__jumps++;own.set.call(this,v);}});});
  await player.getByLabel('Preview position').fill('0');
  // The slider itself moves the sounds, on the next picture; only what happens after that counts.
  await page.waitForTimeout(700);await page.evaluate(()=>{window.__jumps=0;});await player.getByRole('button',{name:'Play',exact:true}).click();await page.waitForTimeout(5000);
  const slow={jumps:await page.evaluate(()=>window.__jumps),clock:await clock()};
  assert.equal(slow.jumps,0,'no sound is moved while it plays: '+JSON.stringify(slow));assert.ok(slow.clock>3.5,'the picture keeps up with the sound: '+JSON.stringify(slow));
  // Moving the slider while it plays does move the sound.
  await player.getByLabel('Preview position').fill('1');await page.waitForTimeout(700);const moved=await clock();assert.ok(moved>=1&&moved<3,'the slider moves the picture and the sound together: '+moved);
  await page.evaluate(()=>{window.requestAnimationFrame=window.__raf;});
  if(iphone){
    // Leaving the browser can put the sound path of an iPhone to sleep for good. Play builds a new one.
    const sleep=()=>page.evaluate(()=>Promise.all([...new Set(window.__levels.map(l=>l.ctx))].filter(c=>c.state==='running').map(c=>{c.resume=()=>new Promise(()=>{});return c.suspend();})));
    const again=async()=>{if(await player.getByRole('button',{name:'Pause',exact:true}).count())await player.getByRole('button',{name:'Pause',exact:true}).click();await player.getByLabel('Preview position').fill('0');await sleep();await player.getByRole('button',{name:'Play',exact:true}).click();};
    await again();await page.waitForTimeout(3000);
    assert.ok(await clock()>1.5,'it plays after the sound path fell asleep: '+await clock());assert.ok((await page.evaluate(()=>window.__loud())).some(p=>p.state==='running'&&p.heard>.0005),'and it is heard again');
    // Even when no sound path works, the picture plays and says so.
    await page.evaluate(()=>{const Real=window.AudioContext;window.__Real=Real;window.AudioContext=function(){const c=new Real();c.resume=()=>new Promise(()=>{});void c.suspend();return c;};});
    await again();await page.waitForTimeout(4000);assert.ok(await clock()>1.5,'a silent sound does not freeze the picture: '+await clock());await player.getByText(/No sound is coming through/).waitFor();
    await page.evaluate(()=>{window.AudioContext=window.__Real;});
  }
  if(await player.getByRole('button',{name:'Pause',exact:true}).count())await player.getByRole('button',{name:'Pause',exact:true}).click();

  // A timing change leaves a placement too long for its shot: it is pointed out and can be put right.
  const db=new DatabaseSync(join(f.dir,'wanderer.sqlite'));db.prepare('UPDATE audio_placements SET start=3.5 WHERE id=?').run(after[3].id);db.close();await page.reload({waitUntil:'domcontentloaded'});
  await card.getByText('4 placements · 1 to fix').waitFor();await rows.nth(3).getByText(/past the end of its shot/).waitFor();await shot('flag');await rows.nth(3).getByRole('button',{name:'Fix'}).click();await edit.getByRole('button',{name:'Shorten to fit'}).click();
  if(await edit.getByRole('button',{name:'Shorten the fades'}).count())await edit.getByRole('button',{name:'Shorten the fades'}).click();await edit.getByRole('button',{name:'Apply'}).click();await edit.waitFor({state:'detached'});assert.ok((await placements()).every(p=>!p.problems.length));
  await rows.nth(0).getByRole('button',{name:'Remove'}).click();await rows.nth(0).getByRole('button',{name:'Remove'}).click();await page.waitForFunction(()=>document.querySelectorAll('.mix-list>li').length===3);
  await card.getByRole('button',{name:'Add / upload music'}).click();await picker.getByRole('button',{name:/ from Assets$/}).first().waitFor();assert.equal(await picker.getByRole('button',{name:/ from Assets$/}).count(),4,'removing a placement keeps its file');
  // A file is renamed where it is picked and where it is used; the ending stays, and every place shows the new name.
  await picker.getByRole('button',{name:'Rename Gitara.mp3'}).click();await picker.getByLabel('New name').fill('Awit ng Pasko');await picker.getByRole('button',{name:'Save',exact:true}).click();
  await picker.getByRole('button',{name:'Use Awit ng Pasko.mp3 from Assets'}).waitFor();await shot('rename');await picker.getByRole('button',{name:'Close'}).click();
  await rows.filter({hasText:'Awit ng Pasko.mp3'}).first().waitFor();assert.equal(await rows.filter({hasText:'Gitara'}).count(),0);
  await rows.first().getByRole('button',{name:/^Rename /}).click();await rows.first().getByLabel('New name').fill('Tema');await rows.first().getByRole('button',{name:'Cancel'}).click();assert.equal(await rows.filter({hasText:'Tema'}).count(),0,'cancel keeps the name');
  await rows.first().getByRole('button',{name:/^Rename /}).click();await rows.first().getByLabel('New name').fill('Tema');await rows.first().getByLabel('New name').press('Enter');await rows.filter({hasText:'Tema.mp3'}).first().waitFor();await shot('renamed');
  // Assets, Audio: every file is one closed row with a music icon, under its new name.
  await page.getByRole('navigation',{name:'Main navigation'}).getByRole('button',{name:'Assets'}).click();await page.getByRole('tab',{name:'Audio',exact:true}).click();await page.getByRole('tab',{name:'Recordings & audio'}).click();
  const files=page.locator('details.audio-entry');await files.filter({hasText:'Tema.mp3'}).waitFor();assert.equal(await files.count(),11);assert.equal(await page.locator('details.audio-entry[open]').count(),0,'closed until tapped');assert.equal(await page.locator('details.audio-entry>summary svg').count(),11);
  await files.filter({hasText:'Tema.mp3'}).locator('summary').first().click();await files.filter({hasText:'Tema.mp3'}).getByRole('button',{name:'Rename or add a note'}).waitFor();
  // A song is marked with what it suits, so an automatic video can choose it.
  const song=files.filter({hasText:'Tema.mp3'}).getByRole('group',{name:/^Use as music/});await song.getByRole('button',{name:'Christmas'}).click();await song.getByRole('button',{name:'Filipino song'}).click();await song.getByRole('button',{name:'Filipino song',pressed:true}).waitFor();
  const [tag]=await f.ok('/music-tags');assert.deepEqual([tag.moods,tag.filipino],[['christmas'],true]);assert.equal((await f.call('/assets/'+tag.assetId+'/music',{moods:['loud']})).status,400);await shot('song');
  await song.getByRole('button',{name:'Christmas'}).click();await song.getByRole('button',{name:'Filipino song'}).waitFor({state:'detached'});assert.deepEqual(await f.ok('/music-tags'),[]);
  assert.deepEqual(errors,[]);
});

test('a WAV added in Assets is listed in Audio Mixing and can be used; other types say why not',{timeout:120_000},async t=>{
  const work=await mkdtemp(join(tmpdir(),'mix-wav-')),at=name=>join(work,name);t.after(()=>rm(work,{recursive:true,force:true}));
  execFileSync('ffmpeg',['-v','error','-y','-f','lavfi','-i','sine=f=330:d=6',at('Pahintulot.wav')]);execFileSync('ffmpeg',['-v','error','-y','-f','lavfi','-i','sine=f=440:d=2',at('Tugtog.flac')]);
  const f=await stickProject(t,{shots:2}),browser=await chromium.launch({executablePath:process.env.WANDERER_BROWSER,args:['--no-sandbox']});t.after(()=>browser.close());
  for(const [name,type] of [['Pahintulot.wav','audio/wav'],['Tugtog.flac','audio/flac']])assert.equal((await fetch(f.url+'/api/audio-production/library',{method:'POST',headers:{'x-wanderer':'1','content-type':type,'x-file-name':name},body:await readFile(at(name))})).status,201);
  const page=await browser.newPage({viewport:{width:390,height:844}}),errors=[];page.on('pageerror',e=>errors.push(e.message));page.setDefaultTimeout(20_000);
  await page.goto(f.url+'/#project='+f.id,{waitUntil:'domcontentloaded'});
  await page.getByRole('navigation',{name:'Production steps'}).getByRole('button',{name:/Scene Production/}).click();
  await page.getByRole('group',{name:'Production workspaces'}).getByRole('button',{name:'Audio',exact:true}).click();
  const card=page.locator('details.audio-mixing');await card.waitFor();if(!await card.evaluate(e=>e.open))await card.locator('summary').click();
  await card.getByRole('button',{name:'Add / upload music'}).click();
  const picker=page.getByRole('dialog',{name:'Add music'}),use=picker.getByRole('button',{name:'Use Pahintulot.wav from Assets'});await use.waitFor();
  await picker.getByText('Not usable here: Tugtog.flac. Save it as MP3 or WAV and add it above.').waitFor();if(process.env.ACCEPT_OUT)await page.screenshot({path:process.env.ACCEPT_OUT+'/mix-wav.png'});
  await use.click();const clip=page.getByRole('dialog',{name:'Choose the part to use'});await clip.getByRole('img',{name:'Waveform of Pahintulot.wav'}).waitFor();await clip.getByRole('button',{name:'Apply'}).click();await clip.waitFor({state:'detached'});
  await card.locator('.mix-list>li').filter({hasText:'Pahintulot.wav'}).waitFor();assert.equal((await f.ok(`/projects/${f.id}/sequences`)).placements[0].problems.length,0);assert.deepEqual(errors,[]);
});

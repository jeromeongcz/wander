import assert from 'node:assert/strict';
import test from 'node:test';
import {execFile} from 'node:child_process';
import {copyFile} from 'node:fs/promises';
import {join} from 'node:path';
import {promisify} from 'node:util';
import {chromium} from 'playwright-core';
import {app,until,job} from './helpers/app-fixtures.mjs';
import {sequenceControlFixture} from './helpers/sequence-control-fixture.mjs';
import {recordCue} from './helpers/narration-recording.mjs';

// Scene Production V3, Phase 8: one film made with the new controls, exported natively and compared with its preview.
// SAMPLE_OUT=<folder> keeps a copy of the video and its subtitle file.
const run=promisify(execFile);
const SIZE={w:320,h:180};
const gray=(file,seconds)=>new Promise((resolve,reject)=>execFile('ffmpeg',['-v','error','-i',file,'-ss',String(seconds),'-frames:v','1','-vf',`scale=${SIZE.w}:${SIZE.h},format=gray`,'-f','rawvideo','-'],
  {encoding:'buffer',maxBuffer:1<<20},(error,stdout)=>error?reject(error):resolve([...stdout])));
const difference=(a,b)=>a.reduce((sum,v,i)=>sum+Math.abs(v-b[i]),0)/a.length;

async function film(t){
  const f=await app(t,{creativeAdapters:{}}),setup=await sequenceControlFixture(f,{shotLengths:[4,3,3,2],duration:12,distinct:true,fullFrame:true,audio:true,ambience:true,effects:true});
  const sheet=async()=>(await f.get(setup.scope)).body;
  const shots=(await sheet()).shots;
  // Narration is a two second tone at the start of each shot; ambience is prepared and then muted.
  for(const shot of shots)await recordCue(f,setup,shot.sequences.find(s=>s.kind==='narration').id,Math.min(2,shot.seconds-.5));
  for(const shot of shots){
    const id=shot.sequences.find(s=>s.kind==='ambience').id;
    const made=await f.post(setup.scope+'/audio',{sequenceId:id});
    await until(async()=>(await job(f,made.body.id))?.state!=='running','ambience did not finish',60000);
    const cue=(await sheet()).audio.find(a=>a.id===id);
    assert.equal((await f.post(setup.scope+'/audio-mix',{sequenceId:id,assetId:cue.assetId,revision:cue.mix.revision,gain:0,trimStart:0,trimEnd:null,fadeIn:0,fadeOut:0})).status,200);
  }
  const ok=async(path,body)=>{const r=await f.post(setup.scope+path,body);assert.equal(r.status,200,path+' '+JSON.stringify(r.body));return r.body;};
  await ok('/caption-style',{scope:'project',targetId:'',revision:0,style:{preset:'boxed',size:'large'}});
  await ok('/caption-style',{scope:'shot',targetId:shots[1].id,revision:0,style:{preset:'outline',position:'top',size:'large'}});
  const first=(await sheet()).captions.cues.find(c=>c.shotId===shots[0].id);
  await ok('/caption-cues',{sequenceId:first.sequenceId,assetId:first.assetId,revision:0,cues:[{start:.5,end:1.5,text:'A corrected caption line'}]});
  const camera=shots[2].sequences.find(s=>s.kind==='camera');
  await ok('/adjust-motion',{sequenceId:camera.id,speed:1,intensity:1,camera:{pan:.09,tilt:0,zoom:0,shake:0,easing:'smooth'}});
  return {f,setup,sheet,shots,ok};
}
async function approve(f,setup,ok){
  for(const row of (await f.get(setup.scope)).body.approvals.shots)
    if(row.motionBasis&&!row.motionReviewed)await ok('/confirm-shot-motion',{shotId:row.id,fps:30,basis:row.motionBasis,confirmed:true});
  const review=await ok('/preview',{all:true,fps:30});
  await ok('/approve-shots',{expectedVersions:review.reviewVersions,fps:30});
}

test('the exported film matches its preview, keeps its sound and captions in time, and survives a restart',async t=>{
  const {f,setup,sheet,shots,ok}=await film(t);
  await approve(f,setup,ok);
  const sceneId=(await f.state()).scenes.find(s=>s.project_id===setup.id).id;
  const began=Date.now();
  const started=await f.post(`/projects/${setup.id}/export`,{sceneId,resolution:'720p',fps:30,quality:'draft',captions:'embedded',transition:'Cut'});
  assert.equal(started.status,202,JSON.stringify(started.body).slice(0,300));
  await until(async()=>{const j=await job(f,started.body.id);if(j&&['failed','interrupted','cancelled'].includes(j.state))assert.fail(JSON.stringify(j));return j?.state==='completed';},'export',240000);
  console.log('PERF export of 12s at 720p30 took '+((Date.now()-began)/1000).toFixed(1)+'s');
  const file=join(f.dir,'exports',started.body.id+'.mp4');

  const probe=JSON.parse((await run('ffprobe',['-v','error','-show_entries','stream=codec_type,width,height:format=duration','-of','json',file])).stdout);
  assert.ok(Math.abs(Number(probe.format.duration)-12)<.1,'12 seconds');
  assert.ok(probe.streams.some(s=>s.codec_type==='audio'),'has sound');
  // Sound sync: each shot's narration starts with the shot and there is silence before the next one.
  const silence=(await run('ffmpeg',['-v','info','-i',file,'-af','silencedetect=noise=-45dB:d=0.3','-f','null','-'])).stderr;
  const resumed=[...silence.matchAll(/silence_end: ([0-9.]+)/g)].map(m=>Number(m[1]));
  for(const at of [4,7,10])assert.ok(resumed.some(x=>Math.abs(x-at)<.15),`sound returns at ${at}s: ${resumed.map(x=>x.toFixed(2)).join(', ')}`);

  const browser=await chromium.launch({executablePath:process.env.WANDERER_BROWSER,args:['--no-sandbox','--disable-dev-shm-usage']});
  t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width:1280,height:900}});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto(f.url()+'/#project='+setup.id,{waitUntil:'domcontentloaded'});
  const panel=page.getByRole('region',{name:'Automatic sequence production'});
  await page.locator('[data-scene-id="'+setup.sceneId+'"]').click();
  await panel.locator('.seq-views.is-steps button').filter({hasText:'Scene Preview'}).click();
  await panel.getByRole('group',{name:'Playback scope'}).getByRole('button',{name:'Whole scene',exact:true}).click();
  const assembling=Date.now();
  await panel.getByRole('button',{name:'Preview selected scene',exact:true}).click();
  const player=panel.getByRole('region',{name:'Sequence preview'});
  await player.waitFor();
  console.log('PERF scene preview was ready in '+(Date.now()-assembling)+'ms');
  const position=player.getByLabel('Preview position');
  const rows=[];
  // 1.0 corrected caption, 2.5 none, 5.0 outline at the top, 8.5 boxed over a panned picture.
  for(const at of [1,2.5,5,8.5]){
    await position.fill(String(at));await page.waitForTimeout(800);
    const preview=await player.locator('canvas').evaluate(c=>{
      const o=document.createElement('canvas');o.width=320;o.height=180;const x=o.getContext('2d');x.drawImage(c,0,0,320,180);
      const d=x.getImageData(0,0,320,180).data,g=[];for(let i=0;i<d.length;i+=4)g.push(Math.round(.299*d[i]+.587*d[i+1]+.114*d[i+2]));return g;});
    rows.push({at,preview,matched:difference(preview,await gray(file,at))});
  }
  console.log('PARITY',JSON.stringify(rows.map(r=>[r.at,+r.matched.toFixed(2)])));
  for(const row of rows)assert.ok(row.matched<8,`preview and export agree at ${row.at}s (mean difference ${row.matched.toFixed(2)} of 255)`);
  assert.deepEqual(errors,[]);

  const srt=await f.post(`/projects/${setup.id}/export`,{sceneId,resolution:'720p',fps:30,quality:'draft',captions:'srt',transition:'Cut'});
  await until(async()=>(await job(f,srt.body.id))?.state==='completed','subtitle export',240000);
  const subtitles=(await f.file(`/exports/${srt.body.id}/srt`)).toString('utf8');
  assert.match(subtitles,/00:00:00,500 --> 00:00:01,500\nA corrected caption line/);
  // Caption parity and timing, pixel by pixel: where burning captions changed the export, the preview shows the burned picture.
  const clean=join(f.dir,'exports',srt.body.id+'.mp4');
  for(const row of rows){
    const burned=await gray(file,row.at),plain=await gray(clean,row.at);
    const mask=burned.flatMap((v,i)=>Math.abs(v-plain[i])>40?[i]:[]);
    if(row.at===2.5){assert.ok(mask.length<20,'no caption between cues');continue;}
    assert.ok(mask.length>100,`a caption is burned in at ${row.at}s (${mask.length} pixels)`);
    // The preview canvas is smaller, so the font is rounded differently: compare where the caption sits and how big it is.
    const box=frame=>{const at=frame.flatMap((v,i)=>Math.abs(v-plain[i])>40?[i]:[]);return at;};
    const xy=list=>{const xs=list.map(i=>i%SIZE.w),ys=list.map(i=>Math.floor(i/SIZE.w));return [Math.min(...xs),Math.min(...ys),Math.max(...xs),Math.max(...ys)];};
    const wanted=xy(mask),near=box(row.preview).filter(i=>{const x=i%SIZE.w,y=Math.floor(i/SIZE.w);return x>=wanted[0]-8&&x<=wanted[2]+8&&y>=wanted[1]-8&&y<=wanted[3]+8;});
    assert.ok(near.length>mask.length*.6&&near.length<mask.length*1.6,`the preview draws a caption of the same weight at ${row.at}s (${near.length} against ${mask.length})`);
    const got=xy(near);
    console.log('CAPTION',row.at,JSON.stringify(wanted),JSON.stringify(got));
    assert.ok(wanted.every((v,i)=>Math.abs(v-got[i])<=3),`the preview draws the caption in the same place at ${row.at}s: ${got} against ${wanted}`);
  }
  if(process.env.SAMPLE_OUT){
    await copyFile(file,join(process.env.SAMPLE_OUT,'wanderhub-v3-sample.mp4'));
    await copyFile(join(f.dir,'exports',srt.body.id+'.mp4'),join(process.env.SAMPLE_OUT,'wanderhub-v3-sample-without-burned-captions.mp4'));
    await run('ffmpeg',['-v','error','-y','-i',file,'-vf','fps=1/1.5,scale=420:-1,tile=4x2','-frames:v','1',join(process.env.SAMPLE_OUT,'sample-frames.png')]);
  }

  // Versions: a later style change asks for review again and keeps the approved version.
  const approvedBefore=(await sheet()).approvals.shots;
  assert.ok(approvedBefore.every(q=>q.approved),'all approved');
  const versions=(await sheet()).sceneVersions.find(v=>v.fingerprint);
  assert.ok(versions?.versions>=1);
  await ok('/caption-style',{scope:'shot',targetId:shots[0].id,revision:0,style:{preset:'minimal'}});
  const after=await sheet();
  assert.equal(after.approvals.shots.find(q=>q.id===shots[0].id).approved,false,'changed shot needs review');
  assert.equal(after.approvals.shots.find(q=>q.id===shots[3].id).approved,true,'other shots keep approval');
  assert.equal(after.sceneVersions.find(v=>v.sceneId===versions.sceneId).versions,versions.versions,'approved version retained');

  // Restart on the same data: settings and corrections are still there.
  await f.stop();await f.restart();
  const again=await sheet();
  assert.equal(again.captions.styles.length,3);
  assert.equal(again.captions.cues.find(c=>c.shotId===shots[0].id).edited,true);
});

test('a project database from before caption settings gains the new tables and loses nothing',async t=>{
  const {f,sheet}=await film(t);
  const before=await sheet();
  await f.stop();
  const {DatabaseSync}=await import('node:sqlite');
  const {readdir}=await import('node:fs/promises');
  const name=(await readdir(f.dir)).find(x=>/^wanderer\.sqlite$/.test(x));
  assert.ok(name,'database file');
  const db=new DatabaseSync(join(f.dir,name));db.exec('DROP TABLE caption_styles; DROP TABLE caption_edits');db.close();
  await f.restart();
  const after=await sheet();
  assert.deepEqual([after.captions.styles,after.captions.cues.filter(c=>c.edited)],[[],[]]);
  assert.deepEqual(after.audio.map(a=>[a.id,a.assetId]),before.audio.map(a=>[a.id,a.assetId]));
  assert.deepEqual(after.shots.map(q=>q.id),before.shots.map(q=>q.id));
});

test('the editor tabs and the review fit phone, tablet and desktop widths',async t=>{
  const {f,setup}=await film(t);
  const browser=await chromium.launch({executablePath:process.env.WANDERER_BROWSER,args:['--no-sandbox','--disable-dev-shm-usage']});
  t.after(()=>browser.close());
  for(const width of [375,768,1024,1440]){
    const page=await browser.newPage({viewport:{width,height:900}});
    const errors=[];page.on('pageerror',e=>errors.push(e.message));
    await page.goto(f.url()+'/#project='+setup.id,{waitUntil:'domcontentloaded'});
    const panel=page.getByRole('region',{name:'Automatic sequence production'});
    await page.locator('[data-scene-id="'+setup.sceneId+'"]').click();
    await page.locator('[data-shot-id="'+setup.shot.id+'"]').click();
    const fits=async where=>{await page.waitForTimeout(400);
      assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+2),true,where+' at '+width);
      if(process.env.SAMPLE_OUT&&(width===375||width===1440))await page.screenshot({path:join(process.env.SAMPLE_OUT,where.replace(/\W+/g,'-')+'-'+width+'.png'),fullPage:true});};
    await panel.getByRole('button',{name:'Scene Editor',exact:true}).click();
    for(const tab of ['Motion & Animation','Audio & Effects','Captions & Caption Styles']){
      const handle=panel.getByRole('tab',{name:tab,exact:true});await handle.evaluate(el=>window.scrollBy(0,el.getBoundingClientRect().top-window.innerHeight*.65));await handle.evaluate(el=>el.click());await fits(tab);
    }
    await panel.locator('.seq-views.is-steps button').filter({hasText:'Scene Preview'}).click();await fits('Scene Preview');
    assert.deepEqual(errors,[]);await page.close();
  }
});

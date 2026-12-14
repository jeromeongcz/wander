import assert from 'node:assert/strict';
import test from 'node:test';
import {execFileSync} from 'node:child_process';
import {mkdtemp,readFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {chromium} from 'playwright-core';
import {app} from './helpers/app-fixtures.mjs';
import {sequenceControlFixture} from './helpers/sequence-control-fixture.mjs';

// Phase 8 gap: the preview of an activated shot shows the clip frame for each shot time. The clip carries its own
// frame index in eight pixel blocks along its top edge, so every canvas read gives the clip frame that is on screen.
// ComfyUI is held and never used.
test('the shot preview shows the clip frame that matches each shot time',async t=>{
  const dir=await mkdtemp(join(tmpdir(),'wanderer-preview-frames-'));t.after(()=>rm(dir,{recursive:true,force:true}));
  const f=await app(t);
  // One shot, so the scene preview is exactly that shot (its clip).
  const setup=await sequenceControlFixture(f,{prepare:false,fullFrame:true,animated:true,productionMode:'guided',shotLengths:[7],duration:7,renderingStyle:'Anime'});
  const base='/projects/'+setup.id;
  const report=(await f.get(base+'/sequences')).body;
  const opening=report.openingFrameApproval.openings[0].fingerprint;
  const shotId=report.assets.find(a=>a.fingerprint===opening).uses[0].shotId;
  const path=join(dir,'coded.mp4');
  execFileSync('ffmpeg',['-v','error','-y','-f','lavfi','-i','testsrc2=s=640x360:r=24:d=7','-filter_complex',
    "[0:v]geq=r='if(lt(Y\\,48)*lt(X\\,384)\\,255*mod(floor(N/pow(2\\,floor(X/48))/1)\\,2)\\,r(X\\,Y))':g='if(lt(Y\\,48)*lt(X\\,384)\\,255*mod(floor(N/pow(2\\,floor(X/48))/1)\\,2)\\,g(X\\,Y))':b='if(lt(Y\\,48)*lt(X\\,384)\\,0\\,b(X\\,Y))'[v]",
    '-map','[v]','-c:v','libx264','-pix_fmt','yuv420p','-an',path]);
  const made=await (await fetch(f.url()+'/api'+base+'/media-candidates?target='+encodeURIComponent('opening:'+opening)+'&coverage=shot',
    {method:'POST',headers:{'Content-Type':'video/mp4','X-Wanderer':'1','X-File-Name':'coded.mp4'},body:await readFile(path)})).json();
  assert.ok(made.id,'the clip was uploaded');
  await fetch(f.url()+'/api'+base+'/media-candidates/'+made.id+'/approve',{method:'POST',headers:{'X-Wanderer':'1','Content-Type':'application/json'},body:'{}'});
  const act=await fetch(f.url()+'/api'+base+'/shots/'+shotId+'/source-video',{method:'POST',headers:{'Content-Type':'application/json','X-Wanderer':'1'},body:JSON.stringify({candidateId:made.id})});
  assert.equal(act.status,200,await act.clone().text());
  const browser=await chromium.launch({executablePath:process.env.WANDERER_BROWSER,args:['--no-sandbox','--disable-dev-shm-usage']});
  t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width:1280,height:900}});
  page.setDefaultTimeout(20000);
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto(f.url()+'/#project='+setup.id,{waitUntil:'domcontentloaded'});
  // The native preview: Scene Preview & Approval, then preview the selected shot (the scene is that one shot).
  await page.getByRole('button',{name:'Scene Preview & Approval'}).first().click();
  await page.getByRole('button',{name:/^Preview (selected shot|all scenes)$|^Generate motion preview$/}).first().click();
  // The scene player plays in real time: sample the canvas together with the time it shows.
  const player=page.locator('section[aria-label="Sequence preview"]').first();
  await player.locator('canvas.sequence-preview').waitFor({state:'attached'});
  await page.getByRole('button',{name:'Play',exact:true}).first().click();
  const readFrames=()=>page.evaluate(()=>{
    const c=document.querySelector('canvas.sequence-preview');const ctx=c.getContext('2d');
    const {width:w,height:h}=c;
    let code=0;
    for(let k=0;k<8;k++){
      const x=Math.round((k*48+24)*w/640),y=Math.round(24*h/360);
      const [r]=ctx.getImageData(x,y,1,1).data;if(r>127)code+=2**k;
    }
    const text=document.querySelector('.shot-viewer-controls small')?.textContent??'';
    return {code,time:Number(text.split('/')[0]),text};
  });
  const results=[];
  for(let i=0;i<8;i++){
    await page.waitForTimeout(450);
    const sample=await readFrames();
    results.push({...sample,expected:Math.floor(sample.time*24)});
  }
  if(process.env.PREVIEW_DEBUG)console.log('DEBUG '+JSON.stringify(results));
  // Each read shows the clip frame that matches the time the player shows (within two frames of playback lag).
  const moving=results.filter(r=>r.time>0.2&&r.time<6.8);
  assert.ok(moving.length>=4,'the preview played through the clip');
  for(const r of moving)assert.ok(Math.abs(r.code-r.expected)<=2,`at ${r.time}s the preview shows clip frame ${r.code}, expected about ${r.expected}`);
  assert.deepEqual(errors,[],'the page reports no errors');
});

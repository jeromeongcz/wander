import assert from 'node:assert/strict';
import test from 'node:test';
import {execFileSync} from 'node:child_process';
import {mkdtemp,readFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {chromium} from 'playwright-core';
import {app,mockComfy} from './helpers/imagegen-fixtures.mjs';
import {sequenceControlFixture} from './helpers/sequence-control-fixture.mjs';

// Phase 8 intervals, preview: an approved clip that owns the opening interval of a shot shows its own frame inside that interval,
// at the time export uses; outside the interval the shot shows native animation. The clip carries its frame index in eight pixel
// blocks, so each canvas read gives the clip frame on screen. ComfyUI is held and never used.
test('Motion & Animation preview shows the interval clip’s frame inside its interval',async t=>{
  const dir=await mkdtemp(join(tmpdir(),'wanderer-interval-preview-'));t.after(()=>rm(dir,{recursive:true,force:true}));
  const mock=await mockComfy();t.after(()=>{mock.release();return mock.close();});mock.hold();
  const f=await app(t,{mock});
  // Native artwork is prepared and approved: the shot still has native parts outside its interval.
  const setup=await sequenceControlFixture(f,{distinct:true,fullFrame:true,animated:true,productionMode:'guided',shotLengths:[7],duration:7,renderingStyle:'Anime'});
  const base='/projects/'+setup.id;
  const report=(await f.get(base+'/sequences')).body;
  const opening=report.openingFrameApproval.openings[0].fingerprint;
  const shotId=report.assets.find(a=>a.fingerprint===opening).uses[0].shotId;
  const target='opening:'+opening;
  const upload=async(file,bytes,coverage)=>(await fetch(f.url()+'/api'+base+'/media-candidates?target='+encodeURIComponent(target)+'&coverage='+coverage,
    {method:'POST',headers:{'Content-Type':'video/mp4','X-Wanderer':'1','X-File-Name':file},body:bytes}));
  // The interval length is measured by a probe upload; the clip used is then exactly that long, so it fits.
  const probeFile=join(dir,'probe.mp4');
  execFileSync('ffmpeg',['-v','error','-y','-f','lavfi','-i','testsrc2=s=640x360:r=24:d=9','-c:v','libx264','-pix_fmt','yuv420p','-an',probeFile]);
  const probe=await (await upload('probe.mp4',await readFile(probeFile),'opening')).json();
  const required=probe.coverage.requiredSeconds;
  assert.ok(required>1&&required<6,'the opening interval is a part of the shot');
  const path=join(dir,'coded.mp4');
  const frames=Math.round(required*24);
  execFileSync('ffmpeg',['-v','error','-y','-f','lavfi','-i',`testsrc2=s=640x360:r=24:d=${frames/24}`,'-filter_complex',
    "[0:v]geq=r='if(lt(Y\\,48)*lt(X\\,384)\\,255*mod(floor(N/pow(2\\,floor(X/48))/1)\\,2)\\,r(X\\,Y))':g='if(lt(Y\\,48)*lt(X\\,384)\\,255*mod(floor(N/pow(2\\,floor(X/48))/1)\\,2)\\,g(X\\,Y))':b='if(lt(Y\\,48)*lt(X\\,384)\\,0\\,b(X\\,Y))'[v]",
    '-map','[v]','-c:v','libx264','-pix_fmt','yuv420p','-an',path]);
  const made=await (await upload('coded.mp4',await readFile(path),'opening')).json();
  assert.equal(made.coverage.fit,'fits');
  await fetch(f.url()+'/api'+base+'/media-candidates/'+made.id+'/approve',{method:'POST',headers:{'X-Wanderer':'1','Content-Type':'application/json'},body:'{}'});
  const act=await fetch(f.url()+'/api'+base+'/shots/'+shotId+'/source-intervals',{method:'POST',headers:{'Content-Type':'application/json','X-Wanderer':'1'},body:JSON.stringify({candidateId:made.id})});
  assert.equal(act.status,200,await act.clone().text());
  const interval=(await act.json()).intervals[0];
  assert.equal(interval.startSeconds,0,'the opening interval starts the shot');
  const browser=await chromium.launch({executablePath:process.env.WANDERER_BROWSER,args:['--no-sandbox','--disable-dev-shm-usage']});
  t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width:1280,height:900}});
  page.setDefaultTimeout(20000);
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto(f.url()+'/#project='+setup.id,{waitUntil:'domcontentloaded'});
  // The artwork workspace must resolve active intervals without an extra Review Shot Motion click.
  await page.locator('[data-scene-id="'+setup.sceneId+'"]').click();
  await page.locator('[data-shot-id="'+shotId+'"]').click();
  await page.getByRole('button',{name:'Artwork & Keyframes',exact:true}).click();
  await page.getByText('Hybrid video / native playback',{exact:true}).waitFor();
  const artworkPlayer=page.getByRole('region',{name:'Shot preview',exact:true});
  const artworkSlider=artworkPlayer.getByRole('slider',{name:'Preview timeline'});
  await artworkSlider.evaluate(input=>{Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(input,'1');input.dispatchEvent(new Event('input',{bubbles:true}));});
  await page.waitForFunction(()=>{
    const c=document.querySelector('.shot-player canvas');if(!c||c.hidden)return false;
    const ctx=c.getContext('2d');let code=0;
    for(let k=0;k<8;k++)if(ctx.getImageData(Math.round((k*48+24)*c.width/640),Math.round(24*c.height/360),1,1).data[0]>127)code+=2**k;
    return Math.abs(code-24)<=1;
  },null,{timeout:10000});
  await page.getByRole('button',{name:'Motion & Animation',exact:true}).click();
  await page.getByRole('button',{name:'Generate motion preview',exact:true}).click();
  const player=page.locator('section[aria-label="Sequence preview"]').first();
  await player.locator('canvas.sequence-preview').waitFor({state:'attached'});
  const slider=player.locator('input[aria-label="Preview timeline"],input[aria-label="Preview position"]');
  const sliderBox=await slider.boundingBox();
  assert.ok(sliderBox,'Motion & Animation exposes its preview timeline');
  const maximum=Number(await slider.getAttribute('max'));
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
  for(const targetTime of [.5,1,1.5]){
    await slider.click({position:{x:sliderBox.width*targetTime/maximum,y:sliderBox.height/2}});
    let sample={code:-1,time:0,text:''};
    // CI runs this alongside other browser suites, and a paused video can need
    // several seconds to decode after a seek on a busy runner.
    for(let attempt=0;attempt<100;attempt++){
      await page.waitForTimeout(100);
      sample=await readFrames();
      if(sample.time>0.2&&sample.time<interval.endSeconds-.3&&Math.abs(sample.code-Math.floor(sample.time*24))<=2)break;
    }
    results.push({...sample,expected:Math.floor(sample.time*24)});
  }
  // Seeking into the interval draws the clip frame for the displayed shot time (within two frames).
  assert.equal(results.length,3);
  for(const r of results){
    assert.ok(r.time>0.2&&r.time<interval.endSeconds-.3,`seek landed inside the clip interval: ${r.time}s`);
    assert.ok(Math.abs(r.code-r.expected)<=2,`at ${r.time}s the preview shows clip frame ${r.code}, expected about ${r.expected}`);
  }
  assert.deepEqual(errors,[],'the page reports no errors');
});

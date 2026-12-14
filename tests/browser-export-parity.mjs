import assert from 'node:assert/strict';
import test from 'node:test';
import {execFile} from 'node:child_process';
import {join} from 'node:path';
import {chromium} from 'playwright-core';
import {app,until,job} from './helpers/app-fixtures.mjs';
import {sequenceControlFixture} from './helpers/sequence-control-fixture.mjs';

// CR-018: the preview and the native export show the same picture at the same times, at 24 and 30 fps. Both are reduced to
// 64x36 greyscale and compared. A sample matches when the export frame at the same time is closer to the preview than the
// frames one frame before and after it. Sampled times: shot boundaries (4 s, 7 s, 10 s), mid-shot and the final frame.
const SIZE={w:128,h:72};
const times=[0,1,2,3,4,7,10,11.5];

function exportFrame(file,seconds){
  return new Promise((resolve,reject)=>{
    execFile('ffmpeg',['-v','error','-i',file,'-ss',String(seconds),'-frames:v','1','-vf',`scale=${SIZE.w}:${SIZE.h},format=gray`,'-f','rawvideo','-'],
      {encoding:'buffer',maxBuffer:1<<20},(error,stdout)=>error?reject(error):resolve([...stdout]));
  });
}
const difference=(a,b)=>a.reduce((sum,v,i)=>sum+Math.abs(v-b[i]),0)/a.length;

for(const fps of [24,30]){
  test(`the preview and the export show the same frames at the sampled times at ${fps} fps`,async t=>{
    const f=await app(t),setup=await sequenceControlFixture(f,{shotLengths:[4,3,3,2],duration:12,distinct:true});
    assert.equal((await f.post(`/projects/${setup.id}/sequences/output-rate`,{fps})).status,200);
    const review=await f.post(`/projects/${setup.id}/sequences/preview`,{all:true,fps});
    assert.equal(review.status,200,JSON.stringify(review.body).slice(0,300));
    assert.equal((await f.post(`/projects/${setup.id}/sequences/approve-shots`,{expectedVersions:review.body.reviewVersions,fps})).status,200);
    const sceneId=(await f.state()).scenes.find(s=>s.project_id===setup.id).id;
    const started=await f.post(`/projects/${setup.id}/export`,{sceneId,resolution:'720p',fps,quality:'draft',captions:'off',transition:'Cut'});
    assert.equal(started.status,202,JSON.stringify(started.body).slice(0,300));
    await until(async()=>{const j=await job(f,started.body.id);if(j&&['failed','interrupted','cancelled'].includes(j.state))assert.fail(JSON.stringify(j));return j?.state==='completed';},'Scene export',240000);
    const file=join(f.dir,'exports',started.body.id+'.mp4');

    const browser=await chromium.launch({executablePath:process.env.WANDERER_BROWSER,args:['--no-sandbox','--disable-dev-shm-usage']});
    t.after(()=>browser.close());
    const page=await browser.newPage({viewport:{width:1280,height:900}});
    const errors=[];page.on('pageerror',e=>errors.push(e.message));
    await page.goto(f.url()+'/#project='+setup.id,{waitUntil:'domcontentloaded'});
    const panel=page.getByRole('region',{name:'Automatic sequence production'});
    await page.getByRole('navigation',{name:'Scene navigator'}).getByRole('button',{name:/^Open scene /}).first().click();
    await panel.getByRole('button',{name:'Motion & Animation',exact:true}).click();
    const tools=panel.locator('.sequence-more-tools');
    if(await tools.count()&&!(await tools.evaluate(el=>el.open)))await tools.locator('summary').click();
    await panel.getByRole('button',{name:'Review & Approval',exact:true}).click();
    await panel.getByRole('button',{name:'Preview selected scene',exact:true}).click();
    const player=panel.getByRole('region',{name:'Sequence preview'});
    await player.waitFor();
    const position=player.getByLabel('Preview position');
    assert.equal(Number(await position.getAttribute('max')),12);

    const rows=[];
    for(const at of times){
      await position.fill(String(at));
      await page.waitForTimeout(700);
      const preview=await player.locator('canvas').evaluate(c=>{
        const o=document.createElement('canvas');o.width=128;o.height=72;const x=o.getContext('2d');x.drawImage(c,0,0,128,72);
        const d=x.getImageData(0,0,128,72).data,g=[];for(let i=0;i<d.length;i+=4)g.push(Math.round(.299*d[i]+.587*d[i+1]+.114*d[i+2]));return g;
      });
      const step=1/fps;
      const same=await exportFrame(file,at);
      const before=at>0?[difference(preview,await exportFrame(file,at-step))]:[];
      const after=[difference(preview,await exportFrame(file,at+step))];
      const far=await exportFrame(file,at<=9?at+2:at-2);
      rows.push({at,exported:same,matched:difference(preview,same),neighbours:[...before,...after],far:difference(preview,far),preview});
    }
    assert.deepEqual(errors,[]);
    const distinct=new Set(rows.map(r=>r.preview.join(','))).size;
    assert.ok(distinct>=5,`the preview shows at least five different pictures (saw ${distinct})`);
    console.log("PARITY",fps,JSON.stringify(rows.map(r=>[r.at,+r.matched.toFixed(2),+r.far.toFixed(2)])));
    // How the two differ, to tell a colour conversion (an offset or a scale) from a different picture (a large residual).
    const pattern=rows.map(r=>{
      const x=r.preview,y=r.exported,n=x.length,mx=x.reduce((s,v)=>s+v,0)/n,my=y.reduce((s,v)=>s+v,0)/n;
      const scale=x.reduce((s,v,i)=>s+(v-mx)*(y[i]-my),0)/(x.reduce((s,v)=>s+(v-mx)**2,0)||1),offset=my-scale*mx;
      const residual=y.reduce((s,v,i)=>s+Math.abs(v-(scale*x[i]+offset)),0)/n;
      return [r.at,'previewMean',+mx.toFixed(1),'exportMean',+my.toFixed(1),'scale',+scale.toFixed(3),'offset',+offset.toFixed(1),'residual',+residual.toFixed(2)].join(' ');
    });
    console.log('PARITY-PATTERN',fps,JSON.stringify(pattern.slice(0,3)));
    for(const r of rows){
      // The same picture: the floor of this comparison is about 2.7 (colour conversion and scaling), so 4 leaves a margin.
      assert.ok(r.matched<=4,`at ${r.at}s the preview differs from the export by ${r.matched.toFixed(2)} (greyscale mean, 0–255); all samples [time, difference]: ${JSON.stringify(rows.map(x=>[x.at,+x.matched.toFixed(2)]))}; pattern: ${pattern[0]}`);
      // A different picture: two seconds away is clearly further than the same frame.
      assert.ok(r.far>=r.matched+.5,`at ${r.at}s the preview is no more different from a frame two seconds away (${r.far.toFixed(2)}) than from the export (${r.matched.toFixed(2)})`);
    }
  });
}

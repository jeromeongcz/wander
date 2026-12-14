import assert from 'node:assert/strict';
import test from 'node:test';
import {execFileSync} from 'node:child_process';
import {mkdtemp,readFile,rm} from 'node:fs/promises';
import {existsSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {app,until,job} from './helpers/app-fixtures.mjs';
import {sequenceControlFixture} from './helpers/sequence-control-fixture.mjs';
import {probe} from '../app/server/export/native.mjs';

// Phase 10: a fixture-only full-project export combines an approved interval clip and native artwork.
// The output is decoded at both clip boundaries and compared with the clip's frame codes.
const chrome=process.env.HYPERFRAMES_BROWSER_PATH||'/usr/bin/chromium';
const canRender=existsSync(chrome)&&!!process.env.HYPERFRAMES_BROWSER_PATH;
const fps=30;
function makeClip(path,frames){
  const seconds=frames/fps;
  execFileSync('ffmpeg',['-v','error','-y','-f','lavfi','-i',`testsrc2=s=360x640:r=${fps}:d=${seconds}`,
    '-frames:v',String(frames),'-c:v','libx264','-pix_fmt','yuv420p','-an',path]);
}
function sample(path,frame){return execFileSync('ffmpeg',['-v','error','-i',path,'-vf',`select=eq(n\\,${frame}),scale=32:32:flags=area,format=gray`,'-frames:v','1','-f','rawvideo','-']);}
function meanDifference(a,b){let sum=0;for(let i=0;i<a.length;i++)sum+=Math.abs(a[i]-b[i]);return sum/a.length;}
const post=(f,path,body={})=>f.post(path,body);

test('a full-project native export preserves an approved interval video and native artwork at their timeline boundaries',{skip:canRender?false:'Set HYPERFRAMES_BROWSER_PATH to installed Chromium for native HyperFrames'},async t=>{
  const dir=await mkdtemp(join(tmpdir(),'wanderer-hybrid-project-'));t.after(()=>rm(dir,{recursive:true,force:true}));
  const f=await app(t);
  const setup=await sequenceControlFixture(f,{prepare:true,distinct:true,fullFrame:true,animated:true,productionMode:'guided',shotLengths:[7,3],duration:10,renderingStyle:'Anime'});
  const base=`/projects/${setup.id}`,scope=base+'/sequences';
  const report=(await f.get(scope)).body;
  const shot=report.shots[0];
  const pictures=report.assets.filter(a=>a.uses[0]?.shotId===shot.id);
  assert.ok(pictures.length>=2,'fixture shot has a keyframe interval: '+JSON.stringify({shotId:shot.id,assetUses:report.assets.map(a=>a.uses?.[0]?.shotId)}));
  const keyframe=pictures[1].fingerprint,target='keyframe:'+keyframe;
  const probePath=join(dir,'probe.mp4');makeClip(probePath,60);
  const probeUpload=await (await fetch(f.url()+'/api'+base+'/media-candidates?target='+encodeURIComponent(target)+'&coverage=keyframe',
    {method:'POST',headers:{'Content-Type':'video/mp4','X-Wanderer':'1','X-File-Name':'probe.mp4'},body:await readFile(probePath)})).json();
  const frames=Math.round(probeUpload.coverage.requiredSeconds*fps);
  assert.ok(frames>0);
  const clipPath=join(dir,'clip.mp4');makeClip(clipPath,frames);
  const uploaded=await (await fetch(f.url()+'/api'+base+'/media-candidates?target='+encodeURIComponent(target)+'&coverage=keyframe',
    {method:'POST',headers:{'Content-Type':'video/mp4','X-Wanderer':'1','X-File-Name':'coded.mp4'},body:await readFile(clipPath)})).json();
  assert.equal(uploaded.coverage.fit,'fits');
  assert.equal((await post(f,base+'/media-candidates/'+uploaded.id+'/approve')).status,200);
  assert.equal((await post(f,base+'/shots/'+shot.id+'/source-intervals',{candidateId:uploaded.id})).status,200);

  const motionPreview=await post(f,scope+'/preview',{all:true,fps});
  assert.equal(motionPreview.status,200,JSON.stringify(motionPreview.body).slice(0,400));
  const previewShot=motionPreview.body.shots.find(q=>q.id===shot.id);
  assert.equal(previewShot.sourceIntervals[0].candidateId,uploaded.id);
  assert.equal(motionPreview.body.shots.length,2,'the project preview includes both shots');
  for(const row of motionPreview.body.shots){
    const single=await post(f,scope+'/preview',{shotId:row.id,fps});
    const basis=single.body.motionReviewVersions?.[row.id];
    if(basis)assert.equal((await post(f,scope+'/confirm-shot-motion',{shotId:row.id,confirmed:true,basis,fps})).status,200);
  }
  const review=await post(f,scope+'/preview',{all:true,fps});
  assert.equal((await post(f,scope+'/approve-shots',{expectedVersions:review.body.reviewVersions,fps})).status,200);
  const composed=await post(f,scope+'/preview',{all:true,composition:true,fps});
  assert.equal(composed.status,200);
  assert.equal((await post(f,base+'/compose/approve',{fps})).status,200);
  const started=await post(f,base+'/export',{sceneId:null,resolution:'720p',fps,quality:'draft',captions:'off',transition:'Cut'});
  assert.equal(started.status,202,JSON.stringify(started.body).slice(0,300));
  await until(async()=>{const current=await job(f,started.body.id);if(current&&['failed','interrupted','cancelled'].includes(current.state))assert.fail(JSON.stringify(current));return current?.state==='completed';},'hybrid full-project export',180000);

  const output=join(f.dir,'exports',started.body.id+'.mp4'),info=await probe(output);
  const video=info.streams.find(s=>s.codec_type==='video');
  assert.equal(+video.nb_frames,composed.body.seconds*fps);
  assert.equal(+info.format.duration,10);
  const clipStart=Math.round((previewShot.playStart+previewShot.sourceIntervals[0].startSeconds)*fps);
  const clipEnd=Math.round((previewShot.playStart+previewShot.sourceIntervals[0].endSeconds)*fps);
  const storedClip=join(f.dir,'media',uploaded.id);
  for(const sourceFrame of [0,Math.floor(frames/2),frames-1]){
    const rendered=sample(output,clipStart+sourceFrame),source=sample(storedClip,sourceFrame);
    assert.ok(meanDifference(rendered,source)<35,`export frame ${clipStart+sourceFrame} matches clip frame ${sourceFrame}; mean difference ${meanDifference(rendered,source).toFixed(2)}`);
  }
  const nativeAfter=sample(output,clipEnd+Math.floor(fps/2));
  assert.ok(meanDifference(nativeAfter,sample(storedClip,frames-1))>3,'native artwork resumes after the video interval');
  const nextShot=motionPreview.body.shots.find(q=>q.id!==shot.id);
  assert.ok(meanDifference(sample(output,Math.round((nextShot.playStart+.5)*fps)),sample(storedClip,Math.floor(frames/2)))>3,
    'the next shot also uses its native artwork rather than the interval clip');
});

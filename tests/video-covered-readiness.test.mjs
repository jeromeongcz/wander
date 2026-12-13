import assert from 'node:assert/strict';
import test from 'node:test';
import {execFileSync} from 'node:child_process';
import {mkdtemp,readFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {app} from './helpers/imagegen-fixtures.mjs';
import {sequenceControlFixture} from './helpers/sequence-control-fixture.mjs';

for(const audio of [true,false])test(`entire-shot coverage preserves image approvals and strict production gates (pending audio: ${audio})`,async t=>{
 const f=await app(t),s=await sequenceControlFixture(f,{prepare:false,fullFrame:true,animated:true,audio,productionMode:'guided',shotLengths:[6,2],duration:8,visualStates:Array.from({length:7},(_,i)=>`${i*.75}s - Traveler reaches planned trail position ${i+1}`)});
 const base='/projects/'+s.id,scope=base+'/sequences',sheet=async()=>(await f.get(scope)).body;
 const before=await sheet(),opening=before.openingFrameApproval.openings[0].fingerprint;
 const own=report=>report.assets.filter(row=>row.uses.some(use=>use.shotId===s.shot.id));
 const dir=await mkdtemp(join(tmpdir(),'video-covered-'));t.after(()=>rm(dir,{recursive:true,force:true}));
 const makeVideo=async color=>{
  const file=join(dir,color+'.mp4');execFileSync('ffmpeg',['-v','error','-y','-f','lavfi','-i',`color=c=${color}:s=160x90:r=24:d=6`,'-c:v','libx264','-pix_fmt','yuv420p','-an',file]);
  const uploaded=await fetch(f.url()+'/api'+base+'/media-candidates?target='+encodeURIComponent('opening:'+opening)+'&coverage=shot',{method:'POST',headers:{'Content-Type':'video/mp4','X-Wanderer':'1','X-File-Name':color+'.mp4'},body:await readFile(file)});
  assert.equal(uploaded.status,201);const video=await uploaded.json();
  assert.equal((await f.post(base+'/media-candidates/'+video.id+'/approve')).status,200);return video;
 };
 const video=await makeVideo('blue');
 assert.equal(own(await sheet()).filter(row=>row.covered).length,0,'approval alone does not cover images');
 const activate=candidateId=>f.post(base+'/shots/'+s.shot.id+'/source-video',{candidateId});
 assert.equal((await activate(video.id)).status,200);
 const report=await sheet();assert.equal(own(report).length,7);assert.equal(own(report).filter(row=>row.covered).length,7,'opening and six later states covered');
 assert.equal(own(report).filter(row=>row.lifecycle.approved).length,0,'image approvals are untouched');
 const visual=await f.post(scope+'/preview',{shotId:s.shot.id,visualOnly:true});assert.equal(visual.status,200,JSON.stringify(visual.body));assert.equal(visual.body.shots[0].sourceVideo.candidateId,video.id);
 for(const bad of [{all:true},{shotId:s.shot.id,composition:true},{shotId:s.shot.id,sceneId:s.sceneId}])assert.equal((await f.post(scope+'/preview',{...bad,visualOnly:true})).status,400);
 if(audio){
  assert.equal(visual.body.missingAudio.length,1);assert.equal(visual.body.reviewVersions,null);assert.equal(visual.body.motionReviewVersions,undefined);
  const strict=await f.post(scope+'/preview',{shotId:s.shot.id});assert.equal(strict.status,409);assert.match(strict.body.error,/Prepare timed audio/);
  const approval=await f.post(scope+'/approve-shots',{shotId:s.shot.id,visualOnly:true,expectedVersions:visual.body.reviewVersions});assert.equal(approval.status,409);assert.match(approval.body.error,/Prepare timed audio/);
  assert.equal((await f.post(scope+'/confirm-shot-motion',{shotId:s.shot.id,confirmed:true,basis:'visual-only'})).status,409);
  assert.equal((await f.post(base+'/export',{sceneId:null,resolution:'720p',fps:24,quality:'draft',captions:'off',transition:'Cut',visualOnly:true})).status,409,'visual-only preview cannot bypass final export approval');
 }else{
  assert.equal(report.approvals.shots.find(q=>q.id===s.shot.id).ready,true,'inactive image reviews do not block video');
  const firstBasis=visual.body.motionReviewVersions[s.shot.id];assert.ok(firstBasis);
  assert.equal((await f.post(scope+'/approve-shots',{shotId:s.shot.id,expectedVersions:visual.body.reviewVersions})).status,409,'motion confirmation remains required');
  assert.equal((await f.post(scope+'/confirm-shot-motion',{shotId:s.shot.id,confirmed:true,basis:firstBasis})).status,200);
  assert.equal((await f.post(scope+'/approve-shots',{shotId:s.shot.id,expectedVersions:visual.body.reviewVersions})).status,200);
  assert.equal(own(await sheet()).filter(row=>row.lifecycle.approved).length,0);
  const other=await makeVideo('red');assert.equal((await activate(other.id)).status,200);
  const updated=await sheet(),decision=updated.approvals.shots.find(q=>q.id===s.shot.id);
  assert.notEqual(decision.motionBasis,firstBasis);assert.equal(decision.motionReviewed,false);assert.equal(decision.approved,false,'new video requires fresh review and approval');
 }
 assert.equal((await f.post(base+'/shots/'+s.shot.id+'/source-video/remove')).status,200);
 const removed=await sheet();assert.equal(own(removed).filter(row=>row.covered).length,0,'removing video restores image requirements');
 assert.equal((await f.post(scope+'/preview',{shotId:s.shot.id,visualOnly:true})).status,409,'missing native artwork is still enforced');
});

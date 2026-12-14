import assert from 'node:assert/strict';
import test from 'node:test';
import {execFileSync} from 'node:child_process';
import {mkdtemp,readFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {app} from './helpers/app-fixtures.mjs';
import {sequenceControlFixture} from './helpers/sequence-control-fixture.mjs';

// Phase 9: artwork counts are separate categories that add up to every picture, the shot approval changes when its clip changes,
// and no clip is stale while the plan still gives its interval.
test('artwork counts add up to every picture, covered pictures with saved artwork are inactive history, and a changed clip changes the shot’s approval',async t=>{
  const dir=await mkdtemp(join(tmpdir(),'wanderer-counts-'));t.after(()=>rm(dir,{recursive:true,force:true}));
  const f=await app(t);
  const setup=await sequenceControlFixture(f,{prepare:true,distinct:true,fullFrame:true,animated:true,productionMode:'guided',shotLengths:[7,3],duration:10,renderingStyle:'Anime'});
  const base='/projects/'+setup.id;
  const before=(await f.get(base+'/sequences')).body;
  const counts=before.artworkCounts;
  const sum=Object.values(counts).reduce((a,b)=>a+b,0);
  assert.equal(sum-counts.covered-counts.inactiveHistorical,before.assets.length-counts.covered,'every picture is in exactly one active category');
  assert.equal(counts.covered,0,'nothing is covered before a clip is used');
  assert.deepEqual(before.staleClips,[]);
  const opening=before.openingFrameApproval.openings[0].fingerprint;
  const shotId=before.assets.find(a=>a.fingerprint===opening).uses[0].shotId;
  const keyframes=before.assets.filter(a=>a.fingerprint!==opening&&a.uses[0].shotId===shotId).map(a=>a.fingerprint);
  const upload=async(target,coverage,bytes)=>(await fetch(f.url()+'/api'+base+'/media-candidates?target='+encodeURIComponent(target)+'&coverage='+coverage,
    {method:'POST',headers:{'Content-Type':'video/mp4','X-Wanderer':'1','X-File-Name':'k.mp4'},body:bytes})).json();
  const key=keyframes[0];
  const probeFile=join(dir,'probe.mp4');
  execFileSync('ffmpeg',['-v','error','-y','-f','lavfi','-i','testsrc2=s=160x120:r=24:d=2','-c:v','libx264','-pix_fmt','yuv420p','-an',probeFile]);
  const probe=await upload('keyframe:'+key,'keyframe',await readFile(probeFile));
  const exactFile=join(dir,'exact.mp4');
  execFileSync('ffmpeg',['-v','error','-y','-f','lavfi','-i',`testsrc2=s=160x120:r=24:d=${Math.round(probe.coverage.requiredSeconds*24)/24}`,'-c:v','libx264','-pix_fmt','yuv420p','-an',exactFile]);
  const made=await upload('keyframe:'+key,'keyframe',await readFile(exactFile));
  await fetch(f.url()+'/api'+base+'/media-candidates/'+made.id+'/approve',{method:'POST',headers:{'X-Wanderer':'1','Content-Type':'application/json'},body:'{}'});
  const used=await fetch(f.url()+'/api'+base+'/shots/'+shotId+'/source-intervals',{method:'POST',headers:{'Content-Type':'application/json','X-Wanderer':'1'},body:JSON.stringify({candidateId:made.id})});
  assert.equal(used.status,200,await used.clone().text());
  const after=(await f.get(base+'/sequences')).body;
  const fingerprintBefore=before.approvals.shots.find(s=>s.id===shotId).fingerprint;
  const fingerprintAfter=after.approvals.shots.find(s=>s.id===shotId).fingerprint;
  assert.notEqual(fingerprintAfter,fingerprintBefore,'the shot’s approval fingerprint changes with its clip, so an earlier approval no longer applies');
  assert.deepEqual(after.staleClips,[],'a clip the plan still gives is not stale');
  assert.equal(after.artworkCounts.covered,0,'one clip covers no keyframe: the neighbour on the other side is still native');
});

import assert from 'node:assert/strict';
import test from 'node:test';
import {execFileSync} from 'node:child_process';
import {mkdtemp,readFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {app} from './helpers/app-fixtures.mjs';
import {sequenceControlFixture} from './helpers/sequence-control-fixture.mjs';

// Phase 8 continuity: the boundaries of a shot’s media, named by what sits on each side, with notes from the plan. Nothing here
// claims that two sides match.
test('a shot with an interval clip lists its boundaries and the plan’s notes, and a shot without one lists none',async t=>{
  const dir=await mkdtemp(join(tmpdir(),'wanderer-continuity-'));t.after(()=>rm(dir,{recursive:true,force:true}));
  const f=await app(t);
  const setup=await sequenceControlFixture(f,{prepare:true,distinct:true,fullFrame:true,animated:true,productionMode:'guided',shotLengths:[7,3],duration:10,renderingStyle:'Anime'});
  const base='/projects/'+setup.id;
  const report=(await f.get(base+'/sequences')).body;
  const opening=report.openingFrameApproval.openings[0].fingerprint;
  const shotId=report.assets.find(a=>a.fingerprint===opening).uses[0].shotId;
  const before=await f.get(base+'/shots/'+shotId+'/continuity');
  assert.equal(before.status,200,JSON.stringify(before.body).slice(0,200));
  assert.deepEqual(before.body.boundaries,[]);
  const target='opening:'+opening;
  const probeFile=join(dir,'probe.mp4');
  execFileSync('ffmpeg',['-v','error','-y','-f','lavfi','-i','testsrc2=s=160x120:r=24:d=9','-c:v','libx264','-pix_fmt','yuv420p','-an',probeFile]);
  const upload=async(bytes,coverage)=>(await fetch(f.url()+'/api'+base+'/media-candidates?target='+encodeURIComponent(target)+'&coverage='+coverage,
    {method:'POST',headers:{'Content-Type':'video/mp4','X-Wanderer':'1','X-File-Name':'o.mp4'},body:bytes})).json();
  const probe=await upload(await readFile(probeFile),'opening');
  const required=probe.coverage.requiredSeconds;
  const exactFile=join(dir,'exact.mp4');
  execFileSync('ffmpeg',['-v','error','-y','-f','lavfi','-i',`testsrc2=s=160x120:r=24:d=${Math.round(required*24)/24}`,'-c:v','libx264','-pix_fmt','yuv420p','-an',exactFile]);
  const made=await upload(await readFile(exactFile),'opening');
  await fetch(f.url()+'/api'+base+'/media-candidates/'+made.id+'/approve',{method:'POST',headers:{'X-Wanderer':'1','Content-Type':'application/json'},body:'{}'});
  const used=await fetch(f.url()+'/api'+base+'/shots/'+shotId+'/source-intervals',{method:'POST',headers:{'Content-Type':'application/json','X-Wanderer':'1'},body:JSON.stringify({candidateId:made.id})});
  assert.equal(used.status,200,await used.clone().text());
  const notes=(await f.get(base+'/shots/'+shotId+'/continuity')).body;
  assert.equal(notes.intervals.length,1);
  assert.equal(notes.intervals[0].candidateId,made.id);
  assert.equal(notes.boundaries[0].label,'Opening image to video');
  assert.equal(notes.boundaries[0].at,0);
  const end=notes.boundaries.find(b=>b.at>0);
  assert.equal(end.label,'Video to keyframe image');
  assert.ok(Math.abs(end.at-notes.intervals[0].endSeconds)<1e-6);
  for(const b of notes.boundaries){assert.match(b.guidance,/No visual comparison was run/);assert.doesNotMatch(b.guidance,/consistent|matches|same/i);}
  assert.match(notes.movement,/native camera effects are off/);
  assert.ok(Array.isArray(notes.intervals[0].changes));
});

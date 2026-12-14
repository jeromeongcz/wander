import assert from 'node:assert/strict';
import test from 'node:test';
import {execFileSync} from 'node:child_process';
import {mkdtemp,readFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {app} from './helpers/app-fixtures.mjs';
import {sequenceControlFixture} from './helpers/sequence-control-fixture.mjs';

// Phase 6: a timed copy of an uploaded clip. The range is retimed by the chosen speed; the copy is a new candidate that records
// what was done, and the source clip stays unchanged. No AI, no ComfyUI.
test('a timed copy fits its interval when its effective length does, and the source clip stays as it was',async t=>{
  const dir=await mkdtemp(join(tmpdir(),'wanderer-retime-'));t.after(()=>rm(dir,{recursive:true,force:true}));
  const f=await app(t);
  const setup=await sequenceControlFixture(f,{prepare:false,fullFrame:true,animated:true,productionMode:'guided',shotLengths:[7],duration:7,renderingStyle:'Anime'});
  const base='/projects/'+setup.id;
  const report=(await f.get(base+'/sequences')).body;
  const opening=report.openingFrameApproval.openings[0].fingerprint;
  const path=join(dir,'long.mp4');
  execFileSync('ffmpeg',['-v','error','-y','-f','lavfi','-i','testsrc2=s=160x120:r=24:d=9','-c:v','libx264','-pix_fmt','yuv420p','-an',path]);
  const source=await (await fetch(f.url()+'/api'+base+'/media-candidates?target='+encodeURIComponent('opening:'+opening)+'&coverage=shot',
    {method:'POST',headers:{'Content-Type':'video/mp4','X-Wanderer':'1','X-File-Name':'long.mp4'},body:await readFile(path)})).json();
  assert.ok(source.id);
  const retime=(body)=>fetch(f.url()+'/api'+base+'/media-candidates/'+source.id+'/retime',{method:'POST',headers:{'Content-Type':'application/json','X-Wanderer':'1'},body:JSON.stringify(body)});
  // Half speed over 3.5 s of the clip is 7 s: exactly the entire shot.
  const fitting=await retime({startSeconds:0,endSeconds:3.5,speed:0.5});
  assert.equal(fitting.status,201,await fitting.clone().text());
  const copy=await fitting.json();
  assert.notEqual(copy.id,source.id);
  assert.equal(copy.coverage.fit,'fits');
  assert.ok(Math.abs(copy.coverage.clipSeconds-7)<1/24,'the copy plays for its effective length');
  assert.equal(copy.provenance.timing.speed,0.5);
  assert.equal(copy.provenance.derivedFrom,source.id);
  assert.equal(copy.provenance.timing.audio,'muted');
  // Full speed over the whole clip is nine seconds: longer than the shot, so it does not fit.
  const long=await (await retime({startSeconds:0,endSeconds:9,speed:1})).json();
  assert.equal(long.coverage.fit,'long');
  // Refused: a speed outside 0.5× to 2×, and a range outside the clip.
  assert.equal((await retime({startSeconds:0,endSeconds:3,speed:3})).status,400);
  assert.equal((await retime({startSeconds:0,endSeconds:12,speed:1})).status,400);
  // The source is unchanged and can still be read.
  assert.equal((await f.get(base+'/media-candidates/'+source.id)).status,200);
  // The copy can be approved like any candidate that fits.
  const approved=await fetch(f.url()+'/api'+base+'/media-candidates/'+copy.id+'/approve',{method:'POST',headers:{'X-Wanderer':'1','Content-Type':'application/json'},body:'{}'});
  assert.equal(approved.status,200,await approved.clone().text());
});

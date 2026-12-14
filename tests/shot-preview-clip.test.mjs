import assert from 'node:assert/strict';
import test from 'node:test';
import {execFileSync} from 'node:child_process';
import {mkdtemp,readFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {app} from './helpers/app-fixtures.mjs';
import {sequenceControlFixture} from './helpers/sequence-control-fixture.mjs';
import {shotSourceAt} from '../app/shared/shot-source.ts';

// Phase 8: preview and export use one rule for a shot's picture. The preview carries the clip's address,
// and the clip time at every moment is the shot time (no trim, no speed).

test('the shot source rule gives the clip at the shot time, and the native picture otherwise',()=>{
  const clip={seconds:7,sourceVideo:{candidateId:'c1'}};
  assert.deepEqual(shotSourceAt(clip,0),{kind:'clip',candidateId:'c1',sourceSeconds:0});
  assert.deepEqual(shotSourceAt(clip,2.5),{kind:'clip',candidateId:'c1',sourceSeconds:2.5});
  // Past the end, the last picture holds.
  assert.ok(Math.abs(shotSourceAt(clip,9).sourceSeconds-(7-1e-6))<1e-9);
  assert.deepEqual(shotSourceAt({seconds:7,sourceVideo:null},2.5),{kind:'native'});
});

test('the preview of an activated shot carries the clip address, and loses it when the clip is removed',async t=>{
  const dir=await mkdtemp(join(tmpdir(),'wanderer-preview-clip-'));t.after(()=>rm(dir,{recursive:true,force:true}));
  const f=await app(t);
  const setup=await sequenceControlFixture(f,{prepare:false,fullFrame:true,animated:true,productionMode:'guided',shotLengths:[7,3],duration:10,renderingStyle:'Anime'});
  const base='/projects/'+setup.id;
  const report=(await f.get(base+'/sequences')).body;
  const opening=report.openingFrameApproval.openings[0].fingerprint;
  const shotId=report.assets.find(a=>a.fingerprint===opening).uses[0].shotId;
  const path=join(dir,'full.mp4');
  execFileSync('ffmpeg',['-v','error','-y','-f','lavfi','-i','testsrc2=s=160x120:r=24:d=7','-c:v','libx264','-pix_fmt','yuv420p','-an',path]);
  const made=await (await fetch(f.url()+'/api'+base+'/media-candidates?target='+encodeURIComponent('opening:'+opening)+'&coverage=shot',
    {method:'POST',headers:{'Content-Type':'video/mp4','X-Wanderer':'1','X-File-Name':'full.mp4'},body:await readFile(path)})).json();
  await fetch(f.url()+'/api'+base+'/media-candidates/'+made.id+'/approve',{method:'POST',headers:{'X-Wanderer':'1','Content-Type':'application/json'},body:'{}'});
  const act=await fetch(f.url()+'/api'+base+'/shots/'+shotId+'/source-video',{method:'POST',headers:{'Content-Type':'application/json','X-Wanderer':'1'},body:JSON.stringify({candidateId:made.id})});
  assert.equal(act.status,200,await act.clone().text());
  const preview=await f.post(base+'/sequences/preview',{shotId,fps:24});
  assert.equal(preview.status,200,JSON.stringify(preview.body).slice(0,200));
  assert.ok(Array.isArray(preview.body.shots),'the preview lists its shots: '+JSON.stringify(Object.keys(preview.body)));
  const shot=preview.body.shots[0];
  assert.equal(shot.sourceVideo.candidateId,made.id);
  assert.equal(shot.sourceVideo.src,'/api/projects'.concat('/',setup.id,'/media-candidates/',made.id,'/file'));
  await fetch(f.url()+'/api'+base+'/shots/'+shotId+'/source-video/remove',{method:'POST',headers:{'Content-Type':'application/json','X-Wanderer':'1'},body:'{}'});
  const after=await f.post(base+'/sequences/preview',{shotId,fps:24});
  // Removed, the shot needs its native artwork again, so its preview is refused until that artwork is approved.
  assert.equal(after.status,409,'a removed clip is no longer previewed');
  assert.match(after.body.error,/missing artwork/);
});

import assert from 'node:assert/strict';
import test from 'node:test';
import {execFileSync} from 'node:child_process';
import {mkdtemp,readFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {app} from './helpers/app-fixtures.mjs';
import {sequenceControlFixture} from './helpers/sequence-control-fixture.mjs';

// Phase 4: individual keyframes take an image (PNG, JPEG or WebP) or a video that covers that keyframe's own interval,
// and their authored prompt can be copied. Activation of a keyframe clip is not part of this phase.

async function clip(dir,name,seconds){
  const path=join(dir,name);
  execFileSync('ffmpeg',['-v','error','-y','-f','lavfi','-i',`testsrc2=s=160x120:r=24:d=${seconds}`,'-c:v','libx264','-pix_fmt','yuv420p','-an',path]);
  return readFile(path);
}
const upload=(f,base,target,bytes)=>fetch(f.url()+'/api'+base+'/media-candidates?target='+encodeURIComponent(target),
  {method:'POST',headers:{'Content-Type':'video/mp4','X-Wanderer':'1','X-File-Name':'key.mp4'},body:bytes});
const post=(f,path,body)=>fetch(f.url()+'/api'+path,{method:'POST',headers:{'Content-Type':'application/json','X-Wanderer':'1'},body:JSON.stringify(body??{})});

async function setup(f){
  const setup=await sequenceControlFixture(f,{prepare:false,fullFrame:true,animated:true,productionMode:'guided',shotLengths:[7,3],duration:10,renderingStyle:'Anime'});
  const base='/projects/'+setup.id;
  const report=(await f.get(base+'/sequences')).body;
  const opening=report.openingFrameApproval.openings[0].fingerprint;
  const shotId=report.assets.find(a=>a.fingerprint===opening).uses[0].shotId;
  const keyframes=report.assets.filter(a=>a.fingerprint!==opening&&a.uses[0].shotId===shotId);
  return {base,report,opening,shotId,keyframes};
}

test('a keyframe clip covers that keyframe’s own interval; a clip of that length fits and can be approved',async t=>{
  const dir=await mkdtemp(join(tmpdir(),'wanderer-keyframe-'));t.after(()=>rm(dir,{recursive:true,force:true}));
  const f=await app(t);const {base,keyframes}=await setup(f);
  assert.ok(keyframes.length>=2,'the shot has keyframes after the opening');
  const key=keyframes[0].fingerprint;
  const probe=await upload(f,base,'keyframe:'+key,await clip(dir,'probe.mp4',2));
  assert.equal(probe.status,201,await probe.clone().text());
  const measured=await probe.json();
  assert.equal(measured.coverage.coverage,'keyframe');
  assert.ok(measured.coverage.requiredSeconds>0,'the keyframe interval is defined by the schedule');
  assert.ok(measured.coverage.endSeconds<=measured.coverage.shotSeconds+1e-9);
  const seconds=Math.round(measured.coverage.requiredSeconds*24)/24;
  const fits=await (await upload(f,base,'keyframe:'+key,await clip(dir,'fit.mp4',seconds))).json();
  assert.equal(fits.coverage.fit,'fits');
  const approved=await post(f,base+'/media-candidates/'+fits.id+'/approve');
  assert.equal(approved.status,200,JSON.stringify(await approved.clone().json()).slice(0,200));
  assert.equal((await approved.json()).receipt.coverage,'keyframe');
});

test('a keyframe clip of the wrong length is refused for approval, and it cannot be activated for the shot',async t=>{
  const dir=await mkdtemp(join(tmpdir(),'wanderer-keyframe-'));t.after(()=>rm(dir,{recursive:true,force:true}));
  const f=await app(t);const {base,keyframes,shotId}=await setup(f);
  const key=keyframes[0].fingerprint;
  const long=await (await upload(f,base,'keyframe:'+key,await clip(dir,'long.mp4',6))).json();
  assert.equal(long.coverage.fit,'long');
  assert.equal((await post(f,base+'/media-candidates/'+long.id+'/approve')).status,409);
  const probe=await (await upload(f,base,'keyframe:'+key,await clip(dir,'p.mp4',2))).json();
  await post(f,base+'/media-candidates/'+probe.id+'/approve');
  assert.equal((await post(f,base+'/shots/'+shotId+'/source-video',{candidateId:probe.id})).status,409,'keyframe clips are not activated in this phase');
});

test('a keyframe’s authored prompt can be copied, and a keyframe picture takes JPEG as well as PNG',async t=>{
  const dir=await mkdtemp(join(tmpdir(),'wanderer-keyframe-'));t.after(()=>rm(dir,{recursive:true,force:true}));
  const f=await app(t);const {base,keyframes}=await setup(f);
  const key=keyframes[0].fingerprint;
  const prompt=await f.get(base+'/sequences/prompt/'+key);
  assert.equal(prompt.status,200,JSON.stringify(prompt.body).slice(0,200));
  assert.equal(prompt.body.profile,'external');// Phase 5: full-frame pictures copy their complete external prompt
  const jpeg=join(dir,'k.jpg');
  execFileSync('ffmpeg',['-v','error','-y','-f','lavfi','-i','color=c=purple:s=320x180','-frames:v','1',jpeg]);
  const sent=await fetch(f.url()+'/api'+base+'/sequences/import/'+key,{method:'POST',headers:{'Content-Type':'image/jpeg','X-Wanderer':'1','X-File-Name':'key.jpg'},body:await readFile(jpeg)});
  assert.equal(sent.status,201,await sent.clone().text());
  const item=(await f.get(base+'/sequences')).body.assets.find(a=>a.fingerprint===key);
  assert.equal(item.candidates[0].meta.original.mime,'image/jpeg');
  assert.equal(item.binding,null,'nothing is approved automatically');
});

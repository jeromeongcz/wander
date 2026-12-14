import assert from 'node:assert/strict';
import test from 'node:test';
import {execFileSync} from 'node:child_process';
import {mkdtemp,readFile,readdir,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {Readable} from 'node:stream';
import {mkdir} from 'node:fs/promises';
import {app} from './helpers/app-fixtures.mjs';
import {sequenceControlFixture} from './helpers/sequence-control-fixture.mjs';

// Phase 3B: video candidates for an opening frame. Coverage comes from the approved plan, a clip must fit it,
// approval writes a receipt, and nothing is activated in production.

async function setup(f){
  const setup=await sequenceControlFixture(f,{prepare:false,fullFrame:true,animated:true,productionMode:'guided',shotLengths:[7,3],duration:10,renderingStyle:'Anime'});
  const base='/projects/'+setup.id;
  const report=(await f.get(base+'/sequences')).body;
  const opening=report.openingFrameApproval.openings[0].fingerprint;
  return {base,opening,report};
}
async function clip(dir,name,seconds){
  const path=join(dir,name);
  execFileSync('ffmpeg',['-v','error','-y','-f','lavfi','-i',`testsrc2=s=160x120:r=24:d=${seconds}`,'-c:v','libx264','-pix_fmt','yuv420p','-an',path]);
  return readFile(path);
}
const upload=(f,base,target,coverage,bytes,name='clip.mp4')=>fetch(f.url()+'/api'+base+'/media-candidates?target='+encodeURIComponent(target)+(coverage?'&coverage='+coverage:''),
  {method:'POST',headers:{'Content-Type':'video/mp4','X-Wanderer':'1','X-File-Name':encodeURIComponent(name)},body:bytes});
const list=async(f,base,target)=>(await f.get(base+'/media-candidates?target='+encodeURIComponent(target))).body;

test('the entire-shot coverage is the shot length; a clip of that length fits and can be approved with a receipt',async t=>{
  const dir=await mkdtemp(join(tmpdir(),'wanderer-cov-'));t.after(()=>rm(dir,{recursive:true,force:true}));
  const f=await app(t);const {base,opening}=await setup(f);
  const target='opening:'+opening;
  const bad=await upload(f,base,target,'shot',await clip(dir,'short.mp4',3));
  assert.equal(bad.status,201,await bad.clone().text());
  const shotClip=(await bad.json());
  assert.equal(shotClip.coverage.coverage,'shot');
  assert.equal(shotClip.coverage.fit,'short');
  assert.equal(shotClip.approved,false);
  assert.equal((await f.post(base+'/media-candidates/'+shotClip.id+'/approve')).status,409,'a short clip is not approved');
  const fits=await upload(f,base,target,'shot',await clip(dir,'full.mp4',7));
  assert.equal(fits.status,201,await fits.clone().text());
  const full=await fits.json();
  assert.equal(full.coverage.fit,'fits');
  assert.equal(full.coverage.requiredSeconds,7);
  const approved=await f.post(base+'/media-candidates/'+full.id+'/approve');
  assert.equal(approved.status,200,JSON.stringify(approved.body).slice(0,200));
  assert.equal(approved.body.receipt.activated,false,'approval does not activate anything');
  assert.equal(approved.body.receipt.sha256,full.sha256);
  assert.equal(approved.body.receipt.audio,'muted');
});

test('the opening-interval coverage ends at the schedule boundary; a clip of another length is refused',async t=>{
  const dir=await mkdtemp(join(tmpdir(),'wanderer-cov-'));t.after(()=>rm(dir,{recursive:true,force:true}));
  const f=await app(t);const {base,opening}=await setup(f);
  const target='opening:'+opening;
  const probeOnly=await upload(f,base,target,'opening',await clip(dir,'interval.mp4',9));
  assert.equal(probeOnly.status,201,await probeOnly.clone().text());
  const candidate=await probeOnly.json();
  assert.equal(candidate.coverage.coverage,'opening');
  assert.ok(candidate.coverage.requiredSeconds>0&&candidate.coverage.requiredSeconds<7,'the interval is shorter than the shot');
  assert.equal(candidate.coverage.fit,'long');
  assert.equal((await f.post(base+'/media-candidates/'+candidate.id+'/approve')).status,409,'a long clip needs a chosen start before it can be approved (Phase 6)');
});

test('the target and coverage are checked: a picture, an unknown frame and a missing coverage are refused',async t=>{
  const dir=await mkdtemp(join(tmpdir(),'wanderer-cov-'));t.after(()=>rm(dir,{recursive:true,force:true}));
  const f=await app(t);const {base,opening}=await setup(f);
  const target='opening:'+opening;
  const picture=await fetch(f.url()+'/api'+base+'/media-candidates?target='+encodeURIComponent(target)+'&coverage=shot',{method:'POST',headers:{'Content-Type':'image/png','X-Wanderer':'1','X-File-Name':'p.png'},body:Buffer.alloc(64,1)});
  assert.equal(picture.status,415);
  assert.match((await picture.json()).error,/Upload image/);
  const none=await upload(f,base,target,null,await clip(dir,'x.mp4',3));
  assert.equal(none.status,400);
  const unknown=await upload(f,base,'opening:'+'0'.repeat(32),'shot',await clip(dir,'y.mp4',3));
  assert.ok(unknown.status>=400&&unknown.status<500,'an unknown opening frame is refused');
});

test('a clip made for the current plan starts out not outdated',async t=>{
  const dir=await mkdtemp(join(tmpdir(),'wanderer-cov-'));t.after(()=>rm(dir,{recursive:true,force:true}));
  const f=await app(t);const {base,opening}=await setup(f);
  const target='opening:'+opening;
  const created=await (await upload(f,base,target,'shot',await clip(dir,'full.mp4',7))).json();
  assert.equal(created.outdated,false);
  // The plan's shot length is the coverage; a longer shot makes the clip outdated.
  const current=await list(f,base,target);
  assert.equal(current.length,1);
  assert.equal(current[0].outdated,false);
});

test('the video is kept as its own candidate and nothing is written to the production frames',async t=>{
  const dir=await mkdtemp(join(tmpdir(),'wanderer-cov-'));t.after(()=>rm(dir,{recursive:true,force:true}));
  const f=await app(t);const {base,opening,report}=await setup(f);
  const before=JSON.stringify(report.assets.find(a=>a.fingerprint===opening));
  const target='opening:'+opening;
  const created=await (await upload(f,base,target,'shot',await clip(dir,'full.mp4',7))).json();
  await f.post(base+'/media-candidates/'+created.id+'/approve');
  const after=(await f.get(base+'/sequences')).body;
  assert.equal(JSON.stringify(after.assets.find(a=>a.fingerprint===opening)),before,'the opening frame is unchanged');
  assert.equal(after.openingFrameApproval.openings[0].approved,report.openingFrameApproval.openings[0].approved);
  const stored=await readdir(join(f.dir,'media'));
  assert.ok(stored.includes(created.id),'the clip file is kept');
});

// A change to the plan after upload makes the clip outdated, and the clip then cannot be approved.
test('a clip uploaded for one coverage becomes outdated when the plan’s coverage changes',async t=>{
  const {createStore}=await import('../app/server/store.mjs');
  const {createMediaCandidates}=await import('../app/server/media-candidates.mjs');
  const dir=await mkdtemp(join(tmpdir(),'wanderer-outdated-'));t.after(()=>rm(dir,{recursive:true,force:true}));
  const store=createStore(join(dir,'db.sqlite'));t.after(()=>store.close());
  store.run("INSERT INTO projects (id,title,format,kind,premise,step,updated) VALUES ('p1','One','16:9','Folklore','',0,1)");
  const media=join(dir,'media');await mkdir(media,{recursive:true});
  let coverage={coverage:'shot',startSeconds:0,endSeconds:7,requiredSeconds:7,shotSeconds:7};
  const service=createMediaCandidates({store,media,resolveCoverage:()=>coverage});
  const bytes=await clip(dir,'plan.mp4',7);
  const made=await service.upload('p1',{targetText:'opening:'+'a'.repeat(32),name:'plan.mp4',size:bytes.length,contentType:'video/mp4',coverage:'shot',stream:Readable.from([bytes])});
  assert.equal(made.outdated,false);
  assert.equal(service.approve('p1',made.id).approved,true);
  coverage={coverage:'shot',startSeconds:0,endSeconds:9,requiredSeconds:9,shotSeconds:9};
  const after=service.get('p1',made.id);
  assert.equal(after.outdated,true,'the shot is now longer than the clip was made for');
  assert.equal(after.approved,true,'the earlier approval is not silently removed; the user sees it is outdated');
});

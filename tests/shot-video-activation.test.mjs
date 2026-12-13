import assert from 'node:assert/strict';
import test from 'node:test';
import {execFileSync} from 'node:child_process';
import {mkdtemp,readFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {app} from './helpers/imagegen-fixtures.mjs';
import {sequenceControlFixture} from './helpers/sequence-control-fixture.mjs';
import {sourceVideoScene,activeSourceVideo} from '../app/server/sequence/source-video.mjs';

// Phase 3C: an approved entire-shot video is used as a shot's picture. Only the server side: the activation control
// waits for Phase 8 preview. Activation needs an approved, fitting, current clip for that shot.

async function clip(dir,name,seconds){
  const path=join(dir,name);
  execFileSync('ffmpeg',['-v','error','-y','-f','lavfi','-i',`testsrc2=s=160x120:r=24:d=${seconds}`,'-c:v','libx264','-pix_fmt','yuv420p','-an',path]);
  return readFile(path);
}
const upload=(f,base,target,coverage,bytes)=>fetch(f.url()+'/api'+base+'/media-candidates?target='+encodeURIComponent(target)+'&coverage='+coverage,
  {method:'POST',headers:{'Content-Type':'video/mp4','X-Wanderer':'1','X-File-Name':'clip.mp4'},body:bytes});
const post=(f,path,body)=>fetch(f.url()+'/api'+path,{method:'POST',headers:{'Content-Type':'application/json','X-Wanderer':'1'},body:JSON.stringify(body??{})});

test('an approved entire-shot video is activated for its shot, and deactivation returns the shot to native artwork',async t=>{
  const dir=await mkdtemp(join(tmpdir(),'wanderer-activate-'));t.after(()=>rm(dir,{recursive:true,force:true}));
  const f=await app(t);
  const setup=await sequenceControlFixture(f,{prepare:false,fullFrame:true,animated:true,productionMode:'guided',shotLengths:[7,3],duration:10,renderingStyle:'Anime'});
  const base='/projects/'+setup.id;
  const report=(await f.get(base+'/sequences')).body;
  const opening=report.openingFrameApproval.openings[0].fingerprint;
  const shotId=report.assets.find(a=>a.fingerprint===opening).uses[0].shotId;
  const target='opening:'+opening;
  const short=await (await upload(f,base,target,'shot',await clip(dir,'short.mp4',3))).json();
  const full=await (await upload(f,base,target,'shot',await clip(dir,'full.mp4',7))).json();
  assert.equal((await post(f,base+'/shots/'+shotId+'/source-video',{candidateId:full.id})).status,409,'not approved yet');
  assert.equal((await post(f,base+'/media-candidates/'+full.id+'/approve')).status,200);
  assert.equal((await post(f,base+'/media-candidates/'+short.id+'/approve')).status,409,'a short clip is not approved');
  assert.equal((await post(f,base+'/shots/'+shotId+'/source-video',{candidateId:short.id})).status,409,'a short clip is not activated');
  assert.equal((await post(f,base+'/shots/nowhere/source-video',{candidateId:full.id})).status,404);
  const beforeMissing=(await f.get(base+'/sequences')).body.summary.missing;
  const activated=await post(f,base+'/shots/'+shotId+'/source-video',{candidateId:full.id});
  assert.equal(activated.status,200,await activated.clone().text());
  // The active entire-shot clip covers the opening and subsequent keyframes.
  const afterMissing=(await f.get(base+'/sequences')).body.summary.missing;
  assert.equal(beforeMissing-afterMissing,report.assets.filter(a=>a.uses.some(u=>u.shotId===shotId)).length,'all of this shot’s states stop counting as missing');
  assert.equal((await activated.json()).candidateId,full.id);
  const current=(await f.get(base+'/shots/'+shotId+'/source-video')).body;
  assert.equal(current.active,true);
  assert.equal(current.receipt.activated,true);
  assert.equal((await post(f,base+'/shots/'+shotId+'/source-video/remove')).status,200);
  assert.equal((await f.get(base+'/shots/'+shotId+'/source-video')).body.active,false);
});

test('a video for another shot cannot be activated for this shot',async t=>{
  const dir=await mkdtemp(join(tmpdir(),'wanderer-activate-'));t.after(()=>rm(dir,{recursive:true,force:true}));
  const f=await app(t);
  const setup=await sequenceControlFixture(f,{prepare:false,fullFrame:true,animated:true,productionMode:'guided',shotLengths:[7,3],duration:10,renderingStyle:'Anime'});
  const base='/projects/'+setup.id;
  const report=(await f.get(base+'/sequences')).body;
  const opening=report.openingFrameApproval.openings[0].fingerprint;
  const target='opening:'+opening;
  const full=await (await upload(f,base,target,'shot',await clip(dir,'full.mp4',7))).json();
  await post(f,base+'/media-candidates/'+full.id+'/approve');
  const other=report.shots.find(q=>!report.assets.some(a=>a.fingerprint===opening&&a.uses[0].shotId===q.id));
  assert.ok(other,'the fixture has a second shot');
  assert.equal((await post(f,base+'/shots/'+other.id+'/source-video',{candidateId:full.id})).status,409);
});

test('the export scene for an activated shot is the clip, and keeps the shot’s audio and captions',()=>{
  const shot={id:'s1',sceneId:'sc1',seconds:7,layers:[{kind:'background'}],effects:[{kind:'fog'}],audio:[{id:'a1',src:'voice',start:0.5,duration:2,gain:1,offset:0,captions:[]}],cues:[{start:0.5,end:2,text:'Hello'}]};
  const video={candidateId:'v1',sha256:'x',mime:'video/mp4',fingerprint:'f',coverage:'shot',startSeconds:0,endSeconds:7,requiredSeconds:7};
  const scene=sourceVideoScene(shot,video,id=>({id,mime:'audio/wav'}));
  assert.equal(scene.asset.id,'v1');
  assert.equal(scene.asset.mime,'video/mp4');
  assert.deepEqual(scene.layers,[],'no native picture layers are drawn');
  assert.deepEqual(scene.sequence.layers,[],'no native effects or camera are drawn');
  assert.equal(scene.sequence.audio[0].asset.mime,'audio/wav','the dialogue track is kept');
  assert.equal(scene.sequence.cues[0].text,'Hello','captions are kept');
  assert.equal(scene.mediaStart,0);
  assert.throws(()=>sourceVideoScene(shot,{...video,mime:'image/png'},()=>({})));
  assert.equal(activeSourceVideo(null),null);
});

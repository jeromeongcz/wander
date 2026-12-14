import assert from 'node:assert/strict';
import test from 'node:test';
import {execFileSync} from 'node:child_process';
import {mkdtemp,readFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {app} from './helpers/app-fixtures.mjs';
import {sequenceControlFixture} from './helpers/sequence-control-fixture.mjs';

// Phase 9: a keyframe is covered (not missing) when the approved clips on both sides of it play. The sheet says so per picture.
test('a keyframe between two approved interval clips is covered; one next to native animation is still needed',async t=>{
  const dir=await mkdtemp(join(tmpdir(),'wanderer-covered-'));t.after(()=>rm(dir,{recursive:true,force:true}));
  const f=await app(t);
  const setup=await sequenceControlFixture(f,{prepare:true,distinct:true,fullFrame:true,animated:true,productionMode:'guided',shotLengths:[7,3],duration:10,renderingStyle:'Anime'});
  const base='/projects/'+setup.id;
  const report=(await f.get(base+'/sequences')).body;
  const opening=report.openingFrameApproval.openings[0].fingerprint;
  const shotId=report.assets.find(a=>a.fingerprint===opening).uses[0].shotId;
  const keyframes=report.assets.filter(a=>a.fingerprint!==opening&&a.uses[0].shotId===shotId).map(a=>a.fingerprint);
  assert.ok(keyframes.length>=2,'the shot has at least two keyframes after the opening');
  const upload=async(target,coverage,bytes)=>(await fetch(f.url()+'/api'+base+'/media-candidates?target='+encodeURIComponent(target)+'&coverage='+coverage,
    {method:'POST',headers:{'Content-Type':'video/mp4','X-Wanderer':'1','X-File-Name':'k.mp4'},body:bytes})).json();
  const clipFor=async(key,name)=>{
    const probeFile=join(dir,name+'-probe.mp4');
    execFileSync('ffmpeg',['-v','error','-y','-f','lavfi','-i','testsrc2=s=160x120:r=24:d=2','-c:v','libx264','-pix_fmt','yuv420p','-an',probeFile]);
    const probe=await upload('keyframe:'+key,'keyframe',await readFile(probeFile));
    const exactFile=join(dir,name+'.mp4');
    execFileSync('ffmpeg',['-v','error','-y','-f','lavfi','-i',`testsrc2=s=160x120:r=24:d=${Math.round(probe.coverage.requiredSeconds*24)/24}`,'-c:v','libx264','-pix_fmt','yuv420p','-an',exactFile]);
    const made=await upload('keyframe:'+key,'keyframe',await readFile(exactFile));
    assert.equal(made.coverage.fit,'fits');
    await fetch(f.url()+'/api'+base+'/media-candidates/'+made.id+'/approve',{method:'POST',headers:{'X-Wanderer':'1','Content-Type':'application/json'},body:'{}'});
    return made.id;
  };
  const first=await clipFor(keyframes[0],'k0');
  const second=await clipFor(keyframes[1],'k1');
  for(const id of [first,second]){
    const used=await fetch(f.url()+'/api'+base+'/shots/'+shotId+'/source-intervals',{method:'POST',headers:{'Content-Type':'application/json','X-Wanderer':'1'},body:JSON.stringify({candidateId:id})});
    assert.equal(used.status,200,await used.clone().text());
  }
  const after=(await f.get(base+'/sequences')).body;
  const covered=Object.fromEntries(keyframes.map(k=>[k,after.assets.find(a=>a.fingerprint===k).covered]));
  assert.equal(covered[keyframes[0]],false,'the first keyframe sits next to native animation before it');
  assert.equal(covered[keyframes[1]],true,'the second keyframe sits between the first clip and its own clip');
  assert.equal(after.assets.find(a=>a.fingerprint===opening).covered,false,'the opening is never covered by a keyframe rule');
});

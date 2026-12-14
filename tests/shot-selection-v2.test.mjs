import assert from 'node:assert/strict';
import test from 'node:test';
import {app,job,png,until} from './helpers/app-fixtures.mjs';
import {sequenceControlFixture} from './helpers/sequence-control-fixture.mjs';
import {keyframeSeconds} from '../app/shared/keyframe-time.ts';
import {sequenceFramesAt} from '../app/shared/sequence-frame.ts';

const decision=(sheet,id)=>sheet.approvals.shots.find(shot=>shot.id===id);
const shotRows=(sheet,id)=>sheet.assets.filter(row=>row.uses.some(use=>use.shotId===id));

test('Shot Selection pins approved versions and reviews the exact motion revision',async t=>{
  const f=await app(t),{scope,shot,other,camera}=await sequenceControlFixture(f,{
    fullFrame:true,animated:true,prepare:false,shotLengths:[7,2,2,1],duration:12,
  });
  const sheet=async()=>(await f.get(scope)).body;
  const artwork=async()=>shotRows(await sheet(),shot.id);
  const [opening,mid,end]=await artwork();
  const importFrame=async(row,salt)=>{
    const response=await fetch(f.url()+'/api'+scope+'/import/'+row.fingerprint,{
      method:'POST',headers:{'Content-Type':'image/png','X-Wanderer':'1','X-File-Name':'art.png'},body:png(32,32,{salt}),
    });
    assert.equal(response.status,201,await response.clone().text());
  };
  const approve=async(row)=>{
    const candidate=(await sheet()).assets.find(item=>item.fingerprint===row.fingerprint).candidates[0];
    const prep=await f.post(scope+'/prepare',{fingerprint:row.fingerprint,candidateId:candidate.id});
    assert.equal(prep.status,202,JSON.stringify(prep.body));
    await until(async()=>(await job(f,prep.body.id))?.state==='completed','fixture preparation',10000);
    const approved=await f.post(scope+'/approve-frames',{fingerprint:row.fingerprint,candidateId:candidate.id});
    assert.equal(approved.status,200,JSON.stringify(approved.body));
    return candidate.id;
  };
  await importFrame(opening,15);
  const priorOpening=await approve(opening);
  await importFrame(mid,25);
  await importFrame(end,35);
  const approvedMid=await approve(mid);
  await approve(end);
  const confirm=async(id)=>{
    const preview=await f.post(scope+'/preview',{shotId:id});
    assert.equal(preview.status,200,JSON.stringify(preview.body));
    const basis=preview.body.motionReviewVersions[id];
    assert.ok(basis);
    assert.equal((await f.post(scope+'/confirm-shot-motion',{shotId:id,confirmed:true,basis})).status,200);
    return preview.body;
  };
  const priorPreview=(await f.post(scope+'/preview',{shotId:shot.id})).body;
  assert.match((await f.post(scope+'/approve-shots',{shotId:shot.id,expectedVersions:priorPreview.reviewVersions})).body.error,/Confirm motion/);
  const preview=await confirm(shot.id);
  for(const fps of [24,30]){
    const native=(await f.post(scope+'/preview',{shotId:shot.id,fps})).body;
    const layer=native.shots[0].layers.find(layer=>layer.frames.length===3);
    const planned=shot.sequences.find(seq=>seq.fullFrame);
    assert.deepEqual([0,1,2].map(i=>keyframeSeconds(planned,3,i,fps,false)),[0,2.4,5]);
    [0,1,2].forEach(i=>assert.equal(sequenceFramesAt(layer,keyframeSeconds(planned,3,i,fps),fps)[0].index,i));
  }
  assert.equal((await f.post(scope+'/approve-shots',{shotId:shot.id,expectedVersions:preview.reviewVersions})).status,200);
  const otherRow=shotRows(await sheet(),other.id)[0];
  await importFrame(otherRow,40);
  await approve(otherRow);
  await confirm(other.id);
  assert.equal(decision(await sheet(),shot.id).motionReviewed,true);

  const adjusted=await f.post(scope+'/adjust-motion',{sequenceId:camera,start:.2,end:6.7,speed:1,intensity:.5});
  assert.equal(adjusted.status,200,JSON.stringify(adjusted.body));
  assert.equal(decision(await sheet(),shot.id).motionReviewed,false);
  assert.equal(decision(await sheet(),other.id).motionReviewed,true);
  assert.equal((await f.post(scope+'/confirm-shot-motion',{shotId:shot.id,confirmed:true,basis:preview.motionReviewVersions[shot.id]})).status,409);

  await confirm(shot.id);
  await importFrame(mid,26);
  assert.equal((await artwork())[1].binding.original_id,approvedMid,'a new picture replaces nothing by itself');
  assert.equal((await artwork())[1].candidates.length,2);
  assert.equal((await artwork())[2].candidates.length,1);
  await importFrame(opening,16);
  assert.equal((await artwork())[0].binding.original_id,priorOpening);
  assert.equal(decision(await sheet(),shot.id).motionReviewed,true);
  const approvedReplacement=await approve(opening);
  const rows=await artwork();
  assert.notEqual(approvedReplacement,priorOpening);
  assert.ok(rows[0].candidates.some(candidate=>candidate.id===priorOpening));
  assert.ok(rows.slice(1).every(row=>row.continuityReview&&!row.lifecycle.approved&&row.candidates.length));
  assert.equal(decision(await sheet(),shot.id).motionReviewed??false,false);
  assert.equal(decision(await sheet(),other.id).motionReviewed,true);
});

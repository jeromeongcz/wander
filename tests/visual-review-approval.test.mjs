// Human visual review and what it blocks. Pictures are uploaded; nothing here says how they look.
import assert from 'node:assert/strict';
import {test} from 'node:test';
import {app,job,png,until} from './helpers/app-fixtures.mjs';
import {sequenceControlFixture} from './helpers/sequence-control-fixture.mjs';
import {visualReviewCriteria,validateVisualReview} from '../app/shared/visual-review.ts';

const checksWith=state=>Object.fromEntries(visualReviewCriteria.map(c=>[c.id,c.id==='state'?state:c.optional?'not-applicable':'pass']));

async function project(t){
  const f=await app(t),setup=await sequenceControlFixture(f,{prepare:false,fullFrame:true});
  const {scope,shot}=setup;
  const sheet=async()=>(await f.get(scope)).body;
  const row=(await sheet()).assets.find(a=>a.uses.some(u=>u.shotId===shot.id));
  const asset=async()=>(await sheet()).assets.find(a=>a.fingerprint===row.fingerprint);
  let salt=0;
  const upload=async()=>{
    const known=new Set((await asset()).candidates.map(c=>c.id));
    const response=await fetch(f.url()+'/api'+scope+'/import/'+row.fingerprint,{method:'POST',headers:{'Content-Type':'image/png','X-Wanderer':'1','X-File-Name':'art.png'},body:png(32,32,{salt:++salt})});
    assert.equal(response.status,201,await response.clone().text());
    return (await asset()).candidates.find(c=>!known.has(c.id));
  };
  const prepare=async candidate=>{
    const prep=await f.post(scope+'/prepare',{fingerprint:row.fingerprint,candidateId:candidate.id});assert.equal(prep.status,202,JSON.stringify(prep.body));
    await until(async()=>(await job(f,prep.body.id))?.state==='completed','preparation',10000);
  };
  const review=body=>f.post(scope+'/visual-review',body);
  return {f,scope,shot,row,asset,sheet,upload,prepare,review};
}

test('a review binds to one candidate and its current directions without approving artwork',async t=>{
  const {row,asset,upload,review}=await project(t);
  const candidate=await upload();
  assert.ok(candidate.visualReviewBasis);assert.equal(candidate.visualReview,null);
  const request={candidateId:candidate.id,fingerprint:row.fingerprint,basis:candidate.visualReviewBasis,checks:checksWith('pass'),notes:'Checked on preview',confirm:true};
  assert.match((await review({...request,basis:'stale'})).body.error,/directions changed/);
  assert.match((await review({...request,checks:{}})).body.error,/Review every/);
  assert.match((await review({...request,checks:{...checksWith('pass'),composition:'not-applicable'}})).body.error,/Review Correct/);
  assert.equal((await review({...request,checks:checksWith('issue')})).body.visualReview.status,'needs-correction');
  assert.equal((await review(request)).body.visualReview.status,'accepted');
  const saved=await asset();assert.equal(saved.binding,null);assert.equal(saved.candidates[0].visualReview.status,'accepted');
  const newer=await upload();
  assert.equal(newer.visualReview,null);assert.notEqual(newer.visualReviewBasis,candidate.visualReviewBasis);
});

test('approving prepared artwork never overwrites a recorded visual rejection; it needs an explicit acknowledgement',async t=>{
  const {f,scope,row,asset,upload,prepare,review}=await project(t);
  const candidate=await upload();await prepare(candidate);
  const request={candidateId:candidate.id,fingerprint:row.fingerprint,basis:candidate.visualReviewBasis,checks:checksWith('issue'),notes:'Wrong pose',confirm:true};
  assert.equal((await review(request)).body.visualReview.status,'needs-correction');
  const one={fingerprint:row.fingerprint,candidateId:candidate.id};
  assert.match((await f.post(scope+'/approve-frames',{})).body.error,/needs? correction/);
  assert.match((await f.post(scope+'/approve-frames',one)).body.error,/Acknowledge/);
  const kept=(await asset()).candidates[0].visualReview;
  assert.equal(kept.status,'needs-correction');assert.equal(kept.notes,'Wrong pose');
  assert.equal((await asset()).binding,null,'nothing was approved');
  await review({...request,acknowledge:true,reviewedAt:kept.reviewedAt,overrideReason:'Intentional for this beat'});
  assert.equal((await f.post(scope+'/approve-frames',one)).status,200);
  const accepted=(await asset()).candidates[0].visualReview;
  assert.equal(accepted.status,'accepted');
  assert.equal(accepted.acknowledgedIssue?.status,'needs-correction');assert.equal(accepted.acknowledgedIssue?.notes,'Wrong pose');
  assert.equal(accepted.acknowledgedIssue?.override?.reason,'Intentional for this beat');
});

test('a failed review blocks shot approval while the picture stays bound',async t=>{
  const {f,scope,shot,row,asset,sheet,upload,prepare,review}=await project(t);
  const candidate=await upload();await prepare(candidate);
  assert.equal((await f.post(scope+'/approve-frames',{fingerprint:row.fingerprint,candidateId:candidate.id})).status,200);
  const request={fingerprint:row.fingerprint,candidateId:candidate.id,basis:candidate.visualReviewBasis,checks:checksWith('issue'),notes:'Missing visible change',confirm:true};
  const failed=(await review(request)).body.visualReview;
  const decision=async()=>(await sheet()).approvals.shots.find(s=>s.id===shot.id);
  assert.equal((await decision()).approved,false);assert.match((await decision()).reason,/Needs correction/);
  assert.ok((await asset()).binding.approved);
  assert.match((await review({...request,acknowledge:true,reviewedAt:failed.reviewedAt,overrideReason:''})).body.error,/Explain why/);
  const accepted=(await review({...request,acknowledge:true,reviewedAt:failed.reviewedAt,overrideReason:'Intentional stillness for this shot'})).body.visualReview;
  assert.equal(accepted.status,'needs-correction');assert.ok(accepted.override);
});

test('a review cannot skip an optional criterion that applies',()=>{
  const checks=checksWith('pass');
  assert.equal(validateVisualReview(checks).status,'accepted');
  assert.throws(()=>validateVisualReview(checks,['text']),/Required visible text/);
  assert.equal(validateVisualReview({...checks,text:'pass'},['text']).status,'accepted');
});

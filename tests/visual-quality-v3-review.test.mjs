// V3 Phase 6: review criteria, review states, deterministic suggested corrections and approval protection.
// Visual judgement stays with the person: these tests check the records and the rules, not how a picture looks.
import assert from 'node:assert/strict';
import {test} from 'node:test';
import {app} from './helpers/app-fixtures.mjs';
import {sequenceControlFixture} from './helpers/sequence-control-fixture.mjs';
import {visualReviewCriteria,validateVisualReview,correctionSuggestions} from '../app/shared/visual-review.ts';
import {resolveArtworkLifecycle,artworkStatusText,candidateApproved} from '../app/shared/artwork-lifecycle.ts';

const allPass=(overrides={})=>Object.fromEntries(visualReviewCriteria.map(c=>[c.id,overrides[c.id]??(c.optional?'not-applicable':'pass')]));

test('review criteria cover the face, anatomy, count and action, and every criterion must be answered',()=>{
  const ids=visualReviewCriteria.map(c=>c.id);
  for(const id of ['face','anatomy','count','action','style','object','preservation','continuity','playback'])assert.ok(ids.includes(id),id);
  assert.throws(()=>validateVisualReview({composition:'pass'}),/Review every visual criterion/);
  // Only the new criteria can be not-applicable; the required ones never can.
  assert.throws(()=>validateVisualReview(allPass({composition:'not-applicable'})),/Composition|complete-shot/);
  assert.equal(validateVisualReview(allPass()).status,'accepted');
});

test('a visible problem needs correction, and a cannot-tell answer is unverified, never accepted',()=>{
  assert.equal(validateVisualReview(allPass({face:'issue'})).status,'needs-correction');
  assert.equal(validateVisualReview(allPass({anatomy:'unverified'})).status,'unverified');
  // A problem outranks an unverified answer.
  assert.equal(validateVisualReview(allPass({anatomy:'unverified',count:'issue'})).status,'needs-correction');
  assert.throws(()=>validateVisualReview(allPass({face:'maybe'})),/Review Facial clarity/);
});

test('suggested corrections are deterministic, follow the criteria order, and exist only for wrong criteria',()=>{
  assert.deepEqual(correctionSuggestions(allPass()),[]);
  const suggestions=correctionSuggestions(allPass({count:'issue',face:'issue',action:'issue',preservation:'issue'}));
  assert.deepEqual(suggestions.map(s=>s.criterion),['face','count','action','preservation']);
  assert.match(suggestions.find(s=>s.criterion==='count').text,/number of characters/);
  assert.match(suggestions.find(s=>s.criterion==='preservation').text,/Preserve stationary/);
});

test('an unverified review is reported beside approval and never counts as accepted',()=>{
  const fresh={id:'new',prepared:{}};
  const unverified=resolveArtworkLifecycle({binding:{original_id:'new',approved:1},candidates:[{...fresh,visualReview:{status:'unverified'}}],visualRequired:true});
  assert.equal(unverified.status,'approved');assert.equal(unverified.visual,'unverified');
  assert.equal(artworkStatusText(unverified),'Approved · visual review unverified');
  const accepted=resolveArtworkLifecycle({binding:{original_id:'new',approved:1},candidates:[{...fresh,visualReview:{status:'accepted'}}],visualRequired:true});
  assert.equal(accepted.visual,'accepted');
});

test('approval protection: a new candidate and a rejected review keep the rules that the server enforces',()=>{
  const approved={id:'a',prepared:{}},binding={original_id:'a',approved:1};
  // A new candidate for the same frame does not revoke the approval.
  const withNew=resolveArtworkLifecycle({binding,candidates:[{id:'b',prepared:{}},approved]});
  assert.equal(withNew.approved,true);assert.equal(candidateApproved(binding,approved),true);
  // A wrong approved picture is reported as needing correction; the server then withdraws its dependent approvals.
  const wrong=resolveArtworkLifecycle({binding,candidates:[{...approved,visualReview:{status:'needs-correction'}}],visualRequired:true});
  assert.equal(wrong.status,'needs-correction');
  // Replacing a reference outdates the artwork rather than silently keeping it current.
  assert.equal(resolveArtworkLifecycle({binding,candidates:[approved],referenceOutdated:true}).approved,false);
});

test('a saved look review records each criterion, keeps unverified apart, and withdraws a wrong approved picture',async t=>{
  const f=await app(t),project=await sequenceControlFixture(f,{fullFrame:true});
  const frame=(await f.get(project.scope)).body.assets.find(a=>a.fullFrame&&a.candidates.length);
  assert.ok(frame,'a complete-shot frame with a picture exists');
  const basis=frame.candidates[0].visualReviewBasis;
  const save=checks=>f.post(project.scope+'/visual-review',{fingerprint:frame.fingerprint,candidateId:frame.candidates[0].id,basis,checks,notes:'Looked at it.',confirm:true});
  // Every criterion must be answered; an old-style record with only the first nine is refused.
  const incomplete=await save(Object.fromEntries(visualReviewCriteria.slice(0,9).map(c=>[c.id,c.optional?'not-applicable':'pass'])));
  assert.equal(incomplete.status,400);
  const unverified=await save({...allPass(),face:'unverified'});
  assert.equal(unverified.status,200,JSON.stringify(unverified.body));
  const after=(await f.get(project.scope)).body.assets.find(a=>a.fingerprint===frame.fingerprint);
  assert.equal(after.candidates[0].visualReview.status,'unverified');
  assert.equal(after.lifecycle.visual,'unverified');
  assert.notEqual(after.binding,null,'an unverified look keeps the approval');
  const wrong=await save({...allPass(),count:'issue'});
  assert.equal(wrong.status,200,JSON.stringify(wrong.body));
  const withdrawn=(await f.get(project.scope)).body.assets.find(a=>a.fingerprint===frame.fingerprint);
  assert.equal(withdrawn.candidates[0].visualReview.status,'needs-correction');
  assert.equal(withdrawn.lifecycle.status,'needs-correction');
});


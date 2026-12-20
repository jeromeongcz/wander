import test from 'node:test';
import assert from 'node:assert/strict';
import {annotatePlannedMotion} from '../app/shared/planned-motion-preflight.ts';
import {shotMotionPlanning,motionSceneGuidance} from '../app/shared/motion-scene-planning.ts';
import {inspectProduction} from '../app/shared/creative-review.ts';
import {fixture,response,compile,config,p} from './fixtures/adaptive-motion-scene.mjs';
import {compileScene} from '../app/server/creative/staged.mjs';

const setup=()=>{const draft=compile(fixture(),true),q=draft.scenes[0].production.shots[0];return {draft,q,seq:q.sequences[0],intent:q.motionIntents[0]};};

test('annotates only authored, visible, distinct subject changes without modifying input',()=>{
 const {q,intent}=setup(),seq=q.sequences[0];
 seq.stateDirections.forEach(d=>delete d.subjectStates.find(a=>a.identityId===intent.subjectId).phase);
 const before=structuredClone(q),next=annotatePlannedMotion(q),dirs=next.sequences[0].stateDirections;
 assert.deepEqual(q,before);
 assert.equal(dirs[0].subjectStates[0].phase,'initial');
 assert.equal(dirs[1].subjectStates[0].phase,'intermediate progression');
 assert.equal(dirs.at(-1).subjectStates[0].phase,'final');
 assert.deepEqual(dirs.map(d=>d.stateId),seq.stateDirections.map(d=>d.stateId));
 assert.deepEqual(annotatePlannedMotion(next),next);
 assert.equal(shotMotionPlanning(next,config).movements[0].coverage.findings.some(f=>f.code==='missing-movement-phases'),false);
});

test('does not invent phases for held, hidden, manual, or unstructured subjects',()=>{
 for(const change of ['held','hidden','manual','unstructured','existing']){
  const {q,seq,intent}=setup();
  seq.stateDirections.forEach(d=>delete d.subjectStates[0].phase);
  if(change==='held')seq.stateDirections.forEach(d=>{d.subjectStates[0].pose='Standing';d.subjectStates[0].action='Standing';d.subjectStates[0].expression='Neutral';d.subjectStates[0].changes=false;});
  if(change==='hidden')seq.stateDirections[1].visibleSubjectIds=seq.stateDirections[1].visibleSubjectIds.filter(id=>id!==intent.subjectId);
  if(change==='manual')seq.stateDirections[1].manualOverride=true;
  if(change==='unstructured')delete seq.stateDirections[1].subjectStates;
  if(change==='existing')seq.stateDirections[1].subjectStates[0].phase='Custom beat';
  assert.deepEqual(annotatePlannedMotion(q),q,change);
 }
});

test('required execution failures remain visible in the main review',()=>{
 const {draft,q,intent}=setup();intent.end=q.seconds+1;
 const report=inspectProduction({draft,config,kind:p.kind,concept:p.premise,library:[]});
 assert.ok(report.issues.some(i=>i.text.startsWith('Animation readiness:')&&i.shotId===q.id));
 assert.ok(shotMotionPlanning(q,config).movements[0].coverage.blocking);
});

test('new generated scene plans use preflight and retain manual planning choices',()=>{
 const draft=fixture(),raw=response(draft,true);
 raw.shots[0].states.forEach(s=>delete s.subjectStates[0].phase);
 const result=compileScene(raw,draft,draft.scenes[0],p,config,'adaptive-scene');
 assert.equal(result.scenes[0].production.shots[0].sequences[0].stateDirections[0].subjectStates[0].phase,'initial');
 const manual={...config,motionPlanning:{...config.motionPlanning,stateMode:'manual'}};
 const preserved=compileScene(raw,draft,draft.scenes[0],p,manual,'adaptive-scene');
 assert.ok(!preserved.scenes[0].production.shots[0].sequences[0].stateDirections[0].subjectStates[0].phase);
 assert.match(motionSceneGuidance(config),/Environmental movement may occur/);
});

test('links only a unique executable composition and preserves explicit stale links',()=>{
 const {q,intent,seq}=setup();
 intent.sequenceIds=[];
 assert.deepEqual(annotatePlannedMotion(q).motionIntents[0].sequenceIds,[seq.id]);
 intent.sequenceIds=['stale'];
 assert.deepEqual(annotatePlannedMotion(q).motionIntents[0].sequenceIds,['stale']);
 intent.sequenceIds=[];
 q.sequences.push({...structuredClone(seq),id:'other'});
 assert.deepEqual(annotatePlannedMotion(q).motionIntents[0].sequenceIds,[]);
});

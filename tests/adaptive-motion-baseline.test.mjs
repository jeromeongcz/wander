import test from 'node:test';
import assert from 'node:assert/strict';
import {walkingFixture,planningFixture} from './fixtures/adaptive-motion-baseline.mjs';
import {evaluateMotionCoverage,shotMotionSummary} from '../app/shared/motion-coverage.ts';
import {plannedFrames} from '../app/shared/sequences.ts';
import {sequenceReadiness} from '../app/shared/sequence-readiness.ts';
import {scenePlanningSchema,scenePlanningPrompt} from '../app/server/creative/staged.mjs';
import {configDefault} from '../app/shared/creative.ts';
import {bindMouth} from '../app/server/sequence/audio.mjs';

// Characterization of main, not acceptance of future action-aware adequacy.
for(const fps of [24,30]){
 test(`baseline: one transition covers sustained walking temporally at ${fps} fps`,()=>{
  const {sequence,intent}=walkingFixture(),before=structuredClone(sequence);
  assert.equal(evaluateMotionCoverage(intent,[sequence],fps).code,'covered');
  assert.deepEqual(sequenceReadiness({seconds:6,sequences:[sequence]},'Cinematic',fps),[]);
  assert.deepEqual(sequence,before);
 });
 test(`baseline: wording variation is not semantic movement proof at ${fps} fps`,()=>{
  const {sequence,intent}=walkingFixture({poses:['0s - Mateo stands still','3s - Mateo remains stationary']});
  assert.equal(evaluateMotionCoverage(intent,[sequence],fps).code,'covered');
 });
 test(`baseline: duplicate, invisible, and zero-presentation states remain blocked at ${fps} fps`,()=>{
  for(const [options,code] of [
   [{poses:['0s - Standing','3s - Standing']},'duplicate-states'],
   [{visible:false},'subject-not-visible'],
   [{poses:['0s - Start','6s - End']},'invalid-state-timing'],
  ]){
   const {sequence,intent}=walkingFixture(options);
   assert.equal(evaluateMotionCoverage(intent,[sequence],fps).code,code);
  }
 });
}
test('baseline: intentional still needs one image; required walking cannot use that still',()=>{
 const {sequence,intent}=walkingFixture();sequence.method='static';sequence.poses=[];
 assert.equal(plannedFrames(sequence,'Draft').count,1);
 assert.deepEqual(sequenceReadiness({seconds:6,sequences:[sequence]},'Draft'),[]);
 assert.equal(evaluateMotionCoverage(intent,[sequence]).code,'still-composition');
});
test('baseline: full-frame occurrences have no legacy quality cap and are not unique-image cost',()=>{
 const {sequence}=walkingFixture({poses:Array.from({length:24},(_,i)=>`${i/4}s - Pose ${i%2}`)});
 for(const quality of ['Draft','Cinematic','Premium'])assert.equal(plannedFrames(sequence,quality).count,24);
 assert.equal(shotMotionSummary([{sequences:[sequence],motionIntents:[]}]).fullFrameStates,24);
 // Authored occurrences are not deduplicated artwork requirements here.
});
test('baseline: speech binds three-pose mouth assets only with supplied subject-matched cues',()=>{
 const layers=[{id:'whole',kind:'background',subjectId:'mateo',frames:[{},{}]},
  {id:'mouth',kind:'mouth',subjectId:'mateo',frames:[{},{},{}]}];
 const shot={layers},tracks=[{kind:'dialogue',subjectId:'mateo',start:1,duration:2,phones:[[0,.5,'m'],[.5,1,'ao']]}];
 const bound=bindMouth(shot,tracks);
 assert.equal(bound.layers[0].mouthCues,undefined);
 assert.deepEqual(bound.layers[1].mouthCues,[{start:1,end:1.5,frame:0},{start:1.5,end:2,frame:2}]);
 assert.equal(shot.layers[1].mouthCues,undefined);
});

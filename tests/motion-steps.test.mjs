import assert from 'node:assert/strict';
import test from 'node:test';
import {validateMotionIntents} from '../app/server/creative/motion-intent.mjs';
import {motionStepStates} from '../app/shared/motion-intent.ts';

// Phase 2: a movement may carry text-only steps (times and physical progression). Steps appear in the video prompt and never require a picture.

const raw=(extra={})=>({id:'walk-1',subjectId:'sela',type:'walk',visible:'Sela walks along the canal.',start:0,end:4,evidence:'Script: she walks.',importance:'required',actionIds:[],sequenceIds:[],...extra});
const check=input=>validateMotionIntents(input,{sequences:[],seconds:6,subjects:['sela']});

test('a movement keeps its valid steps, in order',()=>{
  const [m]=check([raw({steps:[{at:0.5,visible:'left foot lands'},{at:1.5,visible:'weight shifts forward'}]})]);
  assert.deepEqual(m.steps,[{at:0.5,visible:'left foot lands'},{at:1.5,visible:'weight shifts forward'}]);
});

test('a movement without steps stays exactly as before',()=>{
  const [m]=check([raw()]);
  assert.equal(Object.hasOwn(m,'steps'),false);
});

test('a step outside the movement is refused',()=>{
  assert.throws(()=>check([raw({steps:[{at:4.5,visible:'too late'}]})]),/Invalid motion intent steps/);
  assert.throws(()=>check([raw({steps:[{at:-1,visible:'too early'}]})]),/Invalid motion intent steps/);
});

test('steps must be in increasing time and have text',()=>{
  assert.throws(()=>check([raw({steps:[{at:2,visible:'a'},{at:1,visible:'b'}]})]),/Invalid motion intent steps/);
  assert.throws(()=>check([raw({steps:[{at:1,visible:'  '}]})]),/Invalid motion intent steps/);
});

test('too many steps are refused',()=>{
  const steps=Array.from({length:17},(_,i)=>({at:i*0.2,visible:'s'+i}));
  assert.throws(()=>check([raw({steps})]),/Invalid motion intent steps/);
});

test('steps of overlapping movements are timed from the start of the video interval',()=>{
  const intents=[{start:0,end:4,type:'walk',visible:'Sela walks',steps:[{at:0.5,visible:'left foot lands'},{at:2,visible:'right foot lands'}]},
    {start:6,end:8,type:'turn',visible:'Niko turns',steps:[{at:6.5,visible:'head turns'}]}];
  const out=motionStepStates(intents,1,5);
  // The step at 0.5s is before this interval (1s to 5s) and is left out. Times stay absolute: the step at 2s is still 2s.
  assert.deepEqual(out,[{at:2,text:'walk: right foot lands'}]);
});

// Regression: a keyframe interval starts after 0s. Steps must keep their absolute times until the video compiler subtracts the start once.
import {compileExternalVideo} from '../app/shared/external-prompts/video.ts';
test('steps in a keyframe interval appear at the right time, measured from that interval',()=>{
  const intents=[{start:0,end:8,type:'walk',visible:'Sela walks',steps:[{at:5,visible:'left foot lands'},{at:6,visible:'weight shifts'}]}];
  const timedStates=motionStepStates(intents,4,8);
  const out=compileExternalVideo({coverage:'keyframe',renderingStyle:'Stylized 3D',aspectRatio:'9:16',durationSeconds:4,startSeconds:4,endSeconds:8,
    startState:'a',endingState:'b',subjectMovements:[],environmentMovements:[],cameraDirection:[],continuity:[],dialogueDirection:[],still:false,timedStates});
  assert.match(out.positive,/At 1\.0s: walk: left foot lands/);
  assert.match(out.positive,/At 2\.0s: walk: weight shifts/);
});

// A planner's slip in an optional step must not reject the whole scene; a person's mistake still does.
test('planner steps that are invalid are dropped and the movement is kept',()=>{
  const [m]=validateMotionIntents([raw({steps:[{at:1,visible:'ok'},{at:1,visible:'same time'},{at:4,visible:'at the end'},{at:2,visible:'  '},{at:3,visible:'later ok'}]})],{sequences:[],seconds:6,subjects:['sela'],ai:true,aliases:{}});
  assert.deepEqual(m.steps,[{at:1,visible:'ok'},{at:3,visible:'later ok'}]);
});
test('planner steps that are not a list are dropped, not fatal',()=>{
  const [m]=validateMotionIntents([raw({steps:'walks'})],{sequences:[],seconds:6,subjects:['sela'],ai:true,aliases:{}});
  assert.equal(Object.hasOwn(m,'steps'),false);
});

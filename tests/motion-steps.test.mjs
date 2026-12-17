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
  const intents=[{start:0,end:4,visible:'Sela walks',steps:[{at:0.5,visible:'left foot lands'},{at:2,visible:'right foot lands'}]},
    {start:6,end:8,visible:'Niko turns',steps:[{at:6.5,visible:'head turns'}]}];
  const out=motionStepStates(intents,1,5);
  // The step at 0.5s is before this interval (1s to 5s) and is left out. The step at 2s is 1s into the interval.
  assert.deepEqual(out,[{at:1,text:'Sela walks: right foot lands'}]);
});

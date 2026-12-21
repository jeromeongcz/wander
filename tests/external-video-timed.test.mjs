import assert from 'node:assert/strict';
import test from 'node:test';
import {compileExternalVideo} from '../app/shared/external-prompts/video.ts';
import {app} from './helpers/app-fixtures.mjs';
import {sequenceControlFixture} from './helpers/sequence-control-fixture.mjs';

// Phase 1: the copied video prompt carries the intermediate visual states with times relative to the requested interval,
// and the project's own rendering style (not the Illustrated fallback).

const base={coverage:'shot',renderingStyle:'Hand-Drawn Stickman',aspectRatio:'9:16',durationSeconds:5,startSeconds:0,endSeconds:5,
  startState:'Sela walks beside the canal.',endingState:'Sela reaches the gate.',subjectMovements:[],environmentMovements:[],
  cameraDirection:[],continuity:[],dialogueDirection:[],still:false};

test('timed states are listed in order with times relative to the interval, and the middle states are not dropped',()=>{
  const out=compileExternalVideo({...base,timedStates:[{at:0,text:'Sela is at the gate.'},{at:1.5,text:'Sela lifts her hand.'},{at:3.2,text:'Sela touches the latch.'}]});
  assert.match(out.positive,/Timed progression/);
  const section=out.positive.split('Timed progression')[1].split('\n\n')[0];
  assert.match(section,/0\.0s: Sela is at the gate\./);
  assert.match(section,/1\.5s: Sela lifts her hand\./);
  assert.match(section,/3\.2s: Sela touches the latch\./);
  assert.ok(section.indexOf('1.5s')<section.indexOf('3.2s'));
});

test('a keyframe interval shows its times from the start of that interval, not from the shot',()=>{
  const out=compileExternalVideo({...base,coverage:'keyframe',startSeconds:2,endSeconds:4,durationSeconds:2,
    timedStates:[{at:2,text:'Niko reaches out.'},{at:3,text:'Niko takes the leaf.'}]});
  const section=out.positive.split('Timed progression')[1].split('\n\n')[0];
  assert.match(section,/0\.0s: Niko reaches out\./);
  assert.match(section,/1\.0s: Niko takes the leaf\./);
});

test('no timed states means no timed section',()=>{
  const out=compileExternalVideo({...base});
  assert.doesNotMatch(out.positive,/Timed progression/);
});

test('a project in Hand-Drawn Stickman gets the Hand-Drawn Stickman direction in its video prompt',async t=>{
  const f=await app(t);
  const setup=await sequenceControlFixture(f,{prepare:false,fullFrame:true,animated:true,productionMode:'guided',shotLengths:[7,3],duration:10,renderingStyle:'Hand-Drawn Stickman'});
  const report=(await f.get('/projects/'+setup.id+'/sequences')).body;
  const opening=report.openingFrameApproval.openings[0].fingerprint;
  const shot=await f.get('/projects/'+setup.id+'/sequences/video-prompt/'+opening+'?coverage=shot');
  assert.equal(shot.status,200,JSON.stringify(shot.body).slice(0,200));
  assert.match(shot.body.positive,/hand-drawn ink/);
  assert.doesNotMatch(shot.body.positive,/digital illustration/);
  assert.equal(shot.body.renderingStyle,'Hand-Drawn Stickman');
});

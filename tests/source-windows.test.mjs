import assert from 'node:assert/strict';
import test from 'node:test';
import {boundaryKind,windowState,snapToSilence,suggestWindows,windowProblems} from '../app/shared/source-windows.ts';

const silences=[{start:5.8,end:6.2},{start:11,end:11.6},{start:13,end:13.2}];
const cues=[{id:'a',number:1,start:.15,end:5.8},{id:'b',number:2,start:6,end:8,continuesNext:true},{id:'c',number:3,start:8,end:11},{id:'d',number:4,start:11.5,end:13}];

test('a cut is verified only at a file edge or inside a detected silence',()=>{
  assert.equal(boundaryKind(0,silences,20),'file-edge');assert.equal(boundaryKind(20,silences,20),'file-edge');
  assert.equal(boundaryKind(6,silences,20),'silence');assert.equal(boundaryKind(7,silences,20),'speech');
  assert.equal(windowState({sequenceId:'a',start:0,end:6},silences,20),'verified');
  assert.equal(windowState({sequenceId:'b',start:6,end:8},silences,20),'needs-check');
  assert.equal(windowState({sequenceId:'b',start:6,end:8,confirmed:true},silences,20),'confirmed');
});

test('snapping moves a cut to the middle of a nearby silence and leaves distant cuts alone',()=>{
  assert.equal(snapToSilence(5.9,silences),5.9,'already inside a silence: left where it is');
  assert.equal(snapToSilence(6.5,silences),6,'0.3s away: the middle of the silence');
  assert.equal(snapToSilence(9,silences),null);
});

test('suggestions follow the plan, snap where there is silence, and never invent a silence inside a running sentence',()=>{
  const rows=suggestWindows(cues,0,silences,14);
  const by=Object.fromEntries(rows.map(r=>[r.sequenceId,r]));
  assert.equal(by.a.end,5.8);assert.equal(by.b.start,6);
  assert.equal(by.b.end,8,'a sentence continues into the next cue: the cut stays where planned');
  assert.equal(windowState(by.b,silences,14),'needs-check');
  assert.equal(by.d.end,13);
  const shifted=suggestWindows([{id:'z',number:9,start:111,end:115}],100,[],20);
  assert.deepEqual([shifted[0].start,shifted[0].end],[11,15],'file time 0 is the first scene\'s start');
  assert.deepEqual(suggestWindows([{id:'z',number:9,start:19,end:30}],0,[],20)[0],{sequenceId:'z',start:19,end:20},'clamped to the recording');
});

test('windows are refused when empty, too short, outside the file or overlapping unplanned',()=>{
  assert.deepEqual(windowProblems([{sequenceId:'a',start:0,end:5.8},{sequenceId:'b',start:6,end:8}],cues,14),[]);
  assert.match(windowProblems([{sequenceId:'a',start:5,end:4}],cues,14)[0],/Cue 01 must end after it starts/);
  assert.match(windowProblems([{sequenceId:'a',start:5,end:5.1}],cues,14)[0],/shorter than/);
  assert.match(windowProblems([{sequenceId:'a',start:5,end:15}],cues,14)[0],/ends after the recording/);
  assert.match(windowProblems([{sequenceId:'a',start:0,end:6.5},{sequenceId:'b',start:6,end:8}],cues,14)[0],/overlap in the recording/);
  assert.match(windowProblems([{sequenceId:'gone',start:0,end:3}],cues,14)[0],/no longer in the plan/);
  const planned=[{id:'x',number:1,start:0,end:5},{id:'y',number:2,start:4,end:8}];
  assert.deepEqual(windowProblems([{sequenceId:'x',start:0,end:5},{sequenceId:'y',start:4,end:8}],planned,10),[],'a planned overlap is allowed');
});

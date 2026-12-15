import assert from 'node:assert/strict';
import test from 'node:test';
import {silenceTrim,syncRow,summarise} from '../app/shared/sync-report.ts';

const base={cueId:'a',number:1,speaker:'Narrator',text:'x',sceneId:'s',start:0,end:4,slot:4,takeSeconds:3.5,waitingSeconds:null,origin:'recording window',confidence:1,window:{start:0,end:3.5,state:'verified'},silences:[]};
test('a take that fits is in sync, an early finish is only noted',()=>{
  assert.equal(syncRow(base).status,'in-sync');
  assert.match(syncRow({...base,takeSeconds:2}).detail,/before the end/);
  assert.equal(syncRow({...base,takeSeconds:4+1/48}).status,'in-sync','within one frame');
});
test('no take is missing; a take past its slot is too long unless silence can cover it',()=>{
  assert.equal(syncRow({...base,takeSeconds:null,window:null}).status,'missing');
  const long={...base,takeSeconds:5,window:{start:10,end:15,state:'verified'}};
  assert.equal(syncRow(long).status,'too-long');
  const fixable=syncRow({...long,silences:[{start:13.5,end:15.5}]});
  assert.equal(fixable.status,'trimmable');assert.ok(fixable.fix.end-fixable.fix.start<=4+1e-6);assert.ok(fixable.fix.end<=14.92+1e-6&&fixable.fix.end>=13.58,'cut stays inside the silence, leaving a pad');
});
test('trimming uses only measured silence, never words, and gives up when it cannot cover the overrun',()=>{
  const window={start:10,end:15};
  assert.equal(silenceTrim(window,4,[{start:14.9,end:15.2}]),null,'0.1 s of quiet cannot cover 1 s over');
  const both=silenceTrim(window,4,[{start:9.5,end:11},{start:14,end:15.4}]);
  assert.ok(both&&both.start>=10&&both.end<=15&&both.end-both.start<=4+1e-6);
  assert.ok(both.start<=11-.08+1e-6&&both.end>=14+.08-1e-6,'both cuts stay inside the silences with a pad');
  assert.equal(silenceTrim({start:10,end:13},4,[{start:12,end:13}]),null,'already fits');
  assert.equal(silenceTrim(window,4,[{start:11,end:13}]),null,'silence in the middle of the window is not an edge');
});
test('a waiting take supersedes the saved one in the report, and only counts as too long if it is',()=>{
  assert.equal(syncRow({...base,takeSeconds:5,waitingSeconds:3.9}).status,'waiting');
  assert.equal(syncRow({...base,takeSeconds:3,waitingSeconds:6}).status,'too-long');
});
test('cuts through speech and poor matches need review, in that order of cause',()=>{
  assert.equal(syncRow({...base,window:{start:0,end:3.5,state:'needs-check'}}).status,'needs-review');
  assert.match(syncRow({...base,confidence:.5}).detail,/50% of the words/);
  assert.equal(syncRow({...base,window:{start:0,end:3.5,state:'confirmed'},confidence:.9}).status,'in-sync');
});
test('the summary counts every status',()=>{
  const rows=[base,{...base,takeSeconds:null,window:null},{...base,takeSeconds:9}].map(syncRow);
  assert.deepEqual(summarise(rows),{total:3,missing:1,'too-long':1,trimmable:0,'needs-review':0,waiting:0,'in-sync':1});
});

// Adaptive Motion V3 Phase 7: planned states must present at both export rates, and cost per accepted image must be honest.
import assert from 'node:assert/strict';
import {test} from 'node:test';
import {visualStateTimingProblem,creativeExportRates} from '../app/shared/visual-state-timing.ts';
import {scenarios} from '../benchmarks/visual-quality-v3/scenarios.mjs';

test('every benchmark state sequence presents at both 24 and 30 fps (offline timing check, not a rendered export)',()=>{
  for(const s of scenarios){
    if(s.states.length<2)continue;
    const times=s.states.map(x=>x.at);
    const problem=visualStateTimingProblem(times,0,s.seconds,creativeExportRates);
    assert.equal(problem,null,s.id+': '+problem);
  }
});

test('a state that lands on the same presentation frame as the next one is refused at 24 fps',()=>{
  // 1.001s and 1.002s both fall in the same 24 fps presentation frame, so the first has no screen time of its own.
  const problem=visualStateTimingProblem([0,1.001,1.002],0,3,creativeExportRates);
  assert.match(problem,/Visual state 2 at 1.001s has no presentation frame/);
});

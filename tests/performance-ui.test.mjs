import test from 'node:test';
import assert from 'node:assert/strict';
import {coalesce} from '../app/shared/coalesce.ts';

test('a burst runs at once and then once more after the window, never once per event',async()=>{
  let calls=0;
  const burst=coalesce(()=>calls++,40);
  for(let i=0;i<20;i++)burst.call();
  assert.equal(calls,1,'an isolated first change is applied immediately');
  await new Promise(r=>setTimeout(r,120));
  assert.equal(calls,2,'the rest of the burst collapses into one trailing reload');
});

test('a cancelled trailing reload never runs',async()=>{
  let calls=0;
  const burst=coalesce(()=>calls++,40);
  burst.call();burst.call();
  burst.cancel();
  await new Promise(r=>setTimeout(r,120));
  assert.equal(calls,1,'only the immediate run happened');
});

test('a steady stream of events still reloads during the stream, never starved',async()=>{
  let calls=0;
  const burst=coalesce(()=>calls++,40);
  const stop=Date.now()+220;
  while(Date.now()<stop){burst.call();await new Promise(r=>setTimeout(r,8));}
  await new Promise(r=>setTimeout(r,60));
  assert.ok(calls>=3,'reloads keep happening while events arrive, got '+calls);
});

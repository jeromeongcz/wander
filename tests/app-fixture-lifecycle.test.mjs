import test from 'node:test';
import assert from 'node:assert/strict';
import {app,until} from './helpers/app-fixtures.mjs';

test('fixture restart closes the previous server and event stream while preserving project data',async t=>{
  const f=await app(t),id=(await f.post('/projects',{title:'Persistent restart fixture',kind:'Folklore',format:'16:9'})).body.id;
  const controller=new AbortController();t.after(()=>controller.abort());
  const stream=await fetch(f.url()+'/api/events',{signal:controller.signal}),reader=stream.body.getReader();
  assert.equal((await reader.read()).done,false);
  let ended=false;const closing=reader.read().then(value=>{ended=value.done;});
  await f.restart();
  await until(()=>ended,'restart left the previous event stream open',3000);await closing;
  assert.ok((await f.state()).projects.some(p=>p.id===id),'restart preserves the workspace');
  // Existing callers that explicitly stop before restarting remain supported.
  await f.stop();await f.restart();assert.ok((await f.state()).projects.some(p=>p.id===id));
});

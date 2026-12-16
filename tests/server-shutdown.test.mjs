import assert from 'node:assert/strict';
import {connect} from 'node:net';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import test from 'node:test';
import {start} from '../app/server/index.mjs';

// An open page keeps asking for the workspace on the connection it already has. That must not keep a stopping server alive.
test('the server finishes shutting down while a page keeps retrying on an open connection',async t=>{
  const dir=await mkdtemp(join(tmpdir(),'wanderhub-shutdown-')),server=await start({port:0,dir});
  const socket=connect(server.port,'127.0.0.1');
  socket.on('error',()=>{});socket.resume();
  await new Promise(resolve=>socket.once('connect',resolve));
  const head=`GET /api/state HTTP/1.1\r\nHost: 127.0.0.1:${server.port}\r\n`;
  // A request is half way in when the server is told to stop.
  socket.write(head);
  await new Promise(r=>setTimeout(r,300));
  let closed=false;const closing=server.close().then(()=>{closed=true;});
  await new Promise(r=>setTimeout(r,300));
  socket.write('\r\n');
  const retry=setInterval(()=>{if(socket.writable)socket.write(head+'\r\n');},700);
  t.after(async()=>{clearInterval(retry);socket.destroy();await closing;await rm(dir,{recursive:true,force:true});});
  for(let waited=0;!closed&&waited<8000;waited+=100)await new Promise(r=>setTimeout(r,100));
  assert.ok(closed,'close() finished within 8 seconds');
});

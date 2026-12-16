import assert from 'node:assert/strict';
import test from 'node:test';
import http from 'node:http';
import { syncBuiltinESMExports } from 'node:module';
import { EventEmitter, once } from 'node:events';
import { Readable, Writable } from 'node:stream';
import { mkdtemp, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { start } from '../app/server/index.mjs';

// Exercise actual startup, dispatch, persistence and shutdown without OS sockets.
// The transport alone is a stand-in; this is not a live-network or browser acceptance test.
test('initialized modules and transfer API use shared jobs/notices and enforce write origin', {timeout:20_000}, async t=>{
  const original=http.createServer, dir=await mkdtemp(join(tmpdir(),'wanderhub-transfer-api-'));let dispatch,instance;
  http.createServer=listener=>{
    dispatch=listener;
    const server=new EventEmitter();server.listening=false;
    server.listen=(_port,_host,done)=>{server.listening=true;queueMicrotask(done);};
    server.address=()=>({port:43999});
    server.close=done=>{server.listening=false;done?.();};
    server.closeIdleConnections=()=>{};return server;
  };
  syncBuiltinESMExports();
  t.after(async()=>{try{await instance?.close();}finally{http.createServer=original;syncBuiltinESMExports();await rm(dir,{recursive:true,force:true});}});
  instance=await start({port:0,dir});
  async function call(method,path,body,headers={}){
    const chunks=[],req=Readable.from(body===undefined?[]:[Buffer.from(JSON.stringify(body))]);
    Object.assign(req,{method,url:'/api'+path,headers:{host:'127.0.0.1:43999','x-wanderer':'1','content-type':'application/json',...headers}});
    const res=new Writable({write(chunk,_encoding,done){chunks.push(chunk);done();}});
    res.setHeader=()=>{};res.writeHead=status=>{res.status=status;res.headersSent=true;};
    const finished=once(res,'finish');dispatch(req,res);await finished;
    return {status:res.status,body:JSON.parse(Buffer.concat(chunks).toString())};
  }
  assert.equal((await call('POST','/transfers/inspect',{}, {origin:'https://untrusted.example'})).status,403);
  const started=await call('POST','/transfers/inspect',{browserKeys:['wanderer.appearance']});assert.equal(started.status,202);const id=started.body.jobId;
  let state;
  for(let i=0;i<100;i++){
    state=(await call('GET','/state')).body;if(state.jobs.find(j=>j.id===id)?.state==='completed')break;
    await new Promise(r=>setTimeout(r,5));
  }
  assert.equal(state.jobs.find(j=>j.id===id).state,'completed');
  const result=await call('GET','/transfers/'+id+'/report');assert.equal(result.status,200);
  assert.deepEqual(result.body.schema.unknown,[],'every initialized table has explicit module ownership');
  assert.equal(result.body.backupReady,false);assert.equal(result.body.inspectionOnly,true);
  for(const name of ['projects','discovery_saved','dna_profiles','voice_profiles','sequence_scene_versions','transfer_reports'])assert.ok(result.body.schema.tables.some(t=>t.name===name),name);
  assert.ok(state.notices.some(n=>n.job_id===id));assert.equal(state.jobs.find(j=>j.id===id).scope,'global');
  assert.equal((await call('POST','/transfers/inspect',{browserValues:{secret:'not-allowed'}})).status,400);
  assert.equal((await call('GET','/transfers/00000000-0000-0000-0000-000000000000/report')).status,404);
});

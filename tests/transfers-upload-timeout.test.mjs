// Real HTTP: the limits under test live in the server's handling of a request body that is still arriving.
import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import {mkdtemp,rm,readFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {start} from '../app/server/index.mjs';

async function setup(t){
  const dir=await mkdtemp(join(tmpdir(),'wh-upload-timeout-'));
  const server=await start({port:0,dir,creativeAdapters:{},requestLimits:{total:700,idle:900,check:100}});
  t.after(async()=>{await server.close();await rm(dir,{recursive:true,force:true});});
  const base=`http://127.0.0.1:${server.port}/api`,headers={'x-wanderer':'1','content-type':'application/json'};
  const made=await (await fetch(base+'/transfers/export',{method:'POST',headers,body:JSON.stringify({kind:'workspace',selection:'all',browser:{}})})).json();
  for(;;){const j=(await (await fetch(base+'/transfers/history')).json()).find(x=>x.job_id===made.jobId);if(j&&j.state!=='running'){assert.equal(j.state,'completed',j.detail);break;}await new Promise(r=>setTimeout(r,30));}
  return {base,bytes:await readFile(join(dir,'transfers',made.jobId+'.wanderhub'))};
}
/** Sends `bytes` in `steps` pieces, 150 ms apart. With `stall`, stops after the first piece. */
function send(url,bytes,{steps,stall=false,headers={}}){return new Promise(done=>{
  let sent=0,timer;const finish=value=>{clearInterval(timer);req.destroy();done(value);};
  const req=http.request(url,{method:'POST',agent:false,headers:{'x-wanderer':'1','content-length':bytes.length,...headers}},res=>{res.resume();finish(res.statusCode);});
  req.on('error',()=>finish('closed'));
  const size=Math.ceil(bytes.length/steps);
  const step=()=>{const chunk=bytes.subarray(sent,sent+size);sent+=chunk.length;if(sent>=bytes.length){clearInterval(timer);req.end(chunk);}else req.write(chunk);};
  step();if(!stall)timer=setInterval(step,150);
  setTimeout(()=>finish('still open'),8000).unref();
});}
test('a package that is still arriving is not cut off by the ordinary request limit',async t=>{
  const {base,bytes}=await setup(t);
  assert.equal(await send(base+'/transfers/upload',bytes,{steps:16}),202);
});
test('a package upload that goes silent is closed',async t=>{
  const {base,bytes}=await setup(t);
  assert.ok([408,422,'closed'].includes(await send(base+'/transfers/upload',bytes,{steps:4,stall:true})));
});
test('every other request still has to arrive within the request limit',async t=>{
  const {base}=await setup(t);
  const body=Buffer.from(JSON.stringify({title:'x'.repeat(1500),kind:'Folklore',format:'16:9'}));
  assert.ok([408,'closed'].includes(await send(base+'/projects',body,{steps:16,headers:{'content-type':'application/json'}})));
});

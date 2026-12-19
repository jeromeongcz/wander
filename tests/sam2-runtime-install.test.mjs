import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,mkdir,writeFile,rm,realpath} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createStore} from '../app/server/store.mjs';
import {createSam2RuntimeInstaller} from '../app/server/sequence/sam2-runtime.mjs';
import {createWhisperModelManager} from '../app/server/audio/recognition/model-manager.mjs';

async function fixture(t){
  const dir=await realpath(await mkdtemp(join(tmpdir(),'sam2-runtime-'))),store=createStore(':memory:');
  t.after(async()=>{store.close();await rm(dir,{recursive:true,force:true});});return {dir,store};
}
async function finished(runtime){
  for(let i=0;i<200;i++){const job=runtime.status().job;if(job&&job.state!=='running')return job;await new Promise(r=>setTimeout(r,10));}
  throw new Error('Runtime fixture did not finish');
}
test('Whisper plans identify install and remove explicitly',async t=>{
  const {dir,store}=await fixture(t),manager=createWhisperModelManager({dir,store});
  assert.equal(manager.plan('whisper-small','install').action,'install');
  assert.equal(manager.plan('whisper-small','remove').action,'remove');
});
test('SAM runtime requires confirmation and installs only into a private environment',async t=>{
  const {dir,store}=await fixture(t),calls=[];
  const runtime=createSam2RuntimeInstaller({store,dir,platform:'darwin',arch:'arm64',probe:async()=> '3.11.9',checkGit:async()=>{},freeBytes:async()=>1e12,
    run:async(command,args,options)=>{
      calls.push({command,args,options});
      if(args[1]==='venv'){const bin=join(args[2],'bin');await mkdir(bin,{recursive:true});await writeFile(join(bin,'python'),'fixture',{mode:0o700});}
    }});
  const plan=runtime.plan();
  await assert.rejects(runtime.install({planId:plan.planId,confirm:true}),/confirm/i);
  assert.equal(calls.length,0);
  await runtime.install({planId:plan.planId,confirm:true,licenseAcknowledged:true});
  const job=await finished(runtime);assert.equal(job.state,'completed',job.detail);
  assert.equal(calls.length,5);assert.ok(runtime.python().startsWith(join(dir,'runtimes','sam2')));
  assert.ok(calls.some(call=>call.args.some(arg=>arg.includes('git+https://github.com/facebookresearch/sam2.git@'))));
  assert.equal(calls[0].options.env.SAM2_BUILD_CUDA,'0');await runtime.close();
});
test('Windows requires explicit WSL selection and confirmation',async t=>{
  const {dir,store}=await fixture(t);
  const runtime=createSam2RuntimeInstaller({store,dir,platform:'win32',arch:'x64',run:async()=>{throw Error('unexpected command');}});
  const plan=runtime.plan();assert.equal(plan.available,false);assert.match(plan.consequence,/WSL/);
  await assert.rejects(runtime.install({planId:plan.planId,confirm:true,licenseAcknowledged:true}),/WSL/);
  assert.equal(runtime.python(),null);
});
test('Windows installs only into a selected ready Ubuntu distribution',async t=>{
  const {dir,store}=await fixture(t),calls=[];
  const runtime=createSam2RuntimeInstaller({store,dir,platform:'win32',arch:'x64',
    runWsl:async args=>args[0]==='--list'?{stdout:Buffer.from('Ubuntu-24.04\r\n','utf16le')}:
      {stdout:JSON.stringify(['x86_64',[3,12,3],true])},
    installWsl:async (...args)=>{calls.push(args);}});
  const check=await runtime.checkWsl();assert.equal(check.distros[0].ready,true);
  const distro='Ubuntu-24.04',plan=runtime.plan({distro});
  await assert.rejects(runtime.install({distro,planId:plan.planId,confirm:true}),/confirm/i);
  assert.equal(calls.length,0);
  await runtime.install({distro,planId:plan.planId,confirm:true,licenseAcknowledged:true});
  const job=await finished(runtime);assert.equal(job.state,'completed',job.detail);
  assert.equal(calls.length,1);assert.equal(calls[0][0],distro);
  assert.equal(runtime.wslRuntime().distro,distro);assert.equal(runtime.status().installed,true);
  await runtime.close();
});

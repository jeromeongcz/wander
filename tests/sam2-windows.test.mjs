import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, writeFile, realpath, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createStore } from '../app/server/store.mjs';
import { createSam2RuntimeInstaller } from '../app/server/sequence/sam2-runtime.mjs';
import { inspectSam2Windows } from '../app/server/sequence/sam2-windows.mjs';

test('Windows prerequisite check reports Python, git and NVIDIA independently',async()=>{
  const result=await inspectSam2Windows(async command=>{
    if(command==='py')return {stdout:'3.11.9'};
    if(command==='git')return {stdout:'git version 2.45'};
    throw new Error('No NVIDIA');
  });
  assert.equal(result.ready,true);assert.equal(result.gpu,null);
});
test('native Windows runtime requires a pinned plan and explicit device confirmation',async t=>{
  const dir=await realpath(await mkdtemp(join(tmpdir(),'sam2-native-'))),store=createStore(':memory:'),calls=[];
  t.after(async()=>{store.close();await rm(dir,{recursive:true,force:true});});
  const runtime=createSam2RuntimeInstaller({store,dir,platform:'win32',arch:'x64',freeBytes:async()=>1e12,
    inspectWindows:async()=>({ready:true,gpu:'NVIDIA test'}),
    run:async(command,args,options)=>{
      calls.push({command,args,options});
      if(command==='py'){const scripts=join(args[3],'Scripts');await mkdir(scripts,{recursive:true});await writeFile(join(scripts,'python.exe'),'fixture',{mode:0o700});}
    }});
  const plan=runtime.plan({backend:'native',device:'cuda'});
  assert.equal(plan.available,true);assert.match(plan.packages,/CUDA/);
  await assert.rejects(runtime.install({backend:'native',device:'cpu',planId:plan.planId,confirm:true,licenseAcknowledged:true}),/confirm/i);
  assert.equal(calls.length,0);
  await runtime.install({backend:'native',device:'cuda',planId:plan.planId,confirm:true,licenseAcknowledged:true});
  for(let i=0;i<200&&runtime.status().job?.state==='running';i++)await new Promise(r=>setTimeout(r,10));
  assert.equal(runtime.status().job.state,'completed',runtime.status().job.detail);
  assert.equal(runtime.nativeRuntime().device,'cuda');assert.equal(runtime.wslRuntime(),null);
  assert.ok(runtime.python().endsWith(join('Scripts','python.exe')));
  assert.ok(calls.some(x=>x.args.includes('torch==2.5.1+cu121')));
  assert.ok(calls.at(-1).args.some(x=>x.includes('torch.cuda.is_available()')));
  assert.equal(calls[0].options.env.SAM2_BUILD_CUDA,'0');
  await runtime.close();
});
test('CUDA setup refuses missing NVIDIA driver before installing',async t=>{
  const dir=await realpath(await mkdtemp(join(tmpdir(),'sam2-cuda-'))),store=createStore(':memory:');
  t.after(async()=>{store.close();await rm(dir,{recursive:true,force:true});});
  const runtime=createSam2RuntimeInstaller({store,dir,platform:'win32',arch:'x64',
    inspectWindows:async()=>({ready:true,gpu:null}),run:async()=>{throw Error('unexpected install');}});
  const plan=runtime.plan({backend:'native',device:'cuda'});
  await runtime.install({backend:'native',device:'cuda',planId:plan.planId,confirm:true,licenseAcknowledged:true});
  for(let i=0;i<200&&runtime.status().job?.state==='running';i++)await new Promise(r=>setTimeout(r,10));
  assert.equal(runtime.status().job.state,'failed');assert.match(runtime.status().job.detail,/NVIDIA/);
  assert.equal(runtime.python(),null);await runtime.close();
});

import { createHash, randomUUID } from 'node:crypto';
import { spawn } from 'node:child_process';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { accessSync, constants, lstatSync, readFileSync, realpathSync } from 'node:fs';
import { mkdir, lstat, realpath, statfs, writeFile, rename, rm } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { cleanEnvironment } from '../platform.mjs';
import { createGlobalJobs } from '../audio-production/jobs.mjs';
import { SAM2_UPSTREAM } from './sam2-catalog.mjs';

const exec=promisify(execFile);
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const fail=(message,status=409)=>Object.assign(new Error(message),{status});
const supported=(platform,arch)=>(platform==='darwin'&&arch==='arm64')||(platform==='linux'&&arch==='x64');

function runStep(command,args,{env,signal}){
  return new Promise((resolve,reject)=>{
    const child=spawn(command,args,{env,stdio:['ignore','ignore','pipe'],windowsHide:true});
    let tail='',timer;
    const stop=()=>{child.kill();timer=setTimeout(()=>child.kill('SIGKILL'),5000);timer.unref?.();};
    if(signal.aborted)stop();else signal.addEventListener('abort',stop,{once:true});
    child.stderr.on('data',chunk=>{tail=(tail+chunk).slice(-1500);});
    child.once('error',reject);
    child.once('close',code=>{clearTimeout(timer);signal.removeEventListener('abort',stop);
      if(signal.aborted)reject(new Error('Runtime installation cancelled.'));
      else if(code===0)resolve();else reject(new Error('A runtime installation command failed. '+tail.slice(-400)));});
  });
}

/** Installs an isolated, explicitly confirmed Python environment. Never changes system Python. */
export function createSam2RuntimeInstaller({store,dir,publish=()=>{},resourceManager,platform=process.platform,arch=process.arch,
  env=process.env,run=runStep,checkGit=async()=>exec('git',['--version'],{env:cleanEnvironment(env,platform),timeout:10000}),probe=async command=>(await exec(command,['-c','import sys; print(".".join(map(str,sys.version_info[:3])))'],{env:cleanEnvironment(env,platform),timeout:10000})).stdout.trim(),
  freeBytes=async root=>{const s=await statfs(root);return Number(s.bavail)*Number(s.bsize);}}){
  const root=resolve(dir,'runtimes','sam2'), pointer=join(root,'current.json');
  const jobs=createGlobalJobs({store,publish});let active=null;
  store.run("UPDATE jobs SET state='interrupted',stage='Interrupted',detail='SAM 2 runtime installation stopped when WanderHub closed.' WHERE name='Install SAM 2 runtime' AND state='running'");
  function python(){
    try{
      if(realpathSync(root)!==root||!lstatSync(pointer).isFile()||lstatSync(pointer).isSymbolicLink())return null;
      const id=JSON.parse(readFileSync(pointer,'utf8')).id;
      if(!uuid.test(id))return null;
      const folder=join(root,id);
      if(realpathSync(folder)!==folder||!lstatSync(join(folder,'installed.json')).isFile())return null;
      const receipt=JSON.parse(readFileSync(join(folder,'installed.json'),'utf8'));
      if(receipt.revision!==SAM2_UPSTREAM.revision)return null;
      const command=join(folder,'venv','bin','python');accessSync(command,constants.X_OK);return command;
    }catch{return null;}
  }
  function plan(){
    const available=supported(platform,arch);
    const details={platform,arch,revision:SAM2_UPSTREAM.revision,available,root,
      python:'Python 3.10–3.12 and git must already be available on PATH.',
      packages:platform==='linux'?'PyTorch 2.5.1 CPU, TorchVision 0.20.1 CPU, SAM 2 pinned source':'PyTorch 2.5.1, TorchVision 0.20.1, SAM 2 pinned source',
      sources:['https://pypi.org','https://github.com/facebookresearch/sam2',...(platform==='linux'?['https://download.pytorch.org/whl/cpu']:[])],
      requiredFreeBytes:8_000_000_000,
      consequence:available?'Creates a private Python environment and downloads packages and pinned SAM 2 code. Model checkpoints are installed separately.':'Runtime installation supports Apple Silicon macOS or Linux x64. On Windows run WanderHub and SAM 2 inside WSL.'};
    return {...details,planId:createHash('sha256').update(JSON.stringify(details)).digest('hex')};
  }
  async function install({confirm,planId,licenseAcknowledged}={}){
    const p=plan();
    if(!p.available)throw fail(p.consequence);
    if(confirm!==true||licenseAcknowledged!==true||planId!==p.planId)throw fail('Review and confirm the SAM 2 runtime installation first.',400);
    if(active)throw fail('A SAM 2 runtime installation is already running.');
    const owner=randomUUID(),lease=resourceManager?.acquire('model-installation',owner)??{acquired:true};
    if(!lease.acquired)throw fail('Wait for the active production job to finish.');
    const controller=new AbortController(),jobId=jobs.startJob('Install SAM 2 runtime','Checking prerequisites',5);
    active={controller,jobId};
    active.promise=(async()=>{
      let folder=null;
      const beat=setInterval(()=>resourceManager?.heartbeat(owner),10000);
      try{
        const version=await probe('python3');
        if(!/^3\.(10|11|12)\./.test(version))throw new Error('Install Python 3.10–3.12 and make python3 available on PATH.');
        await checkGit();
        await mkdir(root,{recursive:true,mode:0o700});
        if(await realpath(root)!==root)throw new Error('The managed runtime folder cannot be a symbolic link.');
        if(await freeBytes(root)<p.requiredFreeBytes)throw new Error('At least 8 GB of free space is required.');
        const candidate=join(root,randomUUID());await mkdir(candidate,{mode:0o700});folder=candidate;
        const venv=join(folder,'venv'),py=join(venv,'bin','python');
        const childEnv={...cleanEnvironment(env,platform),PYTHONNOUSERSITE:'1',PIP_NO_INPUT:'1',PIP_CONFIG_FILE:'/dev/null',PIP_DISABLE_PIP_VERSION_CHECK:'1',SAM2_BUILD_CUDA:'0'};
        const step=async(command,args,stage,n)=>{controller.signal.throwIfAborted();jobs.stageJob(jobId,stage,n,5);await run(command,args,{env:childEnv,signal:controller.signal});};
        await step('python3',['-m','venv',venv],'Creating private Python environment',1);
        await step(py,['-m','pip','install','--index-url','https://pypi.org/simple','setuptools==75.8.0','wheel==0.45.1'],'Installing build tools',2);
        const torch=platform==='linux'?['torch==2.5.1+cpu','torchvision==0.20.1+cpu','--extra-index-url','https://download.pytorch.org/whl/cpu']:['torch==2.5.1','torchvision==0.20.1'];
        await step(py,['-m','pip','install','--index-url','https://pypi.org/simple',...torch],'Installing PyTorch and TorchVision',3);
        const constraints=join(folder,'constraints.txt');
        await writeFile(constraints,torch.slice(0,2).join('\n')+'\n',{mode:0o600});
        await step(py,['-m','pip','install','--index-url','https://pypi.org/simple','--no-build-isolation','-c',constraints,
          'git+https://github.com/facebookresearch/sam2.git@'+SAM2_UPSTREAM.revision],'Installing pinned SAM 2 runtime',4);
        await step(py,['-c','import torch, torchvision, sam2; from sam2.build_sam import build_sam2'],'Checking runtime imports',5);
        await writeFile(join(folder,'installed.json'),JSON.stringify({revision:SAM2_UPSTREAM.revision}),{mode:0o600});
        const temp=join(root,'current-'+randomUUID()+'.json');
        await writeFile(temp,JSON.stringify({id:folder.slice(root.length+1)}),{mode:0o600,flag:'wx'});await rename(temp,pointer);
        jobs.endJob(jobId,'completed','Runtime installed — inference unvalidated',null,5);
      }catch(error){
        if(folder)await rm(folder,{recursive:true,force:true}).catch(()=>{});
        jobs.endJob(jobId,controller.signal.aborted?'cancelled':'failed','Runtime installation stopped',String(error.message).slice(0,500));
      }finally{clearInterval(beat);resourceManager?.release(owner);active=null;publish();}
    })();
    return {jobId,state:'running'};
  }
  function cancel(){if(!active)return {cancelled:false};active.controller.abort();return {cancelled:true,jobId:active.jobId};}
  function status(){
    const job=store.get("SELECT id,state,stage,done,total,detail FROM jobs WHERE name='Install SAM 2 runtime' ORDER BY created DESC LIMIT 1");
    return {available:supported(platform,arch),installed:!!python(),job:job??null};
  }
  async function close(){const current=active;if(current){current.controller.abort();await current.promise;}}
  return {plan,install,cancel,python,status,close};
}

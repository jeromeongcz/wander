import { createHash } from 'node:crypto';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { createVerifiedInstaller } from '../engine-management/installer.mjs';
import { assessCompatibility } from '../engine-management/compatibility.mjs';
import { uninstallManaged } from '../engine-management/uninstaller.mjs';
import { SAM2_CATALOG, SAM2_UPSTREAM } from './sam2-catalog.mjs';
import { WSL_PYTHON, wslArgs } from './sam2-wsl.mjs';

/** Optional SAM2 checkpoint lifecycle, sharing WanderHub's verified installer and installation registry. */
export function createSam2Manager({store,dir,installations,resourceManager,publish=()=>{},hostReader,fetchFn,freeBytes,catalog=SAM2_CATALOG,activeJobs=()=>[],runtimeInstaller=null}={}){
  const root=`${dir}/managed-models`;
  const installer=createVerifiedInstaller({store,root,catalog,registry:installations,resourceManager,publish,fetchFn,freeBytes});
  let runtime={state:'manual-install-required',validated:false,detail:process.platform==='win32'?'Set up the Ubuntu WSL runtime, then check it locally.':'Install the private SAM 2 runtime, then check it locally.'};
  const getEntry=id=>catalog.find(item=>item.id===id)??null;
  function plan(catalogId,action='install'){
    const entry=getEntry(catalogId);
    if(!entry)throw Object.assign(new Error('Choose a SAM 2.1 catalog model.'),{status:404});
    if(action==='install'){
      if(process.platform==='win32'&&!runtimeInstaller?.wslRuntime()&&!runtimeInstaller?.nativeRuntime())throw Object.assign(new Error('Set up a SAM 2 Windows runtime before installing a checkpoint.'),{status:409});
      if(!entry.operatingSystems.includes(process.platform))throw Object.assign(new Error('SAM 2 is not supported by this native operating system. On Windows, upstream recommends running WanderHub and SAM 2 inside WSL; this native Windows integration will not install it.'),{status:409});
      return {...installer.plan(catalogId,entry.supportedVersions[0]),action,
      requirements:{python:SAM2_UPSTREAM.python,torch:SAM2_UPSTREAM.torch,torchvision:SAM2_UPSTREAM.torchvision,
        runtime:'Install the private runtime separately using Install SAM 2 runtime in Production settings.',
        windows:SAM2_UPSTREAM.windows,acceleration:'Unknown until the local runtime is validated.'},
      consequence:'Downloads only this pinned model checkpoint. It does not install Python, PyTorch or SAM 2 code. Runtime installation is a separate confirmed action. This does not activate inference.'};
    }
    if(action!=='remove')throw Object.assign(new Error('Choose install or remove.'),{status:400});
    const installation=installations.list(catalogId).find(row=>row.installed_version===entry.supportedVersions[0]&&row.actual_path&&['installed-unvalidated','ready','running','stopped','update-available'].includes(row.state));
    if(!installation)throw Object.assign(new Error('This SAM 2.1 checkpoint is not installed.'),{status:409});
    const active=activeJobs().filter(job=>job.catalogId===catalogId);
    if(active.length)throw Object.assign(new Error('Wait for the active model operation to finish before removal.'),{status:409});
    const material={catalogId,action,installationId:installation.id,path:installation.actual_path,bytes:installation.installed_bytes};
    const planId=createHash('sha256').update(JSON.stringify(material)).digest('hex');
    return {planId,catalogId,name:entry.name,version:entry.supportedVersions[0],action,installationId:installation.id,
      recoverableBytes:installation.installed_bytes??null,remove:[installation.actual_path].filter(Boolean),
      preserve:['permanent catalog entry','SAM masks and tracking results','motion/effect configurations','projects and approvals'],
      consequence:'Removes only this verified WanderHub-managed checkpoint file. Previously reviewed masks and project effects remain available.'};
  }
  async function list(){
    const host=await hostReader?.({storagePath:root})??null;
    return {upstream:SAM2_UPSTREAM,runtimeInstall:runtimeInstaller?.status()??null,host:host?{platform:host.platform,osVersion:host.osVersion,architecture:host.architecture,
      totalMemoryBytes:host.totalMemoryBytes,availableMemoryBytes:host.availableMemoryBytes,availableDiskBytes:host.availableDiskBytes,
      fingerprint:host.fingerprint}:null,
      runtime,
      entries:catalog.map(entry=>({id:entry.id,name:entry.name,description:entry.description,
        version:entry.supportedVersions[0],source:entry.artifact.url,downloadBytes:entry.artifact.bytes,
        installedBytes:entry.installedBytes,sha256:entry.artifact.sha256,license:entry.license,
        compatibility:host?.platform==='win32'&&(host.architecture!=='x64'||(!runtimeInstaller?.wslRuntime()&&!runtimeInstaller?.nativeRuntime()))
          ?{label:'Incompatible',explanation:'Windows x64 requires a configured native or Ubuntu WSL runtime.'}
          :host?assessCompatibility(entry,host):{label:'Unknown',explanation:'Host requirements are unavailable.'},
        installation:(()=>{const saved=installations.list(entry.id).find(row=>row.installed_version===entry.supportedVersions[0]);return saved?{
          id:saved.id,version:saved.installed_version,state:saved.state,integrityStatus:saved.integrity_status,
          installedBytes:saved.installed_bytes,runtimeStatus:saved.runtime_status,lastError:saved.last_error,
        }:null;})()})),
      operations:store.all("SELECT id,catalog_id,version,kind,state,stage,done,total,detail,created_at,updated_at FROM engine_operations WHERE catalog_id LIKE 'sam2.1-hiera-%' ORDER BY created_at DESC LIMIT 50")};
  }
  async function checkRuntime({platform=process.platform,run=async(command,args)=>{
    const exec=promisify(execFile);const result=await exec(command,args,{timeout:15_000,maxBuffer:32_000,windowsHide:true});return result.stdout;
  }}={}){
    const wsl=platform==='win32'?runtimeInstaller?.wslRuntime():null;
    if(!['darwin','linux'].includes(platform)&&!wsl&&!(platform==='win32'&&runtimeInstaller?.nativeRuntime())){runtime={state:'manual-install-required',validated:false,detail:'Set up a native or Ubuntu WSL runtime to use SAM 2 on Windows.'};return runtime;}
    const command=runtimeInstaller?.python()??(platform==='win32'?'python':'python3');
    const source="import json,sys; d={'python':'.'.join(map(str,sys.version_info[:3]))}; import torch,torchvision,sam2; d.update(torch=torch.__version__,torchvision=torchvision.__version__,sam2=True,cuda=bool(torch.cuda.is_available()),mps=bool(getattr(torch.backends,'mps',None) and torch.backends.mps.is_available())); print(json.dumps(d))";
    try{
      const output=wsl?(await runtimeInstaller.runWsl(wslArgs(wsl.distro,['python3','-c',WSL_PYTHON,wsl.id,SAM2_UPSTREAM.revision,'-c',source]),{timeout:120000})).stdout:await run(command,['-c',source]);
      const result=JSON.parse(output);
      const version=(value)=>String(value??'').split('+')[0].split('.').slice(0,3).map(x=>Number.parseInt(x)||0);
      const atLeast=(value,minimum)=>{const a=version(value),b=version(minimum);for(let i=0;i<3;i++){if(a[i]!==b[i])return a[i]>b[i];}return true;};
      const ready=atLeast(result.python,'3.10')&&atLeast(result.torch,'2.5.1')&&atLeast(result.torchvision,'0.20.1')&&result.sam2===true;
      runtime={state:ready?'installed-unvalidated':'requirements-missing',validated:false,detail:ready?'Python, PyTorch, TorchVision and SAM 2 imports succeeded. Inference has not been validated.':'The installed Python, PyTorch, TorchVision or SAM 2 version does not meet the pinned upstream requirements.',python:result.python,torch:result.torch,torchvision:result.torchvision,acceleration:{cuda:!!result.cuda,mps:!!result.mps}};
    }catch(error){runtime={state:'manual-install-required',validated:false,detail:String(error?.message??'SAM 2 runtime check failed.').slice(0,240)};}
    return runtime;
  }
  async function install({catalogId,planId,confirm,licenseAcknowledged}={}){
    if(confirm!==true)throw Object.assign(new Error('Confirm this SAM 2.1 model download first.'),{status:400});
    if(licenseAcknowledged!==true)throw Object.assign(new Error('Review and acknowledge the Apache-2.0 model license before downloading.'),{status:400});
    const current=plan(catalogId,'install');
    if(planId!==current.planId)throw Object.assign(new Error('The model source or requirements changed. Review the current plan again.'),{status:409,plan:current});
    return installer.install({catalogId,version:current.version,confirmedPlanId:current.planId});
  }
  async function startInstall(body={}){
    if(body.confirm!==true)throw Object.assign(new Error('Confirm this SAM 2.1 model download first.'),{status:400});
    if(body.licenseAcknowledged!==true)throw Object.assign(new Error('Review and acknowledge the Apache-2.0 model license before downloading.'),{status:400});
    const current=plan(body.catalogId,'install');
    if(body.planId!==current.planId)throw Object.assign(new Error('The model source or requirements changed. Review the current plan again.'),{status:409,plan:current});
    let settled=false,result,error;
    const task=installer.install({catalogId:body.catalogId,version:current.version,confirmedPlanId:current.planId})
      .then(value=>{result=value;settled=true;},reason=>{error=reason;settled=true;});
    while(!settled){
      const active=installer.active().find(row=>row.catalogId===body.catalogId);
      if(active?.jobId)return {jobId:active.jobId,operationId:active.operationId,state:'running'};
      await new Promise(resolve=>setTimeout(resolve,10));
    }
    await task;if(error)throw error;return result;
  }
  async function remove({catalogId,planId,confirm}={}){
    if(confirm!==true)throw Object.assign(new Error('Confirm this SAM 2.1 model removal first.'),{status:400});
    const current=plan(catalogId,'remove');
    if(planId!==current.planId)throw Object.assign(new Error('The installed file changed. Review the removal plan again.'),{status:409,plan:current});
    const owner=`sam2-remove-${createHash('sha256').update(current.planId).digest('hex').slice(0,24)}`,lease=resourceManager.acquire('sam2-checkpoint-removal',owner);
    if(!lease.acquired)throw Object.assign(new Error('Wait for active SAM 2 inference, another installation, or heavy media work before removing this checkpoint.'),{status:409});
    try{
      const installation=installations.get(current.installationId);
      const result=await uninstallManaged({installation,root,registry:installations,activeJobs:activeJobs().filter(job=>job.catalogId===catalogId)});
      publish();return result;
    }finally{resourceManager.release(owner);}
  }
  return {list,plan,install,startInstall,remove,checkRuntime,cancel:catalogId=>installer.cancel(catalogId),recover:()=>installer.recover(),active:installer.active};
}

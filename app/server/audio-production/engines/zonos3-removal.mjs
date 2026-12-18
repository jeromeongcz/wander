import {createHash, randomUUID} from 'node:crypto';
import {createReadStream} from 'node:fs';
import {readFile,lstat,realpath,rename,rm} from 'node:fs/promises';
import {resolve,join} from 'node:path';
const fail=message=>{throw Object.assign(new Error(message),{status:409});};
export const RECEIPT='.wanderhub-zonos3-models.json';
const hash=bytes=>createHash('sha256').update(bytes).digest('hex');
async function fileHash(path){const digest=createHash('sha256');for await(const chunk of createReadStream(path))digest.update(chunk);return digest.digest('hex');}
async function regular(path){const info=await lstat(path);if(!info.isFile()||info.isSymbolicLink()||info.nlink!==1)fail('Model files must be regular, unshared files.');return info;}
/** Fixed managed location only. No client paths, directory deletion or runtime removal. */
export async function modelRemovalPlan(root,expected,{verify=true}={}){
  if(await realpath(root)!==resolve(root)||await realpath(join(root,'gguf'))!==resolve(root,'gguf'))fail('The managed engine folder cannot be a symbolic link.');
  await regular(join(root,RECEIPT));
  const receipt=JSON.parse(await readFile(join(root,RECEIPT),'utf8'));
  if(receipt.owner!=='wanderhub-zonos3'||JSON.stringify(receipt.files)!==JSON.stringify(expected))fail('No matching WanderHub installation receipt. External or older installations cannot be deleted here.');
  const files=[];
  for(const [name,spec] of Object.entries(expected)){
    if(!/^[a-zA-Z0-9_-]+\.gguf$/.test(name))fail('Invalid managed model name.');
    const path=join(root,'gguf',name);const info=await regular(path);
    if(info.size!==spec.size||verify&&await fileHash(path)!==spec.sha256)fail('The installed model files changed. Review or repair this installation before deletion.');
    files.push({name,bytes:info.size,sha256:spec.sha256});
  }
  const planId=hash(JSON.stringify({root:resolve(root),files}));
  return {planId,files,bytes:files.reduce((n,f)=>n+f.bytes,0),preserve:['Zonos catalog entry','engine runtime and dependencies','voice profiles and versions','reference recordings','generated and approved audio','project assignments and approvals']};
}
export async function removeManagedModels(root,expected,planId){
  const plan=await modelRemovalPlan(root,expected);
  if(plan.planId!==planId)fail('The deletion plan changed. Review it again.');
  const staged=[];
  try{
    for(const file of plan.files){const source=join(root,'gguf',file.name),temp=source+'.remove-'+randomUUID();await rename(source,temp);staged.push({source,temp,file});}
    for(const {temp,file} of staged){await regular(temp);if(await fileHash(temp)!==file.sha256)fail('A model changed during deletion. Files will be restored.');}
  }catch(error){for(const {source,temp} of staged.reverse())await rename(temp,source);throw error;}
  for(const {temp} of staged)await rm(temp);
  await rm(join(root,RECEIPT));
  return {removed:true,preserved:plan.preserve};
}

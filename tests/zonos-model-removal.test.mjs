import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,mkdir,writeFile,readFile,rm,symlink} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {modelRemovalPlan,removeManagedModels,RECEIPT} from '../app/server/audio-production/engines/zonos3-removal.mjs';
const bytes=Buffer.from('synthetic checkpoint, not an AI model');
const files={'model.gguf':{size:bytes.length,sha256:createHash('sha256').update(bytes).digest('hex')}};
async function fixture(t){const root=await mkdtemp(join(tmpdir(),'zonos-removal-'));t.after(()=>rm(root,{recursive:true,force:true}));await mkdir(join(root,'gguf'));await writeFile(join(root,'gguf','model.gguf'),bytes);return root;}
const receipt=root=>writeFile(join(root,RECEIPT),JSON.stringify({owner:'wanderhub-zonos3',files}));
test('only receipted model files are removed; runtime and production assets remain',async t=>{
 const root=await fixture(t);await assert.rejects(modelRemovalPlan(root,files));await receipt(root);
 await writeFile(join(root,'runtime'),'preserved');await writeFile(join(root,'recording.wav'),'preserved');
 const p=await modelRemovalPlan(root,files);await assert.rejects(removeManagedModels(root,files,'stale'),/plan changed/);
 await removeManagedModels(root,files,p.planId);await assert.rejects(readFile(join(root,'gguf','model.gguf')),{code:'ENOENT'});
 assert.equal(await readFile(join(root,'runtime'),'utf8'),'preserved');assert.equal(await readFile(join(root,'recording.wav'),'utf8'),'preserved');
 await writeFile(join(root,'gguf','model.gguf'),bytes);await receipt(root);assert.equal((await modelRemovalPlan(root,files)).files.length,1);
});
test('changed and symlinked models cannot be deleted',async t=>{
 const root=await fixture(t);await receipt(root);const p=await modelRemovalPlan(root,files);
 await writeFile(join(root,'gguf','model.gguf'),Buffer.alloc(bytes.length,1));await assert.rejects(removeManagedModels(root,files,p.planId),/files changed/);
 await rm(join(root,'gguf','model.gguf'));await writeFile(join(root,'external.gguf'),bytes);
 await symlink(join(root,'external.gguf'),join(root,'gguf','model.gguf'));await assert.rejects(modelRemovalPlan(root,files),/regular/);assert.deepEqual(await readFile(join(root,'external.gguf')),bytes);
});

test('interrupted deletion restores remaining staged files without touching production data',async t=>{
 const root=await fixture(t);
 const two={...files,'second.gguf':files['model.gguf']};
 await writeFile(join(root,'gguf','second.gguf'),bytes);
 await writeFile(join(root,RECEIPT),JSON.stringify({owner:'wanderhub-zonos3',files:two}));
 await writeFile(join(root,'recording.wav'),'approved');
 const plan=await modelRemovalPlan(root,two);let calls=0;
 await assert.rejects(removeManagedModels(root,two,plan.planId,{removeFile:async path=>{
   if(++calls===2)throw new Error('disk failure');
   await rm(path);
 }}),/already deleted.*Reinstall/);
 assert.deepEqual(await readFile(join(root,'gguf','second.gguf')),bytes);
 assert.equal(await readFile(join(root,'recording.wav'),'utf8'),'approved');
});

import test from 'node:test';
import assert from 'node:assert/strict';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {mkdtemp,mkdir,copyFile,writeFile,symlink,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
const exec=promisify(execFile),root=fileURLToPath(new URL('../',import.meta.url));
async function resolve(t,dotenv,exported){
  const dir=await mkdtemp(join(tmpdir(),'dev-proxy-contract-'));t.after(()=>rm(dir,{recursive:true,force:true,maxRetries:5,retryDelay:100}));
  await mkdir(join(dir,'app','server'),{recursive:true});
  await copyFile(join(root,'vite.config.ts'),join(dir,'vite.config.ts'));
  await copyFile(join(root,'app','server','remote-access.mjs'),join(dir,'app','server','remote-access.mjs'));
  await writeFile(join(dir,'package.json'),'{"type":"module"}');
  if(dotenv!==undefined)await writeFile(join(dir,'.env'),'WANDERER_PORT='+dotenv+'\n');
  await symlink(join(root,'node_modules'),join(dir,'node_modules'),process.platform==='win32'?'junction':'dir');
  const env={...process.env};delete env.WANDERER_PORT;if(exported!==undefined)env.WANDERER_PORT=exported;
  const script=`import {resolveConfig} from 'vite';import {loadLocalEnvironment,readPort} from './app/server/remote-access.mjs';
    const config=await resolveConfig({root:process.cwd(),configFile:'vite.config.ts'},'serve','development');
    loadLocalEnvironment('.env');console.log(JSON.stringify({proxy:config.server.proxy['/api'].target,port:readPort(process.env.WANDERER_PORT)}));`;
  const result=await exec(process.execPath,['--input-type=module','-e',script],{cwd:dir,env,timeout:30000});
  return JSON.parse(result.stdout.trim().split('\n').at(-1));
}
test('development proxy and backend both use the root dotenv port',async t=>{
  assert.deepEqual(await resolve(t,'5123'),{proxy:'http://127.0.0.1:5123',port:5123});
});
test('an exported port overrides dotenv for both development proxy and backend',async t=>{
  assert.deepEqual(await resolve(t,'5123','6100'),{proxy:'http://127.0.0.1:6100',port:6100});
});
test('both services default to port 4318 without a configured port',async t=>{
  assert.deepEqual(await resolve(t),{proxy:'http://127.0.0.1:4318',port:4318});
});
test('development proxy rejects invalid dotenv ports using backend validation',async t=>{
  await assert.rejects(resolve(t,'invalid'),error=>error.stderr.includes('WANDERER_PORT must be an integer'));
});

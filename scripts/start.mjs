import {execFile} from 'node:child_process';
import {readFile} from 'node:fs/promises';
import {resolve,join} from 'node:path';
import {listenerPids,openCommand,stopCommand} from '../app/server/platform.mjs';
import {fileURLToPath} from 'node:url';
import {promisify} from 'node:util';
import {setTimeout as delay} from 'node:timers/promises';
import {start} from '../app/server/index.mjs';
import {loadLocalEnvironment,readPort} from '../app/server/remote-access.mjs';
import {resolveWorkspace} from '../app/server/workspace.mjs';

const exec=promisify(execFile);
const root=fileURLToPath(new URL('../',import.meta.url));
loadLocalEnvironment(join(root,'.env'));
const port=readPort(process.env.WANDERER_PORT);
// Explicit WANDERER_DATA_DIR only; never another app's workspace.
const dir=resolveWorkspace(root,process.env.WANDERER_DATA_DIR);
const database=join(dir,'wanderer.sqlite');

async function lsof(args){
  try{return (await exec('lsof',args)).stdout.trim();}
  catch(error){if(error.code===1)return '';throw error;}
}
const windows=process.platform==='win32';
async function listener(){
  const output=windows?(await exec('netstat',['-ano','-p','tcp'])).stdout:await lsof(['-nP',`-tiTCP:${port}`,'-sTCP:LISTEN']);
  const pids=windows?listenerPids(output,port):[...new Set(output.split(/\s+/).filter(Boolean).map(Number))];
  if(pids.length>1)throw new Error(`Several processes use port ${port}; stop them manually.`);
  return pids[0]??null;
}
async function stopOwnedServer(){
  const pid=await listener();
  if(!pid)return;
  // Windows has no lsof or ps: the page the port serves must match this checkout's build before anything is stopped.
  if(!windows){
    const command=(await exec('ps',['-p',String(pid),'-o','command='])).stdout.trim();
    const files=(await lsof(['-nP','-Fn','-p',String(pid)])).split('\n');
    if(!files.includes('n'+database)&&!files.includes('n'+database+'-wal')&&!files.includes('n'+database+'-shm'))
      throw new Error(`Port ${port} belongs to another app or WanderHub workspace. Stop it manually before starting this one.`);
    const expected=resolve(root,'app/server/index.mjs');
    if(command.includes('/app/server/index.mjs')&&!command.includes(expected))
      throw new Error(`Port ${port} is running a different WanderHub checkout. Start that checkout instead; this one will not stop it.`);
  }
  const livePage=await fetch(`http://127.0.0.1:${port}`,{signal:AbortSignal.timeout(3000)});
  const localPage=await readFile(join(root,'dist','index.html'),'utf8');
  if(!livePage.ok||(await livePage.text()).trim()!==localPage.trim())
    throw new Error(`Port ${port} is serving a different WanderHub checkout. Start that checkout instead; this one will not stop it.`);
  console.log(`Stopping this WanderHub server (${pid})…`);
  // taskkill fails when one of the old server's helpers is already on its way out, though the server is stopped. What counts is the port, checked below.
  if(windows){const [cmd,args]=stopCommand(pid,'win32');await exec(cmd,args).catch(error=>console.warn(error.stderr?.trim()||error.message));}else process.kill(pid,'SIGTERM');
  for(let attempt=0;attempt<60;attempt++){
    if(!await listener())return;
    await delay(250);
  }
  throw new Error(`WanderHub did not release port ${port}. Stop process ${pid} manually and try again.`);
}

await stopOwnedServer();
const server=await start({port,dir,machineLock:true});
const url=`http://127.0.0.1:${server.port}`;
console.log(`WanderHub is ready at ${url}`);
if(process.env.WANDERER_NO_BROWSER!=='1'){
  try{const [cmd,args]=openCommand(url);await exec(cmd,args);}
  catch(error){console.warn(`Could not open the browser automatically: ${error.message}`);}
}
let closing=false;
function close(){
  if(closing)return;
  closing=true;
  void server.close().catch(error=>{console.error(error);process.exitCode=1;});
}
process.once('SIGINT',close);
process.once('SIGTERM',close);

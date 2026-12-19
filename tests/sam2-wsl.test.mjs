import test from 'node:test';
import assert from 'node:assert/strict';
import { parseUbuntuDistros,validSam2Distro,wslArgs,inspectSam2Wsl,mapSam2WslInput,WSL_INSTALL,WSL_CANCEL,WSL_PYTHON } from '../app/server/sequence/sam2-wsl.mjs';
import { spawnSync } from 'node:child_process';

test('WSL discovery only permits Ubuntu names and detects missing prerequisites',async()=>{
  assert.deepEqual(parseUbuntuDistros(Buffer.from('Ubuntu-24.04\r\nDebian\r\nUbuntu\r\n','utf16le')),['Ubuntu-24.04','Ubuntu']);
  assert.equal(validSam2Distro('Ubuntu;whoami'),false);
  assert.throws(()=>wslArgs('../other',['python3']));
  const result=await inspectSam2Wsl(async args=>args[0]==='--list'?{stdout:Buffer.from('Ubuntu\n')}:
    {stdout:JSON.stringify(['aarch64',[3,12,0],true])});
  assert.equal(result.distros[0].ready,false);
});
test('WSL translates only drive paths and reuses frame directory translations',async()=>{
  const calls=[],run=async args=>{calls.push(args);return {stdout:'/mnt/c/'+args.at(-1).slice(3).replaceAll('\\','/')};};
  const result=await mapSam2WslInput({device:'cpu',checkpoint:'C:\\models\\a.pt',sourceFrames:['C:\\frames\\00000.jpg','C:\\frames\\00001.jpg']},'Ubuntu','C:\\app\\worker.py',run);
  assert.deepEqual(result.input.sourceFrames,['/mnt/c/frames/00000.jpg','/mnt/c/frames/00001.jpg']);
  assert.equal(calls.filter(c=>c.at(-1)==='C:\\frames').length,1);
  await assert.rejects(mapSam2WslInput({image:'\\\\server\\share'},'Ubuntu','C:\\worker.py',run),/Windows drive/);
});
test('WSL Python supervisors compile when Python is available',t=>{
  for(const source of [WSL_INSTALL,WSL_CANCEL,WSL_PYTHON]){
    const result=spawnSync('python3',['-c','import sys; compile(sys.stdin.read(), "<test>", "exec")'],{input:source,encoding:'utf8'});
    if(result.error?.code==='ENOENT'){t.skip('Python unavailable');return;}
    assert.equal(result.status,0,result.stderr);
  }
});

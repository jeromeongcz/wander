import assert from 'node:assert/strict';
import test from 'node:test';
import {spawnSync} from 'node:child_process';
import {mkdtemp,readFile,rm,writeFile} from 'node:fs/promises';
import {hostname,tmpdir} from 'node:os';
import {join} from 'node:path';
import {createStore} from '../app/server/store.mjs';
import {createHeavyLock} from '../app/server/heavy-lock.mjs';

// CR-002: two WanderHub workspaces (two project databases) share one machine-wide lock folder.
// Each workspace keeps its own database; only the lock file is shared.
async function setup(clock){
  const dir=await mkdtemp(join(tmpdir(),'wanderer-machine-lock-'));
  const lockDir=join(dir,'locks');
  const a=createStore(join(dir,'a.sqlite')), b=createStore(join(dir,'b.sqlite'));
  const options={staleMs:60_000,now:()=>clock.t,lockDir};
  return {dir,lockDir,A:createHeavyLock({store:a,...options}),B:createHeavyLock({store:b,...options}),
    cleanup:async()=>{a.close();b.close();await rm(dir,{recursive:true,force:true});}};
}

test('a job in one workspace blocks a heavy job from another workspace on the same Mac',async t=>{
  const clock={t:1_000_000};
  const s=await setup(clock);t.after(s.cleanup);
  assert.equal(s.A.acquire('render','render-job'),true);
  assert.equal(s.B.acquire('image','image-job'),false,'the second workspace is refused while the first holds the lock');
  assert.deepEqual(s.B.holder(),{kind:'render',owner:'render-job'});
});

test('release lets the other workspace start, and the first cannot take it back',async t=>{
  const clock={t:1_000_000};
  const s=await setup(clock);t.after(s.cleanup);
  s.A.acquire('render','render-job');
  s.A.release('render-job');
  assert.equal(s.B.acquire('image','image-job'),true);
  assert.equal(s.A.acquire('render','render-2'),false);
});

test('a holder that stops sending heartbeats is replaced after the stale interval',async t=>{
  const clock={t:1_000_000};
  const s=await setup(clock);t.after(s.cleanup);
  s.A.acquire('render','render-job');
  clock.t+=30_000;
  assert.equal(s.B.acquire('image','image-job'),false,'still fresh at 30 s');
  clock.t+=40_000;
  assert.equal(s.B.acquire('image','image-job'),true,'stale after 70 s without a heartbeat');
});

test('regular heartbeats keep the lock with its owner',async t=>{
  const clock={t:1_000_000};
  const s=await setup(clock);t.after(s.cleanup);
  s.A.acquire('render','render-job');
  for(let i=0;i<5;i++){clock.t+=30_000;s.A.beat('render-job');}
  assert.equal(s.B.acquire('image','image-job'),false,'a live job is never taken over');
});

test('a holder whose process has exited is replaced at once, even with a fresh heartbeat',async t=>{
  const clock={t:1_000_000};
  const s=await setup(clock);t.after(s.cleanup);
  const gone=spawnSync(process.execPath,['-e','0']);
  assert.ok(gone.pid>0);
  await writeFile(join(s.lockDir,'heavy-job.lock'),JSON.stringify({kind:'render',owner:'crashed',pid:gone.pid,host:hostname(),heartbeat:clock.t}));
  assert.equal(s.B.acquire('image','image-job'),true,'a dead process does not keep the Mac locked');
  const recorded=JSON.parse(await readFile(join(s.lockDir,'heavy-job.lock'),'utf8'));
  assert.equal(recorded.owner,'image-job');
});

test('a damaged lock file is replaced rather than blocking the Mac',async t=>{
  const clock={t:1_000_000};
  const s=await setup(clock);t.after(s.cleanup);
  await writeFile(join(s.lockDir,'heavy-job.lock'),'{not json');
  assert.equal(s.B.acquire('image','image-job'),true);
});

// A real second process exercises SQLite's OS-released guard, not just mocked fs interleavings.
test('machine lock serializes independent processes and recovers after a holder is killed',async t=>{
  const {spawn}=await import('node:child_process');
  const {mkdtemp,rm}=await import('node:fs/promises');
  const {tmpdir}=await import('node:os');
  const root=await mkdtemp(join(tmpdir(),'machine-process-lock-'));
  const children=[];t.after(async()=>{for(const child of children){if(child.exitCode===null&&child.signalCode===null){child.kill('SIGKILL');await new Promise(r=>child.once('exit',r));}}await rm(root,{recursive:true,force:true});});
  const storeURL=new URL('../app/server/store.mjs',import.meta.url).href,lockURL=new URL('../app/server/heavy-lock.mjs',import.meta.url).href;
  const launch=owner=>{
    const source=`import {createStore} from ${JSON.stringify(storeURL)};import {createHeavyLock} from ${JSON.stringify(lockURL)};
      const store=createStore(':memory:');const lock=createHeavyLock({store,lockDir:${JSON.stringify(root)}});
      process.on('message',message=>{if(message==='claim')process.send({acquired:lock.acquire('test',${JSON.stringify(owner)})});});process.send({ready:true});`;
    const child=spawn(process.execPath,['--input-type=module','-e',source],{stdio:['ignore','ignore','pipe','ipc']});children.push(child);
    let error='';child.stderr.on('data',data=>error+=data);
    const message=()=>new Promise((resolve,reject)=>{const timer=setTimeout(()=>reject(new Error('child lock response timed out: '+error)),10000);child.once('message',value=>{clearTimeout(timer);resolve(value);});});
    return{child,message};
  };
  const a=launch('process-A'),b=launch('process-B');await Promise.all([a.message(),b.message()]);
  const answers=[a.message(),b.message()];a.child.send('claim');b.child.send('claim');
  const result=await Promise.all(answers);assert.equal(result.filter(x=>x.acquired).length,1);
  const winner=result[0].acquired?a:b,loser=result[0].acquired?b:a;
  const died=new Promise(r=>winner.child.once('exit',r));winner.child.kill('SIGKILL');await died;
  const retry=loser.message();loser.child.send('claim');assert.equal((await retry).acquired,true,'dead process ownership is recovered without waiting for the stale heartbeat');
});

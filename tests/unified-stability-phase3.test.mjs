import test from 'node:test';
import assert from 'node:assert/strict';
import {EventEmitter} from 'node:events';
import {PassThrough} from 'node:stream';
import {mkdtemp,mkdir,writeFile,readFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {Readable} from 'node:stream';
import {createResourceManager,memoryPlanningLimit} from '../app/server/engine-management/resource-manager.mjs';
import {runSam2Worker,createSam2Subjects} from '../app/server/sequence/sam2-subjects.mjs';
import {createMotionEffects} from '../app/server/sequence/motion-effects.mjs';
import {createStore} from '../app/server/store.mjs';
import {createContentTransfers} from '../app/server/transfers/content.mjs';

test('planning limits and long-running leases are explicit and released',async()=>{
  assert.equal(memoryPlanningLimit(16*1024**3),8*1024**3);
  assert.equal(memoryPlanningLimit(8*1024**3),4*1024**3);
  assert.equal(memoryPlanningLimit(0),null);
  const beats=[],released=[];
  const manager=createResourceManager({maxEstimatedMemoryBytes:100,heartbeatMs:5,
    lock:{acquire:()=>true,beat:owner=>beats.push(owner),release:owner=>released.push(owner)}});
  assert.equal(manager.acquire('inference','bad',{estimatedMemoryBytes:-1}).reason,'invalid-estimate');
  assert.equal(manager.acquire('inference','large',{estimatedMemoryBytes:101}).reason,'memory-limit');
  assert.equal(manager.acquire('inference','one').acquired,true);
  await new Promise(r=>setTimeout(r,25));
  assert.ok(beats.length>0);
  assert.equal(manager.policy().activeCount,1);
  assert.equal(manager.release('one'),true);
  const count=beats.length;await new Promise(r=>setTimeout(r,15));
  assert.equal(beats.length,count);assert.deepEqual(released,['one']);
});

test('SAM worker timeout waits for process close before releasing its caller',async()=>{
  const child=new EventEmitter();child.stdout=new PassThrough();child.stderr=new PassThrough();child.stdin=new PassThrough();
  let killed=false,closed=false;
  child.kill=()=>{killed=true;setTimeout(()=>{closed=true;child.emit('close',null);},15);return true;};
  await assert.rejects(runSam2Worker({}, {timeoutMs:5,spawnProcess:()=>child}),/timed out/);
  assert.equal(killed,true);assert.equal(closed,true);
});

test('selected project round trip retains mask provenance, assets and effect settings',async t=>{
  const root=await mkdtemp(join(tmpdir(),'wh-stability-transfer-'));
  const fixtures=[];
  t.after(async()=>{for(const f of fixtures){await f.transfers.close();f.store.close();}await rm(root,{recursive:true,force:true});});
  async function fixture(name){
    const dir=join(root,name);await mkdir(join(dir,'media'),{recursive:true});
    const store=createStore(join(dir,'wanderer.sqlite'));
    createSam2Subjects({store,dir,media:join(dir,'media')});
    createMotionEffects({store});
    const transfers=createContentTransfers({store,dir});
    const f={dir,store,transfers};fixtures.push(f);return f;
  }
  async function finished(f,id){
    for(let i=0;i<500;i++){
      const row=f.store.get('SELECT * FROM jobs WHERE id=?',id);
      if(row.state!=='running'){assert.equal(row.state,'completed',row.detail);return f.transfers.result(id).result;}
      await new Promise(r=>setTimeout(r,5));
    }
    assert.fail('transfer timeout');
  }
  const from=await fixture('from'),to=await fixture('to'),s=from.store;
  s.run('INSERT INTO projects(id,title,format,kind,updated) VALUES (?,?,?,?,?)','p','Lantern','16:9','Folklore',1);
  s.run('INSERT INTO scenes VALUES (?,?,?,?,?)','s','p','Lane',null,1);
  for(const id of ['source','mask']){
    const bytes=Buffer.from('synthetic '+id);
    s.run('INSERT INTO assets(id,scene_id,project_id,name,mime,bytes,created,owner) VALUES (?,?,?,?,?,?,?,?)',id,'s','p',id+'.png','image/png',bytes.length,1,'linked');
    await writeFile(join(from.dir,'media',id),bytes);
  }
  s.run('INSERT INTO sequence_subject_masks(project_id,mask_id,shot_id,source_asset_id,mask_asset_id,model_id,model_version,device,score,status,created,tracking_id,track_time,source_video_id) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)',
    'p','mask-record','shot','source','mask','sam2.1-hiera-tiny','pinned','cpu',0.9,'approved',1,'track',1.5,'historical-video');
  s.run('INSERT INTO sequence_visual_effects(project_id,instance_id,shot_id,preset_id,start,end,intensity,direction,speed,created,mask_id) VALUES (?,?,?,?,?,?,?,?,?,?,?)',
    'p','effect','shot','water.flow',0,2,0.5,45,1,1,'mask-record');
  const exp=from.transfers.export({kind:'projects',selection:'specific',ids:['p'],browser:{}});await finished(from,exp.jobId);
  const req=Readable.from([await readFile(from.transfers.file(exp.jobId))]);req.headers={};
  const upload=await to.transfers.upload(req),uploadId=to.transfers.result(upload.jobId).result.uploadId;
  const imp=to.transfers.import({kind:'projects',selection:'all',uploadId});await finished(to,imp.jobId);
  const mask=to.store.get('SELECT * FROM sequence_subject_masks WHERE mask_id=?','mask-record');
  assert.equal(mask.source_video_id,'historical-video');assert.equal(mask.track_time,1.5);assert.equal(mask.status,'approved');
  const effect=to.store.get('SELECT * FROM sequence_visual_effects WHERE instance_id=?','effect');
  assert.equal(effect.mask_id,'mask-record');assert.equal(effect.direction,45);
  assert.equal(await readFile(join(to.dir,'media','mask'),'utf8'),'synthetic mask');
});

import assert from 'node:assert/strict';
import test from 'node:test';
import { mkdtemp, mkdir, writeFile, readFile, rm, symlink } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { createStore } from '../app/server/store.mjs';
import { MODULE_IDS, TABLE_MODULE, inspectTables, browserOwner } from '../app/server/transfers/registry.mjs';
import { validateManifest, portablePath, dependencyClosure } from '../app/server/transfers/package.mjs';
import { inspectWorkspace, createTransfers } from '../app/server/transfers/inspection.mjs';

const sha = 'a'.repeat(64);
const manifest = () => ({format:'wanderhub', version:1, registryVersion:1, kind:'workspace', selection:'all', createdAt:'2026-12-17T00:00:00.000Z', modules:[...MODULE_IDS],
  files:[{path:'media/ren.png', module:'asset-library', bytes:12, sha256:sha}],
  records:[{key:'project:1', module:'video-projects', dependencies:['asset:1']},{key:'asset:1', module:'asset-library', dependencies:[]}],
  approvals:[{key:'project:1', basisSha256:sha, assetPaths:['media/ren.png']}]});
test('manifest validates complete module accounting and byte/reference/approval evidence without mutating input', () => {
  const value=manifest(), before=JSON.stringify(value);
  assert.deepEqual(validateManifest(value),{version:1,files:1,records:2,bytes:12,approvals:1}); assert.equal(JSON.stringify(value),before);
  for(const edit of [m=>m.modules.pop(),m=>m.createdAt='2026-02-30T00:00:00.000Z',m=>m.version=2,m=>m.files[0].bytes=-1,m=>m.files[0].sha256='broken',m=>m.records.pop(),m=>m.approvals[0].assetPaths=['missing.png'],m=>m.files[0].type='symlink',m=>m.files.push({...m.files[0],path:'MEDIA/Ren.png'}),m=>m.files.push({...m.files[0],path:'media/ren.png/inside'}),m=>m.approvals.push(m.approvals[0])]){
    const copy=manifest();edit(copy);assert.throws(()=>validateManifest(copy));
  }
  assert.throws(()=>validateManifest(manifest(),{maxBytes:1}));
  assert.throws(()=>validateManifest(manifest(),{maxEdges:0}));
});
test('paths use a common Windows/macOS policy, including traversal and Windows devices',()=>{
  for(const path of ['../a','a/../b','/etc/passwd','C:/x','C:\\x','\\\\server\\a','a//b','a/./b','a/CON.txt','a/LPT9','a/COM¹.txt','a/CONOUT$','a/file.','a/file ','a\0b','a/b:c','cafe\u0301.png'])assert.throws(()=>portablePath(path),path);
  assert.equal(portablePath('media/山の村.png'),'media/山の村.png');
});
test('dependency closure includes shared and cyclic dependencies with reasons, not unrelated records',()=>{
  const graph=[{key:'p',dependencies:['voice','asset']},{key:'voice',dependencies:['asset']},{key:'asset',dependencies:['p']},{key:'private',dependencies:[]}];
  const closure=dependencyClosure(graph,['p']);assert.deepEqual(closure.map(x=>x.key),['p','voice','asset']);
  assert.equal(closure.find(x=>x.key==='voice').requiredBy,'p');assert.equal(closure[0].selected,true);
  assert.throws(()=>dependencyClosure([{key:'p',dependencies:['lost']}],['p']));
  assert.throws(()=>dependencyClosure(graph,[]));
  assert.throws(()=>dependencyClosure([...graph,graph[0]],['p']));
});
test('explicit registry accounts for current source candidates and rejects an unknown runtime table',async t=>{
  const store=createStore(':memory:');t.after(()=>store.close());
  const sources=JSON.parse(await readFile(new URL('../docs/design/import-export-v1/persistence-sources.json',import.meta.url)));
  for(const row of sources.tables) if(!['assets_new','jobs_new'].includes(row.name)) assert.ok(TABLE_MODULE[row.name],row.name);
  assert.deepEqual(inspectTables(store).unknown,[]);
  store.exec('CREATE TABLE future_module(id TEXT)');assert.deepEqual(inspectTables(store).unknown,['future_module']);
  store.exec('CREATE TABLE sqlitex_module(id TEXT)');assert.deepEqual(inspectTables(store).unknown,['future_module','sqlitex_module']);
  assert.equal(browserOwner('wanderer.titles.p1'),'video-projects');assert.equal(browserOwner('OPENROUTER_API_KEY'),null);
});
async function workspace(t){const dir=await mkdtemp(join(tmpdir(),'wanderhub-transfers-'));t.after(()=>rm(dir,{recursive:true,force:true}));return dir;}
test('metadata inspection accounts for installations, credentials, recovery, unknown content and browser state',async t=>{
  const dir=await workspace(t),store=createStore(':memory:');t.after(()=>store.close());
  for(const name of ['media','models','db-backups'])await mkdir(join(dir,name));
  await writeFile(join(dir,'media','original.png'),'unchanged');await writeFile(join(dir,'openrouter.key'),'never-read-or-return-this-secret');await writeFile(join(dir,'future.bin'),'future');
  const report=await inspectWorkspace({store,dir,browserKeys:['wanderer.appearance','foreign-key']});
  assert.equal(report.backupReady,false);assert.equal(report.classified,false);
  assert.ok(report.unknown.some(x=>x.path==='future.bin'));
  for(const policy of ['installation-review','credential-review','recovery-review'])assert.ok(report.review.some(x=>x.policy===policy));
  assert.deepEqual(report.browser.unknown,['foreign-key']);assert.ok(!JSON.stringify(report).includes('never-read-or-return-this-secret'));
  assert.equal(await readFile(join(dir,'media','original.png'),'utf8'),'unchanged');
  await assert.rejects(inspectWorkspace({store,dir,maxEntries:1}));
  const c=new AbortController();c.abort();await assert.rejects(inspectWorkspace({store,dir,signal:c.signal}));
});
test('workspace symlinks are reported and never traversed', {skip:process.platform==='win32'?'Windows symlink privileges require a real PC check':false}, async t=>{
  const dir=await workspace(t),outside=await workspace(t),store=createStore(':memory:');t.after(()=>store.close());
  await writeFile(join(outside,'private'),'hidden');await symlink(outside,join(dir,'media'));
  const result=await inspectWorkspace({store,dir});assert.equal(result.unknown[0].reason,'symlink');assert.equal(result.files.length,0);
});
async function finish(store,id){for(let i=0;i<100;i++){if(store.get('SELECT state FROM jobs WHERE id=?',id).state!=='running')return;await new Promise(r=>setTimeout(r,5));}assert.fail('Job did not finish');}
test('inspection uses shared jobs and persists report/notice; repeat starts and cancellation are safe',async t=>{
  const dir=await workspace(t),store=createStore(':memory:');t.after(()=>store.close());let events=0;
  const service=createTransfers({store,dir,publish:()=>events++});t.after(()=>service.close());
  const {jobId}=service.start();assert.throws(()=>service.start(),/already running/);
  assert.equal(store.get('SELECT scope FROM jobs WHERE id=?',jobId).scope,'global');
  await finish(store,jobId);assert.equal(service.report(jobId).backupReady,false);assert.ok(events>=2);
  assert.equal(store.get('SELECT count(*) AS n FROM notices WHERE job_id=?',jobId).n,1);
  const restarted=createTransfers({store,dir});assert.deepEqual(restarted.report(jobId),service.report(jobId));await restarted.close();
  const next=service.start();assert.equal(service.cancel(next.jobId),true);await finish(store,next.jobId);
  assert.equal(store.get('SELECT state FROM jobs WHERE id=?',next.jobId).state,'cancelled');assert.throws(()=>service.report(next.jobId));
  assert.throws(()=>service.start({browserKeys:['x','x']}));assert.throws(()=>service.start({browserValues:{secret:'no'}}));
  await service.close();assert.throws(()=>service.start(),/shutting down/);
});
test('failed inspection redacts filesystem errors and leaves a failed job without a success report',async t=>{
  const dir=await workspace(t),store=createStore(':memory:');t.after(()=>store.close());
  const service=createTransfers({store,dir,inspect:async()=>{throw Error('/private/secret/path');}});t.after(()=>service.close());
  const {jobId}=service.start();await finish(store,jobId);
  const job=store.get('SELECT * FROM jobs WHERE id=?',jobId);assert.equal(job.state,'failed');assert.ok(!job.detail.includes('/private'));assert.throws(()=>service.report(jobId));
});

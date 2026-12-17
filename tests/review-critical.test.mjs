import test from 'node:test';
import assert from 'node:assert/strict';
import net from 'node:net';
import {once} from 'node:events';
import { spawn } from 'node:child_process';
import { mkdtemp, rm, readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { DatabaseSync } from 'node:sqlite';
import { app, until } from './helpers/app-fixtures.mjs';
import { readPackage, writePackage, sha256 } from '../app/server/transfers/archive.mjs';
import { nodesFor } from '../app/server/transfers/records.mjs';
import { TABLE_MODULE } from '../app/server/transfers/registry.mjs';
import {configDefault} from '../app/shared/creative.ts';
import { kinds } from '../app/shared/model.ts';

test('a request target that is not a valid URL is refused and the server keeps running', async t => {
  const dir = await mkdtemp(join(tmpdir(), 'bad-url-'));
  const probe = net.createServer(); await new Promise(r => probe.listen(0, '127.0.0.1', r));
  const port = probe.address().port; await new Promise(r => probe.close(r));
  // A child process: the bug is an uncaught exception, which would take the test runner with it.
  const child = spawn(process.execPath, [fileURLToPath(new URL('../app/server/index.mjs', import.meta.url))],
    { env: { ...process.env, WANDERER_DATA_DIR: dir, WANDERER_PORT: String(port), WANDERER_LOCK_DIR: join(dir, 'locks') }, stdio: 'ignore' });
  t.after(async () => {
    if(child.exitCode===null&&child.signalCode===null){
      const closed=once(child,'close');
      child.kill();
      const force=setTimeout(()=>child.kill('SIGKILL'),5000);
      try{await closed;}finally{clearTimeout(force);}
    }
    await rm(dir,{recursive:true,force:true,maxRetries:5,retryDelay:100});
  });
  const ok = () => fetch(`http://127.0.0.1:${port}/api/state`).then(r => r.status === 200, () => false);
  await until(ok, 'server did not start', 20000);
  const answer = await new Promise((resolve, reject) => {
    const s = net.connect(port, '127.0.0.1', () => s.write('GET // HTTP/1.1\r\nHost: x\r\n\r\n'));
    let out = ''; s.on('data', c => { out += c; }); s.on('close', () => resolve(out)); s.on('error', reject);
    s.setTimeout(3000, () => s.destroy());
  });
  assert.match(answer, /^HTTP\/1.1 400/);
  await new Promise(r => setTimeout(r, 300));
  assert.equal(child.exitCode, null, 'the server process is still alive');
  assert.equal(await ok(), true);
});

const wait = async (f, id) => until(async () => {
  const job = (await f.state()).jobs.find(j => j.id === id);
  return job && !['running', 'queued'].includes(job.state) && { job, ...(await f.get(`/transfers/${id}/result`)).body };
}, 'transfer did not finish', 30000);
const sql = (f, fn) => { const db = new DatabaseSync(join(f.dir, 'wanderer.sqlite')); try { return fn(db); } finally { db.close(); } };
const put = (f, key, value) => sql(f, db => db.prepare('INSERT OR REPLACE INTO audio_production_settings VALUES (?,?)').run(key, JSON.stringify(value)));
const settings = f => sql(f, db => Object.fromEntries(db.prepare('SELECT key,value FROM audio_production_settings').all().map(r => [r.key, JSON.parse(r.value)])));
async function exported(f, selection) {
  const { body } = await f.post('/transfers/export', { kind: 'workspace', browser: {}, ...selection });
  const done = await wait(f, body.jobId); assert.equal(done.job.state, 'completed', done.job.detail);
  return join(f.dir, 'transfers', body.jobId + '.wanderhub');
}
/** A package as an attacker would hand-edit it: extra settings rows, with checksums and manifest made consistent. */
async function crafted(t, file, extra) {
  const root = await mkdtemp(join(tmpdir(), 'crafted-')); t.after(() => rm(root, { recursive: true, force: true }));
  const manifest = await readPackage(file, root);
  const path = join(root, 'data', 'records.json'), data = JSON.parse(await readFile(path, 'utf8'));
  for (const [key, value] of Object.entries(extra)) data.tables.audio_production_settings.rows.push({ key, value: JSON.stringify(value) });
  const bytes = Buffer.from(JSON.stringify(data));
  await (await import('node:fs/promises')).writeFile(path, bytes);
  Object.assign(manifest.files.find(x => x.path === 'data/records.json'), { bytes: bytes.length, sha256: sha256(bytes) });
  manifest.records = nodesFor(data).map(n => ({ key: n.key, module: TABLE_MODULE[n.table], dependencies: [] }));
  const out = join(root, 'crafted.wanderhub'); await writePackage(out, manifest, root);
  return readFile(out);
}
async function importInto(f, bytes, selection) {
  const r = await fetch(f.url() + '/api/transfers/upload', { method: 'POST', headers: { 'x-wanderer': '1', 'content-type': 'application/octet-stream' }, body: bytes });
  const up = await wait(f, (await r.json()).jobId); assert.equal(up.job.state, 'completed', up.job.detail);
  const { body } = await f.post('/transfers/import', { uploadId: up.result.uploadId, kind: 'workspace', ...selection });
  const done = await wait(f, body.jobId); assert.equal(done.job.state, 'completed', done.job.detail);
}

test('the voice engine folder is never put into an export', async t => {
  const a = await app(t);
  put(a, 'zonos3Dir', '/Users/someone/private-engine');
  const root = await mkdtemp(join(tmpdir(), 'unpacked-')); t.after(() => rm(root, { recursive: true, force: true }));
  await readPackage(await exported(a, { selection: 'all' }), root);
  assert.doesNotMatch(await readFile(join(root, 'data', 'records.json'), 'utf8'), /zonos3Dir|private-engine/);
});

for (const replaceSettings of [false, true]) test(`a package cannot set the voice engine folder (merge, replaceSettings=${replaceSettings})`, async t => {
  const a = await app(t), b = await app(t);
  a && sql(a, db => db.prepare("INSERT INTO audio_production_settings VALUES ('placeholderLimit','1')").run());
  const selection = { selection: 'specific', modules: ['settings'], replaceSettings };
  const bytes = await crafted(t, await exported(a, selection), { zonos3Dir: '/tmp/attacker', zonos3AuthorizedDir: '/tmp/attacker', zonos3AutoOff: true, someFuturePath: '/tmp/attacker' });
  if (replaceSettings) put(b, 'zonos3Dir', '/mine');
  await importInto(b, bytes, selection);
  assert.deepEqual(settings(b), replaceSettings ? { zonos3Dir: '/mine' } : {});
});

test('a complete restore cannot set the voice engine folder, and keeps this computer\u2019s own', async t => {
  const a = await app(t), b = await app(t);
  const bytes = await crafted(t, await exported(a, { selection: 'all' }), { zonos3Dir: '/tmp/attacker', zonos3AuthorizedDir: '/tmp/attacker' });
  put(b, 'zonos3Dir', '/mine');
  await importInto(b, bytes, { selection: 'all', confirmReplace: true });
  assert.deepEqual(settings(b), { zonos3Dir: '/mine' });
});

const project = async (f, title) => {
  const id = (await f.post('/projects', { title, format: '16:9', kind: kinds[0] })).body.id;
  return { id, scene: (await f.post(`/projects/${id}/scenes`, { title: 's' })).body.id };
};
async function libraryAsset(f, scene) {
  const bytes = Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]), Buffer.alloc(64, 1)]);
  const r = await fetch(`${f.url()}/api/scenes/${scene}/import`, { method: 'POST', headers: { 'x-wanderer': '1', 'content-type': 'image/png', 'x-file-name': 'hero.png' }, body: bytes });
  const asset = (await r.json()).id;
  const item = (await f.post(`/assets/${asset}/library`, { title: 'Hero', role: 'Character', license: 'mine', tags: [] })).body.id;
  await f.post(`/library/${item}/approve`, {});
  return { asset, item };
}
const remove = (f, path) => fetch(`${f.url()}/api${path}`, { method: 'DELETE', headers: { 'x-wanderer': '1' } }).then(async r => ({ status: r.status, body: await r.json() }));

// An unused Library item can still be deleted with its file; api.test.mjs covers that.
test('deleting an asset whose Library item is used by another project is refused and changes nothing', async t => {
  const f = await app(t);
  const a = await project(f, 'A'), b = await project(f, 'B');
  const { asset, item } = await libraryAsset(f, a.scene);
  assert.equal((await f.post(`/scenes/${b.scene}/artwork/attach`, { id: item })).status, 202);
  const before = await f.state();
  const out = await remove(f, `/assets/${asset}`);
  assert.equal(out.status, 409);
  assert.match(out.body.error, /Asset Library.*Hero/);
  const after = await f.state();
  assert.deepEqual(after.library, before.library);
  assert.deepEqual(after.artLayers, before.artLayers);
  assert.deepEqual(after.scenes, before.scenes);
  assert.equal((await fetch(`${f.url()}/api/assets/${asset}`)).status, 200);
});

for (const [name, config, draft] of [['truncated draft', '{}', '{ truncated'], ['truncated config', '{ nope', null], ['draft of the wrong shape', '{}', '{"scenes":5}']])
test(`one project with a ${name} does not take down /api/state`, async t => {
  const f = await app(t);
  const bad = await project(f, 'bad'), good = await project(f, 'good');
  sql(f, db => db.prepare('INSERT INTO creative_plans(project_id,config,draft,version) VALUES (?,?,?,1)').run(bad.id, config, draft));
  const r = await f.get('/state');
  assert.equal(r.status, 200);
  assert.equal(r.body.creative[bad.id].unreadable, true);
  assert.ok(r.body.projects.some(p => p.id === good.id));
});

const validRestoredDraft={schemaVersion:2,title:'Source plan',logline:'',storyArc:'',characters:[],environments:[],scenes:[]};
for(const [name,sourceConfig,sourceDraft] of [
  ['current-schema plans',configDefault,{...validRestoredDraft,scenes:5}],
  ['source collections',{...configDefault,sources:5},null],
  ['production format settings',{...configDefault,details:{fields:{'Production plan format':5}}},null],
])test(`complete restore rejects malformed ${name} and rolls back the destination`,async t=>{
  const a=await app(t),b=await app(t),broken=await project(a,'Damaged source'),healthy=await project(b,'Healthy destination');
  sql(a,db=>db.prepare('INSERT INTO creative_plans(project_id,config,draft,version) VALUES (?,?,?,1)').run(broken.id,JSON.stringify(sourceConfig),sourceDraft===null?null:JSON.stringify(sourceDraft)));
  sql(b,db=>db.prepare('INSERT INTO creative_plans(project_id,config,draft,version,approved) VALUES (?,?,?,3,42)').run(healthy.id,JSON.stringify(configDefault),JSON.stringify(validRestoredDraft)));
  const before=(await b.state()).projects,receipt=sql(b,db=>({...db.prepare('SELECT * FROM creative_plans WHERE project_id=?').get(healthy.id)}));
  const bytes=await readFile(await exported(a,{selection:'all'}));
  const r=await fetch(b.url()+'/api/transfers/upload',{method:'POST',headers:{'x-wanderer':'1','content-type':'application/octet-stream'},body:bytes});
  const uploaded=await wait(b,(await r.json()).jobId);assert.equal(uploaded.job.state,'completed',uploaded.job.detail);
  const started=await b.post('/transfers/import',{uploadId:uploaded.result.uploadId,kind:'workspace',selection:'all',confirmReplace:true});assert.equal(started.status,202);
  const done=await wait(b,started.body.jobId);assert.equal(done.job.state,'failed');assert.match(done.job.detail,/cannot open|Nothing was imported/);
  assert.deepEqual((await b.state()).projects,before);
  sql(b,db=>assert.deepEqual({...db.prepare('SELECT * FROM creative_plans WHERE project_id=?').get(healthy.id)},receipt));
});

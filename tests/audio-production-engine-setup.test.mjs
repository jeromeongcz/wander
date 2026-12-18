import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { chmod, mkdir, mkdtemp, rm, stat, truncate, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { app, until } from './helpers/app-fixtures.mjs';
import { EXPECTED_FILES } from '../app/server/audio-production/engines/zonos3.mjs';

// The stand-in python is marked executable with chmod, which Windows does not have.
const skip = process.platform === 'win32' ? 'needs Unix file modes' : false;
const recognizer = { status: async () => ({ engine: { found: false }, model: { installed: false }, languages: [], download: { state: 'idle' } }) };
const mac = { platform: 'darwin', arch: 'arm64' };
async function temp(t) { const d = await mkdtemp(join(tmpdir(), 'engine-setup-')); t.after(() => rm(d, { recursive: true, force: true })); return d; }
async function engineAt(dir) {
  await mkdir(join(dir, 'gguf'), { recursive: true });
  for (const [name, size] of Object.entries(EXPECTED_FILES)) { await writeFile(join(dir, 'gguf', name), ''); await truncate(join(dir, 'gguf', name), size); }
  await mkdir(join(dir, 'src', '.venv', 'bin'), { recursive: true });
  await writeFile(join(dir, 'src', '.venv', 'bin', 'python'), '#!/bin/sh\n'); await chmod(join(dir, 'src', '.venv', 'bin', 'python'), 0o755);
  return dir;
}
const call = (f, method, path, body) => fetch(f.url() + '/api/audio-production/engines' + path, { method, headers: { 'x-wanderer': '1', 'content-type': 'application/json' }, body: body === undefined ? undefined : JSON.stringify(body) }).then(async r => ({ status: r.status, body: await r.json().catch(() => null) }));
const status = async f => (await f.get('/audio-production/engines')).body[0];
const start = (t, engine) => app(t, { recognizer, engine: { ...mac, env: {}, ...engine } });

test('a discovered engine folder needs local authorization before it can be used', { skip }, async t => {
  const root = await temp(t), dir = await engineAt(join(root, 'voice-lab', 'zonos3-audition.abc'));
  const f = await start(t, { searchRoots: [join(root, 'nothing-here'), join(root, 'voice-lab')] });
  const s = await status(f);
  assert.equal(s.state, 'setup'); assert.equal(s.dir, dir); assert.equal(s.detected, true); assert.equal(s.authorizationRequired,true);
  assert.equal((await call(f, 'PUT', '/zonos3', { dir })).body.state, 'ready');
  await f.restart(); assert.equal((await status(f)).state,'ready','local authorization survives restart');
});

test('an incomplete folder is not picked, and a folder the person chose wins over a found one', { skip }, async t => {
  const root = await temp(t);
  await mkdir(join(root, 'half', 'gguf'), { recursive: true });
  const f = await start(t, { searchRoots: [root] });
  assert.equal((await status(f)).state, 'setup');
  await engineAt(join(root, 'found'));
  assert.equal((await status(f)).dir, join(root, 'found'));
  const mine = await engineAt(join(await temp(t), 'mine'));
  assert.equal((await call(f, 'PUT', '/zonos3', { dir: mine })).body.dir, mine);
  assert.equal((await status(f)).detected, false);
});

test('disconnecting stays disconnected, until the person asks to find it again', { skip }, async t => {
  const root = await temp(t); await engineAt(join(root, 'found'));
  const f = await start(t, { searchRoots: [root] });
  assert.equal((await status(f)).authorizationRequired, true);
  assert.equal((await call(f, 'PUT', '/zonos3', { dir: join(root,'found') })).body.state,'ready');
  assert.equal((await call(f, 'PUT', '/zonos3', { dir: null })).body.state, 'setup');
  assert.equal((await status(f)).state, 'setup');
  assert.equal((await call(f, 'POST', '/zonos3/detect', {})).body.authorizationRequired, true);
});

const contents = Object.fromEntries(Object.keys(EXPECTED_FILES).map(name => [name, Buffer.from('model ' + name)]));
const files = Object.fromEntries(Object.entries(contents).map(([name, b]) => [name, { size: b.length, sha256: createHash('sha256').update(b).digest('hex') }]));
function fakes({ tamper = false, hold = false, tools = { git: '/fake/git', uv: '/fake/uv' } } = {}) {
  const ran = [], fetched = [];
  const run = async (command, args, { cwd, signal }) => {
    ran.push([command, ...args].join(' '));
    if (hold) await new Promise((_, reject) => signal.addEventListener('abort', () => reject(new Error('aborted')), { once: true }));
    if (command === '/fake/uv') { await mkdir(join(cwd, '.venv', 'bin'), { recursive: true }); await writeFile(join(cwd, '.venv', 'bin', 'python'), '#!/bin/sh\n'); await chmod(join(cwd, '.venv', 'bin', 'python'), 0o755); }
  };
  const fetchFn = async url => { fetched.push(String(url)); const name = String(url).split('/').pop(); return new Response(tamper ? 'something else' : contents[name]); };
  return { ran, fetched, options: { run, fetchFn, files, findTool: async name => tools[name] ?? null, freeBytes: async () => 100e9 } };
}
const finished = f => until(async () => (await f.state()).jobs.find(j => j.name === 'Downloading voice engine' && j.state !== 'running'), 'the download did not end', 15000);

test('nothing is downloaded by looking at the page, or without a confirmation', { skip }, async t => {
  const fake = fakes(), f = await start(t, { searchRoots: [], installer: fake.options });
  const s = await status(f);
  assert.equal(s.state, 'setup'); assert.equal(s.download.available, true);
  assert.equal((await call(f, 'POST', '/zonos3/install', {})).status, 400);
  assert.deepEqual(fake.ran, []); assert.deepEqual(fake.fetched, []);
});

test('a confirmed download fetches the pinned code, its packages and the checked model files, then connects the engine', { skip }, async t => {
  const fake = fakes(), f = await start(t, { searchRoots: [], installer: fake.options });
  assert.equal((await call(f, 'POST', '/zonos3/install', { confirm: true })).status, 202);
  assert.equal((await finished(f)).state, 'completed');
  assert.ok(fake.ran.some(c => c.includes('77a3bafdeb2eb2b99d1c15d2bf3339b6062bfc74')), 'the code is pinned to the tested commit');
  assert.ok(fake.ran.some(c => c === '/fake/uv sync --locked --package zonos3-mlx'), 'packages come from the lock file');
  assert.equal(fake.fetched.length, 3);
  assert.ok(fake.fetched.every(u => u.startsWith('https://huggingface.co/Zyphra/ZONOS3-Mini/resolve/')));
  const s = await status(f);
  assert.equal(s.state, 'ready'); assert.equal(s.dir, join(f.dir, 'engines', 'zonos3'));
});

test('a model file that is not the expected one is thrown away and the engine is not connected', { skip }, async t => {
  const fake = fakes({ tamper: true }), f = await start(t, { searchRoots: [], installer: fake.options });
  await call(f, 'POST', '/zonos3/install', { confirm: true });
  const job = await finished(f);
  assert.equal(job.state, 'failed'); assert.match(job.detail, /not the expected file/);
  assert.equal(await stat(join(f.dir, 'engines', 'zonos3', 'gguf', 'backbone-ptq.gguf')).then(() => true, () => false), false);
  assert.equal((await status(f)).state, 'setup');
});

test('a running download can be cancelled, and only one runs at a time', { skip }, async t => {
  const fake = fakes({ hold: true }), f = await start(t, { searchRoots: [], installer: fake.options });
  assert.equal((await call(f, 'POST', '/zonos3/install', { confirm: true })).status, 202);
  assert.equal((await call(f, 'POST', '/zonos3/install', { confirm: true })).status, 409);
  assert.equal((await call(f, 'POST', '/zonos3/install/cancel', {})).status, 200);
  assert.equal((await finished(f)).state, 'cancelled');
});

test('without uv the download is not offered and the reason says what to install', { skip }, async t => {
  const fake = fakes({ tools: { git: '/fake/git' } }), f = await start(t, { searchRoots: [], installer: fake.options });
  const s = await status(f);
  assert.equal(s.download.available, false); assert.match(s.download.reason, /brew install uv/);
  assert.equal((await call(f, 'POST', '/zonos3/install', { confirm: true })).status, 409);
});


test('managed model deletion preserves the engine entry and can be reinstalled', {skip}, async t=>{
 const fake=fakes(),f=await start(t,{searchRoots:[],installer:fake.options});
 await call(f,'POST','/zonos3/install',{confirm:true});assert.equal((await finished(f)).state,'completed');
 assert.equal((await status(f)).removal.available,true);
 const plan=await call(f,'POST','/zonos3/remove/plan',{});assert.equal(plan.status,200);
 for(const suffix of ['/remove/plan','/remove']){const response=await fetch(f.url()+'/api/audio-production/engines/zonos3'+suffix,{method:'POST',headers:{'x-wanderer':'1','content-type':'application/json','x-forwarded-for':'100.64.0.5'},body:'{}'});assert.equal(response.status,403,'remote deletion is refused');}
 assert.equal((await call(f,'POST','/zonos3/remove',{planId:plan.body.planId})).status,400);
 assert.equal((await call(f,'POST','/zonos3/remove',{planId:plan.body.planId,confirm:true})).status,200);
 assert.equal((await status(f)).state,'setup');assert.equal((await status(f)).removal.available,false);
 assert.equal((await call(f,'POST','/zonos3/install',{confirm:true})).status,202);
 await until(async()=>(await status(f)).state==='ready','reinstallation did not finish',15000);
});

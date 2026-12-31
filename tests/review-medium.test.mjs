import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { syncBuiltinESMExports } from 'node:module';
import { mkdtempSync, rmSync, existsSync, writeFileSync } from 'node:fs';
import { tmpdir, hostname } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { app } from './helpers/app-fixtures.mjs';
import { createStore } from '../app/server/store.mjs';
import { createHeavyLock } from '../app/server/heavy-lock.mjs';
import { kinds } from '../app/shared/model.ts';
import { configDefault } from '../app/shared/creative.ts';

function twoWorkspaces(t) {
  const lockDir = mkdtempSync(join(tmpdir(), 'lock-race-'));
  const stores = [createStore(':memory:'), createStore(':memory:')];
  t.after(() => { stores.forEach(s => s.close()); rmSync(lockDir, { recursive: true, force: true }); });
  return { lockDir, a: createHeavyLock({ store: stores[0], lockDir }), b: createHeavyLock({ store: stores[1], lockDir }) };
}
/** Runs `during` once, just before the first matching call to an fs function, to force a particular interleaving. */
function interleave(t, names, matches, during) {
  const real = {}; let fired = false;
  const restore = () => { Object.assign(fs, real); syncBuiltinESMExports(); };
  for (const name of names) {
    real[name] = fs[name];
    fs[name] = (...args) => { if (!fired && matches(name, args)) { fired = true; during(); } return real[name](...args); };
  }
  syncBuiltinESMExports(); t.after(restore);
  return { restore, fired: () => fired };
}

test('a second workspace cannot take the heavy-job lock while the first is writing it', t => {
  const { a, b } = twoWorkspaces(t);
  let second = null;
  const hook = interleave(t, ['writeSync', 'writeFileSync'], (_, args) => String(args[1]).includes('"owner":"A"'), () => { second = b.acquire('export', 'B'); });
  const first = a.acquire('render', 'A');
  hook.restore();
  assert.ok(hook.fired());
  assert.deepEqual([first, second], [true, false]);
});

test('two workspaces that both find a stale lock cannot both take it over', t => {
  const { lockDir, a, b } = twoWorkspaces(t);
  const file = join(lockDir, 'heavy-job.lock');
  writeFileSync(file, JSON.stringify({ kind: 'render', owner: 'crashed', pid: process.pid, host: hostname(), heartbeat: 0 }));
  let second = null;
  const hook = interleave(t, ['unlinkSync', 'renameSync'], (name, args) => String(name === 'renameSync' ? args[1] : args[0]) === file, () => { second = b.acquire('export', 'B'); });
  const first = a.acquire('render', 'A');
  hook.restore();
  assert.ok(hook.fired());
  assert.deepEqual([first, second], [true, false]);
});

const project = async (f, title) => (await f.post('/projects', { title, format: '16:9', kind: kinds[0] })).body.id;
const sql = (f, fn) => { const db = new DatabaseSync(join(f.dir, 'wanderer.sqlite')); try { return fn(db); } finally { db.close(); } };

test('/api/state?project= carries the full creative plan of that project only', async t => {
  const f = await app(t);
  const a = await project(f, 'a'), b = await project(f, 'b');
  sql(f, db => { for (const id of [a, b]) db.prepare('INSERT INTO creative_plans(project_id,config,draft,version) VALUES (?,?,?,3)').run(id, JSON.stringify(configDefault), JSON.stringify({ schemaVersion: 2, title: 'plan', logline: '', storyArc: '', characters: [], environments: [], scenes: [], marker: 'draft-of-' + id })); });
  const open = (await f.get('/state?project=' + a)).body;
  assert.equal(open.creative[a].draft.marker, 'draft-of-' + a);
  assert.equal(open.creative[a].summary, undefined);
  assert.deepEqual(open.creative[b], { config: configDefault, draft: null, approved: null, version: 3, summary: true, synopsis: null });
  assert.doesNotMatch(JSON.stringify(open), new RegExp('draft-of-' + b));
  const home = (await f.get('/state?project=')).body;
  assert.ok(home.creative[a].summary && home.creative[b].summary);
  const unscoped = (await f.get('/state')).body;
  assert.equal(unscoped.creative[b].draft.marker, 'draft-of-' + b, 'without the parameter the response is unchanged');
});

test('deleting a project removes its exported video and subtitles, and nobody else\u2019s', async t => {
  const f = await app(t);
  const a = await project(f, 'a'), b = await project(f, 'b');
  const jobs = { [a]: '11111111-1111-4111-8111-111111111111', [b]: '22222222-2222-4222-8222-222222222222' };
  sql(f, db => { for (const [id, job] of Object.entries(jobs)) db.prepare("INSERT INTO export_jobs VALUES (?,?,'completed','Done','{}',?,null,null,0,0,null,'{}')").run(job, id, job); });
  const path = (id, ext) => join(f.dir, 'exports', jobs[id] + ext);
  for (const id of [a, b]) for (const ext of ['.mp4', '.srt']) writeFileSync(path(id, ext), 'x');
  const r = await fetch(`${f.url()}/api/projects/${a}`, { method: 'DELETE', headers: { 'x-wanderer': '1' } });
  assert.equal(r.status, 200);
  assert.deepEqual(['.mp4', '.srt'].map(e => existsSync(path(a, e))), [false, false]);
  assert.deepEqual(['.mp4', '.srt'].map(e => existsSync(path(b, e))), [true, true]);
});

test('the Vite dev proxy targets the port the server listens on', async t => {
  const before = process.env.WANDERER_PORT;
  t.after(() => { if (before === undefined) delete process.env.WANDERER_PORT; else process.env.WANDERER_PORT = before; });
  delete process.env.WANDERER_PORT;
  assert.equal((await import('../vite.config.ts?default')).default.server.proxy['/api'].target, 'http://127.0.0.1:4318');
  process.env.WANDERER_PORT = '5123';
  assert.equal((await import('../vite.config.ts?custom')).default.server.proxy['/api'].target, 'http://127.0.0.1:5123');
});

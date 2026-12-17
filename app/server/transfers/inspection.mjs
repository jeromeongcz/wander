import { opendir, lstat, realpath } from 'node:fs/promises';
import { join, resolve, sep } from 'node:path';
import { randomUUID } from 'node:crypto';
import { createGlobalJobs } from '../audio-production/jobs.mjs';
import { inspectTables, workspacePolicy, browserOwner, REGISTRY_VERSION } from './registry.mjs';
import { portablePath, TransferError } from './package.mjs';

/** Metadata only. It never opens a content/credential/model file or follows a known symlink. */
export async function inspectWorkspace({store, dir, browserKeys = null, signal, progress = () => {}, maxEntries = 20_000}) {
  const schema = inspectTables(store), files = [], unknown = [], review = [];
  const root = await realpath(dir); let visited = 0;
  async function walk(relative = '') {
    signal?.throwIfAborted();
    const folder = join(root, relative), actual = await realpath(folder);
    if (actual !== folder && actual !== resolve(folder)) throw new TransferError(409, 'Workspace changed during inspection.');
    if (actual !== root && !actual.startsWith(root + sep)) throw new TransferError(409, 'Workspace changed during inspection.');
    const handle = await opendir(folder);
    for await (const entry of handle) {
      signal?.throwIfAborted();
      if (++visited > maxEntries) throw new TransferError(413, 'Workspace inspection exceeds the entry limit.');
      const path = relative ? relative + '/' + entry.name : entry.name;
      const policy = workspacePolicy(path), info = await lstat(join(root, path));
      let portable = true; try { portablePath(path); } catch { portable = false; }
      if (info.isSymbolicLink() || !portable || (!info.isFile() && !info.isDirectory())) {
        unknown.push({path, reason:info.isSymbolicLink() ? 'symlink' : !portable ? 'non-portable' : 'unsupported-file'}); continue;
      }
      // Skip install/recovery/working trees as explicit policy decisions, not as silently dropped content.
      const directoryPolicy = info.isDirectory() ? workspacePolicy(path + '/') : policy;
      if (info.isDirectory() && ['installation-review','recovery-review','rebuild','unclassified'].includes(directoryPolicy.policy)) {
        const item = {path, ...directoryPolicy, directory:true};
        if (!directoryPolicy.module) unknown.push({...item, reason:'unclassified'}); else review.push(item);
        continue;
      }
      if (info.isDirectory()) { await walk(path); continue; }
      if (policy.policy === 'os-file') continue;
      const item = {path, bytes:info.size, ...policy}; files.push(item);
      if (!policy.module) unknown.push({path, reason:'unclassified'});
      else if (!['preserve','sqlite-snapshot'].includes(policy.policy)) review.push(item);
      if (visited % 100 === 0) progress(visited);
    }
  }
  await walk(); signal?.throwIfAborted();
  const browser = browserKeys === null ? {status:'not-captured', keys:[], unknown:[]} : {
    status:'keys-only', keys:browserKeys.map(key => ({key, module:browserOwner(key)})), unknown:browserKeys.filter(key => !browserOwner(key)),
  };
  return {registryVersion:REGISTRY_VERSION, inspectionOnly:true, backupReady:false, schema, files, unknown, review, browser,
    classified:schema.unknown.length === 0 && unknown.length === 0 && browser.unknown.length === 0,
    blockers:[...(schema.unknown.length ? ['unclassified-tables'] : []), ...(unknown.length ? ['unclassified-files'] : []),
      ...(browser.unknown.length ? ['unclassified-browser-keys'] : []), ...(review.length ? ['file-policy-review'] : []), 'browser-values-not-captured', 'snapshot-and-semantic-dependencies-not-implemented']};
}

/** Uses existing global Jobs/notices/SSE. Results survive refresh; interrupted work never restarts automatically. */
export function createTransfers({store, dir, publish = () => {}, inspect = inspectWorkspace}) {
  store.exec(`CREATE TABLE IF NOT EXISTS transfer_reports(job_id TEXT PRIMARY KEY REFERENCES jobs(id), report TEXT NOT NULL, created INTEGER NOT NULL)`);
  const jobs = createGlobalJobs({store, publish}), active = new Map(); let closed = false;
  function start(body = {}) {
    if (closed) throw new TransferError(503, 'Transfer inspection is shutting down.');
    if (!body || typeof body !== 'object' || Array.isArray(body) || Object.keys(body).some(k => k !== 'browserKeys') ||
      (body.browserKeys !== undefined && (!Array.isArray(body.browserKeys) || body.browserKeys.length > 5000 || body.browserKeys.some(k => typeof k !== 'string' || !k.length || k.length > 350) || new Set(body.browserKeys).size !== body.browserKeys.length))) throw new TransferError(400, 'Supply browser key names only.');
    if (active.size) throw new TransferError(409, 'Workspace inspection is already running.');
    const id = jobs.startJob('Inspecting import and export coverage', 'Inspecting persistent modules', 1), controller = new AbortController();
    const task = {controller, done:null}; active.set(id, task);
    task.done = (async () => {
      // Let the start response and first SSE progress state reach the caller before metadata work.
      await new Promise(resolve => setImmediate(resolve));
      try {
        const report = await inspect({store, dir, browserKeys:body.browserKeys ?? null, signal:controller.signal,
          progress:count => jobs.stageJob(id, `Inspecting workspace (${count} entries checked)`, 0, 1)});
        controller.signal.throwIfAborted();
        store.tx(() => {
          store.run('INSERT INTO transfer_reports VALUES (?,?,?)', id, JSON.stringify(report), Date.now());
          jobs.endJob(id, 'completed', 'Coverage inspected', report.blockers.length ? 'Inspection finished. Backup readiness has unresolved requirements.' : null, 1);
          store.run('INSERT INTO notices VALUES (?,?,?,?,?,0)', randomUUID(), id, 'Import and export coverage inspected', 'Open the inspection report for coverage and unresolved requirements.', Date.now());
        });
      } catch (error) {
        jobs.endJob(id, controller.signal.aborted ? 'cancelled' : 'failed', controller.signal.aborted ? 'Cancelled' : 'Inspection failed',
          controller.signal.aborted ? null : error instanceof TransferError ? error.message : 'Workspace inspection could not finish. No content was changed.');
        store.run('INSERT INTO notices VALUES (?,?,?,?,?,0)', randomUUID(), id, controller.signal.aborted ? 'Coverage inspection cancelled' : 'Coverage inspection failed', 'No content was changed. Start a new inspection to retry.', Date.now());
      } finally { active.delete(id); publish(); }
    })();
    return {jobId:id};
  }
  return {
    start,
    report(id) { const row = store.get('SELECT report FROM transfer_reports WHERE job_id=?', id); if (!row) throw new TransferError(404, 'Inspection report is not available.'); return JSON.parse(row.report); },
    cancel(id) { const task = active.get(id); if (!task) return false; task.controller.abort(); return true; },
    async close() { closed = true; for (const task of active.values()) task.controller.abort(); await Promise.all([...active.values()].map(t => t.done)); },
  };
}

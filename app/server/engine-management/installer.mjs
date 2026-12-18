import { createHash, randomUUID } from 'node:crypto';
import { lstat, mkdir, realpath, rename, rm, stat, statfs, readdir } from 'node:fs/promises';
import { dirname, join, resolve, sep } from 'node:path';
import { createGlobalJobs } from '../audio-production/jobs.mjs';
import { downloadVerifiedArtifact } from './download-manager.mjs';

const safeId = value => /^[a-z0-9][a-z0-9._-]{0,79}$/.test(value ?? '');
const contained = (root, target) => { const relative = resolve(target).slice(resolve(root).length); return relative === '' || relative.startsWith(sep); };

export function createVerifiedInstaller({ store, root, catalog, registry, resourceManager = null, fetchFn, freeBytes = async path => { const info = await statfs(path); return Number(info.bavail) * Number(info.bsize); }, publish = () => {}, now = () => Date.now() }) {
  const jobs = store ? createGlobalJobs({ store, publish, now }) : null;
  if (store) {
    store.exec(`CREATE TABLE IF NOT EXISTS engine_operations (
      id TEXT PRIMARY KEY, job_id TEXT, catalog_id TEXT NOT NULL, version TEXT NOT NULL, kind TEXT NOT NULL,
      state TEXT NOT NULL, stage TEXT NOT NULL, done INTEGER, total INTEGER, detail TEXT,
      created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL
    ); CREATE INDEX IF NOT EXISTS engine_operations_state ON engine_operations(state,updated_at);`);
    store.run("UPDATE engine_operations SET state='interrupted',stage='Interrupted',detail='WanderHub stopped before this operation finished.',updated_at=? WHERE state IN ('queued','running')", now());
    store.run("UPDATE jobs SET state='interrupted',stage='Interrupted',detail='Installation stopped when WanderHub closed.',updated=? WHERE id IN (SELECT job_id FROM engine_operations WHERE state='interrupted' AND job_id IS NOT NULL) AND state IN ('running','queued')", now());
  }
  const active = new Map();
  const byId = id => catalog.find(item => item.id === id) ?? null;
  function plan(catalogId, version) {
    const entry = byId(catalogId);
    if (!entry) throw Object.assign(new Error('Catalog entry not found.'), { status: 404 });
    if (!entry.available) throw Object.assign(new Error('This artifact is currently unavailable.'), { status: 409 });
    if (!entry.supportedVersions.includes(version)) throw Object.assign(new Error('The requested version is not in the supported catalog.'), { status: 409 });
    if (!entry.artifact || entry.artifact.version !== version) throw Object.assign(new Error('This entry has no verified managed artifact download. Use its supported external installation path.'), { status: 409 });
    const artifact = entry.artifact;
    const material = JSON.stringify({ catalogId, version, url: artifact.url, filename: artifact.filename, bytes: artifact.bytes, sha256: artifact.sha256, dependencies: entry.dependencies });
    const planId = createHash('sha256').update(material).digest('hex');
    return Object.freeze({ planId, catalogId, name: entry.name, version, source: artifact.url, filename: artifact.filename,
      downloadBytes: artifact.bytes, installedBytes: entry.installedBytes ?? artifact.bytes, temporaryBytes: artifact.bytes,
      dependencies: entry.dependencies, requiredFreeBytes: artifact.bytes * 2, installRoot: resolve(root), license: entry.license,
      commercialEligibility: entry.commercialEligibility, operatingSystems: entry.operatingSystems, architectures: entry.architectures,
      artifact: Object.freeze({ ...artifact }) });
  }
  function saveOperation(id, jobId, entry, version, state, stage, done, total, detail = null) {
    store?.run(`INSERT INTO engine_operations(id,job_id,catalog_id,version,kind,state,stage,done,total,detail,created_at,updated_at)
      VALUES (?,?,?,?,'install',?,?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET state=excluded.state,stage=excluded.stage,done=excluded.done,total=excluded.total,detail=excluded.detail,updated_at=excluded.updated_at`,
      id,jobId,entry.id,version,state,stage,done,total,detail,now(),now());
  }
  async function install({ catalogId, version, confirmedPlanId, signal, onProgress = () => {} }) {
    const installPlan = plan(catalogId, version), entry = byId(catalogId);
    if (confirmedPlanId !== installPlan.planId) throw Object.assign(new Error('Confirm the current installation plan before downloading.'), { status: 400, plan: installPlan });
    if (active.has(catalogId)) throw Object.assign(new Error('An operation for this catalog entry is already running.'), { status: 409 });
    await mkdir(root, { recursive: true, mode: 0o700 });
    const realRoot = await realpath(root);
    const needed = await freeBytes(realRoot).catch(() => null);
    if (!Number.isFinite(needed)) throw Object.assign(new Error('Available storage could not be checked; installation is paused.'), { status: 409 });
    if (needed < installPlan.requiredFreeBytes) throw Object.assign(new Error('There is not enough free space for the download and temporary copy.'), { status: 409 });
    const targetDir = join(realRoot, entry.id, version), target = join(targetDir, entry.artifact.filename);
    if (!safeId(entry.id) || !safeId(version) || !contained(realRoot, target)) throw new Error('Catalog path is not safe.');
    const operationId = randomUUID(), controller = new AbortController();
    const lease = resourceManager?.acquire('model-installation', operationId) ?? { acquired: true };
    if (!lease.acquired) throw Object.assign(new Error('Wait for the active inference or media job to finish before installing a model.'), { status: 409, reason: lease.reason });
    if (signal?.aborted) controller.abort(); else signal?.addEventListener('abort', () => controller.abort(), { once: true });
    let jobId = null, operationSaved = false, backup = null;
    let promoted = false;
    active.set(catalogId, { controller, operationId, jobId });
    try {
      jobId = jobs?.startJob(`Installing ${entry.name}`, 'Checking requirements', installPlan.downloadBytes) ?? null;
      active.set(catalogId, { controller, operationId, jobId });
      saveOperation(operationId, jobId, entry, version, 'running', 'Queued', 0, installPlan.downloadBytes);
      operationSaved = true;
      const catalogDir = join(realRoot, entry.id);
      await mkdir(catalogDir, { recursive: true, mode: 0o700 });
      if ((await lstat(catalogDir)).isSymbolicLink()) throw new Error('Catalog installation directory cannot be a symbolic link.');
      await mkdir(targetDir, { recursive: true, mode: 0o700 });
      if ((await lstat(targetDir)).isSymbolicLink()) throw new Error('Version installation directory cannot be a symbolic link.');
      const tempDir = join(targetDir, '.install-' + operationId);
      const downloaded = await downloadVerifiedArtifact({ artifact: entry.artifact, destination: tempDir, fetchFn,
        signal: controller.signal, onProgress: p => { onProgress(p); jobs?.stageJob(jobId, 'Downloading', p.bytes, p.total); saveOperation(operationId,jobId,entry,version,'running','Downloading',p.bytes,p.total); } });
      jobs?.stageJob(jobId, 'Verifying', installPlan.downloadBytes, installPlan.downloadBytes); saveOperation(operationId,jobId,entry,version,'running','Verifying',installPlan.downloadBytes,installPlan.downloadBytes);
      const staged = downloaded.path;
      const existing = await lstat(target).catch(error => error.code === 'ENOENT' ? null : Promise.reject(error));
      if (existing && (!existing.isFile() || existing.isSymbolicLink())) throw new Error('The existing managed artifact is not a regular file; it was left untouched.');
      if (existing) { backup = target + '.previous-' + operationId; await rename(target, backup); }
      jobs?.stageJob(jobId, 'Installing', installPlan.downloadBytes, installPlan.downloadBytes); saveOperation(operationId,jobId,entry,version,'running','Installing',installPlan.downloadBytes,installPlan.downloadBytes);
      await rename(staged, target);
      promoted = true;
      await rm(tempDir, { recursive: true, force: true });
      let registered;
      store?.tx(() => {
        registered = registry.record({ catalogId: entry.id, version, path: target, ownership: 'managed', installedBytes: downloaded.bytes,
          integrityStatus: 'verified', runtimeStatus: 'stopped', dependencies: entry.dependencies, state: 'installed-unvalidated' });
        saveOperation(operationId,jobId,entry,version,'completed','Installed — Unvalidated',installPlan.downloadBytes,installPlan.downloadBytes);
        if (jobId) jobs?.endJob(jobId,'completed','Installed — Unvalidated',null,installPlan.downloadBytes);
      });
      if (backup) await rm(backup, { force: true }).catch(() => {});
      return { operationId, installation: registered, state: 'installed-unvalidated' };
    } catch (error) {
      await rm(join(targetDir, '.install-' + operationId), { recursive: true, force: true }).catch(() => {});
      if (promoted) await rm(target, { force: true }).catch(() => {});
      if (backup) await rename(backup, target).catch(() => {});
      const state = controller.signal.aborted ? 'cancelled' : 'failed';
      if (operationSaved) saveOperation(operationId,jobId,entry,version,state,state === 'cancelled' ? 'Cancelled' : 'Failed',null,null,String(error.message ?? 'Install failed.').slice(0,300));
      if (jobId) jobs?.endJob(jobId,state,state === 'cancelled' ? 'Cancelled' : 'Install failed',String(error.message ?? 'Install failed.').slice(0,300));
      throw error;
    } finally { active.delete(catalogId); if (resourceManager) resourceManager.release(operationId); publish(); }
  }
  async function recover() {
    const base = resolve(root);
    await mkdir(base, { recursive: true, mode: 0o700 });
    for (const entry of await readdir(base, { withFileTypes: true }).catch(() => [])) {
      if (!entry.isDirectory() || !safeId(entry.name)) continue;
      const versions = join(base, entry.name);
      for (const version of await readdir(versions, { withFileTypes: true }).catch(() => [])) {
        if (version.isDirectory() && /^\.install-[0-9a-f-]{36}$/.test(version.name))
          await rm(join(versions, version.name), { recursive: true, force: true }).catch(() => {});
      }
    }
    return store?.all('SELECT id,catalog_id,version,state,stage,detail,updated_at FROM engine_operations ORDER BY created_at DESC LIMIT 100') ?? [];
  }
  function cancel(catalogId) { const operation = active.get(catalogId); if (!operation) return false; operation.controller.abort(); return true; }
  return { plan, install, cancel, recover, active: () => [...active.entries()].map(([catalogId, op]) => ({ catalogId, operationId: op.operationId, jobId: op.jobId })) };
}

import { lstat, realpath, rm } from 'node:fs/promises';
import { isAbsolute, relative, resolve, sep } from 'node:path';
import { inspectRemoval } from './dependency-manager.mjs';

const within = (root, path) => { const rel = relative(resolve(root), resolve(path)); return rel === '' || (!isAbsolute(rel) && !rel.startsWith('..' + sep) && rel !== '..'); };

/** Remove only a managed regular file rooted in the configured installation directory. */
export async function uninstallManaged({ installation, root, registry, activeJobs = [], dependents = [], sharedBy = [], removeFile = rm }) {
  const decision = inspectRemoval({ installation, activeJobs, dependents, sharedBy });
  if (!decision.allowed) throw Object.assign(new Error(decision.reason), { status: 409, decision });
  if (!installation.actual_path) throw Object.assign(new Error('The managed installation has no recorded path.'), { status: 409 });
  const realRoot = await realpath(root), realPath = await realpath(installation.actual_path).catch(() => null);
  if (!realPath || !within(realRoot, realPath)) throw Object.assign(new Error('The recorded path is missing or outside WanderHub’s managed installation folder.'), { status: 409 });
  const [linkInfo, info] = await Promise.all([lstat(installation.actual_path), lstat(realPath)]);
  if (linkInfo.isSymbolicLink() || !linkInfo.isFile() || info.isSymbolicLink() || !info.isFile() || resolve(installation.actual_path) !== realPath)
    throw Object.assign(new Error('Generic removal only supports a regular verified managed artifact file, not a link or indirect path.'), { status: 409 });
  await removeFile(realPath, { force: false });
  return registry.markUninstalled(installation.id);
}

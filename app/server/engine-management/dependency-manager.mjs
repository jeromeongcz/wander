/** Explicit ownership/dependency policy. External and shared files are never removed by generic cleanup. */
export function inspectRemoval({ installation, activeJobs = [], dependents = [], sharedBy = [] } = {}) {
  if (!installation) return { allowed: false, reason: 'Installation record was not found.', remove: [], preserve: [] };
  if (activeJobs.length) return { allowed: false, reason: 'Stop or cancel the active engine and installation jobs first.', activeJobs, remove: [], preserve: [] };
  if (dependents.length) return { allowed: false, reason: 'Other installed entries still depend on this installation.', dependents, remove: [], preserve: [] };
  if (installation.ownership !== 'managed') return { allowed: false, reason: 'This installation is externally owned; WanderHub cannot remove its files.', remove: [], preserve: ['external installation'] };
  return { allowed: true, reason: null, remove: installation.actualPath ? [installation.actualPath] : [], preserve: ['catalog entry', 'voice profiles', 'references', 'generated recordings', 'approvals', ...sharedBy] };
}

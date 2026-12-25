import { MODULE_IDS } from './registry.mjs';

export const PACKAGE_LIMIT = 50 * 1024 ** 3;
// shortcut: all records travel as one JSON text and Node stops at 512 MB for one text. Split them over several files before raising this.
export const RECORDS_LIMIT = 400 * 1024 ** 2;
export class TransferError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}
const fail = message => { throw new TransferError(422, message); };
const object = value => !!value && typeof value === 'object' && !Array.isArray(value);
const keys = (value, allowed) => object(value) && Object.keys(value).every(key => allowed.includes(key));
const digest = value => typeof value === 'string' && /^[a-f0-9]{64}$/.test(value);
const id = value => typeof value === 'string' && /^[a-zA-Z0-9][a-zA-Z0-9._:-]{0,199}$/.test(value);

/** Portable archive path policy, applied on every OS, before any extraction or file creation. */
export function portablePath(value) {
  if (typeof value !== 'string' || !value || value.length > 240 || value !== value.normalize('NFC') || /[\\\x00-\x1f\x7f:<>"|?*]/.test(value) || value.startsWith('/')) fail('Package contains a non-portable path.');
  for (const part of value.split('/')) {
    if (!part || part === '.' || part === '..' || /[. ]$/.test(part) || /^(con|prn|aux|nul|conin\$|conout\$|com[1-9¹²³]|lpt[1-9¹²³])(?:\.|$)/i.test(part)) fail('Package contains a non-portable path.');
  }
  return value;
}

/** Pure bounded validation. This reads no files, writes no records and never approves anything. */
export function validateManifest(input, {maxFiles = 20_000, maxBytes = PACKAGE_LIMIT - 32 * 1024 ** 2 - 12, maxRecords = 100_000, maxEdges = 500_000} = {}) {
  if (!keys(input, ['format','version','kind','selection','createdAt','registryVersion','modules','files','records','approvals'])) fail('Invalid WanderHub manifest.');
  if (input.format !== 'wanderhub' || input.version !== 1 || input.registryVersion !== 1) fail('Unsupported WanderHub package version.');
  if (!['projects','discovery','workspace'].includes(input.kind) || !['all','specific'].includes(input.selection)) fail('Invalid package scope.');
  if (typeof input.createdAt !== 'string' || !/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/.test(input.createdAt) || !Number.isFinite(Date.parse(input.createdAt)) || new Date(input.createdAt).toISOString() !== input.createdAt) fail('Invalid package date.');
  if (!Array.isArray(input.modules) || !input.modules.length || new Set(input.modules).size !== input.modules.length || input.modules.some(m => !MODULE_IDS.includes(m))) fail('Invalid package modules.');
  if (input.kind === 'workspace' && input.selection === 'all' && MODULE_IDS.some(m => !input.modules.includes(m))) fail('Complete backup is missing persistent modules.');
  if (!Array.isArray(input.files) || input.files.length > maxFiles || !Array.isArray(input.records) || input.records.length > maxRecords || !Array.isArray(input.approvals) || input.approvals.length > maxRecords) fail('Package exceeds entry limits.');
  const paths = new Set(), exactPaths = new Set(); let bytes = 0;
  for (const file of input.files) {
    if (!keys(file, ['path','bytes','sha256','module']) || !input.modules.includes(file.module) || !digest(file.sha256) || !Number.isSafeInteger(file.bytes) || file.bytes < 0) fail('Invalid package file.');
    const path = portablePath(file.path), folded = path.toLowerCase();
    if (paths.has(folded)) fail('Package contains duplicate or case-colliding files.');
    paths.add(folded); exactPaths.add(path); bytes += file.bytes;
    if (!Number.isSafeInteger(bytes) || bytes > maxBytes) fail('Package exceeds byte limit.');
  }
  // A file cannot also be an ancestor directory of another file, regardless of host case sensitivity.
  for (const path of paths) {
    const parts = path.split('/'); parts.pop();
    while (parts.length) { if (paths.has(parts.join('/'))) fail('Package file paths conflict.'); parts.pop(); }
  }
  const records = new Map(); let edges = 0;
  for (const record of input.records) {
    if (!keys(record, ['key','module','dependencies']) || !id(record.key) || !input.modules.includes(record.module) || !Array.isArray(record.dependencies) || record.dependencies.some(d => !id(d)) || new Set(record.dependencies).size !== record.dependencies.length || records.has(record.key)) fail('Invalid or duplicate package record.');
    edges += record.dependencies.length;
    if (edges > maxEdges) fail('Package exceeds dependency limit.');
    records.set(record.key, record);
  }
  for (const record of records.values()) for (const dependency of record.dependencies) if (!records.has(dependency)) fail('Package contains a missing dependency.');
  const approved = new Set();
  for (const approval of input.approvals) {
    if (!keys(approval, ['key','basisSha256','assetPaths']) || !records.has(approval.key) || approved.has(approval.key) || !digest(approval.basisSha256) || !Array.isArray(approval.assetPaths) || approval.assetPaths.length > maxFiles || approval.assetPaths.some(p => !exactPaths.has(p))) fail('Invalid approval evidence.');
    approved.add(approval.key);
    edges += approval.assetPaths.length;
    if (edges > maxEdges) fail('Package exceeds evidence limit.');
  }
  return {version:1, files:paths.size, records:records.size, bytes, approvals:approved.size};
}

/** Caller supplies semantic dependencies (including JSON links), never only SQLite foreign keys. Cycles are valid. */
export function dependencyClosure(records, selected) {
  if (!Array.isArray(records) || records.length > 100_000 || !Array.isArray(selected) || !selected.length || selected.length > records.length) fail('Select valid records.');
  const byKey = new Map(); let edges = 0;
  for (const record of records) {
    if (!object(record) || !id(record.key) || byKey.has(record.key) || !Array.isArray(record.dependencies) || record.dependencies.some(d => !id(d))) fail('Invalid dependency graph.');
    edges += record.dependencies.length; if (edges > 500_000) fail('Dependency graph exceeds limits.');
    byKey.set(record.key, record);
  }
  const wanted = new Set(selected), queue = [...wanted], seen = new Set(), reasons = new Map();
  for (let at = 0; at < queue.length; at++) {
    const key = queue[at], record = byKey.get(key);
    if (!record) fail('Selection has a missing dependency.');
    if (seen.has(key)) continue;
    seen.add(key);
    for (const dependency of record.dependencies) {
      if (!seen.has(dependency) && !reasons.has(dependency)) { reasons.set(dependency, key); queue.push(dependency); }
    }
  }
  return [...seen].map(key => ({key, selected:wanted.has(key), requiredBy:wanted.has(key) ? null : reasons.get(key)}));
}

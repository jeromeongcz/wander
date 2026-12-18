import { randomUUID } from 'node:crypto';

export const INSTALL_STATES = Object.freeze([
  'available', 'awaiting-confirmation', 'queued', 'checking-requirements', 'downloading', 'verifying', 'installing',
  'installed-unvalidated', 'validating', 'ready', 'running', 'stopped', 'update-available', 'repair-required',
  'missing-files', 'failed', 'cancelled', 'interrupted', 'uninstalling', 'uninstalled',
]);

/** Backup metadata is historical on another host; never trust an imported path, integrity claim or readiness bit. */
export function restoredInstallationRow(row) {
  return { ...row, actual_path: null, integrity_status: 'unknown', runtime_status: 'unavailable', state: 'missing-files',
    last_error: 'Restored installation metadata must be checked against files and hardware on this computer.' };
}

export function createInstallationRegistry({ store, now = () => Date.now() }) {
  store.exec(`CREATE TABLE IF NOT EXISTS engine_installations (
    id TEXT PRIMARY KEY, catalog_id TEXT NOT NULL, installed_version TEXT NOT NULL,
    actual_path TEXT, ownership TEXT NOT NULL CHECK(ownership IN ('managed','external','voice-studio')),
    installed_bytes INTEGER, integrity_status TEXT NOT NULL DEFAULT 'unknown', installed_at INTEGER,
    runtime_status TEXT NOT NULL DEFAULT 'unknown', dependencies TEXT NOT NULL DEFAULT '[]',
    validation_evidence TEXT NOT NULL DEFAULT '{}', last_error TEXT, state TEXT NOT NULL DEFAULT 'installed-unvalidated',
    updated_at INTEGER NOT NULL, UNIQUE(catalog_id, installed_version)
  );
  CREATE INDEX IF NOT EXISTS engine_installations_catalog ON engine_installations(catalog_id,state);`);
  const decode = row => row ? { ...row, dependencies: JSON.parse(row.dependencies), validationEvidence: JSON.parse(row.validation_evidence) } : null;
  const list = catalogId => (catalogId
    ? store.all('SELECT * FROM engine_installations WHERE catalog_id=? ORDER BY installed_at DESC,id', catalogId)
    : store.all('SELECT * FROM engine_installations ORDER BY catalog_id,installed_at DESC,id')).map(decode);
  const get = id => decode(store.get('SELECT * FROM engine_installations WHERE id=?', id));
  function record(input) {
    if (!input || typeof input.catalogId !== 'string' || typeof input.version !== 'string' || !input.version.trim()) throw new TypeError('Installation catalog id and version are required.');
    if (!['managed', 'external', 'voice-studio'].includes(input.ownership)) throw new TypeError('Invalid installation ownership.');
    if (!INSTALL_STATES.includes(input.state ?? 'installed-unvalidated')) throw new TypeError('Invalid installation state.');
    const id = input.id ?? randomUUID(), at = now();
    store.run(`INSERT INTO engine_installations(id,catalog_id,installed_version,actual_path,ownership,installed_bytes,integrity_status,installed_at,runtime_status,dependencies,validation_evidence,last_error,state,updated_at)
      VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?) ON CONFLICT(catalog_id,installed_version) DO UPDATE SET
      actual_path=excluded.actual_path,ownership=excluded.ownership,installed_bytes=excluded.installed_bytes,
      integrity_status=excluded.integrity_status,installed_at=COALESCE(engine_installations.installed_at,excluded.installed_at),
      runtime_status=excluded.runtime_status,dependencies=excluded.dependencies,validation_evidence=excluded.validation_evidence,
      last_error=excluded.last_error,state=excluded.state,updated_at=excluded.updated_at`,
      id,input.catalogId,input.version,input.path ?? null,input.ownership,input.installedBytes ?? null,input.integrityStatus ?? 'unknown',
      input.installedAt ?? at,input.runtimeStatus ?? 'unknown',JSON.stringify(input.dependencies ?? []),JSON.stringify(input.validationEvidence ?? {}),
      input.lastError ?? null,input.state ?? 'installed-unvalidated',at);
    return list(input.catalogId).find(item => item.installed_version === input.version);
  }
  function update(id, fields) {
    const current = get(id);
    if (!current) throw Object.assign(new Error('Installation record not found.'), { status: 404 });
    if (fields.state && !INSTALL_STATES.includes(fields.state)) throw new TypeError('Invalid installation state.');
    store.run(`UPDATE engine_installations SET actual_path=?,installed_bytes=?,integrity_status=?,runtime_status=?,dependencies=?,validation_evidence=?,last_error=?,state=?,updated_at=? WHERE id=?`,
      fields.path === undefined ? current.actual_path : fields.path,
      fields.installedBytes === undefined ? current.installed_bytes : fields.installedBytes,
      fields.integrityStatus ?? current.integrity_status, fields.runtimeStatus ?? current.runtime_status,
      JSON.stringify(fields.dependencies ?? current.dependencies),JSON.stringify(fields.validationEvidence ?? current.validationEvidence),
      fields.lastError === undefined ? current.last_error : fields.lastError,fields.state ?? current.state,now(),id);
    return get(id);
  }
  function markUninstalled(id) {
    const current = get(id);
    if (!current) return null;
    return update(id,{ path:null,installedBytes:0,integrityStatus:'removed',runtimeStatus:'unavailable',lastError:null,state:'uninstalled',validationEvidence:{} });
  }
  return { list, get, record, update, markUninstalled };
}

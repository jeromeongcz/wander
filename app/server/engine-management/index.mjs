import { ENGINE_CATALOG } from './catalog.mjs';
import { createInstallationRegistry } from './installation-registry.mjs';
import { assessCompatibility } from './compatibility.mjs';
import { detectHardware } from './hardware-detection.mjs';
import { createVerifiedInstaller } from './installer.mjs';
import { voiceStudioInstaller } from './voicestudio-installers.mjs';
import { createEngineRegistry } from '../audio-production/engines/registry.mjs';
import { zonos3Adapter } from '../audio-production/engines/zonos3-adapter.mjs';
import { createVoiceStudioConnection, discoverLocalVoiceStudio } from '../audio-production/engines/voicestudio/connection.mjs';
import { voiceStudioAdapter } from '../audio-production/engines/voicestudio/adapter.mjs';
import { createHash, randomUUID } from 'node:crypto';
import { createGlobalJobs } from '../audio-production/jobs.mjs';

export function createEngineManager({ store, dir, voiceEngines, recognizer, publish = () => {}, hostReader = detectHardware, voiceStudio = {} }) {
  const installations = createInstallationRegistry({ store });
  const installer = createVerifiedInstaller({ store, root: `${dir}/managed-models`, catalog: ENGINE_CATALOG, registry: installations, resourceManager: voiceEngines.resourceManager ?? null, publish });
  const savedValue = store.get("SELECT value FROM audio_production_settings WHERE key='voicestudioBaseUrl'")?.value;
  let savedAddress;
  try { savedAddress = savedValue ? JSON.parse(savedValue) : null; } catch { savedAddress = null; }
  let currentConnection, connectionError = null;
  try { currentConnection = createVoiceStudioConnection({ ...voiceStudio, ...(savedAddress ? { baseUrl: savedAddress } : {}) }); }
  catch (error) { connectionError = String(error.message ?? 'Invalid VoiceStudio address.'); }
  // Keep this object stable for the voice and narration services when the local address changes.
  const methods = ['health','models','modelCatalog','installStatus','engineStatus','profiles','assertProfileMatches',
    'assertModelActive','installModel','cancelModelInstall','removeModel','voices','speak','createProfile','deleteProfile','transcribe','profileAudio'];
  const connection = Object.freeze({
    get baseUrl() { return currentConnection?.baseUrl ?? null; },
    ...Object.fromEntries(methods.map(method => [method, (...args) => {
      if (!currentConnection) throw Object.assign(new Error(connectionError ?? 'VoiceStudio is not configured.'), { status: 409 });
      return currentConnection[method](...args);
    }]))
  });
  const adapters = [zonos3Adapter(voiceEngines.zonos3), voiceStudioAdapter(connection)];
  const engines = createEngineRegistry(adapters);
  const jobs = createGlobalJobs({ store, publish });
  store.exec(`CREATE TABLE IF NOT EXISTS external_model_catalog(
    repo_id TEXT PRIMARY KEY, metadata TEXT NOT NULL, first_seen INTEGER NOT NULL, last_seen INTEGER NOT NULL, upstream_available INTEGER NOT NULL DEFAULT 1)`);
  store.run("UPDATE engine_operations SET state='interrupted',stage='Interrupted',detail='WanderHub stopped during the VoiceStudio model operation.',updated_at=? WHERE kind IN ('external-install','external-remove') AND state='running'", Date.now());
  store.run("UPDATE jobs SET state='interrupted',stage='Interrupted',detail='WanderHub stopped during the VoiceStudio model operation.',updated=? WHERE state='running' AND id IN (SELECT job_id FROM engine_operations WHERE kind IN ('external-install','external-remove') AND state='interrupted')", Date.now());
  const externalOperations = new Map();
  let externalEngineStatus = null;
  const externalModels = async () => {
    if (!connection) throw Object.assign(new Error('VoiceStudio is not configured.'), { status: 409 });
    const state = await connection.health();
    if (!(state.status === 'ok' || state.healthy === true)) throw Object.assign(new Error('VoiceStudio is not ready.'), { status: 409 });
    return (await connection.modelCatalog()).models;
  };
  function connectionSettings() {
    return { baseUrl: connection.baseUrl, configured: !!savedAddress, detail: connectionError };
  }
  async function connectVoiceStudio(baseUrl) {
    if (typeof baseUrl !== 'string' || !baseUrl.trim() || baseUrl.length > 200)
      throw Object.assign(new Error('Enter a loopback VoiceStudio address.'), { status: 400 });
    const busy = () => externalOperations.size || store.get("SELECT 1 FROM jobs WHERE state IN ('running','queued') AND (name LIKE '%voice%' OR name LIKE '%VoiceStudio%' OR name LIKE '%Narrat%') LIMIT 1");
    if (busy()) throw Object.assign(new Error('Wait for active voice jobs before changing VoiceStudio.'), { status: 409 });
    let candidate;
    try { candidate = createVoiceStudioConnection({ ...voiceStudio, baseUrl: baseUrl.trim() }); }
    catch (error) { throw Object.assign(new Error(error.message), { status: 400 }); }
    let health;
    try { health = await candidate.health(); }
    catch (error) {
      if (error.status === 503) throw Object.assign(new Error('VoiceStudio is starting. Try again when its local backend is ready.'), { status: 409 });
      throw Object.assign(new Error('VoiceStudio could not be reached. Open VoiceStudio on this computer and check its local API address.'), { status: 409 });
    }
    if (!(health.status === 'ok' || health.healthy === true))
      throw Object.assign(new Error('VoiceStudio is starting. Try again when its local backend is ready.'), { status: 409 });
    if (busy()) throw Object.assign(new Error('A voice job started while connecting. Try again when it finishes.'), { status: 409 });
    store.run("INSERT INTO audio_production_settings(key,value) VALUES('voicestudioBaseUrl',?) ON CONFLICT(key) DO UPDATE SET value=excluded.value", JSON.stringify(candidate.baseUrl));
    savedAddress = candidate.baseUrl; currentConnection = candidate; connectionError = null;
    externalModelsCache = []; externalEngineStatus = null;
    publish();
    return { baseUrl: candidate.baseUrl, configured: true, detail: null };
  }
  const repoIdOf = item => typeof item.repo_id === 'string' ? item.repo_id : '';
  function rememberExternalModels(models) {
    const at = Date.now(), seen = new Set();
    store.tx(() => {
      for (const item of models) {
        const repoId = repoIdOf(item); if (!repoId) continue; seen.add(repoId);
        const { installed, incomplete, size_on_disk_bytes, license_acceptance, ...permanent } = item;
        store.run(`INSERT INTO external_model_catalog(repo_id,metadata,first_seen,last_seen,upstream_available) VALUES (?,?,?, ?,1)
          ON CONFLICT(repo_id) DO UPDATE SET metadata=excluded.metadata,last_seen=excluded.last_seen,upstream_available=1`, repoId, JSON.stringify(permanent), at, at);
      }
      for (const row of store.all('SELECT repo_id FROM external_model_catalog')) if (!seen.has(row.repo_id)) store.run('UPDATE external_model_catalog SET upstream_available=0 WHERE repo_id=?', row.repo_id);
    });
  }
  function permanentExternalCatalog(live = null) {
    if (live) rememberExternalModels(live);
    const liveById = new Map((live ?? []).map(item => [repoIdOf(item), item]));
    return store.all('SELECT repo_id,metadata,upstream_available FROM external_model_catalog ORDER BY repo_id').map(row => {
      try { return { ...JSON.parse(row.metadata), ...(liveById.get(row.repo_id) ?? { installed: false, incomplete: false, size_on_disk_bytes: 0 }), repo_id: row.repo_id, catalog_available: !!row.upstream_available }; }
      catch { return { repo_id: row.repo_id, name: row.repo_id, catalog_available: false }; }
    });
  }
  function modelPlan(repoId, action) {
    if (!['install', 'remove'].includes(action) || typeof repoId !== 'string') throw Object.assign(new Error('Choose a VoiceStudio model and action.'), { status: 400 });
    const item = externalModelsCache?.find(model => repoIdOf(model) === repoId);
    if (!item) throw Object.assign(new Error('Refresh the VoiceStudio model catalog and choose a listed model.'), { status: 409 });
    if (action === 'install' && item.supported === false) throw Object.assign(new Error('VoiceStudio does not currently support installing this model.'), { status: 409 });
    if (action === 'remove' && item.installed !== true) throw Object.assign(new Error('This model is not installed in VoiceStudio.'), { status: 409 });
    const activeModel = typeof externalEngineStatus?.tts?.active_model === 'string' ? externalEngineStatus.tts.active_model : '';
    const activeEngine = externalEngineStatus?.tts?.active ?? null;
    const activeKnown = !!activeModel && typeof activeEngine === 'string';
    const isActive = !!activeModel && (activeModel.includes(repoId) || activeModel.includes(repoId.split('/').pop()));
    const material = { repoId, action, revision: item.revision ?? item.revision_for ?? null, size: item.size_bytes ?? item.download_size_bytes ?? (Number.isFinite(item.size_gb) ? Math.round(item.size_gb * 1024 ** 3) : null),
      activeModel, activeEngine, license: item.license_info ?? null, acceptance: item.license_acceptance ?? null, dependencies: item.license_dependencies ?? [], target: 'local' };
    const planId = createHash('sha256').update(JSON.stringify(material)).digest('hex');
    const refs = store.get("SELECT count(*) AS n FROM voice_profile_versions WHERE model_id=?", repoId)?.n ?? 0;
    return { planId, action, repoId, name: item.name ?? item.display_name ?? repoId, version: material.revision,
      downloadBytes: material.size, downloadSizeApproximate: item.size_bytes == null && item.download_size_bytes == null,
      installedBytes: Number.isFinite(item.size_on_disk_bytes) ? item.size_on_disk_bytes : null,
      source: item.hf_repo ? `VoiceStudio catalog · ${item.hf_repo}` : 'VoiceStudio managed model catalog',
      installLocation: 'VoiceStudio-managed model directory (exact path is not exposed by its API)',
      active: isActive, activeKnown, activeEngine,
      compatibility: { platforms: item.platforms ?? null, supported: item.supported ?? null },
      license: material.license, licenseAcceptance: item.license_acceptance ?? null,
      licenseDependenciesComplete: item.license_dependencies_complete ?? null,
      dependencies: material.dependencies, installed: item.installed === true, incomplete: item.incomplete === true, references: refs,
      consequence: action === 'remove' ? 'VoiceStudio will remove its managed model files. WanderHub voice versions, references, generated samples, narration takes and approvals remain stored; generation remains unavailable until this model is installed again.'
        : item.incomplete ? 'VoiceStudio will repair this incomplete cached model using its supported installer. WanderHub will not activate or switch models.'
          : 'VoiceStudio will download and install this catalog model. WanderHub will not activate it automatically.' };
  }
  let externalModelsCache = [];
  async function refreshExternalModels() {
    if (!connection) throw Object.assign(new Error('VoiceStudio is not configured.'), { status: 409 });
    const [models, engines] = await Promise.all([externalModels(), connection.engineStatus()]);
    externalModelsCache = models; externalEngineStatus = engines; rememberExternalModels(models); return externalModelsCache;
  }
  async function externalModelAction({ repoId, action, planId, confirm, licenseAcknowledged } = {}) {
    if (confirm !== true) throw Object.assign(new Error('Confirm this VoiceStudio model operation first.'), { status: 400 });
    if (!connection) throw Object.assign(new Error('VoiceStudio is not configured.'), { status: 409 });
    await refreshExternalModels();
    const plan = modelPlan(repoId, action);
    if (planId !== plan.planId) throw Object.assign(new Error('The model details changed. Review and confirm the current plan.'), { status: 409, plan });
    if (action === 'remove' && plan.active) throw Object.assign(new Error('VoiceStudio currently selects this model. Switch its active model in VoiceStudio and refresh before uninstalling; WanderHub will not interrupt another service’s active model.'), { status: 409, plan });
    if (action === 'remove' && !plan.activeKnown) throw Object.assign(new Error('VoiceStudio did not report its active model. Uninstallation is paused because active use could not be checked.'), { status: 409, plan });
    if (action === 'install' && licenseAcknowledged !== true) throw Object.assign(new Error('Review the model and dependency license disclosures, then confirm the terms before downloading.'), { status: 400 });
    if (externalOperations.has(repoId)) throw Object.assign(new Error('A VoiceStudio operation for this model is already active.'), { status: 409 });
    const opId = randomUUID();
    const lease = voiceEngines.resourceManager?.acquire('model-installation', opId) ?? { acquired: true };
    if (!lease.acquired) throw Object.assign(new Error('Wait for the active voice, recognition or media job to finish before changing VoiceStudio models.'), { status: 409 });
    const jobId = jobs.startJob(`${action === 'install' ? 'Installing' : 'Removing'} ${plan.name}`, action === 'install' ? 'Starting VoiceStudio install' : 'Removing VoiceStudio model', plan.downloadSizeApproximate ? null : plan.downloadBytes ?? null);
    store.run(`INSERT INTO engine_operations(id,job_id,catalog_id,version,kind,state,stage,done,total,detail,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`,
      opId, jobId, `voicestudio:${repoId}`, String(plan.version ?? 'catalog'), `external-${action}`, 'running', 'Starting', 0, plan.downloadBytes, null, Date.now(), Date.now());
    externalOperations.set(repoId, { jobId, opId, action, cancelled: false });
    const heartbeat = setInterval(() => voiceEngines.resourceManager?.heartbeat(opId), 10_000);
    void (async () => {
      try {
        if (action === 'install') await connection.installModel({ repoId, confirmed: true, target: 'local' });
        else await connection.removeModel({ repoId, confirmed: true });
        if (action === 'install') {
          // The upstream install endpoint is asynchronous. Poll its supported status endpoint until its job settles.
          for (let i = 0; i < 180; i++) {
            const entries = await connection.installStatus();
            const current = entries.find(job => job.repo_id === repoId || job.model_id === repoId);
            if (current) {
              const stage = String(current.phase ?? current.stage ?? current.status ?? 'Installing');
              const done = Number.isFinite(current.bytes_done) ? current.bytes_done : Number.isFinite(current.bytes_downloaded) ? current.bytes_downloaded : Number.isFinite(current.done) ? current.done : 0;
              const total = Number.isFinite(current.total_bytes) ? current.total_bytes : Number.isFinite(current.total) ? current.total : null;
              jobs.stageJob(jobId, stage, done, total);
              store.run("UPDATE engine_operations SET stage=?,done=?,total=?,updated_at=? WHERE id=?", stage, done, total, Date.now(), opId);
              if (['failed','error','cancelled','completed','complete','ready','installed'].includes(String(current.status ?? current.state ?? '').toLowerCase())) {
                if (['failed','error'].includes(String(current.status ?? current.state).toLowerCase())) throw new Error(String(current.error ?? current.detail ?? 'VoiceStudio model installation failed.'));
                if (['cancelled'].includes(String(current.status ?? current.state).toLowerCase())) throw Object.assign(new Error('VoiceStudio model installation was cancelled.'), { cancelled: true });
                break;
              }
            } else {
              await refreshExternalModels();
              if (externalOperations.get(repoId)?.cancelled) throw Object.assign(new Error('VoiceStudio model installation was cancelled.'), { cancelled: true });
              if (externalModelsCache.find(item => repoIdOf(item) === repoId)?.installed === true) break;
            }
            await new Promise(resolve => setTimeout(resolve, 2000));
          }
        }
        await refreshExternalModels();
        const after = externalModelsCache.find(item => repoIdOf(item) === repoId);
        if (action === 'install' && after?.installed !== true) throw new Error('VoiceStudio did not report this model as installed after the operation.');
        if (action === 'remove' && after?.installed === true) throw new Error('VoiceStudio still reports this model as installed.');
        jobs.endJob(jobId, 'completed', action === 'install' ? 'Installed — not activated' : 'Removed');
        store.run("UPDATE engine_operations SET state='completed',stage=?,detail=NULL,updated_at=? WHERE id=?", action === 'install' ? 'Installed — not activated' : 'Removed', Date.now(), opId);
      } catch (error) {
        const state = error.cancelled ? 'cancelled' : 'failed';
        const detail = String(error.message ?? 'VoiceStudio model operation failed.').slice(0, 300);
        jobs.endJob(jobId, state, state === 'cancelled' ? 'Cancelled' : 'Operation failed', detail);
        store.run('UPDATE engine_operations SET state=?,stage=?,detail=?,updated_at=? WHERE id=?', state, state === 'cancelled' ? 'Cancelled' : 'Failed', detail, Date.now(), opId);
      } finally { clearInterval(heartbeat); externalOperations.delete(repoId); voiceEngines.resourceManager?.release(opId); publish(); }
    })();
    return { jobId, operationId: opId, state: 'running' };
  }
  async function cancelExternalModel(repoId) {
    const operation = externalOperations.get(repoId);
    if (!operation || operation.action !== 'install') throw Object.assign(new Error('No VoiceStudio model installation is running.'), { status: 409 });
    await connection.cancelModelInstall({ repoId, target: 'local' });
    operation.cancelled = true;
    return { cancelling: true, jobId: operation.jobId };
  }

  async function list() {
      const [host, stored, engineStates, recognition] = await Promise.all([
      hostReader({ storagePath: dir }), Promise.resolve(installations.list()), engines.list(), recognizer.status().catch(error => ({ ready: false, detail: String(error.message ?? 'Recognition status unavailable.') })),
    ]);
    const byEngine = new Map(engineStates.map(item => [item.id, item]));
    const engineStatus = byEngine.get('zonos3')?.status;
    const localStatus = connection ? byEngine.get('voicestudio')?.status : { state: 'invalid-address', detail: connectionError };
    let externalModels = [], externalVoices = [], externalCatalog = null, externalInstallStatus = [], externalDiscoveryError = null;
    if (connection && localStatus?.state === 'connected') {
      const [models, voices, catalog, installs] = await Promise.allSettled([connection.models(), connection.voices(), connection.modelCatalog(), connection.installStatus()]);
      if (models.status === 'fulfilled') externalModels = models.value; else externalDiscoveryError = String(models.reason?.message ?? 'Model discovery failed.');
      if (voices.status === 'fulfilled') externalVoices = voices.value; else externalDiscoveryError ??= String(voices.reason?.message ?? 'Voice discovery failed.');
      if (catalog.status === 'fulfilled') { externalModelsCache = catalog.value.models; rememberExternalModels(externalModelsCache); externalCatalog = { ...catalog.value, models: permanentExternalCatalog(externalModelsCache) }; } else externalDiscoveryError ??= String(catalog.reason?.message ?? 'Catalog discovery failed.');
      if (installs.status === 'fulfilled') externalInstallStatus = installs.value; else externalDiscoveryError ??= String(installs.reason?.message ?? 'Installation status could not be read.');
    }
    return {
      host,
      voiceStudioInstaller: voiceStudioInstaller(host.platform, host.architecture),
      voiceStudioConnection: connectionSettings(),
      externalDiscovery: { state: localStatus?.state ?? 'unknown', models: externalModels, voices: externalVoices,
        catalog: externalCatalog ?? { target: 'local', models: permanentExternalCatalog(), total_installed_bytes: null }, installStatus: externalInstallStatus, error: externalDiscoveryError },
      engines: engineStates,
      entries: ENGINE_CATALOG.map(entry => {
        const installationRecords = stored.filter(record => record.catalog_id === entry.id);
        const validation = installationRecords.map(record => record.validationEvidence)
          .find(evidence => evidence?.catalogVersion === entry.supportedVersions[0] && evidence?.hostFingerprint === host.fingerprint);
        let legacyState = null;
        if (entry.id === 'zonos3') legacyState = engineStatus?.state === 'ready' ? 'ready' : engineStatus?.state === 'unsupported' ? 'incompatible' : 'available';
        if (entry.id === 'whisper-small') legacyState = recognition.model?.installed ? 'ready' : 'available';
        if (entry.id === 'voicestudio-local') legacyState = localStatus?.state === 'connected' ? 'running' : localStatus?.state ?? 'available';
        return { ...entry, compatibility: assessCompatibility(entry, host, { validation }), installationRecords, state: installationRecords[0]?.state ?? legacyState ?? 'available' };
      }),
      installationRecords: stored,
      operations: store.all('SELECT id,catalog_id,version,kind,state,stage,done,total,detail,created_at,updated_at FROM engine_operations ORDER BY created_at DESC LIMIT 100'),
    };
  }
  return { list, connectVoiceStudio, connectionSettings,
    discoverVoiceStudio: () => discoverLocalVoiceStudio({ fetchFn: voiceStudio.fetchFn ?? fetch }),
    host: () => hostReader({ storagePath: dir }), installations, installer, engines, voiceStudio: connection,
    modelPlan: async (repoId, action) => { await refreshExternalModels(); return modelPlan(repoId, action); },
    modelAction: externalModelAction, cancelModel: cancelExternalModel };
}

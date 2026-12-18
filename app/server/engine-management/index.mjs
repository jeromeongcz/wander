import { ENGINE_CATALOG } from './catalog.mjs';
import { createInstallationRegistry } from './installation-registry.mjs';
import { assessCompatibility } from './compatibility.mjs';
import { detectHardware } from './hardware-detection.mjs';
import { createVerifiedInstaller } from './installer.mjs';
import { createEngineRegistry } from '../audio-production/engines/registry.mjs';
import { zonos3Adapter } from '../audio-production/engines/zonos3-adapter.mjs';
import { createVoiceStudioConnection } from '../audio-production/engines/voicestudio/connection.mjs';
import { voiceStudioAdapter } from '../audio-production/engines/voicestudio/adapter.mjs';

export function createEngineManager({ store, dir, voiceEngines, recognizer, publish = () => {}, hostReader = detectHardware, voiceStudio = {} }) {
  const installations = createInstallationRegistry({ store });
  const installer = createVerifiedInstaller({ store, root: `${dir}/managed-models`, catalog: ENGINE_CATALOG, registry: installations, resourceManager: voiceEngines.resourceManager ?? null, publish });
  let connection, connectionError = null;
  try { connection = createVoiceStudioConnection(voiceStudio); }
  catch (error) { connectionError = String(error.message ?? 'Invalid VoiceStudio address.'); }
  const adapters = [zonos3Adapter(voiceEngines.zonos3)];
  if (connection) adapters.push(voiceStudioAdapter(connection));
  const engines = createEngineRegistry(adapters);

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
      if (catalog.status === 'fulfilled') externalCatalog = catalog; else externalDiscoveryError ??= String(catalog.reason?.message ?? 'Catalog discovery failed.');
      if (installs.status === 'fulfilled') externalInstallStatus = installs.value; else externalDiscoveryError ??= String(installs.reason?.message ?? 'Installation status could not be read.');
    }
    return {
      host,
      externalDiscovery: { state: localStatus?.state ?? 'unknown', models: externalModels, voices: externalVoices,
        catalog: externalCatalog, installStatus: externalInstallStatus, error: externalDiscoveryError },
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
  return { list, host: () => hostReader({ storagePath: dir }), installations, installer, engines, voiceStudio: connection };
}

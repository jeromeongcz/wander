/** VoiceStudio's optional API adapter. All support is capability-gated and runtime availability is queried live. */
export function voiceStudioAdapter(connection) {
  return Object.freeze({
    id: 'voicestudio',
    capabilities: async () => Object.freeze({ speechGeneration: true, voiceDiscovery: true, modelDiscovery: true, modelManagement: true,
      voiceCloning: true, voiceDesign: true, referenceTranscript: true, cancellation: false,
      notes: 'Capabilities must be confirmed for the selected installed model before showing generation controls.' }),
    status: async () => {
      try { const health = await connection.health(); return { state: health.status === 'ok' || health.healthy === true ? 'connected' : 'starting', health }; }
      catch (error) { return { state: 'disconnected', detail: String(error.message ?? 'VoiceStudio is unavailable.') }; }
    },
    models: () => connection.models(),
    modelCatalog: () => connection.modelCatalog(),
    installStatus: () => connection.installStatus(),
    installModel: request => connection.installModel(request),
    cancelModelInstall: request => connection.cancelModelInstall(request),
    removeModel: request => connection.removeModel(request),
    voices: () => connection.voices(),
    generate: request => connection.speak(request),
    transcribe: request => connection.transcribe(request),
  });
}

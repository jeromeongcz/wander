/** Permanent, host-independent catalog. Installed state belongs in installation-registry.mjs. */
const row = value => Object.freeze({
  supportedVersions: Object.freeze([]), dependencies: Object.freeze([]), operatingSystems: Object.freeze([]),
  architectures: Object.freeze([]), capabilities: Object.freeze([]), languages: Object.freeze([]),
  downloadBytes: null, installedBytes: null, temporaryBytes: null, minimumRamBytes: null, minimumVramBytes: null,
  cpuRequirements: null, gpuRequirements: null, requiredAcceleration: null,
  license: 'Unknown', commercialEligibility: 'unknown', maintenance: 'supported', available: true,
  installationMethod: 'manual', artifact: null, ...value,
});

/** Only entries with verified identity/source are listed here. New model candidates need per-artifact/license review. */
export const ENGINE_CATALOG = Object.freeze([
  row({
    id: 'zonos3', name: 'ZONOS3-Mini', description: 'Existing optional MLX voice-cloning engine.', classification: 'engine',
    upstream: 'https://github.com/Zyphra/ZONOS3-Mini', supportedVersions: ['77a3bafdeb2eb2b99d1c15d2bf3339b6062bfc74'],
    artifactSource: 'https://github.com/Zyphra/ZONOS3-Mini.git', operatingSystems: ['darwin'], architectures: ['arm64'],
    capabilities: ['speech-generation', 'voice-cloning'], languages: ['en'], license: 'MIT code; Apache-2.0 weights',
    commercialEligibility: 'review-required', installationMethod: 'managed-existing-installer', available: true,
  }),
  row({
    id: 'whisper-small', name: 'Whisper Small (multilingual)', description: 'Existing whisper.cpp word-timestamp recognition model.', classification: 'model',
    upstream: 'https://github.com/ggml-org/whisper.cpp', supportedVersions: ['ggml-small.bin'],
    artifactSource: 'https://huggingface.co/ggerganov/whisper.cpp/resolve/main/ggml-small.bin', operatingSystems: ['darwin', 'win32', 'linux'],
    architectures: ['arm64', 'x64'], capabilities: ['speech-recognition', 'word-timestamps'], languages: ['multilingual'],
    downloadBytes: 487601967, installedBytes: 487601967, license: 'MIT code; OpenAI Whisper model license',
    commercialEligibility: 'review-required', installationMethod: 'legacy-managed', available: true,
  }),
  row({
    id: 'voicestudio-local', name: 'VoiceStudio local service', description: 'Optional independently installed loopback inference service.', classification: 'runtime',
    upstream: 'https://github.com/debpalash/VoiceStudio', supportedVersions: ['0.6.1'], artifactSource: null,
    operatingSystems: ['darwin', 'win32', 'linux'], architectures: ['arm64', 'x64'],
    capabilities: ['speech-generation', 'voice-discovery', 'model-discovery'], languages: [],
    license: 'AGPL-3.0-only application; model licenses vary', commercialEligibility: 'review-required',
    installationMethod: 'independent-installation', available: true,
  }),
]);

export const catalogById = id => ENGINE_CATALOG.find(entry => entry.id === id) ?? null;

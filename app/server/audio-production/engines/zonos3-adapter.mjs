/** Backward-compatible adapter over the current Zonos implementation; it does not change inference semantics. */
export function zonos3Adapter(engine) {
  return Object.freeze({
    id: 'zonos3',
    capabilities: async () => Object.freeze({ speechGeneration: true, voiceCloning: true, voiceDesign: false, referenceTranscript: true,
      language: ['en'], emotion: false, delivery: false, speed: false, targetDuration: false, seed: true }),
    status: () => engine.status(),
    generate: request => engine.synthesize(request),
  });
}

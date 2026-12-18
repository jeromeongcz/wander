# Unified audio architecture

## Phase 1 foundation

WanderHub remains the owner of projects, voice profiles, references, generated media, approvals and timelines. Engines provide inference only. `app/server/audio-production/engines/registry.mjs` defines an optional adapter registry; an unavailable adapter is reported without preventing the existing engine from working. The current Zonos implementation is wrapped by `zonos3-adapter.mjs`; its generation behavior remains in the existing code. `voicestudio/` is an independent loopback API client and adapter.

The server-side engine manager in `app/server/engine-management/index.mjs` combines catalog metadata, host facts, compatibility assessments, installation records, operation history and live external discovery. The permanent catalog in `catalog.mjs` is static and host-independent. `installation-registry.mjs` records machine-local files and validation state in SQLite. Imported installation rows lose their local path/readiness claims and become `missing-files` until checked on the receiving host.

`resource-manager.mjs` limits managed heavy operations and delegates to WanderHub's existing cross-process heavy lock. It is integrated into the existing Zonos inference/installation and the generic verified installer. It does not claim control over independently running VoiceStudio processes or Whisper CLI lifecycle beyond existing locking.

## Phase 1 non-goals and limitations

There is no model-manager UI, model selector, generic candidate catalog, model-weight download in this phase, VoiceStudio process installer/supervisor, remote VoiceStudio exposure, or hardware inference validation. Existing Whisper Small and Zonos workflows remain authoritative and are not silently replaced. VoiceStudio may be independently installed and connected through `http://127.0.0.1:3900`; API/model lifecycle details require the pinned upstream contract and installed upstream service.

## Planned boundaries

Phase 2 may add voice model and profile lifecycle while preserving current production records. Phase 3 may extend recognition and caption evidence. Phase 4 may add manager UI and storage controls. Every new persistent table/file needs transfer registration, migration and restore validation before it is treated as portable or ready.

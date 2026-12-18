# Audio model storage management

WanderHub stores verified whisper.cpp model files under its workspace `models/whisper` directory by default. The Engine Manager can relocate those managed model files to a new absolute folder on another volume. It checks the destination volume, refuses an existing target, verifies every source and copied artifact against the pinned size and SHA-256, stages beside the destination, claims the final folder exclusively, switches local paths and records in a database transaction, then removes only the verified source files. If a move stops before the registry switch, source files remain in place and the incomplete destination is not registered. A small partial folder may require manual removal after an interrupted process.

The engine-management installer uses the workspace `managed-models` root. VoiceStudio owns its own model directory; its supported API may report installed model sizes, but does not expose a relocatable managed path. WanderHub does not move VoiceStudio-owned or generic shared dependency files.

The Engine Manager Storage view sums known installed recognition-model bytes, managed-installation registry byte counts for entries with a local path, and VoiceStudio model sizes when the connected service reports them. Unknown service sizes remain unknown. Restored installation metadata is not counted as a local installation because restore clears paths and marks records `missing-files`.

Free disk space is read for the WanderHub workspace filesystem. This is not a complete inventory of all media, caches, or files owned by external engines. Model downloads continue to use their existing per-operation disk-space checks and confirmation details.

## Deferred operations

The UI offers relocation only for WanderHub-managed Whisper model files. Relocation requires a new unused folder whose parent exists. If an external volume disconnects, the existing catalog remains, local files report missing, and no automatic model switch occurs. The current backend does not provide a verified shared-cache cleanup API, so the UI does not expose “Clear cache”. Safe cache cleanup requires dependency-aware shared-cache ownership. Users can use the existing model removal workflows, which preserve projects, approved audio, voice profiles, and the permanent model catalog.

VoiceStudio-owned files must be managed through the VoiceStudio API. WanderHub does not directly delete or relocate its internal files.

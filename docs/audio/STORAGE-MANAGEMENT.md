# Audio model storage management

WanderHub stores verified whisper.cpp model files under its workspace `models/whisper` directory. The engine-management installer uses the workspace `managed-models` root. VoiceStudio owns its own model directory; its supported API may report installed model sizes, but does not expose a relocatable managed path.

The Engine Manager Storage view sums known installed recognition-model bytes, managed-installation registry byte counts for entries with a local path, and VoiceStudio model sizes when the connected service reports them. Unknown service sizes remain unknown. Restored installation metadata is not counted as a local installation because restore clears paths and marks records `missing-files`.

Free disk space is read for the WanderHub workspace filesystem. This is not a complete inventory of all media, caches, or files owned by external engines. Model downloads continue to use their existing per-operation disk-space checks and confirmation details.

## Deferred operations

The current backend does not provide a complete safe storage-root migration or verified shared-cache cleanup API. The UI therefore does not expose “Change location”, “Move to external drive”, or “Clear cache” buttons. Implementing these requires operation journals, cross-volume copy and checksum validation, atomic registry updates, recovery for disconnected destinations, dependency-aware shared-cache ownership, and failure-injection coverage. Until then, users can use the existing model removal workflows, which preserve projects, approved audio, voice profiles, and the permanent model catalog.

VoiceStudio-owned files must be managed through the VoiceStudio API. WanderHub does not directly delete or relocate its internal files.

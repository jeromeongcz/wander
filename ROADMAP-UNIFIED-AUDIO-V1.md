# Unified Audio Intelligence & Production V1

This roadmap follows the user-approved phase gates. Phase 0 is recorded in [the audit](docs/audits/UNIFIED-AUDIO-PHASE-0.md). Phases 1 and 2 are implemented on `feature/unified-audio-intelligence-v1` for review. Physical inference, voice-quality evaluation and hardware benchmarking remain Phase 5B work.

## Phase gates

| Phase | Scope | Status |
|---|---|---|
| 0 | Read-only WanderHub and upstream feasibility audit | Complete; audit committed with Phase 1 review |
| 1 | Engine adapters, permanent catalog, host inventory, compatibility, installation foundation, VoiceStudio API, resource coordination | Implemented; validation report pending review |
| 2 | Voice models, cloning, immutable voice versions and narration improvements | Implemented; [Phase 2 report](docs/audits/UNIFIED-AUDIO-PHASE-2.md) awaits review |
| 3 | Recognition lifecycle, audio intelligence, alignment and captions | Implemented on feature branch; validation recorded; persistent inference remains deferred pending timestamp-contract validation |
| 4 | Complete manager UI, storage UX and backup/restore integration | Implemented on feature branch; validation report pending review. Whisper relocation is supported; shared-cache cleanup and VoiceStudio-owned storage relocation remain unavailable and documented |
| 5A | Remote integration, security, regression and cross-platform review | Not started; requires approval |
| 5B | Physical macOS/Windows inference and benchmarks | Deferred until hardware is available |

No phase authorizes merging without explicit approval. Keep catalog entries and installation evidence distinct. Unvalidated configurations must stay experimental/unvalidated. Do not download large model artifacts without the separate approval required by the master roadmap.

## Current implementation boundaries

Phase 1 adds a server-side engine registry and manager, preserves the existing Zonos3 and whisper.cpp paths as adapters/catalog records, and connects to an optional loopback VoiceStudio API. Generic downloads require a code-pinned catalog artifact, size and SHA-256 plus confirmation bound to the generated plan. The initial production catalog intentionally contains only the verified existing engines/runtime; no new model weights or unverified candidates are advertised as installable.

See [Phase 1 architecture and limitations](docs/audio/ARCHITECTURE.md), [manager and lifecycle](docs/audio/ENGINE-MODEL-MANAGER.md), [hardware compatibility](docs/audio/HARDWARE-COMPATIBILITY.md), [security](docs/audio/SECURITY.md), and [resource coordination](docs/audio/RESOURCE-MANAGEMENT.md).

Phase 2 adds the VoiceStudio supported model install/cancel/remove path, confirmation plans, permanent local catalog snapshots, immutable model/profile provenance for new voice versions, and VoiceStudio sample/narration generation guarded by exact active model and reference identity checks. VoiceStudio update-to-a-selected-revision is not exposed by the pinned upstream contract; details and remaining limits are in the Phase 2 report.

Phase 3 preserves the whisper.cpp CLI and timed-word output, adds a pinned multilingual model catalog with explicit install/activation/removal controls, SHA-256 verification, restore-time invalidation of machine paths, and recording-based script comparison with reviewed text-only corrections. The recording report reuses measured waveform, clipping and silence analysis. See [speech recognition](docs/audio/SPEECH-RECOGNITION.md) and the [Phase 3 report](docs/audits/UNIFIED-AUDIO-PHASE-3.md). Persistent server inference remains unavailable until its timed-word contract is validated; physical acceleration/performance checks and caption rendering changes remain unvalidated or deferred.

Phase 4 reorganizes the Studio into six destinations and the Engine Manager into four sections, adds comprehensive recognition model filters, exposes host and known-storage summaries, and provides responsive desktop/tablet/mobile design references. Existing job, confirmation, voice approval, audio analysis and backup/restore flows are reused. WanderHub-managed Whisper files can move to a new verified folder; VoiceStudio-owned storage cannot be moved, and safe shared-cache cleanup is unavailable. See the [Phase 4 report](docs/audits/UNIFIED-AUDIO-PHASE-4.md), [design references](docs/design/unified-audio-v1/), and [storage management notes](docs/audio/STORAGE-MANAGEMENT.md). Phase 5A has not started.

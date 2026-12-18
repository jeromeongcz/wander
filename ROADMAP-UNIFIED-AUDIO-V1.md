# Unified Audio Intelligence & Production V1

This roadmap follows the user-approved phase gates. Phase 0 is recorded in [the audit](docs/audits/UNIFIED-AUDIO-PHASE-0.md). Phases 1 and 2 are implemented on `feature/unified-audio-intelligence-v1` for review. Physical inference, voice-quality evaluation and hardware benchmarking remain Phase 5B work.

## Phase gates

| Phase | Scope | Status |
|---|---|---|
| 0 | Read-only WanderHub and upstream feasibility audit | Complete; audit committed with Phase 1 review |
| 1 | Engine adapters, permanent catalog, host inventory, compatibility, installation foundation, VoiceStudio API, resource coordination | Implemented; validation report pending review |
| 2 | Voice models, cloning, immutable voice versions and narration improvements | Implemented; [Phase 2 report](docs/audits/UNIFIED-AUDIO-PHASE-2.md) awaits review |
| 3 | Recognition lifecycle, audio intelligence, alignment and captions | Not started; requires approval |
| 4 | Complete manager UI, storage UX and backup/restore integration | Not started; requires approval |
| 5A | Remote integration, security, regression and cross-platform review | Not started; requires approval |
| 5B | Physical macOS/Windows inference and benchmarks | Deferred until hardware is available |

No phase authorizes merging without explicit approval. Keep catalog entries and installation evidence distinct. Unvalidated configurations must stay experimental/unvalidated. Do not download large model artifacts without the separate approval required by the master roadmap.

## Current implementation boundaries

Phase 1 adds a server-side engine registry and manager, preserves the existing Zonos3 and whisper.cpp paths as adapters/catalog records, and connects to an optional loopback VoiceStudio API. Generic downloads require a code-pinned catalog artifact, size and SHA-256 plus confirmation bound to the generated plan. The initial production catalog intentionally contains only the verified existing engines/runtime; no new model weights or unverified candidates are advertised as installable.

See [Phase 1 architecture and limitations](docs/audio/ARCHITECTURE.md), [manager and lifecycle](docs/audio/ENGINE-MODEL-MANAGER.md), [hardware compatibility](docs/audio/HARDWARE-COMPATIBILITY.md), [security](docs/audio/SECURITY.md), and [resource coordination](docs/audio/RESOURCE-MANAGEMENT.md).

Phase 2 adds the VoiceStudio supported model install/cancel/remove path, confirmation plans, permanent local catalog snapshots, immutable model/profile provenance for new voice versions, and VoiceStudio sample/narration generation guarded by exact active model and reference identity checks. VoiceStudio update-to-a-selected-revision is not exposed by the pinned upstream contract; details and remaining limits are in the Phase 2 report.

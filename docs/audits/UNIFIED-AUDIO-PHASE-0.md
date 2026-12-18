# WanderHub Unified Audio Intelligence & Production V1
## Phase 0 — Technical audit and feasibility report

**Status:** Audit complete; approval gate not passed. Phase 1 has not started.

**Scope:** Read-only inspection of WanderHub `origin/main` and pinned upstream source. No WanderHub source, data, or branch was changed. No dependencies or models were installed or downloaded; no inference was run. Upstream repositories were shallow-cloned to temporary folders for source inspection.

## 1. Audited revisions and baseline

| Repository | Audited ref | Revision | Notes |
|---|---|---|---|
| WanderHub | `main` | `75e8af325d42781683cd38c1a3622a777231a9f8` | Fetched `origin/main`; local checkout is a separate, clean `feature/security-stability-v1` branch at `da58bc2`. Findings below refer to `origin/main`. |
| VoiceStudio | `main` | `a9855fc026b9344b87f33d2ed39dc3a520329451` | Repository package version `0.6.1`; AGPL-3.0-only root license. |
| OpenWhispr | `main` | `5bfd86c1d05f77c0e3b5e479960bc03f1b66a4bd` | Desktop package version `1.12.7`; MIT root license. |
| whisper.cpp | `master` | `c331e9ca30b539cb5104150cabd654b6d6cd011c` | MIT root license. |

These are reproducible source pins for this audit, not a claim that they are the newest revisions indefinitely. Recheck upstream heads and the selected commit before each implementation phase. No model weights were fetched. Artifact metadata and current release URLs are not immutable artifact verification; any catalog-ready model needs its own pinned source revision, exact filename, size, cryptographic digest, model license and availability check.

I read the main-branch `AGENTS.md` and its required project docs (`AI-PROVIDERS.md`, `ROADMAP.md`, `ARCHITECTURE.md`, `WORKFLOW.md`, `UI-UX.md`, `PROGRESS-SYSTEM.md`, `BENCHMARKS.md`, `PROGRESS.md`). The governing constraint is documentation-only until separately authorized; this request authorizes the Phase 0 audit/report, not implementation. No open WanderHub pull requests were listed during the audit. There are many remote historical audio/voice branches; the examined branches for audio foundation, engine, narration, analysis, tabs, voice engine detection/download and local alignment are ancestors of current main (zero commits ahead). No `unified-audio` remote branch exists. They are historical implementation references, not active concurrent changes.

### Baseline validation evidence

No local test, typecheck, build or benchmark was run: this phase is a source audit, and no dependencies were installed. WanderHub CI run [50172997231](https://github.com/jeromeongcz/wanderhub/actions/runs/50172997231) for the audited main SHA completed **failure**. Linux security regressions and Windows security regressions succeeded; the Windows general job was cancelled and macOS security job was cancelled. The Linux verify job failed in its full unit/mocked-browser step. The log includes preview/export parity, interval preview, shot video preview, video coverage-switch, video thumbnail/player, and mobile voice-clone-video assertions/timeouts. This is a pre-existing main baseline, not a finding caused by this audit; resolve or classify it before treating Phase 5A as green. The run does not establish Windows/macOS audio integration or physical model validation.

## 2. Existing WanderHub functionality to preserve and reuse

### Speech production and voice records

* `app/server/audio-production/engines/zonos3.mjs`, `zonos3-install.mjs`, `engines/index.mjs` provide the existing optional Zonos3-Mini path. It is macOS Apple Silicon only. It starts a worker for a job and releases it afterward; checks local folder and file sizes; requires local authorization of a detected/configured executable folder; and exposes explicit installation confirmation, cancellation, job progress and health checks. The installer pins the Zonos source to `77a3bafdeb2eb2b99d1c15d2bf3339b6062bfc74`, verifies three model files by exact size and SHA-256, and installs atomically. Preserve this as a backward-compatible adapter. Its model download URLs still use Hugging Face `resolve/main`; hashes protect bytes but a future registry should pin artifact revisions too.
* `app/server/audio-production/profiles.mjs` and existing SQLite tables `voice_profiles`, `voice_profile_versions` already implement reusable global identities, immutable/versioned production voice records, consent statements/timestamps, source asset IDs, dependency checks, review and approval. Consent is an assertion recorded by WanderHub and is not identity or rights verification.
* `app/server/audio-production/clone.mjs` implements a Zonos-backed guided clone workflow and version test/approval. `narration.mjs` implements project narration and dialogue, assignments, segments, takes, approval, rejection and restoration. `library.mjs` preserves original uploads, extracted audio, generated samples/takes, provenance, analysis, enhancements and mixes. These remain authoritative for production assets and approvals.
* `app/server/audio-production/dependencies.mjs`, `profiles.mjs`, `library.mjs`, `narration.mjs`, `clone.mjs` and `validation.mjs` contain important protection/readiness rules. Extend and share them instead of creating a parallel set of voice records or approval gates.
* `app/server/jobs.mjs`, `app/server/heavy-lock.mjs`, global `jobs`/`notices`, SSE events and the shared progress UI provide job transport, locking and notifications. New download/install jobs need persisted domain-specific stages and recoverable state; do not treat an in-memory engine flag as durable job truth.

### Recognition, alignment, analysis, captions and export

* `app/server/audio/recognizer.mjs` supports optional whisper.cpp CLI recognition with an explicit one-time download confirmation, cancellation/progress, FFmpeg conversion to 16 kHz mono and parsed word timings. It defaults to one multilingual Whisper Small artifact (`ggml-small.bin`), invokes CPU mode (`-ng`), uses a mutable `resolve/main` URL and size bounds rather than a pinned SHA-256. It has no selectable model registry, uninstall, persistent server or acceleration management. Its timed-word shape and language behavior are a compatibility contract.
* `app/shared/word-align.ts` aligns approved script words with recognized words; it preserves script wording and reports missing, extra and confidence results. `app/server/audio/source-analysis.mjs` and `audio-production/analysis.mjs` use FFmpeg to measure waveform, levels, clipping and silences. `audio/delivery.mjs`, `audio/multilingual.mjs`, `phonetic.mjs`, `windows-voice.mjs`, `macos-voice.mjs`, `espeak-timed.py` and `flite.py` form existing system speech/delivery support. The system-voice path is distinct from Zonos and must remain available.
* `app/shared/caption-words.ts`, `caption-look.ts`, `word-align.ts`, `app/client/scene-production/captions-panel.tsx`, `sequence-player.tsx`, `app/server/sequence/*`, `app/server/export/native.mjs`, HyperFrames and FFmpeg already join audio timing, captions, preview and render. Existing caption style and timeline tables include `caption_styles` and `caption_edits`. Preserve evidence provenance and do not label approximate recognition as verified forced alignment.

### Current UI and data portability

* Audio UI is in `app/client/audio-production.tsx`, `audio-voices.tsx`, `audio-clone.tsx`, `audio-narration.tsx`, `audio-engines.tsx`, `audio-library.tsx`, `audio-overview.tsx`, `audio-validation.tsx`, `audio-samples-tab.tsx`, `audio-mix.tsx` and `scene-production/captions-panel.tsx`. Current Audio Production has five tabs: Overview, My Voices, Narration Studio, Audio Library and Settings. Settings contains a single Zonos engine card, local resource status, and a validation panel; it is not the requested Engine & Model Manager or the requested six-section studio. New sections should evolve this shell and existing design tokens/responsive conventions.
* The explicit transfer table registry in `app/server/transfers/registry.mjs` already assigns voice/audio production tables to `audio-production`; `workspacePolicy` classifies `engines/` and `models/` files as `installation-review`, not ordinary portable assets. `records.mjs` and import/restore require explicit portability and restore rules. `audio_production_settings` only exports a narrow allowlist (`DEFAULT_LIMITS`); machine-specific executable paths and credentials are intentionally excluded. Extend the registry and round-trip fixtures with new tables, but do not back up executable installations by default. A restored install record must be revalidated against the new machine and file tree.

## 3. Upstream contract and feasibility findings

### VoiceStudio

At the pinned source, VoiceStudio is an independently running FastAPI/desktop application. Its backend default host is loopback (`127.0.0.1`) and default backend port is **3900** (`config/app.json`; `backend/main.py`). This is suitable for a loopback integration default, but a configurable service URL is an SSRF boundary and must be constrained to loopback unless separately designed and authorized.

Verified supported routes in the source include:

| Capability | Verified route(s) | Phase 0 notes |
|---|---|---|
| Health/readiness | `GET /health` | Readiness/initialization state should be honored; a TCP-open port is not enough. |
| OpenAI-compatible installed model listing | `GET /v1/models`, `GET /v1/models/{model_id}` | Lists aliases and installed engines; not the same as the full downloadable catalog. |
| Voice discovery | `GET /v1/audio/voices`; `GET /profiles` | Profile records include playback URLs when audio exists. |
| Speech generation | `POST /v1/audio/speech` | OpenAI-shaped API; model/voice/options are capability- and model-dependent. Validate response content type, size, audio decode and duration before persisting. |
| Profile creation/reference | `POST /profiles`; `PUT /profiles/{id}/audio`; `GET /profiles/{id}/audio`; profile CRUD and consent/attestation routes | A VoiceStudio profile is externally owned; WanderHub should persist its own identity, approved version and source reference provenance. Do not assume external profile IDs survive reinstall/restore. |
| Model catalogue and local state | `GET /models` | Actual setup route, separate from `/v1/models`. Source reports installed/on-disk state. Dynamic discovery must not imply WanderHub installation or compatibility. |
| Model install progress and cancellation | `POST /models/install`, `GET /models/install/status`, `POST /models/install/cancel` | Local-target checks; job state lives in VoiceStudio. Request handling includes its own confirmation/license path. Do not mirror it as confirmed or durable WanderHub progress without querying/observing actual state. |
| Model removal | `DELETE /models/{repo_id:path}` | Route requires admin authority. Confirm exact dependency effects before offering it; prefer VoiceStudio’s own implementation over deleting its cache files. |
| License gate | `POST /models/install/prepare`, `/models/install/commit`; `/models/licenses/*` | Install is tied to VoiceStudio license acceptance/receipt rules. The client must not bypass or fabricate acceptance. |
| Model-specific configuration/discovery | `/api/settings/engines/{family}/{engine_id}/local-model` and `/discover` | Settings endpoints, not a stable generic model lifecycle API. Validate authorization and version-specific contract. |

Important caveat: route paths and source code were inspected, but no live VoiceStudio instance was run and its auth/session, CSRF, confirmation and response contracts were not integration-tested. The app’s admin/consumer security dependencies are material. Use official OpenAPI where routes are included; several operational routes are intentionally absent from public schema. Build a contract test against a pinned mock and verify each route at runtime during Phase 1, not by inventing endpoints. There is a genuine supported model lifecycle API; there is no evidence of a stable API to install/upgrade the entire desktop application itself. Keep application install as a guided official-install path unless upstream publishes a safe, supported installer interface. Do not install the VoiceStudio app or execute its setup during this audit.

### OpenWhispr

The root app is an MIT-licensed Electron desktop dictation/meeting/notes product with its own account/cloud/agent functionality and bundled/downloaded native runtimes. It must not be made a WanderHub dependency. Its useful candidate contributions are **patterns**: a model registry separated from installations, schema validation, change history/retirement behavior, artifact-size and digest checks, signed registry publication with public-key verification, and cross-platform fixtures. Inspect `model-registry/` at the pinned revision as a source of design constraints. Reuse only individually reviewed MIT code with required notices; do not copy its desktop shell, unrelated API/cloud logic or full dependency graph. Its checked-in Whisper `seed.json` examples use `resolve/main` and some metadata is test seed data; do not import it as a production verified catalog without resolving immutable revisions and checking hashes/licenses yourself.

### whisper.cpp

The pinned project is MIT licensed and offers a portable CLI, C/C++ library and example HTTP server. The server example defaults to `127.0.0.1`, exposes multipart `POST /inference` and `/load`, and supports word timestamps, language selection, VAD options and other flags. Its README explicitly warns about untrusted uploads/FFmpeg conversion and advises sandboxing. A persistent service would need WanderHub process ownership, request limits, auth/loopback binding, readiness, cancellation semantics and timed-word contract tests; the example server is not by itself a production-ready drop-in service.

The project has CPU and build-time optional backends, including Metal/Core ML, CUDA (GGML_CUDA replacing deprecated WHISPER_CUBLAS), OpenVINO and Vulkan/GGML backend support. These are build/runtime-specific, not automatic promises of acceleration on every Mac/Windows GPU. Phase 5B must measure actual model load and timestamp quality. Keep CLI as the fallback until a server is shown to preserve timestamps.

`models/README.md` at the pin lists model names and approximate sizes, but the listed artifact identifiers are 40-character hashes (SHA-1 style), not SHA-256. For example multilingual Small is about 466 MiB, Large V3 Q5_0 about 1.1 GiB, and Turbo Q5_0 about 547 MiB; exact bytes, SHA-256 and immutable artifact revision remain to be verified. Q5 is quantization family naming; the specific upstream filename is `ggml-large-v3-turbo-q5_0.bin`, not a free-form “Turbo Q5” artifact. Do not claim that the requested Turbo Q5/Large V3 Q5 availability, size, commercial use or Filipino performance is fully approved based on the display name.

## 4. Capability gaps and implementation impact

| Requirement | Current status | Affected/reusable areas |
|---|---|---|
| Permanent catalog separate from installed state | Not implemented generically; Zonos status is hard-coded and Whisper is one fixed installer | New engine-management service; retain `zonos3`/recognizer as adapters; add safe catalog data and installation registry. |
| Multiple TTS model/runtime lifecycle | No generic installer/model selector; VoiceStudio API offers per-model controls | New adapter, compatibility, download/job integration; upstream API owns actual VoiceStudio model files. |
| Speech model lifecycle and selection | Only one Whisper Small model; explicit download, no selection/uninstall/update/repair | Refactor recognizer behind registry while preserving status/install and word JSON contract. |
| Host compatibility | `engines/machine.mjs` checks macOS memory pressure for Zonos safety; does not provide generalized OS/CPU/GPU/runtime/disk profile. Windows voice adapter exists, not host accelerator inventory. | New host-detection abstractions; simulated profiles first; clear Unknown/Likely/Benchmark states. |
| Installation state durability | Global jobs persist, but Zonos/Whisper install stage/active download state is substantially process-local | Add durable operation records/checkpoints/restart recovery and atomic registries; never mark partial artifacts installed. |
| Safe generic uninstall/repair/update/relocation | Not present | Define ownership manifests and dependency edges before adding destructive actions; installed VoiceStudio models must use its manager. |
| Resource coordination | Existing heavy lock and Zonos memory-pressure guard; VoiceStudio internally controls/offloads some TTS/ASR resources. No unified cross-engine allocator or visibility of external GPU-memory allocations. | Coordinate WanderHub heavy jobs; treat independent VoiceStudio resource status as advisory/unknown. Never claim WanderHub can unload its external model. |
| Audio alignment/intelligence | FFmpeg analysis, recognition, word aligner, silence-based cut estimates already exist | Extend evidence and script mismatch workflows; do not describe current sequence alignment as forced alignment. Bind evidence to source hash/script/timeline revision. |
| Audio Production UX | Actual navigation and components differ from proposed six-section UX | Reconcile by extending current tabs. Required “Audio Intelligence” and “Engines” are not currently dedicated sections; model manager controls are absent. |
| Backup/restore | Existing audio records/tables included; installation files deliberately reviewed/excluded | New persistent records require explicit transfer table registration, migration and foreign-key/id remapping; machine validation and paths must be invalidated on restore. |

## 5. Candidate model catalog, license and source policy

The requested names are not a safe-to-advertise catalog yet. Treat families/runtimes (VoiceStudio, Zonos MLX, whisper.cpp, MLX-Audio) separately from model artifacts and quantized variants. VoiceStudio’s `/models` may inform a live optional catalog, but names listed upstream are not equivalent to locally installed or compatible artifacts.

At the Phase 0 pins, safe inclusion criteria for a downloadable row should be:

1. Exact runtime/model identity, version/revision and immutable source; exact file names and actual expected bytes.
2. SHA-256 or stronger integrity evidence from trusted metadata; if unavailable, mark unavailable/not installable until verified.
3. Separate runtime code license, model weight license, tokenizer/codec/voice asset licenses and dependencies. No license inheritance from VoiceStudio or OpenWhispr.
4. Clear use restrictions and commercial eligibility. OmniVoice weight documentation inspected in VoiceStudio explicitly identifies CC-BY-NC weights; therefore it is not eligible for monetized production absent separate grant. VoiceStudio app license is AGPL-3.0-only (with a separate commercial route noted upstream); do not copy its implementation into WanderHub as an assumed MIT-compatible library. OpenWhispr and whisper.cpp app code is MIT, but their third-party model weights remain separately licensed.
5. Keep unknown or non-commercial entries visible as catalog information, but block commercial use and installation/activation where rights are not determined. Audit each candidate (CosyVoice, PocketTTS, KittenTTS, VoxCPM2, MOSS TTS, OmniVoice, IndexTTS, Supertonic, MLX-Audio and Whisper variants) against its individual model card and artifact license before enabling an action. This per-artifact work remains open; one VoiceStudio license table does not clear all artifacts.

## 6. Security, data integrity and cross-platform risks

* **Remote-to-local request boundary:** VoiceStudio and managed Whisper must stay bound to loopback; any editable endpoint must validate scheme/host/port, resolve only approved loopback addresses, reject redirects and revalidate resolved targets to prevent SSRF/rebinding. No unauthenticated inference service should be exposed through Tailscale. Existing WanderHub supports remote access, so state-changing engine install, removal, path changes and local authorization need explicit host-local management authorization, not merely ordinary remote request protection.
* **Installer execution:** never accept a URL, command, environment or path from a client. Catalog owns pinned sources and allowlisted commands. Use bounded download/redirect/time/disk limits; verify hashes before atomic promotion; safe archive path/symlink extraction; restrictive permissions; cancellation that terminates child process groups; clean partial files; never run arbitrary `curl | sh` scripts or admin commands.
* **Install lifecycle and restore:** persist intent/state separately from verified installation. Reconcile database records against filesystem hashes on startup and after restore. On a different machine, imported install entries are historical metadata and must be marked missing/unvalidated; never execute imported interpreter paths. Do not export secrets, temporary caches or model weights by default.
* **Deletion and project integrity:** model removal must check active jobs and shared dependencies, and preserve profile/version assignments, reference files, approvals and generated clips. Uninstalling model weights should not delete their assignments/history; generation becomes unavailable until that pinned model is restored. Existing approved media must continue to play/export without the engine.
* **Resource constraints:** M1 unified memory is shared by OS, browser, FFmpeg, MLX and VoiceStudio. “Available RAM” and GPU labels alone cannot establish safe concurrency. Start conservatively with one heavyweight managed workload and explicit queueing. An independent VoiceStudio process may consume memory outside WanderHub’s lock; report this limitation and do not promise a hard global lock until cross-process detection/control is tested.
* **Cross-platform:** Zonos MLX is explicitly Darwin/arm64. Current recognizer’s path/flags and model lifecycle are not a tested cross-platform Whisper install. Existing system voices have OS-specific Mac/Windows files. New paths, process-tree cancellation, atomic replacement, disk accounting, symlink handling and directory permissions need macOS and Windows runners. Native hardware acceleration requires actual compatible hardware; CI can only simulate the inventory and validate build/decision logic.

## 7. Proposed modular/data architecture (reuse, avoid duplicate modules)

Keep the proposed boundaries but add only after their specific need is implemented:

* Create a small **engine-management/catalog + install registry + compatibility + job coordinator** boundary. Catalog records are immutable/versioned product metadata; install records are host-specific evidence. No module should infer install state from a catalog row.
* Add a **capability-aware TTS registry** around current `engines/index.mjs`. Keep `zonos3.mjs` as the adapter and use a VoiceStudio adapter/connection client for the external API. Store capability claims with source/model revision and validation state. Do not wrap every endpoint in an abstraction before a second engine proves the contract.
* Extend `app/server/audio/recognizer.mjs` behind a whisper CLI/model adapter first. Add persistent `whisper-server` only after fixture/mocked contract validation and then real timestamp comparison. Keep its API output shape stable.
* Put hardware inventory behind an injectable provider; normalize OS/architecture/memory/runtime facts and label each unavailable fact unknown. Treat connected VoiceStudio host as a separately reported machine when it is not local.
* Use additive, transactional SQLite migrations. Existing DDL is distributed among `store.mjs` and module constructors (`audio-production/{library,narration,clone,profiles}.mjs`, `audio/engine.mjs`), with idempotent `CREATE TABLE` and module-local `ALTER TABLE` logic. Centralize only when migration ordering/rollback requires it; do not rewrite current storage wholesale.
* Every new persistent table must be added deliberately to `app/server/transfers/registry.mjs`; define project/global ownership, dependency mapping, import merge semantics and whether any local setting is portable. Add older-schema fixture tests and full backup/restore round-trip tests. Installation files stay outside ordinary backup; restored registry paths are untrusted and need host-local rediscovery.
* Reuse SQLite/Node built-ins, existing job/notice infrastructure, existing FFmpeg and existing UI primitives; no new mandatory inference dependency. Download manager can use Node streaming/fs and injectable transport/process functions. CI should never fetch actual large model weights.

## 8. Existing workflow conflicts and proposed UX reconciliation

Current UI’s “Settings” panel contains engine status, optional resource status, and voice validation. The roadmap wants six top-level sections, with Engines containing four sub-sections. Reconcile by moving model management into a dedicated Engines area under the existing Audio Production workspace, with Voice Generation, Speech Recognition, Dependencies and Storage inside it. Keep Settings for app settings. “Audio Intelligence” should compose current validation, recording analysis and word alignment—not duplicate another transcript/analysis data store. Keep Audio Library as source-of-truth for references, generated voice samples, pending/approved takes and originals. Existing narration/dialogue and audio-in-video workflows should link into these shared records rather than clone settings or approvals.

The proposed designs are not present as a dedicated audio design directory in main; `docs/design/scene-production-v2/index.html` is a relevant responsive popup/navigation precedent, not proof of approved audio screens. Phase 4 may create the specified responsive HTML references, using the supplied text requirements and recording any inaccessible original illustration assets. No screenshots/visual matching can be validated from source audit alone.

## 9. Revised phase plan and acceptance criteria

### Phase 1 — Foundation and API adapters

First verify actual VoiceStudio auth/session/CSRF behavior on pinned mock fixtures. Build catalog/install types, source allowlist, artifact verification and process/network dependency injection; add Zonos and VoiceStudio adapters; host facts with simulated profiles; durable operation/job state; cross-process resource policy; secure loopback connection. Do not start VoiceStudio inference install/large weights. Accept only if existing audio tests pass, pinned mock contract tests exercise success/error/cancel/readiness/auth, a removed model remains catalog-visible, imported installs are not trusted, and unsafe hosts/commands/path traversals are rejected.

### Phase 2 — Voice model lifecycle and production

Add only individually licensed and verified VoiceStudio model operations through its supported endpoints. Cover prepare/commit license gate and deletion authorization. Add versioned engine provenance to new voice versions without altering approved records. Test mock lifecycle, restart/interruption, dependencies, audio output validation, pending-take approval, older project pins and preservation after uninstall. Unknown and non-commercial models remain unavailable or appropriately blocked.

### Phase 3 — Recognition and alignment

Add catalog entries for verified multilingual whisper artifacts, exact hashes and explicit activation. Preserve CLI baseline/timed-word contract; extend test fixtures for Filipino and Taglish only as model claims justify. Persistent server is experimental until mocked lifecycle and real output/timestamp comparison pass. Test word mismatch, repeated words, waveform, silence, timing confidence, exact recording/script revision binding and caption preview/export parity.

### Phase 4 — UX, storage and portability

Add requested section and sub-navigation using existing accessible tabs/dialogs/progress. Make installation confirmations binding to exact source, version, dependencies and storage plan; show unknowns honestly. Add storage ownership/accounting, safe cache cleanup and relocation only after install ownership is proven. Add all required tables and media to transfer policy with restore revalidation. Deliver responsive HTML design references and screenshots at desktop/tablet/mobile; do not claim exact illustration matching unless the original source is available.

### Phase 5A — Remote validation

Require unit+typecheck+build, mock API and fixture lifecycle, filesystem/path/archive/security tests, migration/backups, all existing audio/recognizer/caption/video acceptance, browser accessibility/responsive tests, macOS/Windows CI, CI green or explicitly reviewed baseline exceptions, license matrix and API review. Report mock versus simulated versus real distinctly. Keep models and inference unvalidated. Create a draft PR only after explicit approval of Phase 0 and later branch creation authorization. No merge without explicit approval.

### Phase 5B — Physical validation (deferred)

When physical hosts are available and installation/model approvals are given, test exact M1 16 GB and Windows specs, loopback lifecycle, separate model downloads, install/update/repair/remove/reinstall, voice cloning/naturalness/similarity, English/Filipino/Taglish pronunciation, inference/cold-start/memory, Metal/CUDA/Vulkan only on actually supported hardware, Whisper CLI/server word-time accuracy, contention and full caption/video export. Record actual host, OS/runtime/model revisions, peak memory, time, quality and timestamp results. Keep failures disabled/experimental; never infer these results from CI mocks.

## 10. Testing, build, benchmark and documentation requirements

* Reuse existing `tests/audio-production-*`, `tests/audio-*`, `tests/recognizer.test.mjs`, `tests/word-align.test.mjs`, caption/scene preview/export suites, and browser tests. Add mock VoiceStudio API fixtures, downloader fixtures with small local payloads and interruption/corruption cases, simulated macOS/Windows/GPU profiles, old database migration fixtures, and transfer round-trip tests. No model downloads in CI.
* Existing CI has Linux, Windows and macOS security jobs, but Windows is marked `continue-on-error`; full Windows audio production tests are also configured `continue-on-error` and only selected tests run. macOS physical model tests are not represented. Improve CI reporting/gating during approved implementation, without describing simulators as native inference checks.
* Before any benchmarks, define reproducible fixtures and metrics: startup/model load; cold/warm inference; real-time factor; peak RSS/unified memory and GPU allocation; queue behavior; actual language WER/human review; word boundary error; sync drift; audio naturalness/similarity human ratings; export/caption alignment. Run no model benchmark in remote CI.
* Phase 0 has produced this feasibility report only. Required design and architecture docs listed by the roadmap are Phase 1–4 implementation deliverables; do not create placeholder docs implying functionality. The dedicated Phase 0 repository doc can be added only on the authorized feature branch after approval.

## 11. Decisions and open blockers

**Recommended:** proceed with phased implementation only after this audit is approved; preserve all existing paths; start with VoiceStudio connection and metadata/model APIs rather than attempting an unattended app installer; explicitly distinguish API-managed model weights from WanderHub-managed Whisper/Zonos; use signed/pinned artifact catalog metadata, checksums and separate host installation records; ship no weights or mandatory inference dependencies; keep uncertain engines experimental; keep Zonos and CLI Whisper as compatibility baselines.

**Open before Phase 1:**

1. What exact VoiceStudio setup/auth profile will WanderHub support (same-machine local app session, managed API credential, or both)? Source route presence alone does not establish a safe programmatic client flow. The adapter must not scrape browser cookies or bypass app authorization.
2. Which model families should be considered for the first installable set? The candidate list is broad and several model licenses/commercial terms, Filipino/Taglish claims, immutable revisions, digests and supported hardware requirements are not yet resolved. Do not advertise them as ready until individually checked.
3. Whether the user wants source-level MIT registry patterns adapted or a minimal WanderHub-owned schema. Recommendation: implement a minimal purpose-fit schema and copy no upstream code until file-level license/notice review.
4. The current main CI failure must be triaged because export/preview parity and mobile audio clone tests are relevant regression evidence. Phase 0 did not alter or attempt to fix them.
5. Physical quality/performance criteria and test recordings require user approval and actual hardware in Phase 5B. They cannot be accepted based on simulated results.

## 12. Phase 0 exit decision

The architecture is **feasible in stages**, but several roadmap statements are not yet evidence-backed: universal VoiceStudio application install, all candidate TTS models, commercial eligibility, broad hardware compatibility, persistent recognition suitability and Filipino/Taglish output quality. The verified APIs support an optional integration and per-model lifecycle under VoiceStudio’s own access/license gates. Whisper CLI, timed-word alignment, asset histories and backup infrastructure can be extended without replacing the current production workflow.

No application code changed, no feature branch was created, and no Phase 1 work was started. Review this report and explicitly approve Phase 1 before implementation begins.

### Source paths inspected

WanderHub: `app/client/audio-production.tsx`; `audio-engines.tsx`; `audio-voices.tsx`; `audio-clone.tsx`; `audio-narration.tsx`; `audio-validation.tsx`; `audio-library.tsx`; `app/server/store.mjs`; `app/server/audio-production/{engines/index.mjs,engines/machine.mjs,engines/zonos3.mjs,engines/zonos3-install.mjs,profiles.mjs,clone.mjs,narration.mjs,library.mjs,dependencies.mjs,analysis.mjs,validation.mjs}`; `app/server/audio/recognizer.mjs`; `audio/source-analysis.mjs`; `app/shared/{word-align.ts,caption-words.ts,caption-look.ts}`; `app/server/transfers/{registry.mjs,records.mjs,import.mjs}`; `app/server/index.mjs`; `.github/workflows/ci.yml`.

VoiceStudio: `backend/main.py`; `backend/api/routers/{openai_compat.py,profiles.py,setup/models.py,setup/download.py,model_licenses.py}`; `backend/services/model_manager.py`; `config/app.json`; `LICENSE`; `docs/model-credits.md`.

OpenWhispr: `LICENSE`; `README.md`; `model-registry/` schema, signing/publication and tests; `src/hooks/useModelDownload.ts`; `src/hooks/useLocalModels.ts`; `model-registry/test/seed.json`.

whisper.cpp: `LICENSE`; `README.md`; `models/README.md`; `examples/server/README.md`; `CMakeLists.txt`; `src/CMakeLists.txt`.

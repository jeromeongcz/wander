# Intelligent Motion & Visual Effects V1 — Phase 2

## Scope delivered

Phase 2 adds optional SAM 2.1 subject masking and subject-aware effect targeting to the existing deterministic visual-effects renderer. The implementation manages verified checkpoint files only; it does not install Python, PyTorch, TorchVision, SAM 2 source, or accelerator runtimes. Every model download and removal is bound to a fresh confirmation plan and explicit license acknowledgment for downloads. Model catalog entries remain available after uninstallation.

The integrated tracker runs SAM 2's video predictor across an explicitly ordered set of saved visual states for one shot. It produces one new mask asset per selected state, grouped as a tracked sequence. This workflow does not extract or track frames from an uploaded full-motion video clip. Each result remains independently reviewable; all masks in a tracked set must be approved before the set can drive an effect. The mask is held between its reviewed keyframe times in preview and export.

## Implementation

- Added a pinned Apache-2.0 SAM 2.1 Tiny/Small/Large checkpoint catalog with immutable upstream revisions, SHA-256 values, expected artifact sizes, and conservative unknown hardware requirements.
- Reused the existing verified installer, machine-local installation registry, storage location, shared inference resource lease, and safe uninstaller.
- Added an explicit local runtime check. It reports dependency/import availability only; it never marks inference as validated and never installs dependencies.
- Added a fixed Python worker for image point-prompt segmentation and SAM 2 video-predictor propagation across selected saved images. It accepts bounded data via stdin and invokes only the fixed worker file. The chosen CPU/MPS/CUDA backend is explicit and does not silently fall back.
- Added project-scoped, pending mask records and new asset files. Source artwork is preserved. Tracked-mask promotion is transactional: all outputs validate before database insertion and promoted files are removed if the database transaction fails.
- Added a reviewed-mask targeting column to motion effects, preview/export mask loading, and time-indexed tracked masks. The effect remains subject to existing shot review/approval requirements.
- Added editor controls for model lifecycle, single-image segmentation, selected-state tracking, include/exclude prompts, individual mask review, and applying an effect to an approved subject mask.
- Added the mask table to portable video-project transfer ownership. Model files remain machine-local and are not included in backups.

## Files

- `app/server/sequence/sam2-catalog.mjs`
- `app/server/sequence/sam2-manager.mjs`
- `app/server/sequence/sam2-subjects.mjs`
- `app/server/sequence/sam2-worker.py`
- `app/server/index.mjs`
- `app/server/sequence/motion-effects.mjs`
- `app/server/sequence/assemble.mjs`
- `app/server/engine-management/download-manager.mjs`
- `app/server/export/native.mjs`
- `app/server/transfers/registry.mjs`
- `app/shared/sequence-frame.ts`
- `app/client/scene-production/sam2-models-panel.tsx`
- `app/client/scene-production/motion-effects-panel.tsx`
- `app/client/scene-production/sequence-player.tsx`
- `app/client/studio.css`
- `tests/sam2-manager.test.mjs`
- `tests/engine-management.test.mjs`

## Validation

Automated focused validation covers pinned catalog metadata, confirmation and license requirements, verified install/remove while retaining catalog entries, runtime-check behavior, project-scoped segmentation, source-file preservation, pending review, tracked outputs, tracked-mask review, safe download redirects, normal effect workflows, preview compilation, and project transfer.

No Python inference runtime or checkpoint was installed in this Cloud environment; model inference and physical hardware behavior are not represented as validated. Checkpoint downloads were not performed. Actual Metal/CUDA inference, memory use, quality, arbitrary video clip tracking, macOS/Windows behavior, and UI/browser interaction remain unverified. Native Windows inference is not advertised; upstream recommends WSL.

## Phase 2 boundary

At the Phase 2 boundary, tracking was limited to saved visual states. Phase 3 adds bounded frame extraction and tracking from an approved full-shot clip; see `docs/audits/INTELLIGENT-MOTION-VFX-PHASE-3.md` for its implementation and validation. Physical model inference and hardware validation remain deferred. No merge to `main` is authorized.

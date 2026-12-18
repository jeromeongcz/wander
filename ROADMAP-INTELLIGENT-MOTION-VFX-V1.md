# Intelligent Motion & Visual Effects V1

## Release boundary

Implement on `feature/intelligent-motion-visual-effects-v1`, based on the latest `main` commit inspected for Phase 0. Work is delivered one phase at a time. No merge is authorized by this roadmap.

## Phase 1 — AI Motion & Effects Foundation

Build a permanent allowlisted catalog of deterministic visual overlays; request structured effect suggestions through the existing AI provider and creative-job system; store suggestions for review; let users apply built-in presets to one or more shots; render accepted effects through the shared sequence preview/export renderer; expose a reusable library under Assets and the Motion & Animation editor.

Phase 1 deliberately supports full-frame overlays only. It does not generate or replace artwork, alter script, shot duration, authored motion or camera direction, create semantic masks, or claim physical simulation. AI output is data validated against stable effect IDs and bounded timing/intensity/direction/speed fields. Applying a suggestion creates a pending motion review and does not approve production.

### Phase 1 acceptance checks

- All presets come from a fixed shared registry and invalid IDs or out-of-range values are rejected server-side.
- Provider suggestions use the existing AI route, job, cancellation, usage-limit and notification mechanisms; failure never falls back to another provider.
- Suggestions remain unapplied until explicitly confirmed. Stale plans and repeated application are rejected.
- Applied effects appear in the real compiled shot preview/export input, and edits invalidate approval signatures.
- Project data is scoped to its owning project and participates in portable video-project transfers.
- The Assets navigation retains the existing artwork library and adds the Motion & Effects library.
- Existing production assets, scripts, approvals and histories are not overwritten.

## Phase 2 — SAM 2 & Subject-Aware Motion

Reconcile the proposed narrow visual post-processing exception with current image-engine restrictions. Use the pinned Apache-2.0 SAM 2.1 source and verified checkpoint metadata. Provide optional install/remove, image segmentation, refinement through a new prompted mask version, and video-predictor propagation across selected saved visual states. All mask/tracking results remain pending review; every member of a tracked set must be approved before use. SAM is segmentation/tracking support, not a motion generator or physical simulator. No model or inference dependency is installed without explicit confirmation.

Phase 2 implementation and test report: `docs/audits/INTELLIGENT-MOTION-VFX-PHASE-2.md`. Phase 3 remote completion report: `docs/audits/INTELLIGENT-MOTION-VFX-PHASE-3.md`.

## Phase 3 — Complete Integration & Final Validation

Complete responsive UI, supported lifecycle integration, storage/resource safeguards, data portability, security and cross-platform tests. Perform remote mock and fixture validation first. Physical hardware installation, model inference, quality review and Apple Silicon/Windows benchmarking remain deferred until hardware is available. Keep unvalidated configurations clearly experimental. Remote implementation and validation status is recorded in `docs/audits/INTELLIGENT-MOTION-VFX-PHASE-3.md`; no merge is authorized by this roadmap.

## Merge gate

Stop after each phase and provide the implementation and validation report. Do not begin the next phase or merge into `main` until the user explicitly approves.

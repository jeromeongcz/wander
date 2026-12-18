# Intelligent Motion & Visual Effects V1 — Phase 3 Remote Report

## Scope

Phase 3 completes the remote implementation and validation path on `feature/intelligent-motion-visual-effects-v1`. The original project scope defers installation of the SAM inference runtime, real model inference, artistic quality review, and physical Apple Silicon/Windows benchmarks to hardware validation. No model was downloaded and no inference runtime was installed.

## Implementation

- Added bounded frame extraction for an approved uploaded full-shot clip. WanderHub resolves the clip from the project and shot on the server; clients provide only a shot ID, an in-shot anchor time, a catalog model ID, an explicit device, and bounded include/exclude points. Clients cannot submit media paths or arbitrary FFmpeg arguments.
- FFmpeg reads only the approved clip, begins at its approved trim offset, extracts at up to two frames per second, scales to at most 1024 px wide, and caps output at 48 JPEG frames. The clip bytes are SHA-256 checked against the approved record before extraction. The helper uses the existing configured FFmpeg executable and removes its per-operation temporary workspace after the request.
- The fixed SAM worker tracks the prompted subject through the extracted clip frames. Each mask is a new media asset and remains pending review. All masks retain the approved clip candidate ID, model/version, backend, score, anchor asset and time. The uploaded clip and prior artwork are not changed. A rejected/unapproved source, changed source hash, unsafe path, invalid output or unavailable shared resource blocks the run.
- The Scene Editor’s Motion & Animation panel now offers a video frame prompt surface for an approved full-shot upload, separate prompt points from saved-image segmentation, and per-mask review. The active clip is trimmed to the shot’s approved offset and duration in the prompt UI. Each tracked mask uses the existing subject effect path and pending production review.
- Preserved the optional, confirmation-bound checkpoint manager and catalog after removal. The new provenance column is additive and the existing portable `sequence_subject_masks` table ownership includes it. The effects reader now tolerates test/legacy stores where the optional SAM table has not been initialized.
- Jobs records the tracking operation and stage; the shared resource manager prevents concurrent heavy work. The operation is synchronous from the request’s perspective: it reports the terminal job result after tracking, and it has no in-flight cancel control or percentage progress for SAM inference.

## Files changed in Phase 3

- `app/server/index.mjs`
- `app/server/sequence/sam2-subjects.mjs`
- `app/server/sequence/video-frames.mjs`
- `app/server/sequence/motion-effects.mjs`
- `app/client/scene-production/motion-effects-panel.tsx`
- `app/client/scene-production/sam2-models-panel.tsx`
- `app/client/studio.css`
- `tests/sam2-manager.test.mjs`
- `tests/browser-motion-effects-v1.mjs`
- `docs/audits/INTELLIGENT-MOTION-VFX-PHASE-3.md`
- `ROADMAP-INTELLIGENT-MOTION-VFX-V1.md`
- `PROGRESS.md`

## Security and data integrity

The route requires a trusted local action, uses project-scoped active-video lookup, validates source path containment and source hash, and passes only bounded JSON metadata to a fixed Python worker. The worker never receives a client path or executable command. Model selection and device selection remain explicit; no backend fallback occurs. Output files are validated and promoted as new assets. Temporary files are removed on success and failure. The model remains benchmark-required and does not become ready merely because its checkpoint is installed.

The existing portability registry owns the SAM mask table. The added `source_video_id` is provenance, not a foreign key; a restored project may retain that historical candidate ID even if its source clip was not included in the transfer selection. The saved masks remain independent media assets. This limitation does not authorize effect application or bypass mask review.

## Validation

Remote automated coverage added/updated:

- Approved uploaded-video tracking with a synthetic extractor and worker verifies source provenance, exact anchor selection, mask count, pending status, asset ownership, and byte-for-byte source preservation.
- Inactive sources and changed source hashes are rejected before acquiring the resource lock.
- FFmpeg integration test generates a small synthetic clip and verifies trim offset, shot duration, ordered JPEG output, and the bounded frame extraction path.
- Existing SAM lifecycle, segmentation, saved-state tracking, motion-effect application, preview compilation and transfer tests remain covered.
- Browser tests verify Scene Editor/Assets layout at 1280 px and 390 px and exercise the uploaded-video tracking controls through mocked API responses at 390 px. This is UI-only simulation, not a real clip or inference run.
- `npm run typecheck`, `npm run build`, and `git diff --check` were run after the changes. The production build retains the repository’s existing large JavaScript chunk advisory.

The full `npm test` run completed: 1,613 tests, 1,592 passed, 4 failed, and 17 skipped. The four failures were three native HyperFrames exports (`audio-recording-acceptance.test.mjs`, `export-12s.test.mjs`, and `sequence-audio-acceptance.test.mjs`) and the Whisper install test. Follow-up diagnostics confirmed the Whisper installer correctly refused to start with 165 MB free, and each native export's captured HyperFrames output reported its low-disk guard: approximately 0.2 GB was free in `/tmp`. These are environment-capacity failures, not unexplained renderer regressions; the low-disk guard prevented the render from running. None of the four failures calls the new tracker path. The pre-existing optional-SAM-table regression surfaced in an earlier run, was fixed, and its affected tests pass in the final run. Any SAM inference test uses synthetic outputs; no physical or model-level behavior is claimed.

## Deferred physical validation and remaining limitations

- No SAM checkpoint or inference dependency was installed. Actual image segmentation, full-clip tracking, MPS/CUDA/CPU quality, peak memory, sustained performance, and model output confidence have not been physically validated.
- Native Windows SAM execution remains unsupported by the current pinned upstream setup; the UI and server preserve the documented WSL requirement. The new FFmpeg extraction helper uses the configured FFmpeg path and standard child-process APIs but has not been exercised on macOS or Windows hosts.
- The tracker holds the shared heavy-resource lease and has a worker timeout, but a user cannot cancel an active inference request and progress is stage-level rather than frame-level.
- Clip mask frames are sampled at a maximum of 2 fps and 48 frames. Tracking is sparse and should not be described as dense per-frame video segmentation.
- Physical artistic acceptance, export review on target hardware, M1 16 GB memory measurements, and Windows validation remain deferred until suitable hardware is available. The feature branch is not merged.

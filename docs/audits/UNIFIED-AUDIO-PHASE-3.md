# Unified Audio Intelligence V1 — Phase 3 report

## Scope delivered

Phase 3 extends the existing local whisper.cpp CLI and recording alignment rather than replacing them. It adds a code-pinned catalog for eight multilingual Whisper variants, explicit model selection, controlled installation and removal, local installation state, SHA-256 verification, Jobs progress, interrupted-state handling, restore-time machine-path invalidation, model revision provenance, script mismatch review, and listener-reviewed text-only corrections. A recording analysis report reuses measured waveform, silence, clipping and level data already produced by WanderHub.

The supplied mobile references informed compact model rows and filters, install confirmation and progress presentation, the recording report, and script matching review. This is not the full six-section UI or the complete storage/engine manager; those belong to Phase 4.

## Safety and data integrity

* Model artifacts are pinned to Hugging Face repository snapshot `5359861c739e955e79d9a303bcbc70fb988958b1`, with file size and LFS SHA-256 digest in `app/server/audio/recognition/catalog.mjs`.
* Install confirmation is bound to a server-generated plan. Downloads must match exact size and checksum before an atomic promotion and installation record. Installations remain `Installed — Unvalidated` until real inference validation exists.
* The active model is selected separately and is never switched by install, removal or restore. Removal blocks the selected model and only deletes a path owned by WanderHub.
* Restored model installation rows are marked `missing-files` with no actual path. The permanent catalog remains.
* Recognition records the model revision. Transcript corrections require a current evidence hash, listener confirmation, and exact word-count preservation. They retain original recognized words and timestamps in separate records.
* Project script text is never edited by recognition or correction. New corrections only affect the text used for matching/alignment and are one-to-one with the original timed words.
* Existing cue alignment continues to use the established timed-word contract, measured silence boundaries and human review for cuts through speech.

## UI/UX

The speech model list provides All, Installed and Available filters, search, explicit activation, model status, and install/uninstall actions. Confirmation shows exact source, revision, filename, size, temporary space, checksum, license disclosure, compatibility evidence and unknown memory requirements. Installation progress uses the Jobs record and cancellation. Recording pages show audio-analysis measurements and an original-transcript review with discrepancies and optional confirmed text correction. Responsive styles were added for the narrow layout.

## Files changed

* `app/server/audio/recognition/catalog.mjs`, `model-manager.mjs`, `app/server/audio/recognizer.mjs` — model catalog, lifecycle and CLI selection.
* `app/server/index.mjs`, `app/server/audio-sources.mjs`, `app/server/sequence/production.mjs` — routes, persisted recognition provenance and reviewed transcript corrections.
* `app/shared/source-windows.ts`, `app/server/transfers/{registry,records,import}.mjs` — typed source evidence and portability/restore policies.
* `app/client/audio-recognition-models.tsx`, `audio-production.tsx`, `scene-production/recording-source-card.tsx`, `studio.css` — model manager controls and compact recording analysis/review.
* `tests/speech-recognition-models.test.mjs`, `tests/audio-align.test.mjs` — synthetic artifact lifecycle and reviewed correction regression tests.
* `docs/audio/SPEECH-RECOGNITION.md`, `ROADMAP-UNIFIED-AUDIO-V1.md`, `PROGRESS.md` — operator documentation and phase record.

## Verification

Focused tests cover the catalog, exact plan confirmation, integrity, redirect rejection, explicit activation/removal, resource contention, timed-word CLI behavior, alignment, schema upgrade and preservation of original words/timestamps after reviewed text correction. npm run typecheck, npm run build and git diff --check passed. The focused recognition/alignment/migration suite passed 21/21. The full test suite run with HYPERFRAMES_BROWSER_PATH=/usr/bin/chromium reported 1,588 passed, 0 failed and 5 platform/model-dependent skips. A final correction-fingerprint consistency change was then validated by the final focused rerun. The build retains Vite's existing large-chunk advisory (1,287.50 kB minified JS). No model weights were downloaded. No actual speech inference, GPU acceleration, native OS validation or performance benchmark was run.

## Limitations and remaining Phase 3 work

* Persistent Whisper server mode remains unavailable because its timed-word response contract is not yet verified against the pinned whisper.cpp source. The CLI remains the production path.
* Model suitability, memory usage, quality, latency and accelerated backends remain unvalidated; all new catalog variants are `Benchmark required` and memory requirements are unknown.
* Model downloads are not resumable; a retry starts from zero after cleanup.
* Full update/repair management, storage relocation, caption editor redesign and the full Audio Studio/Engine Manager are Phase 4 scope.
* Real English and Filipino word timing/recognition, Taglish quality, and existing caption preview/export parity require remote CI and later physical/fixture validation.

## Gate

Phase 3 is not marked complete until the final regression/build results are recorded and reviewed. Do not begin Phase 4 or merge without the user's explicit approval.

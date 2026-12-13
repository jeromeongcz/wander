# Hybrid Media Production V1 — Phase 10 verification

Status: **Phase 10 acceptance partly verified.** The full-project mixed-media export gate now has a local native-render check; broader audio and source combinations still need coverage.

## Motion & Animation and Scene Preview

Motion & Animation uses the existing sequence preview endpoint and `SequencePlayer`. That shared preview data carries approved full-shot and interval-video sources, so this phase does not add a separate upload workflow. The player now waits for the decoded video frame at the requested media time before drawing, for both full-shot and interval sources. `tests/browser-interval-preview.mjs` opens Motion & Animation, seeks to three points inside an approved interval clip, and checks each clip frame against the displayed playhead time. `tests/browser-preview-clip.mjs` covers continuous playback of an approved full-shot clip.

The Scene Preview path uses the same preview data and player. Existing full-shot and interval preview tests cover the same source-selection behavior; this follow-up's browser check focuses on Motion & Animation.

## Full-project native export

`tests/hybrid-project-export.test.mjs` creates a local two-shot project with approved native artwork, uploads and approves an interval clip for one shot, reviews and approves the shots and composition, then runs the application's full-project export endpoint through native HyperFrames. It checks the resulting MP4 duration and frame count, compares three output frames inside the clip interval with the corresponding stored clip frames, and checks that native artwork resumes at the interval boundary and remains the source in the following shot.

No live AI, ComfyUI request, paid API, model download, sample benchmark or external media service is used. Fixtures come from local FFmpeg generators.

## Verified

- `HYPERFRAMES_BROWSER_PATH=/usr/bin/chromium node --test tests/hybrid-project-export.test.mjs tests/shot-intervals.test.mjs tests/shot-video-export.test.mjs tests/window-audio.test.mjs tests/window-scene-sound.test.mjs`: 11 passed, 0 failed; includes an actual 10-second native export decoded and checked, plus full-shot and interval export/audio checks.
- `WANDERER_BROWSER=/usr/bin/chromium HYPERFRAMES_BROWSER_PATH=/usr/bin/chromium node --test --test-force-exit tests/browser-interval-preview.mjs`: 1 passed; three seek positions verified in Motion & Animation.
- `WANDERER_BROWSER=/usr/bin/chromium HYPERFRAMES_BROWSER_PATH=/usr/bin/chromium node --test --test-force-exit tests/browser-preview-clip.mjs`: 1 passed; full-shot clip frame follows the displayed time during playback.
- `npm run typecheck` and `npm run build`: passed. Existing large JavaScript bundle advisory remains.

## Not verified

- Full-project export with kept clip audio and dialogue together. Source audio is muted in preview by design; export audio is covered by existing unit/native-shot tests, not by this project-level fixture.
- Full-project preview-to-export comparison for every source combination (full-shot video, consecutive intervals, image-only and multiple hybrid shots). Existing targeted tests cover individual cases, but not all in one project.
- Mac mini M1 performance, and visual continuity quality beyond frame-source/timing checks.

PR #143's first CI run on commit `ea5e68a` showed the six documented baseline failures plus the new interval-preview check timing out after its two-second frame wait. The browser check now allows up to ten seconds for a paused clip seek to decode; it passes locally. CI for the current PR head (`8880c99`) is queued, so the CI result for that adjustment is not yet verified.

## Artwork Shot Preview follow-up — December 14, 2026

The Artwork workspace now loads the selected shot through the existing `/sequences/preview` endpoint automatically, instead of displaying only still-frame states until Review Shot Motion is clicked. This also handles Guided mode when missing image reviews prevent an approval fingerprint but an active approved full-shot video can be compiled. Loading, retry and stale-response guards are local to the selected shot; approval/activation rules remain separate and unchanged. Timeline markers now occupy their own row below the mode tabs, with start/end labels and a readable elapsed/total display.

The final focused browser run passed seven tests: automatic Guided-mode full-shot playback and live activation without image artwork, seek/stepping, seven-state responsive/internal overflow checks, failed-load retry and prior-shot response rejection, automatic Artwork interval-video decoding, existing interval timing in Motion & Animation, and scene-production regressions. Earlier full-shot frame/time parity and thumbnail/player browser checks passed. Typecheck/build/diff checks passed; before/after mobile screenshots inspected. No live generation, actual iPhone Safari, full-project export or Mac mini performance verification was added by this follow-up.

## Pending narration and entire-shot coverage correction — December 14, 2026

The prior fixture omitted narration, which missed a strict server audio prerequisite. Artwork Shot Preview now explicitly requests a single-shot visual preview: unavailable narration/dialogue/other timed cues are listed as pending, while available tracks and resolved visual media retain their existing timing. An incomplete audio preview has no approval or motion-review versions. Default preview, composition, approval and export still require prepared audio; visual-only composition/project requests are rejected.

Active current entire-shot media covers the opening and all subsequent states without approving or changing saved images. Coverage-aware status replaces misleading missing-image counts and preparation actions. Guided approval checks exclude inactive images; motion-review provenance includes the clip so replacing footage requires fresh review. Removal restores native image requirements.

Focused server regressions passed (7), browser plus actual project hybrid-export regressions passed (8), and the expanded pending-narration browser and server safety checks passed again after final UI adjustments. The native 12-second export passed with the installed Chromium path configured. Coverage screenshot inspected; typecheck/build/diff checks passed. Source clip audio preview behavior is unchanged, and actual iPhone Safari/Mac mini performance were not tested.

Full `npm test` for this correction: 1,038 passed, 8 failed, 10 skipped (1,056 total). Six are the known baseline failures; the two additional native export failures explicitly reported missing Chromium configuration. Both the 12-second project export and imported-WAV audio export passed separately with `HYPERFRAMES_BROWSER_PATH=/usr/bin/chromium`. The full suite was not rerun with that environment setting; no assertion changes were made to those tests.

## Saved-video coverage switching — December 14, 2026

Uploaded videos now offer Switch coverage directly on the card and in Video versions. This reuses the existing video trim/retime dialog with a saved stream, plus the authoritative coverage resolver for This frame only / Entire shot. The source-version list can expose retained ancestors for the same frame, avoiding a second upload when a shortened version cannot cover the whole shot.

Approve & switch creates a new derived candidate, explicitly approves it and replaces active production coverage through existing validated activation. Source files and historical receipts are retained. Coverage fit and supported speed remain enforced, including a probe of the resulting file; unsupported stretching is refused. Production source links are replaced transactionally after validation. Keyframe-to-entire-shot conversion targets the correct opening frame and refreshes the cards/preview.

Focused server/media checks: 22 passed and 2 skipped without Chrome; configured native audio/interval export checks: 7 passed. Final legacy kept-audio metadata and source-preservation tests passed. Browser regressions: 4 passed, including both switch directions, saved-original selection, no upload requests, error recovery, targeting, thumbnail refresh, responsive opaque dialog and existing Auto Fit/player/Shot Preview behavior. Typecheck/build/diff check passed. Full npm test/CI, actual iPhone Safari, Mac mini performance and the user's production files were not newly verified for this addition.

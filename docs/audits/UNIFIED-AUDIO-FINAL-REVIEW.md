# Unified Audio Intelligence V1 — Phase 5A Review

## Scope and outcome

This review covers the implementation through Phase 4 on `feature/unified-audio-intelligence-v1` and the Phase 5A regression fixes. It does not certify physical model installation, inference quality, acceleration, or host performance; those remain Phase 5B work.

The reviewed implementation provides optional VoiceStudio integration, preserves Zonos3-Mini and the existing Whisper CLI path, keeps permanent model catalog data separate from local installation records, verifies pinned artifacts and plan-bound operations, requires explicit activation, and preserves approved media and voice versions through model removal. The new responsive Audio Production navigation and Engines subsections retain installation confirmations, status feedback, and the existing production workflows.

## Security and data-integrity review

Reviewed the engine-management catalog, hardware/compatibility assessment, artifact download and integrity checks, installer/uninstaller, managed Whisper model lifecycle and relocation, VoiceStudio address validation and API adapter, resource manager, audio-production routes, and backup/restore integration.

Observed protections include pinned artifact identity and hashes, bounded/allowlisted download redirects, safe extraction and path containment, local loopback-only VoiceStudio connections, explicit local confirmation for model mutation, blocking removal of active/dependent models, plan-bound storage relocation, local-only installation paths, preserved catalog entries, and additive transactional migrations. The code review found **no confirmed new critical or high-severity security issue** in this scope. This is a source review plus automated regression evidence, not an external penetration test.

Dependency audit: `npm audit` reports **0 vulnerabilities**.

## Phase 5A fixes made

- Updated stale browser test navigation from the pre-Phase-4 section names to the six current Audio Production sections and the nested Engines tabs.
- Updated the speech-recognition install browser test to exercise the current plan-bound confirmation and license acknowledgment UI; the stand-in now returns a synchronous installation plan as the route expects, and its size assertion matches the current MB display.
- Made a project artwork test use `path.basename` so it works with Windows path separators.
- Made Codex CLI discovery use the explicitly selected target platform's path separator and join rules, so platform simulations are deterministic on every host.
- Marked engine behavior tests that require the POSIX shell-based stand-in as skipped on Windows. The real engine is unavailable in that CI fixture; the skips avoid presenting an absent executable as a product defect. The platform-independent workflow logic remains covered by other tests.
- Closed the SQLite store before removing its temporary database in an audio library test, avoiding Windows file-lock cleanup failures.

These changes are limited to test coverage/fixtures except for the deterministic platform-aware path handling in Codex CLI discovery.

## Validation evidence

| Check | Result |
|---|---|
| TypeScript typecheck | Passed |
| Production build | Passed; existing Vite warning for a 1.30 MB minified entry chunk remains |
| Dependency audit | Passed; 0 vulnerabilities |
| Targeted engine, model, recognition, VoiceStudio, alignment, and resource tests | 41 passed, 0 failed |
| Audio Production/browser regression group at desktop/tablet/phone widths | 39 passed, 0 failed, 1 skip (no installed macOS voice) |
| Story DNA audio/video reference browser regression after updating its install confirmation | 2 passed, 0 failed |
| Targeted HyperFrames export acceptance with `HYPERFRAMES_BROWSER_PATH=/usr/bin/chromium` | 3 passed, 0 failed |
| Full local unit suite without HyperFrames browser configuration | 1,576 passed, 3 failed, 17 skipped; all three failures were native HyperFrames exports unable to locate Chromium |
| Exact three failed native export tests, rerun with `HYPERFRAMES_BROWSER_PATH=/usr/bin/chromium` | 3 passed, 0 failed |
| Full local browser suite (system Chromium, before the Story DNA test correction) | 208 passed, 10 failed, 1 skipped |
| Baseline comparison on a clean, built `origin/main` checkout using the same Playwright Chromium and FFmpeg | Reproduced the export parity, v3 acceptance, interval preview, video shot preview, auto-fit, coverage-switch and thumbnail-player failures; these tests already fail on main |

The complete browser suite is not green on this environment. Its known failures were reproduced on the clean `main` baseline: preview/export image differences (5.60 grayscale mean in the parity fixture and 12.57/255 in v3 acceptance), video playback frame checks, and H.264 upload metadata waits. Those are inherited test/environment failures, not regressions from the audio branch. The Story DNA failure was an outdated “Download speech model” selector; the test was corrected to exercise the current explicit plan and license confirmation and passes at desktop and phone widths.

On commit `1ef2881`, all three security regression jobs passed on Ubuntu 24.04, macOS 15, and Windows 2025. The refreshed `verify` job failed on the inherited browser failures; the full Windows and Windows security workflow jobs were still running when this report was prepared. A further PR run is required after the Story DNA fixture correction.

## Remaining limits and risks

- No actual VoiceStudio service, model artifact download, model inference, voice quality evaluation, or language-quality evaluation was performed.
- Simulated hardware profiles and mocked integration tests do not validate Metal, CUDA, Vulkan, MLX, or real host compatibility.
- No physical macOS or Windows host was available; Phase 5B remains required for those claims.
- The 1.30 MB minified entry bundle remains above Vite's 500 kB advisory threshold.
- Some integration tests are intentionally skipped when native Chromium, a macOS system voice, or Windows speech is unavailable; the refreshed CI job results must be reported separately from these local skips.

## Phase 5A disposition

Source review and local checks found no confirmed critical or high-severity security defect in scope. The audio-specific regressions and cross-platform fixes pass their targeted checks. Full-suite acceptance is **blocked by inherited main-branch browser failures**, with the new commit's full Windows job also pending. The branch remains a draft and must not be merged until the required CI state is resolved and the user explicitly approves merging.

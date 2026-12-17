# PR #307 CI investigation

Investigated application/test revision `44b4cb9` / documentation head `99e4d5f`, against fetched main `3a8fe54ae51bf793d315e41f3674ae401dfbf424`. Only PR #307 is open. This investigation changes documentation, not application behavior or test assertions. Temporary diagnostic scripts and synthetic media stayed outside tracked source. No real provider/model calls or production workspace changes.

## Actual CI outcome

PR workflow run [50156971566](https://github.com/jeromeongcz/wanderhub/actions/runs/50156971566): full unit suite **1,566 total, 1,560 passed, zero failed, six environment skips**. Browser aggregate: **219 total, 207 passed, 11 failed, one skipped**. Portable security checks passed on Ubuntu and Windows. Typecheck, build, portable transfer checks, transfer browser acceptance and restored native video acceptance passed. Thus the failed verify job is not a unit-suite failure.

## Browser findings

| Group | CI failures | Evidence and classification |
| --- | ---: | --- |
| Uploaded MP4 metadata/playback | 5 | Interval preview, shot preview, Auto Fit, coverage switching and thumbnail player time out awaiting decoded media. CI's Playwright Chromium 1194/Chrome 141 reports no H.264 or AAC support; system Chromium 156 reports both supported. All five pass with the codec-capable browser. Auto Fit and shot preview reproduce their exact timeouts on built main with the CI browser. Confirmed CI browser prerequisite problem, not evidence that PR #307 broke uploads. |
| Preview/export measurements | 3 | 24/30 fps parity and captioned film comparisons use `.299R+.587G+.114B` for browser pixels but FFmpeg `format=gray` for video. The 24 fps test produces exactly the same failing samples on main and PR: 5.60 at 0s, through 6.20 at 11.5s. A temporary diagnostic decodes export RGB and applies the identical browser formula, retaining all existing thresholds and distant-frame assertions: all eight 24 fps samples pass (1.85–2.10). Captioned-film differences similarly fall from 5.71/5.38/12.57/11.88 to 2.36/1.90/2.92/2.89 at 1/2.5/5/8.5s. The temporary captioned-film test also passes its remaining audio, subtitle and restart assertions (one test, 57.12 seconds). Production rendering was unchanged. This establishes inconsistent test measurements for the reproduced comparisons; the diagnostic is not a committed fix or certification of all visual output. |
| Story DNA reference list | 2 | `tests/browser-story-dna.mjs:55` reads `refs.count()` immediately after the add dialog closes. The component closes the dialog after the mutation, then reloads the profile asynchronously (`app/client/story-dna.tsx`). A temporary 350ms delay of profile GETs reproduces the exact `0 !== 3` failure on both built main and PR at 1280px. The ordinary three-width test passes locally. Confirmed existing synchronization race in the assertion; await the refreshed list without reducing the expected count. |
| Audio control at 320px | 1 | CI reports an `OUTPUT` extending beyond its cue container in `tests/browser-voice-clone-video.mjs:146`. The complete nine-case voice suite passes with system Chromium; the exact 320px case also passes separately with the CI Chromium build. Client cue CSS is unchanged by this PR. Root cause remains unproven: retain the assertion and capture actual bounds/fonts/screenshot in the failing environment before calling it resolved. |

Local unchanged targeted run: **17 passed, zero failed**, covering five media tests, Story DNA at three widths and nine voice-clone/video cases. With the CI browser, the targeted parity/video/film run reproduces **five failures out of seven cases**, including the exact CI numerical differences. These are browser diagnostics, not a new complete regression aggregate.

The first baseline browser comparison was discarded because that detached worktree had no build. After building main, the valid comparison reproduces 24 fps parity, Auto Fit and shot preview failures, and the delayed Story DNA failure. Baseline source was not changed; it reused installed dependencies for the build, so this is a source comparison, not a fresh lockfile-install comparison.

## Windows

The broader existing Windows job exhausted its 60-minute limit; the portable security job passed. The broad job's earlier portable transfers, typecheck, build and external-audio/Audio-Production stages run separately. Logs show concrete failures, not merely slow capacity:

- Voice-engine tests execute `tests/helpers/fake-engine.mjs:35`, a Unix shell script masquerading as Python. Pinning an injected platform to darwin does not make that executable portable. Failed fake-worker jobs are not native Apple-engine acceptance results. Replace the stand-in with a portable injected Node worker rather than dropping these behavioral assertions.
- SQLite cleanup fails with EBUSY. `tests/audio-production-library.test.mjs:158` opens `library.db` and removes its directory without closing the store. `tests/media-candidates.test.mjs:34` registers directory removal before store shutdown. Discovery/legacy fixtures show similar locked database/shm cleanup failures. These failures need explicit resource closure and correct cleanup ordering, validated on actual Windows; Linux unlink behavior masks them.
- The run also reports a platform-specific Codex discovery assertion. Its root cause has not been independently reproduced here. Final cancellation produces many unrun-file errors, which must not be counted as independent application regressions.

No claim that all Windows failures are fixed or fully classified. The passed 84-check Windows security subset does not replace the broader compatibility gate.

## macOS

Job [154669364739](https://github.com/jeromeongcz/wanderhub/actions/runs/50156971566/job/154669364739) has no executed steps. GitHub annotations say: “The job was not acquired by Runner of type hosted even after multiple attempts” and cite macOS arm64 capacity constraints. This is missing native evidence, not an application assertion failure. Rerun when capacity is available or use an authorized native runner; do not mark it passed.

## Merge assessment

Hold the merge. No production regression from this PR was established by the reproduced browser failures, but CI is still red and Windows/macOS acceptance remains incomplete. Recommended focused follow-up: codec-capable CI browser plus startup codec preflight; consistent RGB-based parity measurement without relaxing thresholds; asynchronous list-count waiting; portable fake-worker and deterministic database cleanup; diagnostic evidence for the mobile overflow; actual macOS execution. Do not waive existing checks, merge, or begin Release 2 on this evidence.

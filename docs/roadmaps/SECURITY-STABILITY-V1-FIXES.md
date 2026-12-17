# Security & Stability V1: patch follow-up fixes

Base: `3a8fe54` (PR #306). Branch: `feature/security-stability-v1`. This incorporates the supplied five-commit Claude patch and fixes all four issues raised in the independent patch review. It is not a claim that the original numbered 14-finding review or all Release 1 acceptance gates have been completed. The original review text is still unavailable. Release 2 is not started; merge is not authorized.

## Resolution matrix

| Patch-review finding | Implementation | Verification |
| --- | --- | --- |
| Cross-project asset deletion | Removed recursive consumer deletion. Generic file deletion only clears the owning scene and removes unused, unapproved same-file Library entries. Other scene references return 409 with scene/project names. Other asset FK consumers fail closed. | Real API tests preserve the other project's reference and file; an unknown future consumer also returns 409. Existing detached unused-file deletion still passes. |
| Approved Library deletion | Any approved Library item protects its file, even if unused. Dependency checks and SQL mutations run in the same transaction. | Unused approved item, used item, scene references, Library rows and bytes remain unchanged after refusal. An injected SQL failure rolls back the owning-scene and unapproved-Library changes. |
| Remote session expiry | Random session nonce, signed expiry, HTTPS-host binding and server-side 30-day validation replace the constant cookie. Token rotation invalidates sessions. | Boundary-expiry, tampered-expiry, wrong-host, unique-session, legacy-cookie and rotated-token tests. Existing authenticated API/event-stream tests pass. |
| Local engine authorization | Engine configuration/discovery/install routes reject remote and proxy requests. Discovered, legacy-settings and environment folders cannot synthesize until locally authorized. Authorization binds the canonical folder; disconnect/discovery resets it. The existing Engine card supplies the local action. | Signed-in remote requests cannot configure/install/discover; no execution before authorization; local authorization persists across restart. Imports cannot introduce authorization settings. Desktop/mobile browser tests authorize without executing a worker. |

## Supplied fixes retained

Malformed request targets return 400 outside dispatch without terminating the server. Portable audio settings use an explicit key allowlist; runtime engine paths and authorization remain machine-local across merge/restore. Corrupt creative plans are isolated for ordinary state reads while strict restore verification still fails. The open project alone receives its full plan; stale responses cannot replace a newly selected project. Machine locks use an OS-released SQLite guard. Project deletion removes its export/subtitle files. Credential redaction, accurate validation wording, development proxy port and Vite 7.3.8 fixes are retained.

The added process-lock test starts two independent Node processes, verifies only one claims the shared lock, kills the winner, and verifies the other recovers ownership. This supplements the supplied single-process interleaving tests.

## Verification

- Targeted server, API, engine and supplied review tests: **59 passed, 0 failed** (`node --test --test-force-exit --test-timeout=90000` with the targeted file list).
- Transfer, remote-access, process-lock and new security regressions: **114 passed, 0 failed**. These overlap the targeted set; do not sum them as unique tests.
- Chromium review/reconnect/engine-setup/engine-authorization suites: **8 passed, 0 failed**, including 390px and 1280px authorization checks. Captured and inspected `/tmp/security-engine-before-390.png` and `/tmp/security-engine-after-390.png`; desktop captures also produced. Browser screenshots use synthetic temporary folders.
- Typecheck and production build passed; existing bundle-size advisory remains. Dependency audit reports **zero vulnerabilities**.
- Complete local unit suite: **1,528 tests, 1,523 passed, 0 failed, 0 cancelled, 5 skipped**, 371.53 seconds. Command: `WANDERER_BROWSER=/usr/bin/chromium HYPERFRAMES_BROWSER_PATH=/usr/bin/chromium node --test --test-concurrency=4 --test-force-exit --test-timeout=120000 tests/*.test.mjs`. The skips are two real whisper/macOS-model checks, two installed-macOS-voice checks and one Windows-only installed-voice check on Linux. No model was downloaded to enable these optional native tests. Initial serial attempt was stopped and restarted with four file workers. `--test-force-exit` is explicit because existing engine-setup test processes retain handles after their assertions complete; no assertion was weakened.
- Required security CI: **47/47 passed on Ubuntu 24.04 and 47/47 on Windows 2025** for application commit `ec680b9`. Windows runner reports `win32/x64`, Node 24.24.0. The macOS 15 job is queued. These are real OS filesystem/process/security tests; Apple Silicon voice-engine behavior is simulated with fake files/workers, not actual MLX acceptance. The broader pre-existing CI jobs and full browser suite are still pending.

## Synthetic state benchmark

Run `node scripts/benchmarks/security-state.mjs /path/to/worktree` against each revision. Each temporary project contains a synthetic approximately 32.5KB creative draft; one selected project, no media/jobs. Two warmups, five measured HTTP reads, median round-trip time, raw JSON bytes. Both runs used this Linux Cloud machine with other local regression work active; timings and process RSS are indicative, not isolated hardware benchmarks or Mac mini predictions. RSS is an observation after each case in one process, not an allocation delta or peak.

| Projects | Before bytes | After bytes | Before median ms | After median ms | Before RSS MiB | After RSS MiB |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 1 | 36,205 | 36,205 | 3.64 | 3.37 | 100.4 | 105.8 |
| 25 | 896,860 | 51,340 | 24.08 | 12.02 | 116.5 | 121.5 |
| 100 | 3,586,435 | 98,665 | 117.05 | 35.76 | 211.5 | 126.6 |
| 250 | 8,965,735 | 193,465 | 217.67 | 97.18 | 338.2 | 158.7 |
| 500 | 17,931,235 | 351,465 | 412.30 | 179.28 | 402.2 | 179.5 |

The selected-project response at 500 projects is about 98% smaller in this fixture. Legacy unscoped `/api/state` intentionally remains compatible and still loads full plans. No claim that every workspace/state cost is eliminated.

## Behavior changes and limits

- Existing engine folders require one-time authorization on the local computer. Existing media, approvals and histories are retained. No engines/models were downloaded or real AI generation performed; tests use offline fakes and local media fixtures.
- Authorization binds the resolved folder, not executable content hashes. Trusted local users can change files there; keep installation folders protected. Existing engine authorization survives a complete restore on that same computer, never travels in a package.
- Existing constant remote cookies require a fresh sign-in. Remote auth remains opt-in via the documented environment setting; without it, the private Tailscale trust boundary is unchanged. Public exposure is not supported.
- Generic deletion intentionally refuses retained production consumers and approved Library items rather than deleting their histories. A conflict explains which feature owns the dependency.
- The exact original 14-finding matrix, native macOS/Windows execution and full Release 1 acceptance remain separate gates. Do not merge or begin Release 2 without explicit approval.

Claude attribution is retained alongside Codex for the supplied patch work.

### CI setup follow-up

The first new Linux security job ran 46/47 checks successfully; its existing remote upload/approval check failed because FFmpeg was not installed in that new job. Added FFmpeg installation on each matrix OS. GitHub rejected `macos-14` as unsupported, so the matrix now uses `macos-15` and records actual OS/architecture. These are corrected job setup failures, not waived application assertions. Corrected Ubuntu and Windows security jobs each pass all 47 checks. macOS remains queued.

## PR #307 follow-up: two incomplete hardening paths

- **Claude credential redaction:** use the same `safeProviderDetail` function as Codex before logging or returning Claude failure details. Regression cases use only synthetic credentials and exercise SDK errors, result bodies and Error objects; ordinary errors and usage-limit behavior remain intact. The HOME-redaction test uses a temporary synthetic HOME value and restores it, so it does not depend on Unix environment layout.
- **Versioned-plan structural safety:** `creative/readable-plan.mjs` checks core collections, records and known scalar/container types before a current or previously approved versioned plan is used. The check does not transform data, remove fields, change IDs or apply artistic/approval constraints. A negative duration can still be reviewed; a numeric scene collection cannot reach React. Existing legacy normalization remains unchanged. Unreadable projects show the existing recovery notice; strict restore refuses a malformed versioned draft and rolls back destination records.

Follow-up verification: **133** creative/provider/staged checks, **141** overlapping transfer/security/provider checks, **5** Chromium browser checks, typecheck and production build all passed. The browser regression verifies the reported `schemaVersion:2, scenes:5` case, no JavaScript errors, navigation to a healthy project and unchanged saved draft bytes. Server regressions also verify unchanged approval/version/history and rollback of a rejected complete restore. No real provider, engine or model operations were used.

The earlier full-suite and native security CI results above belong to the pre-follow-up application revision. These focused changes were not followed by a second complete local suite; fresh CI is pending. The read-safety and Claude failure suites are now included in required portable security CI. No merge or Release 2 work authorized or performed.

## PR #307 further review: required contracts, proxy configuration, cleanup ordering

1. The first structural guard checked types only when many required fields happened to be present. The revised guard explicitly requires the core saved Draft, scene, production and shot contracts, and checks visual, sequence, action and motion containers when present. Tests remove or replace every required core field (192 cases), and browser tests exercise the three actual crash cases. Optional extensions and unknown additive fields are not rewritten. Historical omission of the derived full-frame hint remains supported by the existing repair workflow; action-detail maps remain partial string maps. Existing local-repair/scoped-repair regression assertions remain intact.
2. Vite loads root `.env` through the same helper as the backend before resolving the proxy target. Exported environment variables retain priority; invalid ports use the same validation. Temporary-root subprocess tests cover dotenv port 5123, exported override 6100, default 4318 and rejection of an invalid port. No real workspace `.env` file is changed.
3. The child-server malformed-request test awaits process `close` before deleting the SQLite files, escalates termination after five seconds if needed, and uses bounded filesystem retries. This addresses the observed Windows EBUSY cleanup race; it does not skip or soften the security assertion.

Current verification: 160 creative/security/staged checks, 33 overlapping focused checks, eight Chromium browser checks, typecheck, build and whitespace checks passed. Full-suite and current native CI results are still pending at this implementation commit. Earlier aggregates above are historical results, not claims about this revision.

### Final verification of the three further-review fixes

Application revision `e12d725` passed the complete local unit suite: **1,552 total; 1,547 passed; 0 failed; 0 cancelled; 5 legitimate native/model skips**, 383.78 seconds. Command: `WANDERER_BROWSER=/usr/bin/chromium HYPERFRAMES_BROWSER_PATH=/usr/bin/chromium node --test --test-force-exit --test-concurrency=4 --test-timeout=120000 tests/*.test.mjs`. The five skips remain the two real whisper/macOS-model checks, two installed-macOS-voice checks and one Windows-only voice check on Linux.

Eight Chromium browser checks pass. The original missing-dialogue, missing-sourceIds and incomplete-shot probes now each report `accepted:false`, `unreadable:true` and no JavaScript errors. Required-field tests exercise 192 deletion/wrong-type cases without weakening semantic/local-repair regression assertions. Typecheck, build (existing bundle advisory) and whitespace checks pass.

Actual security CI at this application revision: **70/70 Ubuntu 24.04, 70/70 Windows 2025 x64**, no failures/skips. The Windows malformed-request fixture that previously failed with EBUSY now passes after waiting for process shutdown. Dotenv-only port, exported override, default and invalid-port tests also execute in that portable matrix. macOS 15 and the broader existing CI remain pending; actual MLX/M1 voice-engine or performance acceptance is not claimed. No merge or Release 2 work has occurred.

## Saved configuration boundary and natural test shutdown

Saved configuration now receives a non-mutating structural check in `read()` and `summaryForState()`, alongside draft checks. Required core settings and source collections are enforced; existing optional features and partial generation preferences remain supported. String-map detail values are checked before consumers call string methods. This is not a new authoring validator: it does not normalize source URLs/IDs, impose current enum choices, apply defaults or rewrite approved configuration. Ordinary reads isolate bad projects; strict complete restore rejects bad configuration and preserves the destination, including its existing approval/version data.

New tests cover all state read scopes, required config/source field omissions and wrong types (42 cases), numeric source collections and production-format values, nested preference corruption, browser recovery/navigation, raw-byte preservation and two malformed-config restore cases. A positive legacy fixture preserves historical settings, source IDs/URLs, partial generation preferences and additive metadata. Targeted creative/transfer/security verification: **266 passed**; browser verification: **10 passed**. Typecheck/build pass. These sets overlap earlier runs and are not a fresh full-suite aggregate.

The CI timeout investigation reproduced a separate fixture lifecycle bug: restarting a fixture leaked the previous listening server. `tests/helpers/app-fixtures.mjs` now closes it before opening the replacement. `tests/app-fixture-lifecycle.test.mjs` verifies SSE termination, persistent project data and compatibility with explicit stop/restart callers. The engine setup/dialogue/lifecycle suites finish naturally (**13 passed**), and the updated portable security command finishes naturally (**84 passed**, no failures/skips). Its CI command no longer needs `--test-force-exit`.

The complete local suite is being re-run without forced exit. Fresh native/full CI results are pending. Earlier broad Windows failures and macOS runner-capacity cancellations are not waived or marked resolved. No application merge or Release 2 work is authorized.


Final verification at application/test revision `44b4cb9`: the complete local suite finishes **without forced exit**, with **1,566 total; 1,561 passed; 0 failed; 0 cancelled; 5 legitimate native/model skips**, in 333.46 seconds. Command: `WANDERER_BROWSER=/usr/bin/chromium HYPERFRAMES_BROWSER_PATH=/usr/bin/chromium node --test --test-concurrency=4 --test-timeout=120000 tests/*.test.mjs`. The skips are the same two real whisper/macOS-model checks, two installed-macOS-voice checks and one Windows-only voice check on Linux. Ten targeted Chromium browser checks, typecheck/build and whitespace validation pass. Required security CI at this revision passes **84/84 on Ubuntu and 84/84 on Windows x64 without forced exit**. macOS and broader existing CI remain pending; earlier broad Windows failures are not claimed resolved. These results verify the saved-configuration fix and natural fixture shutdown, not the missing original 14-finding matrix or full Release 1 acceptance. PR #307 remains unmerged; Release 2 has not begun.

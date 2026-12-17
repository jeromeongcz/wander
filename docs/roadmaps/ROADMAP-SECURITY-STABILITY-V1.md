# Security, Stability & Architecture Enhancement V1

Repository: `jeromeongcz/wanderhub`  
Audited baseline: `3a8fe54ae51bf793d315e41f3674ae401dfbf424` (PR #306)  
Release 1 branch: `feature/security-stability-v1`  
Status: **The supplied patch and its four review follow-ups are implemented on the feature branch; verification is in progress. The original numbered review remains missing, so complete Release 1 acceptance is not claimed. No merge.**

## Required input and patch inventory

The request refers to **WanderHub code review.txt**, containing 14 original findings. That document is not attached in the available conversation files and was not found in the accessible attachment/workspace directories. The five-commit patch has now been supplied and reviewed in a separate detached worktree; see [patch review](SECURITY-STABILITY-V1-PATCH-REVIEW.md). The original numbered review remains unavailable.

A GitHub read confirmed main at the baseline above, with zero open PRs. All published branch refs were fetched. No published branch tip was found containing commits after that baseline; the main refs are the only fetched refs containing it. This does not establish whether another computer has an unpublished patch. The pre-existing checkout was clean and was left on its own branch; this audit uses the isolated worktree `/workspace/wanderhub-security-stability-v1`.

| Required matrix | Current verification status |
| --- | --- |
| Original findings 1–14 | Cannot assign fixed / partially fixed / unresolved / not applicable without their actual text. No substitute findings or invented numbering are used. |
| Reported unpushed patch | Supplied and tested separately: two High data-protection findings and one Medium session-expiry finding remain. See the patch review. |

The missing document blocks completion of Phase 0 and the original-findings acceptance matrix. Obtain it and, if available, the patch or its branch/path before moving to Phase 1. This is a missing-evidence blocker, not a request to reauthorize the already approved Release 1 work.

## Independently established baseline findings

These IDs are local audit IDs, **not** the 14 original review IDs. Severities are provisional until the complete scope and patch can be compared.

| ID | Finding and source | Evidence and status |
| --- | --- | --- |
| IA-01 — High | Malformed request URL can terminate the server. `app/server/index.mjs:1125` parses the URL synchronously before the `dispatch(...).catch(...)` boundary. | Confirmed in an isolated child server with a fresh temporary workspace: an invalid absolute request target produced `ERR_INVALID_URL` and process exit 1. No production server was contacted. Unresolved. |
| IA-02 — High | Portable-record validation accepts runtime engine configuration. `app/server/transfers/registry.mjs` classifies `audio_production_settings` as portable settings; `transfers/import.mjs` validates generic records but does not allowlist settings keys/values. `audio-production/engines/zonos3.mjs:18` reads `zonos3Dir` and derives an interpreter path from it. | A temporary-workspace snapshot containing a synthetic `zonos3Dir` passed `validateRecords`. No engine/interpreter was executed. Full restore inserts the validated settings rows. An exploit or complete hostile archive was not executed. Unresolved validation/authorization boundary. |
| IA-03 — High | Generic asset deletion can remove an approved Asset Library entry and clear a reference in another project. `app/server/index.mjs:749` protects composition/scene snapshots but otherwise clears all matching `scenes.asset_id` values and recursively deletes FK consumers. | A database/API fixture with an approved library entry and a second project's scene reference returned HTTP 200 on DELETE, removed the approved entry and cleared the other project's reference. A separate artwork-layer dependency fixture instead returned HTTP 500 and rolled back, illustrating the lack of an actionable dependency policy. Only temporary fixture data was changed. Unresolved. |
| IA-04 — High availability | One corrupt creative draft breaks the global bootstrap. `app/server/creative/engine.mjs:31` parses JSON without per-project isolation; `stats():182` reads every stored plan during `/api/state`. | Corrupting one temporary draft caused `/api/state` to return 500 while the healthy project's database record remained intact. No healthy project was deleted. Unresolved. |
| IA-05 — Advisory Critical | Pinned development dependency `vite@7.2.2` is affected by current advisories. | Actual `npm audit --json` reports one critical package and recommends `7.3.8` as a non-major fix. Advisory set includes GHSA-p4f5-76q4-ffq7 and several file-read/Windows editor issues. Runtime exploitation and production applicability were not tested; the built production server is distinct from Vite's development server. Unresolved. |
| IA-06 — Development reliability | `vite.config.ts` proxies `/api` to port 4317; `readPort()` / the startup script default to 4318. | Source-confirmed default configuration mismatch. A browser development-proxy reproduction has not been run. Unresolved. |

Additional areas requiring validation, not verified resolutions:

- `heavy-lock.mjs` uses exclusive file creation but reads/checks owners and then unlinks or renames paths separately. Stale recovery and heartbeat/release races require deterministic multi-process tests.
- Remote access currently relies on configured Host/Origin checks and a trusted Tailscale policy; README explicitly says there is no application login. This is not an authenticated user/session boundary. Local, configured-proxy, streaming and any WebSocket paths need a coherent Phase 4 review; no unauthorized real remote host was probed.
- Provider redaction needs token-format and structured-error tests. Existing masking must not be treated as proof that every credential shape is removed.
- Bootstrap eagerly returns complete creative plans. No 1/25/100/250/500-project performance measurements have been made yet.

## Existing work to preserve

Read current AGENTS.md, architecture/workflow/provider/UI/progress guidance and current Import & Export V1 review documentation. Current main removes native image generation; this initiative must not restore ComfyUI or any image engine. Current transfer code already has staged file validation, write leases, retained-file tracking, rollback journals, recovery fences and browser rollback work. Historical documents sometimes describe these as unmerged; current source and test evidence take precedence.

The worktree isolates this audit from earlier Claude/Codex branches. Unpublished work outside the accessible machine cannot be inspected and will need comparison before reuse or replacement.

## Phase 0 verification

- Node: `v24.22.3`, Cloud Linux. No actual Apple Silicon or Windows execution claimed.
- `npm ci`: passed using the existing lockfile; no dependency versions changed. npm reported installation-script policy warnings for esbuild; the existing typecheck/build still succeeded.
- `npm run typecheck`: passed.
- `npm run build`: passed; existing large-bundle advisory. Main bundle: approximately 1,264 kB / 380 kB gzip.
- `npm audit --json`: failed acceptance, with one Critical package (`vite`) and no other package severity counts in this run.
- Existing focused transfer / integrity / roundtrip / recovery / remote-access baseline: **66 passed, 0 failed**.
- Isolated malformed-URL child-process probe: confirmed server termination.
- Isolated settings/deletion/corrupt-draft probes: confirmed the behaviors described above; no live engine, provider or production workspace was used.
- Full configured `npm test`: running; baseline failures already observed in voice/engine tests. No complete pass/fail count claimed until the run ends.

Raw local evidence is in `/tmp/security-stability-baseline-{tests,focused,typecheck,build}.log`, `/tmp/security-stability-baseline-audit.json`, `/tmp/security-stability-request-audit.mjs` and `/tmp/security-stability-data-audit.mjs`. These are current-session artifacts, not portable release evidence; summarize or promote selected evidence when the original findings are available.

## Authorized Release 1 sequence and gates

1. **Phase 0 — audit:** map every original finding to current code, compare accessible patches/concurrent work, capture reproducible baselines and risks. Current gate is blocked on the review document.
2. **Phase 1 — security:** contain malformed requests; enforce portable-settings allowlists and device-local executable authorization; improve credential handling; update vulnerable dependencies; test hostile import/restore and request cases.
3. **Phase 2 — integrity:** explicit asset dependency policies, approved/shared asset protection, corrupt-project isolation, safe export/subtitle cleanup and rollback tests.
4. **Phase 3 — resources:** atomic cross-process locking and recovery; lightweight state summaries and on-demand drafts; before/after measurements for 1, 25, 100, 250 and 500 projects with hardware/environment recorded.
5. **Phase 4 — remote access:** one explicit authorization boundary for sensitive routes/streams, trusted-local behavior, secure token handling and Tailscale-compatible UI; test reads/writes/streaming and any actual WebSocket endpoints.
6. **Phase 5 — portability:** test/process portability, dev proxy and validation wording; native executable/filesystem discovery; Linux/macOS/Windows CI with actual native results distinguished from simulations.

Validate and document each phase before beginning the next. Do not weaken tests to satisfy acceptance. Do not use the old six-failure baseline without reconfirming it on this main revision.

Release 1 acceptance requires the complete 14-finding matrix, no unresolved critical/high findings in scope, passing required tests/typecheck/build, documented dependency audit, preserved projects/approvals/history, safe import/restore and remote access. Stop at that release boundary for the user's explicit merge approval.

## Release 2 boundary

Phases 6–9 (server/client architecture, quality/docs and comprehensive module regression) are **not started**. They require Release 1 approval and merge, then their own `feature/architecture-enhancement-v1` branch. Do not replace the newer Scene Production V3 modules with an older architecture during audit or repair.

## Patch follow-up implementation

The user authorized “Fix all” after the independent patch review. The supplied patch was reused and all four review follow-ups were implemented. See [implementation and verification](SECURITY-STABILITY-V1-FIXES.md). Earlier baseline findings above describe main, not the current feature branch. Release 2 remains unauthorized.

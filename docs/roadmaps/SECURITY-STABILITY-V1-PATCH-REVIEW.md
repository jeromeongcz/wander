# Supplied security patch: independent review

Historical review of the supplied patch only. The subsequent authorized fixes are tracked in [implementation and verification](SECURITY-STABILITY-V1-FIXES.md).

Baseline: `3a8fe54ae51bf793d315e41f3674ae401dfbf424`, reconfirmed with fetch. Reviewed the five-commit `wanderhub-review-fixes.patch` supplied by the user (SHA-256 `2d453ba5d7ccded7d960e66868fe11adcc7c5816b7cf6ecb378d727ad298ca5a`). Applied only to detached worktree `/workspace/wanderhub-patch-review`. The Release 1 branch application source remains unchanged. Nothing committed, pushed or merged.

Verdict: useful fixes, but not sufficient for Release 1 acceptance. The patch applies cleanly. Passing supplied tests does not cover the remaining data-integrity issues.

## Findings

Line references below refer to the fully applied patch in the detached review worktree.

1. **High — generic asset deletion still clears another project's direct scene reference.** `app/server/index.mjs:760–767` checks only artwork layers and Library child entries. A direct `scenes.asset_id` reference is not checked; DELETE then clears every matching scene, across projects. Reproduced with two temporary projects, an approved Library item and a direct reference from the second project's scene. After removing the artwork-layer dependency, DELETE returned 200 and cleared the second project's scene reference. Replace generic recursive deletion with explicit dependency policies and return 409 naming consumers before any mutation.
2. **High — patch 5 reopens deletion of approved Library items.** `app/server/index.mjs:760–763` ignores `library_entries.approved` and permits deleting an approved item if the two dependency checks find no users. The same temporary API fixture deleted the approved item. Patch 5 also removes the test that protected the unused case. A confirmation message is not the requested approved-item protection. Require explicit Library lifecycle operations before generic file deletion.
3. **Medium — remote sessions have no server-enforced expiry.** `app/server/remote-access.mjs:69,88–93` creates a constant session value for every login using the same configured token. Cookie Max-Age only directs browser storage; the server accepts a captured value indefinitely until token rotation. A synthetic login cookie was accepted with the clock advanced 31 days. Sign an expiry (and preferably a unique session identifier) and validate it server-side. Add expiry/replay tests. This does not allow guessing a strong token; it extends the replay lifetime of a disclosed session credential beyond the documented 30 days.

## Remaining Release 1 scope

- The patch does not add explicit local authorization for newly configured engines. The PUT engine-folder route (`app/server/index.mjs:549`) still uses normal workspace access and `setDir` persists the chosen folder; synthesis later derives its interpreter from that folder (`audio-production/engines/zonos3.mjs:56–75`). No interpreter was executed in this review. This is a missing requested boundary, not evidence of an unauthenticated remote execution exploit.
- Lock tests force interleavings within one process; they are useful but do not establish cross-process contention, crash recovery or native Windows rename/locking behavior.
- No 1/25/100/250/500-project benchmarks or complete native macOS/Windows acceptance are supplied or claimed.
- The original numbered 14-finding review text is still unavailable. This patch enables inspection of the proposed fixes but does not establish that every original finding has been mapped and resolved.

## Verified results

- Clean application to current main; `git diff --check` passes.
- `npm ci`, `npm run typecheck`, `npm run build`: passed. Existing large-bundle advisory remains.
- `npm audit --json`: zero reported vulnerabilities after the Vite 7.3.8 update.
- Supplied critical/medium/low server tests: **26 passed, 0 failed**.
- Existing API, remote-access, heavy-lock and transfer regression suites: **112 passed, 0 failed**.
- Chromium browser review/reconnect suites: **5 passed, 0 failed**.
- Independent temporary data-policy probe: artwork-layer dependency now returns 409; corrupted draft no longer breaks global state; approved deletion and cross-project direct-reference clearing remain reproducible.
- Synthetic remote-cookie probe: cookie accepted after 31 days. No real credentials, production data, generation jobs, paid/provider calls or model operations used.

These are targeted checks, not a complete unit/browser suite or native cross-platform certification. The prior full baseline run did not produce a final aggregate and is not counted as passed.

## Recommendation

Reuse the malformed-URL, portable-settings, corrupt-plan isolation, proxy, redaction and dependency fixes after strengthening the findings above. Preserve Claude attribution. Do not merge this patch as the completed Security & Stability release. Continue the authorized phased implementation separately from this review.

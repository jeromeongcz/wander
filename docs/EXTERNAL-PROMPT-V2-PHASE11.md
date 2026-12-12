# External Prompt Compiler V2 — Phase 11 verification

Phase 11 adds end-to-end regression coverage for the shared external prompt workspace and records the final automated results. The review uses local fixtures and formatting profiles only. No external image/video generation, paid API, model download, or live ComfyUI request was used. External artistic acceptance remains unperformed because it requires separately authorized external rendering.

## Verified

- `npm run typecheck` — passed.
- `npm run build` — passed. Vite reports the existing large-chunk advisory (about 941 kB minified JS).
- Focused prompt compiler, validation, style registry, attachment, integration, and native snapshot suites — 33 passed, 0 failed. The native reference prompt snapshot covers 324 outputs across styles and models.
- `WANDERER_BROWSER=/usr/bin/chromium node --test --test-force-exit tests/browser-external-prompts.mjs` — 1 passed. It verifies the prompt preview against the API result, generator profile formatting, temporary editing and restore, exact clipboard text, mobile layout at 390 px without horizontal overflow, and zero ComfyUI submissions.
- `git diff --check` — passed.

The browser test caught an actual state bug: parent renders recreated warning/attachment arrays, causing the workspace's prop-sync effect to reset the selected generator profile. `app/client/external-prompt-workspace.tsx` now keys that synchronization to serialized input values, so harmless rerenders preserve the selected profile while changed prompt inputs still refresh the workspace.

## Full-suite result and limits

`npm test` ran 997 tests locally: 981 passed, 6 failed, and 10 skipped. Four failures are installer tests blocked by the workspace's 625 MB free-space limit (the installer requires 1 GB spare). Two native export acceptance tests (`export-12s` and imported-WAV sequence audio) failed because local HyperFrames/media validation did not finish. They failed again when rerun with `HYPERFRAMES_BROWSER_PATH=/usr/bin/chromium`. Ten other native HyperFrames checks skipped because the local test environment does not satisfy their native rendering prerequisites.

Both hosted CI runs passed typecheck and build, then ran all 997 unit tests with 996 passed, 0 failed, and 1 skipped. The browser suite ran 66 checks: 59 passed and 7 failed. The seven failures exactly match the documented base-branch set: two 24/30 fps preview/export parity checks, interval preview, and four Script Writing/Speech & Timing checks. The new external prompt browser test passed in both runs. No other failures appeared.

The seven existing browser CI failures on the base branch remain documented in [the verification record](EXTERNAL-PROMPT-V2-VERIFICATION.md). The full browser suite was not rerun locally; CI ran it. Locally, only the new external prompt browser test was run.

## Not evaluated

- External generator artwork quality, identity accuracy, or style adherence. No generator was called.
- Provider-specific syntax or claimed provider capabilities.
- Populated attachment downloads in the browser; these remain covered by existing route/unit checks, not this browser scenario.
- Mac mini (M1) performance.

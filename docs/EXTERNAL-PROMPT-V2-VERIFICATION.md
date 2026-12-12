# External Prompt Compiler V2 verification

## Phases 1–3 local verification

Verified on branch `feature/external-prompt-v2-p1-3`, based on `5181448`:

- `node --test tests/external-prompt-image.test.mjs tests/external-prompt-contract.test.mjs tests/external-prompt-styles.test.mjs tests/reference-prompt-profiles.test.mjs tests/reference-upload.test.mjs` — 29 passed, 0 failed.
- `tests/reference-prompt-profiles.test.mjs` checks the existing 324 saved native reference outputs across 18 styles and SDXL/Animagine XL. No native compiler source was modified.
- `npm run typecheck` — passed.
- `npm run build` — passed; Vite emitted the existing large-chunk advisory (933.40 kB minified JS, 279.87 kB gzip).
- `git diff --check` — passed.

No external model, AI provider, ComfyUI, paid API, live image/video generation, model download, or project-data mutation was used. No external rendering acceptance was performed. The project’s full unit and browser suites were not run locally. External prompt wording quality is not established by these deterministic tests.

## Phases 4–6 local verification

Verified on `feature/external-prompt-v2-p4-6`, based on merged PR #146 at `298c49b`:

- Focused prompt/state/timing/attachment tests and the native snapshot: 35 passed, 0 failed. The run included the 324-output native reference snapshot, approved/unapproved/stale manifest filtering, and the empty-manifest API response.
- `npm run typecheck` — passed.
- `npm run build` — passed; Vite emitted its large-chunk advisory (934.11 kB minified JS, 280.07 kB gzip).
- `git diff --check` — passed.

Explicit state overrides remove conflicting base appearance details in copied references; unresolved conflicts remain authored with review warnings. Full-frame output receives its resolved schedule and actual format from the existing planner. Native prompt inputs and compiler sources remain untouched. The populated approved manifest builder is unit-tested, but the database-backed populated route and browser multi-download are not verified. The complete full unit/browser suites and external artistic acceptance were not run.

## Base CI evidence

PR #145 was explicitly merged by the user. Both runs on that documentation-only PR and the CI run on its unchanged base commit `8113d54` failed on the same seven browser checks: the two 24/30 fps preview/export parity checks, interval-preview frame check, and four Script Writing/Speech & Timing checks. The project brief had documented six failures; the interval-preview failure is also present on the base commit and was therefore not introduced by the audit. Typecheck and build passed in those CI jobs. This is recorded for accurate interpretation; no unrelated baseline failures were changed in Phases 1–3.

## Not verified

- Generated artwork quality, identity accuracy and style adherence in an external generator.
- Whether all external tools respect negative instructions and aspect ratio as described.
- Populated approved attachment manifest and per-file/batch download behavior in a browser. The empty manifest route is tested.
- The reference prompt UI state picker; explicit `sequenceId`/`stateId` is supported by the endpoint, and unselected ambiguous references get an actionable warning.
- Video prompt V2, generator-specific profiles, prompt validation and unified prompt workspace remain later phases.
- Mobile behavior of the future unified prompt workspace.

## Phase 11 regression review

Both Phase 11 CI runs passed typecheck/build and ran 997 unit tests (996 passed, 0 failed, 1 skipped). The browser suite had 59 passes and the same seven failures documented on the base commit above; the new external prompt browser test passed in both runs. Phase 11's focused verification, full local-suite limitations, and the rerun of the two native export checks are recorded in [the Phase 11 report](EXTERNAL-PROMPT-V2-PHASE11.md). External artistic acceptance remains unperformed; no external generation was authorized or used.

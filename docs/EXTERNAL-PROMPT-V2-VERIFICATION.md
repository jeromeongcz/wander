# External Prompt Compiler V2 verification

## Phases 1–3 local verification

Verified on branch `feature/external-prompt-v2-p1-3`, based on `5181448`:

- `node --test tests/external-prompt-image.test.mjs tests/external-prompt-contract.test.mjs tests/external-prompt-styles.test.mjs tests/reference-prompt-profiles.test.mjs tests/reference-upload.test.mjs` — 29 passed, 0 failed.
- `tests/reference-prompt-profiles.test.mjs` checks the existing 324 saved native reference outputs across 18 styles and SDXL/Animagine XL. No native compiler source was modified.
- `npm run typecheck` — passed.
- `npm run build` — passed; Vite emitted the existing large-chunk advisory (933.40 kB minified JS, 279.87 kB gzip).
- `git diff --check` — passed.

No external model, AI provider, ComfyUI, paid API, live image/video generation, model download, or project-data mutation was used. No external rendering acceptance was performed. The project’s full unit and browser suites were not run locally. External prompt wording quality is not established by these deterministic tests.

## Base CI evidence

PR #145 was explicitly merged by the user. Both runs on that documentation-only PR and the CI run on its unchanged base commit `8113d54` failed on the same seven browser checks: the two 24/30 fps preview/export parity checks, interval-preview frame check, and four Script Writing/Speech & Timing checks. The project brief had documented six failures; the interval-preview failure is also present on the base commit and was therefore not introduced by the audit. Typecheck and build passed in those CI jobs. This is recorded for accurate interpretation; no unrelated baseline failures were changed in Phases 1–3.

## Not verified

- Generated artwork quality, identity accuracy and style adherence in an external generator.
- Whether all external tools respect negative instructions and aspect ratio as described.
- Reference appearance-state selection for transformed characters; ambiguous input gets a warning but is not resolved.
- Any prompt for opening frames, keyframes, videos, attachments or generator-specific profiles. Those remain later roadmap phases.
- Mobile behavior of a unified prompt workspace; the existing reference quick-copy action only displays returned warning notes.

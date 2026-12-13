# Prompt Engineering V3 — Phase 17: Actual ComfyUI and external profiles

**Status: implementation and focused verification complete; user authorized merging PR #174, but hosted CI is being reconciled against the base branch before the merge.**

## Changes

- External reference prompts use the V3 reference visual-context adapter after explicit appearance-state resolution. Frame prompts use the same `ResolvedVisualContext` supplied to native frame compilation, including current state fragments, scoped subject state and explicit continuity facts. The external formatter does not select states or invent visual details.
- Environment-reference composition names concrete location, architecture/layout/material facts and only includes a described occupancy/visibility state. Generic placeholders such as “authored occupants”, “authored visibility”, “approved architecture” and “authored lighting” are not emitted as if they were visual instructions; actionable review findings identify placeholder fields. Explicit lighting and atmosphere are retained.
- Composition instructions follow the reference purpose (full-body character, close face, location, isolated object) or the opening/keyframe moment. Aspect ratio remains in prompt details and actual workflow dimensions; generic aspect-ratio prose is not copied into prompts.
- Video prompts use direct duration/scene wording and retain resolved start/end state, movement, camera, continuity and stillness inputs.
- Clipboard preview and copy use the same profile-aware text. Natural-language profiles do not add a `Positive prompt:` label; they include inline negative text when an explicit manual negative remains separate. Separate-field profiles expose Copy Positive, Copy Negative and Copy Both, with the two labels on combined output and raw text on individual actions. Manual positive and negative bodies are not rewritten. Actual ComfyUI continues to display/copy native payload strings through the authoritative request resolver.

## Verification

- `node --test tests/external-prompt-image.test.mjs tests/external-prompt-frame.test.mjs tests/external-prompts.test.mjs tests/actual-comfyui-prompt.test.mjs`: **29 passed, 0 failed** (December 13, 2026).
- Added deterministic clipboard tests for inline-negative natural-language formatting, separate-negative labeled formatting, and verbatim individual prompt bodies. Updated browser regression coverage for Stable Diffusion separate-field actions and inline-profile preview/copy equality.
- Actual ComfyUI parity tests passed for reference, selected appearance state, opening frame and keyframe workflows; prompt inspection performed no generation submission.
- Browser regression `WANDERER_BROWSER=/usr/bin/chromium node --test --test-force-exit tests/browser-external-prompts.mjs` passed (1 test, desktop and mobile flows).
- No live image/video generation, AI request, native compiler modification, project mutation, approval mutation or model use.

### Hosted CI follow-up

- The first hosted run surfaced two stale test expectations for the deliberately changed external style and stillness wording. Updated those assertions and verified the affected style/validation suites locally (**10 passed, 0 failed**).
- The updated hosted run completed with those same six failures only. They reproduced when running the affected test files against the exact PR base `origin/main` at `6278dcb`: the image batch occupancy assertion, two reference-generation prompt snapshots, reference-upload route assertion, rendering-style stored-shot snapshot, and visual-quality benchmark snapshot. This baseline comparison ran 120 tests: 114 passed and the same six failed. No other hosted failure remained after the two stale wording assertions were corrected.

## Limitations and gate

- There are no approved project fixtures for all named V3 assets/styles in this checkout; coverage is through existing deterministic synthetic fixtures. No artistic-quality improvement is claimed.
- Typecheck and production build passed locally. Phase 13 controlled visual comparison remains pending; Phases 18–19 are outside this phase.
- **Review gate:** user authorized merging PR #174. Hosted CI has the six failures reproduced on its exact base; merge will use the repository's established baseline-failure process.

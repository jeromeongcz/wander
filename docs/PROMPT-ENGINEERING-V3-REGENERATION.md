# Prompt Engineering V3 — Phase 16 regeneration and correction

## Source audit

The approved full-frame plan is recompiled through `planAssets()` when the production sequence is loaded. `Generate missing`, `Generate all`, `Generate another`, opening-frame regeneration and keyframe regeneration select from that plan and pass the current compiled prompt, compiler metadata and resolved visual context through `imagegen.inspectSequences()` / `imagegen.generateSequences()`.

Correction paths intentionally differ:

- Structured motion corrections are assembled server-side from the selected row's current resolved fragments and effective rendering style. The resulting positive prompt is inspected before dispatch; its negative prompt remains the row's current compiled negative.
- Explicit per-image correction prompts are preserved exactly as user-authored overrides. They do not silently rewrite the plan. Style contradictions and invalid prompt content are rejected before dispatch.
- Reference regeneration uses current reference requirements, appearance-state resolution and reference prompt compilation. It adds a candidate and does not replace the currently approved reference.
- Retry replays the historical saved recipe. The retry path validates the recorded dispatched text and settings. It deliberately does not recompile old work against a newer compiler; this keeps historical replay distinct from a new current-version regeneration.

Generation records retain compiler metadata, resolved visual context and dispatched prompt text. New versions remain candidates in the existing lifecycle; generating a new candidate does not automatically replace an approved/bound image. These paths reuse existing planners, correction assembly, reference selection, sequence timing and approval records.

## Verification

Added an offline mock-ComfyUI regression in `tests/generation-recipe.test.mjs`. It inspects and regenerates a full-frame occurrence with the current compiler, asserts the workflow positive text is exactly the inspected recipe text, verifies compiler version and resolved visual state are present, and confirms the earlier approved candidate remains bound while the new candidate enters history.

Existing focused coverage also exercises current-state motion correction and inspect-before-send (`tests/structured-correction.test.mjs`), per-version dispatched prompt provenance (`tests/generation-evidence.test.mjs`), stable recipe metadata (`tests/generation-recipe.test.mjs`), historical retry integrity (`tests/regeneration-reliability.test.mjs`) and the sequence generation lifecycle (`tests/sequence-production.test.mjs`). Combined result: **54 passed, 0 failed**. `npm run typecheck`, `npm run build` and `git diff --check` passed; the build has the existing Vite large-chunk advisory. These tests use the local mock ComfyUI only; no live generation is submitted.

## Limits

This phase did not change prompt assembly or generation dispatch because the audit confirmed these pathways already use the authoritative compiler and protect explicit overrides, approved artwork and historical recipes. The mock workflow validates request parity and lifecycle behavior, not visual quality. Phase 13 external artwork comparison remains pending; no M1 performance claim is made.

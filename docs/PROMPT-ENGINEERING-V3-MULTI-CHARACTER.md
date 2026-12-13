# Prompt Engineering V3 — Phase 15 multi-character composition

## Scope

This phase uses existing authored `subjectStates` and shot identity membership. It adds no cast schema, planner, reference selector, or persistence. Each registered subject remains represented by its own compiler fragment; the compiler does not combine character identity fields.

## Subject roles and facial readability

Authored subject importance, placement, depth, and `faceVisible` are carried with each identity into `ResolvedVisualContext.subjects` with state provenance. Placement/depth and explicitly authored face visibility are reflected in the prompt. Role/importance labels and the frame-level readability preference remain in compiler context rather than being printed as prompt jargon. This keeps the generator instructions natural while preserving the metadata for inspection and review.

Required facial readability may be advisory-incompatible with wide or distant framing. The compiler reports a review warning for a wide/distant framing description or when a primary/secondary subject is explicitly distant or has a hidden face. It never changes camera or framing. This is a text heuristic, not a pixel-size calculation; resolved output dimensions are not available at this point. Role labels and face-priority values remain metadata; prompt prose only states explicitly authored face visibility, avoiding internal planning terms and inferred face detail.

## Verification

`tests/full-frame-production.test.mjs` includes a synthetic multi-character case for Grandmother Shige, Sato Ren, and Grandfather Taro with distinct age/hair/clothing, state-specific importance, placement/depth and face visibility. It verifies the per-character facts remain scoped, context retains role and face visibility, wide authored framing remains unchanged, a face-readability advisory is emitted, and no single-person exclusion is introduced.

The focused full-frame production, visual-context, and Actual ComfyUI prompt parity suites passed **35/35**. `npm run typecheck`, `npm run build` and `git diff --check` passed. The build reported the existing Vite large-chunk advisory. The full suite, browser suite and PR CI were not run for this phase. No live image generation, ComfyUI generation request, AI request, project mutation, approval change or reference-conditioning modification was performed.

## Limits

The fixture uses synthetic approved-style plan data because the approved production plans for the named examples are not all present in this checkout. It verifies compiler behavior, not artistic output. No claim is made that a face will be legible at any particular resolution.

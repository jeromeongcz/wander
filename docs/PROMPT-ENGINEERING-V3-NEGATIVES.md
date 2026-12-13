# Prompt Engineering V3 — Phase 8: Compatible negative prompts

## Change

Automatic negative constraints are now assembled from the selected style and the resolved reference composition. Environment occupancy is respected, object negatives exclude unrelated objects rather than blanket-rejecting plural components, and text/face exclusions are withheld when the approved reference contains required lettering or a photograph. Existing watercolor/pixel style exceptions remain in place.

Manual negative overrides continue to be sent exactly as written. A deterministic diagnostic checks explicit authored requirements for conflicts involving populated-environment occupants, required object components, visible text, emission/light, and photorealistic style. The warning is surfaced in native reference inspection/generation metadata. No manual text is silently rewritten.

## Verification

- 33 focused tests passed across manual-negative diagnostics, occupancy, object composition, styles, native snapshots, Actual ComfyUI parity and reference generation safety.
- `npm run typecheck`, `npm run build`, and `git diff --check` passed.
- Tests confirm manual negative strings remain byte-identical and conflict findings are advisory.
- Mocked parity/generation tests submitted zero generation jobs.

## Limitations

- Conflict detection is intentionally scoped to explicit known fields and common exclusion wording; it is not a general language understanding system.
- The named approved project plans are unavailable for manual-negative review.
- Vite retains the large-chunk advisory. No live generation was run.

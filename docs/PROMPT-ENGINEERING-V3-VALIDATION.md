# Prompt Engineering V3 — Phase 9: Scoped semantic validation

## Change

Added subject-scoped deterministic validation for native reference requests. Findings are tied to a subject ID, affected field, severity, explanation and corrective action. The reference compiler exposes findings in compiler metadata; native prompt inspection/generation surfaces them as advisories. Validation does not rewrite prompt text or approved source fields.

Checks include incompatible age/hair descriptions for one character, explicit contradictory occupancy, contradictory visibility, full-body versus close-up framing, photographic versus illustrative direction, and manual negative conflicts against authored occupants, components, text, emission and style. Separate subjects are validated independently. Age groups and gray/grey spelling use the existing normalized appearance conflict resolver. Manual negatives remain byte-identical; these findings remain review-level rather than being treated as confirmed blocking errors.

## Verification

- 24 focused tests passed across scoped semantic findings, normalized age/hair compatibility, manual-negative diagnostics, reference snapshots, Actual ComfyUI parity and reference generation safety.
- `npm run typecheck`, `npm run build`, and `git diff --check` passed.
- Tests confirm a compatible elderly/late-70s description produces no finding, incompatible states for one character do, and ages/hair of unrelated subjects do not cross-trigger.
- No generation jobs were submitted.

## Limitations

- Validation is deterministic and field/text scoped; it does not prove that arbitrary natural language is semantically consistent.
- Full-frame semantic validation and multi-character state validation remain for later phases.
- Build retains the Vite large-chunk advisory. No live image generation was run.

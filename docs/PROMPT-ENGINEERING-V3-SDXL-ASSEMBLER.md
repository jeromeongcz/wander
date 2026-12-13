# Prompt Engineering V3 — Phase 10: Native SDXL reference assembler

## Change

Added `assembleSdxlReferencePrompt` and connected it to the authoritative native SDXL reference compiler. It assembles plain prompt text from explicit identity, selected style, remaining authored details, composition, lighting/atmosphere and constraints. Character and environment identity facts lead; object identity and authored construction/material details remain together ahead of style and framing. Environment composition and illumination follow the requirements for the location. The assembler adds no settings, aspect-ratio prose, model tags or invented subject facts.

Manual positive overrides bypass the assembler and retain their exact content. Animagine XL 3.1 still uses its existing path; a direct baseline comparison confirms all 324 Animagine snapshot outputs are byte-identical to `main` at phase start. External unlimited-profile formatting remains on its existing formatter.

## Verification

- 22 targeted tests passed across assembler order, reference generation safety, native workflow parity, and snapshot comparisons.
- All 324 native reference snapshot cases passed after the intentional SDXL reordering.
- Animagine XL output comparison against the phase-start `main` snapshot: 324 unchanged, 0 changed.
- `npm run typecheck`, `npm run build`, and `git diff --check` passed.
- Native request parity remained exact and mocked generation submission count was zero.

## Limitations

- This phase integrates the SDXL assembler into identity-reference generation. Opening frames and keyframes still use the existing full-frame route; semantic assembly for those is Phase 14.
- The old conservative word budget and whole-clause omission remain until Phase 12. Tokenizer measurement and omission diagnostics are not included here.
- No live generation or artwork comparison was run. Build retains the Vite large-chunk advisory.

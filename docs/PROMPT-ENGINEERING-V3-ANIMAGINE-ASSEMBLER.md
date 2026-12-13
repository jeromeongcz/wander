# Prompt Engineering V3 — Phase 11: Animagine XL 3.1 reference assembler

## Checkpoint guidance reviewed

Reviewed the Animagine XL 3.1 model card at <https://huggingface.co/cagliostrolab/animagine-xl-3.1> on December 13, 2026. It recommends ordered tags with subject class and name before other details, identifies `masterpiece`, `best quality`, `very aesthetic`, and `absurdres` as quality guidance, and lists quality-oriented negative terms. The existing `workflow.mjs` already used those exact quality and negative tag lists. Those constants now live in a shared module used by both paths, so values remain in sync.

## Change

Added `assembleAnimagineReferencePrompt` for reference generation. It outputs comma-separated lowercase tags, begins with the verified quality tags and a neutral asset-class tag, preserves authored identity and appearance, then includes registered style, composition, lighting and visibility/text facts. It does not infer gender, ethnicity, series identity or other demographics. Occupancy and object composition reuse the existing resolvers. Model negatives are compatible with required visible text; composition/style exclusions are deduplicated by common equivalents. Manual negative overrides remain exact.

When the selected style is outside the checkpoint registry's supported `Anime` and `2D Cartoon` styles, the compiler adds a review warning and keeps both the selected style and checkpoint. It does not switch models.

## Verification

- 42 focused tests passed across Animagine tags, all registered generation recipes, native snapshot outputs, exact Actual ComfyUI workflow parity and reference generation safety.
- `npm run typecheck`, `npm run build`, and `git diff --check` passed.
- Native actual-payload parity remained exact for identical resolved inputs; no generation job was submitted.
- The shared quality and negative lists are byte-equivalent to values previously present in `workflow.mjs`.

## Limitations

- This phase covers reference assets. Full-frame Animagine assembly remains Phase 14/17 integration work.
- The current conservative word budget remains until Phase 12. No tokenizer-aware prioritization or omission diagnostics were added.
- No image generation or visual-quality comparison was run. The build retains the Vite large-chunk advisory.

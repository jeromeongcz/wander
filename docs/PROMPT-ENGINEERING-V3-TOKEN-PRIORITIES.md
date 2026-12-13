# Prompt Engineering V3 — Phase 12: token estimates and omission diagnostics

## Decision

Current reference, full-frame, image-prompt, and structured-correction compilers no longer apply fixed word or character budgets, or omit complete authored visual fragments to fit an estimated budget. They retain authored content in deterministic priority order. Duplicate full phrases are still collapsed where the compiler already performs exact deduplication; substring matching no longer removes a distinct fact.

`wordBudget` remains present as `null` in compiler metadata for compatibility. It means no compiler word cap is applied. Existing explicit request validation limits outside these compiler functions are not prompt truncation and still return an error rather than silently changing prompt text.

## Diagnostics

`app/shared/prompt-diagnostics.ts` reports positive and negative character and whitespace-word counts, a rough lexical token estimate, selected checkpoint when available, intended priority ordering, omissions and chunking status. The estimate uses a transparent heuristic (1.3 tokens per whitespace-delimited word plus 0.35 per punctuation mark, rounded up). It is **not** measured with the selected checkpoint tokenizer. The compiler has no tokenizer or ComfyUI CLIP chunk-count integration, so `measuredTokens` is `null`, tokenizer is `unavailable`, and chunking is explicitly `not measured`.

Reference compilation records intentionally filtered non-visual or cross-time instructions in diagnostic omission entries with reasons. These are not length-budget omissions; the compatible `omitted` field remains empty for current output. Full-frame metadata retains its resolved specification and always reports no required budget omissions.

## Coverage

- Reference prompts: all eligible authored clauses are retained; the former 120-word cap and clause omission are removed.
- Full-frame prompts: all unique selected fragments and negative guidance are retained; no automatic pressure branch or essential-prompt budget refusal remains for current compiler output.
- Image prompts and corrections: the 72-word/fixed-character compaction and structured-correction cutoffs are removed. Exact duplicate fragments can still be deduplicated.
- Manual reference prompts are not silently sliced when an approved ethnicity prefix is added.
- Historical/legacy compiler input is still readable. It is not rewritten or reassembled during inspection.

## Verification limits

No checkpoint tokenizer was invoked; no token counts or CLIP chunk counts are claimed. The existing API-level validation rejects oversized manually supplied prompt fields instead of truncating them; this is input validation, not a compiler prioritization strategy. Automated prompt retention does not establish improved generated artwork quality. No image generation or ComfyUI dispatch was run.

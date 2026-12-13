# Prompt Engineering V3 — Phase 7: Artistic style resolution

## Change

Extended the existing `rendering-styles.ts` resolver rather than creating another registry. Every one of the 18 registered styles retains its shared registry signature and negative guidance. The resolver now accepts the applicable visual asset kind and returns a small subject-relevant refinement: identity/silhouette for characters, distinguishing features for faces, architecture/depth for environments, silhouette/construction for objects, and composition/relationships for full frames. Unrelated asset wording is not applied. Existing manual prompt overrides continue to bypass compiler-added style text.

No style is silently converted and no palette, medium, or technique is inferred from genre. The effective registry version remains traceable in the existing generation recipe metadata.

## Verification

- 33 focused tests passed, including all 18 styles through native recipe generation and the 324-output SDXL/Animagine reference prompt snapshot.
- `npm run typecheck`, `npm run build`, and `git diff --check` passed.
- Tests verify that 2D Cartoon does not receive photorealistic/realistic-anatomy constraints and Watercolor does not receive hard-outline/edge instructions.
- No generation jobs were submitted.

## Limitations

- Registry defaults are textual prompt guidance and are not proof that an installed checkpoint can render every style well. No visual generation comparison was run; that needs separate authorization.
- Named V3 reference samples remain unavailable. The broad fixture matrix covers registered styles, but not accepted artwork quality.
- Build retains the Vite large-chunk advisory.

# Prompt Engineering V3 — Phase 5: Reference composition policies

## Change

Added deterministic, composable reference policies for environment and object artwork. Environment references reuse Phase 4's explicit occupancy decision. Object references now use authored composition, shape/construction, components, condition, visibility, placement, orientation, material, lighting/emission, and lettering fields when present. Standalone objects use a neutral studio background; explicitly installed objects retain their necessary mounting context. Required object components remain part of one assembly, emission and lit/unlit condition are represented when authored, and text exclusions are omitted when readable text is required. Object negatives no longer exclude all multiple objects as a blanket rule; they exclude unrelated objects instead.

No creative state is inferred when these fields are absent. No saved schema or project data changed.

## Verification

- 23 focused tests passed across composition policy, environment occupancy, the 324-output SDXL/Animagine reference snapshot, reference-generation safety and Actual ComfyUI payload parity.
- `npm run typecheck`, `npm run build`, and `git diff --check` passed.
- The mocked native request tests assert exact positive and negative workflow payload parity and zero generation submissions.

## Limitations

- The named project references for Ancient Trapdoor, Shrine Lantern, Shimenawa Ropes and Walking Staff are unavailable in this checkout. Synthetic fixtures cover installation, compound construction, emission, text and framing; project-specific approval remains unverified.
- This change applies to identity reference prompts. Shot-specific composition and multi-character framing are addressed in later phases.
- The production build retains its existing Vite large JavaScript chunk advisory. No live image generation or ComfyUI call was run.

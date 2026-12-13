# Prompt Engineering V3 — Phase 6: Lighting and atmosphere

## Change

Added a shared deterministic lighting resolver for authored `Lighting`, illumination, light source, direction, intensity, emission and time-of-day fields. Reference compilation no longer appends unconditional even lighting. Full-frame and image prompt assembly no longer appends unconditional consistent lighting. Environment and frame prompts do not get a lighting default when the approved source is silent. A neutral reference-light fallback remains for isolated character/object references only when there is no authored lighting field or project theme. Authored environment lighting and object emission remain in their source wording.

No state is inferred from absence and no project records were changed.

## Verification

- 26 focused tests passed across lighting, composition, occupancy, 324-output native reference snapshots, reference-generation safety and Actual ComfyUI workflow-payload parity.
- `npm run typecheck`, `npm run build`, and `git diff --check` passed.
- Tests covered late-autumn dusk, pale morning light/frost, dark cellar with faint lantern glow, warm paper-lantern emission, and no forced even light when unspecified.
- The mocked parity tests submitted zero generation jobs.

## Limitations

- Named project plans for the lighting examples are not available; tests use authored synthetic fields and cannot establish those plans' exact approved light states.
- Generic full-frame prompt assembly no longer forces consistent lighting, but later full-frame semantic/composition phases still need broader shot-specific coverage.
- Build retains the Vite large-JavaScript-chunk advisory. No live image generation, AI request, or ComfyUI request was run.

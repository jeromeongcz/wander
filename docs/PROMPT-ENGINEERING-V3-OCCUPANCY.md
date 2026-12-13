# Prompt Engineering V3 — Phase 4: Environment occupancy

## Change

Environment reference compilation no longer assumes that every location is empty. The native reference compiler uses an ephemeral deterministic occupancy resolver over authored occupancy fields and reference descriptions. It adds empty-location guidance and people exclusions only when the source explicitly describes an empty/unoccupied place. Explicitly populated locations retain figures and do not receive people exclusions. Missing or contradictory occupancy stays unresolved: the compiler does not invent occupants or force an empty state.

The resolver recognizes named occupancy fields (`Occupancy`, `Occupant(s)`, `Visible occupants`, `People`, `Characters`, `Figures`, `Presence`) and conservative explicit prose. It adds no persisted schema, migration, AI step, planner, or plan mutation.

## Verification

- `node --test tests/environment-occupancy-v3.test.mjs`: 3 passed, 0 failed.
- `node --test tests/reference-prompt-profiles.test.mjs tests/environment-occupancy-v3.test.mjs`: 8 passed, 0 failed after refreshing the native reference snapshot for the intentionally changed outputs.
- Snapshot generation was deterministic from the existing cases and compiler; the snapshot still covers each case under SDXL and Animagine XL 3.1.

## Limitations

- The supplied Guest House Interior plan and named Shrine Clearing/Underground Cellar project fixtures are absent from this checkout. Synthetic regression cases cover an unspecified guest room, an explicitly populated cellar and an explicitly empty environment; they do not establish the missing project's authored state.
- This phase handles occupancy for environment reference prompts. Shot-specific occupant and object visibility resolution in full-frame artwork remains for later phases.
- No image generation or live ComfyUI request was run. Automated prompt assertions do not establish visual quality.

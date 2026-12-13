# Prompt Engineering V3 — Appearance State Resolution

Phase 3 applies only explicit, existing appearance and clothing state overrides. It does not add appearance fields to saved plans, create state IDs, infer a transformation, or change stored project data.

## Resolution behavior

`app/shared/appearance-state.ts` removes inherited age or hair clauses only when the selected `appearance` explicitly contains an age or hair fact. A selected `clothing` override replaces the inherited Clothing field; unrelated canonical fields such as facial structure, build, accessories, ethnicity, and unaffected clothing facts remain. If no state is selected, the resolver returns the original fields and description unchanged.

The native `referencePromptPlan` accepts an optional approved state. It applies resolved facts to the existing native reference compiler and preserves the legacy output exactly when no state is selected. Saved manual positive prompts remain unchanged; when a state is selected alongside a manual prompt, the review warning says the manual text may not reflect the state.

The existing external reference path uses the same resolver. Existing occurrence IDs and the current full-frame `subjectStates` records provide state options. Equivalent states are deduplicated, ordinary pose/action-only values are omitted from appearance choices, repeated canonical states are hidden, and concise labels remain under 60 characters.

The unified Copy Prompt workspace now keeps the appearance-state choice available for Actual ComfyUI Prompt. Its read-only endpoint resolves the selected state through the same native request pipeline. The reference generation inspection dialog also sends the selected sequence/state IDs with temporary corrections; server resolution rechecks that the choice still exists before producing the inspected recipe. No generation occurs when inspecting or selecting.

## Lifecycle and compatibility

The selected state is recorded in the per-generation compiler recipe as provenance. Generated candidates remain within the existing reference history and approval lifecycle; selecting a state does not replace or approve artwork. A separate approval category for state-specific references is not introduced in this phase.

There is no database migration. Legacy plans with no structured state remain usable and compile as before. Existing references and approvals are not rewritten. Unsupported or stale sequence/state selections are rejected with an actionable error.

## Verification

* Targeted native, external, imagegen, appearance and Actual ComfyUI parity suites: 63 passed, 0 failed.
* Native reference snapshot: all 324 saved model/style outputs stayed byte-identical for unchanged inputs.
* Selected transformation parity: Actual ComfyUI positive and negative strings match final workflow nodes 2 and 3 exactly; the tested Sato Ren transformation keeps the square jaw, eyes, build and accessories while replacing age/hair; no mock ComfyUI generation submission occurred.
* `npm run typecheck`, `npm run build`, and `git diff --check` passed. Build retains the existing large-chunk advisory.
* Existing external Copy Prompt browser regression passed at 375, 390 and 430 px; dropdown labels and internal width checks passed.

The native `ReferenceInspectDialog` appearance dropdown was not independently verified in a browser. Art generation and visual quality acceptance were not performed. Named project image fixtures remain unavailable; the added Sato Ren and Grandmother Shige cases are deterministic synthetic fixtures based on the approved state structures.

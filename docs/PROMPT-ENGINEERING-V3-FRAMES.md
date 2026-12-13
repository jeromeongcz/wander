# Prompt Engineering V3 — Phase 14 frame compilation

## Scope

Phase 14 strengthens the existing native opening-frame/keyframe path. It does not add a new planner, schema, timing resolver, visual-state database, generator workflow, or reference selector. Approved sequence state directions, exact authored times and occurrence IDs remain authoritative.

## Resolution

`planAssets()` now carries the compiled frame role (`opening-frame` for the first image in a full-frame sequence; `keyframe` for later images), scheduled time, output-frame position, source visual-state position, stable state occurrence ID, prior occurrence ID/state, authored change magnitude/text and preserve instruction into `compileFullFrameVisual()` and the shared `ResolvedVisualContext`.

The previous state is metadata marked **continuity context only**. The current state and its approved change remain authoritative. The prompt includes only authored visual-state descriptions, subject overrides, camera/composition/environment directions and changes already present in the approved plan. Missing movement is not inferred. Intentional static shots are marked in progression metadata; they do not receive a fabricated action.

The selected authored occurrence index is used consistently for state-direction lookup, visibility validation, occurrence IDs, review findings and external-frame metadata. This keeps state overrides attached to the exact scheduled occurrence. Previous-image conditioning and reference selection are unchanged.

The native inspector's **Visual state timing and continuity** disclosure shows the resolved opening/keyframe role, state ID, exact time, frame position, current state, previous-state context, authored change/magnitude, preservation direction and explicit stillness status.

## Verification

- `tests/full-frame-production.test.mjs` now verifies opening versus keyframe labels, exact state timing, previous occurrence/context, authored change and preservation, plus no invented movement for a still.
- `tests/visual-context.test.mjs` verifies that prior-state details have state provenance and are marked continuity-only.
- Focused full-frame production, image generation, external prompt, Actual ComfyUI parity and semantic-context suites: **98 passed, 0 failed**.
- No generation submission, project mutation, approval change, external AI request or ComfyUI image inference was performed.

## Limits

Phase 13's approved artwork comparison remains pending at the user's direction to proceed with Phases 14–16; this implementation does not claim improved artwork quality. The repository still lacks the approved transformed Sato Ren, Underground Cellar and Shimenawa Ropes source plans/artwork. Existing full-frame workflow conditioning remains a whole-image mechanism and is not guaranteed to isolate identity from pose/background.

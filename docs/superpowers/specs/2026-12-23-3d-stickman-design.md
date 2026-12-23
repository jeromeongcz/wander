# 3D Stickman Styles: Design

**Status:** draft for review. Nothing in the app changes until each phase of the plan is approved. Plan: `docs/superpowers/plans/2026-12-23-stylized-3d-stickman.md` (v2.4 and the base-hash detail). This spec says *what* and *why*; the plan says *in what order*.

## Intent and why

Wander draws every shot with Three.js from validated stage data, in six flat stickman styles. You want 3D styles in which the characters, the world, the props, the light and the camera are all three-dimensional, so a character can turn, walk toward the camera, look at someone and handle a prop, inside a lit village or room, in the direction of the samples you showed. Voices, captions, timing and the MP4 export must keep working exactly as they do.

## What you get

Eight selectable **3D Stickman** styles, shown in their own section of the Creative Studio next to the existing **2D Stickman** section:

| Style | Character and world | Good for |
|---|---|---|
| Sculpted Line 3D | Slim rounded limbs, expressive faces, clean shapes, softly lit illustrated sets. Closest to the current stickman look | General (built first) |
| Graphic Novel 3D | Dark outlines, angular props, strong shadows, cinematic color | Mystery, horror |
| Soft Studio 3D | Smooth matte characters, warm lighting, gentle depth, detailed but simple rooms | Emotional stories |
| Minimal Monochrome 3D | Charcoal figures, sparse sets, selective light and shadow | Suspense |
| Paper Model 3D | Layered paper-like characters and folded scenery with visible depth | Folklore |
| Neon Silhouette 3D | Dark figures with restrained colored rim lights, atmospheric streets | Urban stories |
| Woodcut 3D | Carved-looking shapes, textured matte surfaces, earthy colors | Legends, historical |
| Low Poly Storybook 3D | Faceted scenery, simplified figures, controlled color; subtle, not overly cartoony | Storybook |

## Goals
- A real 3D scene for 3D styles: perspective camera, lights, ground, sets, props and characters, drawn deterministically and identically in preview and in the exported MP4.
- A 3D shot can be planned by the AI (validated version 2 stage data, never code), corrected by the user in a 3D shot editor, previewed and exported inside Wander.
- Existing projects open and play unchanged. An old project can be shown in a 3D style through a labelled approximate layout, and switching back returns the stored 2D shot exactly.
- 2D and 3D stay separate: in the picker, in the style data and in the code.

## Non-goals
- Importing outside 3D models or textures, or downloading any (the Woodcut grain is generated).
- Image generation, picture uploads, paid or GPU-heavy generation, a new dependency.
- Physics, cloth or hair simulation, realistic rendering.
- Changing any of the six 2D styles. 3D is never the default style.

## Anti-goals (a failure even if it technically works)
- A 3D style that looks like the 2D scenery with lighting added (the first review's objection to the lit-figures-in-flat-scenery approach).
- A shot that loses a visible part of its stage (vehicles, crowd, effects, comic marks) without saying so.
- A preview that stutters on the phone while the desktop looks fine, reported as fine.
- Any path that rewrites or deletes a saved 2D stage, or silently replaces 3D work after a source change.

## Constraints (all from `AGENTS.md` and the plan)
- Drawing is a pure function of its inputs (no random, no clock); frames render correctly out of order.
- AI output is validated data. No silent fallback between providers or models. Universal progress on every asynchronous action. Back up the database before any migration; never delete user files or rows.
- A style is stored and selected by its **name**; the registry id is only for thumbnails and URLs. One function, `dimensionOf(styleName)`, decides 2D or 3D.
- One branch `feature/3d-stickman`, a commit per task, one phase at a time with a stop for review, no merge to `main` without approval, results in `PROGRESS.md`.

## Approaches considered
- **A. Lit characters inside the existing flat scenery.** Smallest, but the stage data is one-dimensional (an `x` per actor, flat environments), so it cannot give depth, turning toward the camera or a 3D world. Rejected after review.
- **B. A separate 3D scene engine with eight looks (chosen).** A new `stick3d` code path builds a Three.js scene from version 2 stage data; the pose and timing logic is reused where it helps; a look is a data record. Larger, but it gives the result you want and leaves the 2D engine untouched.
- **C. Fake 3D with gradients.** The figure cannot turn. Rejected.

## Design

**Engine.** `buildStage3d` turns a validated version 2 stage into a scene: perspective camera, key, fill and rim lights, ground, a set (village, room, forest, school, stage; street for Neon Silhouette), props, characters. Characters are tubes and balls driven by the existing pose functions (limb swings, gestures, expressions, timing) plus a small 3D rig for orientation, look-at and hand-to-prop reaching. Cached geometry and materials are owned by one module, released together, and rebuilt after a lost WebGL context. The 3D frame is copied onto the same 2D canvas the flat renderer uses, so captions, comic marks, transitions, the player and the exporter are shared.

**Looks.** A look is data: geometry detail, material kind, light rig, edge, palette, shadow, surface texture, set treatment. Five looks are data only; Paper Model adds layered cut-out geometry, Low Poly adds faceting, Woodcut adds a generated grain.

**Stage data version 2.** Positions in three dimensions, character yaw, look-at, paths in the ground plane, a camera with position, target and field of view, props and vehicles with riders, plus every field a stage carries today (a coverage table in the plan names how each is supported, approximated or warned about; a test fails if a field has no row). Versioned; version 1 is untouched.

**Shots keep both versions.** The planner's original 2D stage stays in the draft as `shot.stage` and is never rewritten. 2D hand edits stay in `sequence_stick_stages`. A planner-written 3D stage is saved as `shot.stage3d`; 3D hand edits and saved converted drafts go in a new table `sequence_stick_stages3d`, with the same base-hash rule: a 3D edit is shown only while its base matches, otherwise it is kept and flagged for review. One pure function `activeStage(shot,edits,styleName)` decides which stage is used; a projection at the single place `stagedByHand` becomes means no code reads the saved `shot.stage` directly. A separate, explicit `ensureStage3d` saves a converted draft.

**Creative Studio.** The "Artwork style" card shows two sections, **2D Stickman** (the six, as today) and **3D Stickman** (the eight), each folded on a phone, with one highlighted choice at a time.

**Editing.** A 3D shot editor for depth, facing, look-at, paths, props and the camera, chosen from the active stage, with the validator's refusals and the conversion warnings. The old editor stays for 2D shots.

**Validation.** Refuse only invalid values, unsupported actions and definite technical failures. Warn (the shot still draws) for an offscreen speaker, overlapping actors, a camera passing close, unsupported effects.

## Order of work (from the plan)
0 baselines (done: this branch) → 1 integrated export gate → 2 versioned data → 3 rig, 4 sets, 5 camera → 6 `buildStage` dispatch → 7 planning and pipeline, 8 3D editor → 9 **real Sculpted Line 3D video, your review** → 10–11 the other seven looks → 12 acceptance of all eight.

## Left to the builder (decided during the phases, not here)
Exact mesh counts and light values per look; the set layouts; thumbnail art; the wording of warnings; the precise frame-rate floor once Task 1 measures a desktop baseline (the plan sets about 30 frames per second on a desktop browser at phone size as the stop line and a separate explicit check on your phone).

## Open decisions for you
None block Task 1. If you have a preference, say so before Task 9: whether the edge line is on for Sculpted Line 3D (planned thin, on), and whether new projects should ever default to 3D (planned: no).

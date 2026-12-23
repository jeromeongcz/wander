# 3D Worlds for Stickman Videos: Design (v3.1: flat characters in a 3D world, chosen separately)

**Status:** draft for review. Nothing in the app changes until each phase of the plan is approved. Plan: `docs/superpowers/plans/2026-12-23-stylized-3d-stickman.md` (v3). This spec says *what* and *why*; the plan says *in what order*.

## Intent and why

Wander draws every shot with Three.js from validated stage data, in six flat stickman styles. You want 3D styles in which the **world** is three-dimensional (sets, props, light, camera, depth, shadows) while the **characters stay flat stickmen**, standing in it like cut-outs. You reviewed samples: you liked the 3D environment and the 3D object (a vendor's cart), disliked a fully 3D character, and chose a flat character in a 3D world. Voices, captions, timing and the MP4 export must keep working exactly as they do.

## What you get

Two separate choices in the Creative Studio. **Character artwork**: the six existing 2D stickman styles (default Bold Line Stickman). **3D world** (section labelled **3D + 2D Character**): Off (default) or one of eight looks. Off draws exactly as today; a world draws the chosen character as a cut-out in that world, so any character style combines with any world (for example Hand-Drawn Stickman + Paper Model 3D). Switching the world back to Off keeps the character style, and old projects stay as they are with the world Off. World thumbnails preview the selected combination.

The eight worlds:

| 3D world | What the world looks like | Good for |
|---|---|---|
| Sculpted Line 3D | Softly lit illustrated 3D sets, toon shading, thin outlines (the look of your sample). Built first | General |
| Graphic Novel 3D | Dark outlines, angular props, strong shadows, cinematic color | Mystery, horror |
| Soft Studio 3D | Smooth matte surfaces, warm lighting, gentle depth, detailed but simple rooms | Emotional stories |
| Minimal Monochrome 3D | Charcoal figures, sparse sets, selective light and shadow | Suspense |
| Paper Model 3D | Layered paper-like figures and folded scenery with visible depth | Folklore |
| Neon Silhouette 3D | Dark figures with restrained colored rim lights, atmospheric streets | Urban stories |
| Woodcut 3D | Carved-looking shapes, textured matte surfaces, earthy colors | Legends, historical |
| Low Poly Storybook 3D | Faceted scenery, simplified figures, controlled color; subtle, not overly cartoony | Storybook |

## Goals
- A real 3D world for 3D styles: perspective camera, lights, ground, sets and props, with the existing flat characters standing in it as shadow-casting cut-outs that can walk toward and away from the camera. Deterministic, identical in preview and in the exported MP4.
- Existing character designs, poses, expressions and action timing work unchanged in 3D styles.
- A 3D shot can be planned by the AI (validated data, never code), corrected in the existing shot editor (depth and camera controls), previewed and exported inside Wander.
- Existing projects open and play unchanged; an old project can be shown in a 3D style with an automatic layout, and switching back loses nothing.
- 2D and 3D stay separate in the picker, the style data and the code.

## Non-goals
- 3D characters, a 3D rig, a character that turns in depth.
- Importing outside 3D models or textures, or downloading any (the Woodcut grain is generated).
- Image generation, picture uploads, paid or GPU-heavy generation, a new dependency, a separate 3D export engine (the existing native HyperFrames export is reused).
- Physics, cloth or hair simulation, realistic rendering.
- Changing any of the six 2D styles. 3D is never the default style.

## Anti-goals (a failure even if it technically works)
- Characters that look pasted on: floating feet, wrong scale, no shadow, a white edge fringe or shimmer.
- A shot that loses a visible part of its stage (vehicles, crowd, effects, comic marks) without saying so.
- A preview that stutters on the phone while the desktop looks fine, reported as fine.
- Any path that rewrites or deletes a saved stage or hand edit.

## Constraints (from `AGENTS.md` and the plan)
- Drawing is a pure function of its inputs (no random, no clock); frames render correctly out of order.
- AI output is validated data. No silent fallback between providers or models. Universal progress on every asynchronous action. Never delete user files or rows.
- The character style is stored by its existing **name**; the 3D world is a separate project setting `world3d` (a look name, absent = Off). The registry id is only for thumbnails and URLs. One function, `worldOf(project)`, decides the 2D or 3D renderer.
- One branch `feature/3d-stickman`, a commit per task, one phase at a time with a stop for review, no merge to `main` without approval, results in `PROGRESS.md`.

## Approaches considered
- **A. Lit characters inside the existing flat scenery.** Cannot give depth or a 3D world. Rejected.
- **B. A fully 3D scene engine with 3D characters.** The first plan. Built for the sample of a fully 3D character; you disliked that character. Replaced.
- **C. A 3D world with flat cut-out characters (chosen).** Smaller, reuses all existing character drawing and designs, matches the sample you approved. Trade-offs: a character cannot turn in depth (it mirrors left and right as today), it looks thin from a steep camera angle (the camera angle is limited), and every moving character needs a fresh texture each frame, which is the main speed risk and is measured first.
- **D. Fake 3D with gradients.** Rejected.

## Design

**World.** `buildWorld3d` turns a validated stage into a Three.js scene: perspective camera, key, fill and rim lights, ground, a set (village, room, forest, school, stage; street for Neon Silhouette), props, and one cut-out per character. A cut-out is the flat figure drawn by the existing 2D code on its own transparent canvas, used as a texture on an upright plane that faces the camera, anchored at the feet, scaled by perspective, casting a shadow from its own alpha. Cached geometry, materials and textures are owned by one module, released together, rebuilt after a lost WebGL context. The 3D frame is copied onto the same 2D canvas the flat renderer uses, so captions, comic marks, transitions, the player and the exporter are shared.

**Looks.** A look is data: light rig, material kind, outline, palette, shadow, surface treatment, and an optional material treatment of the cut-out (tint, darken, rim light). A look never chooses the figure style; the cut-out is always drawn in the project's character style. Five looks are data only; Paper Model, Woodcut and Low Poly add treatments (layered scenery, generated grain, faceting). In those three the figures are flat drawings with material treatments, an accepted approximation.

**One stage for both settings.** Today's stage plus optional `depth`, `targetDepth` and `view3d` fields, nullable in the planner schema, ignored when the world is Off. A pure `layout3d` fills defaults in memory, so an untouched old project plays in a world with no conversion and no write. Hand edits keep using `sequence_stick_stages` under the same base-hash rule. There is no second stage format and no second table.

**Creative Studio.** The Concept card has two selectors: **Character artwork** (the six 2D styles, as today) and **3D world** (Off or the eight looks, labelled **3D + 2D Character**), each foldable on a phone. World tiles preview the selected character style in that world, rendered one at a time and cached.

**Editing.** The existing shot editor gets depth and camera controls when a 3D world is on; it is unchanged when the world is Off.

**Validation.** Refuse only invalid values, unsupported actions and definite technical failures. Warn (the shot still draws) for an offscreen speaker, overlapping actors, a character near the camera, unsupported effects, a prop with no 3D model (drawn as a flat cut-out).

## Order of work (from the plan)
0 baselines (done) → 1 speed gate: cut-outs through the real preview and export path → 2 optional stage fields and layout → 3 cut-out characters → 4 sets and props → 5 camera → 6 dispatch → 7 planning and Creative Studio, 8 editor controls → 9 **real Sculpted Line 3D video, your review** → 10–11 the other seven looks → 12 acceptance of all eight.

## Left to the builder (decided during the phases, not here)
Exact mesh counts and light values per look; the set layouts; thumbnail art; the wording of warnings; the exact frame-rate floor once Task 1 measures a desktop baseline (the plan sets about 30 frames per second at phone size on a desktop browser as the stop line, with a separate explicit check on your phone).

## Open decisions for you
None block Task 1. Before Task 9: whether the edge line is on for Sculpted Line 3D (planned thin, on), and whether thumbnails should be rendered live (planned) or stored.

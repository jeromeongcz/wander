# 3D Stickman Styles Implementation Plan (v2: a full 3D scene)

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Status:** plan only. Nothing is built. Per `AGENTS.md`, implementation waits for explicit approval, one phase at a time, on branch `feature/3d-stickman`, with a stop for review after each phase.

**What changed from v1:** v1 drew lit figures inside today's flat scenery. An outside review said this cannot match a 3D sample, and I checked the code: it is right. The stage data is one-dimensional (actors have only an `x`, props `x,y`, a camera of `x,y,zoom`, five fixed flat environments), so lighting flat scenery cannot give depth, turning toward the camera or walking toward it. v2 targets a full 3D scene.

**Goal:** Eight 3D stickman styles you choose between, where characters, environments, props, lighting and cameras are all 3D, and voices, captions, timing and the existing export workflow are unchanged. The styles:

| Style | Character and world | Good for |
|---|---|---|
| Sculpted Line 3D | Slim rounded limbs, expressive faces, clean shapes, softly lit illustrated sets. Closest to the current stickman look | General (build first) |
| Graphic Novel 3D | Dark outlines, angular props, strong shadows, cinematic color | Mystery, horror |
| Soft Studio 3D | Smooth matte characters, warm lighting, gentle depth, detailed but simple rooms | Emotional stories |
| Minimal Monochrome 3D | Charcoal figures, sparse sets, selective light and shadow | Suspense |
| Paper Model 3D | Layered paper-like characters and folded scenery with visible depth | Folklore |
| Neon Silhouette 3D | Dark figures with restrained colored rim lights, atmospheric streets | Urban stories |
| Woodcut 3D | Carved-looking shapes, textured matte surfaces, earthy colors | Legends, historical |
| Low Poly Storybook 3D | Faceted scenery, simplified figures, controlled color; kept subtle so it is not overly cartoony | Storybook |

**Architecture:** one 3D scene engine with eight looks.
- A new 3D builder, `buildStage3d`, turns validated stage data into a Three.js scene (perspective camera, lights, ground, sets, props, characters). It lives beside the 2D builder and shares nothing that draws.
- Reusable 3D characters and sets are built from validated data (never AI-written code). A look is a data record (geometry detail, material kind, light rig, edge, palette, shadow, surface texture, set treatment). Five looks are only data; Paper Model and Low Poly also need different geometry, and Woodcut needs a generated texture.
- Reused unchanged: action timing and the pose functions where they help (`rigPose`, `actorPose`, `motion.mjs`), cues and captions, audio, the preview player and the export path (the 3D frame is copied onto the same 2D canvas the flat renderer uses today).
- New: 3D positions and paths, character orientation, a 3D rig for turning, walking toward or away from the camera, looking at someone and handling props, a 3D camera, and 3D sets and props.

**Tech Stack:** `three@0.187.0` (already installed), TypeScript, `node --test`, a browser with WebGL for visual checks. No new dependency, no image generation, no paid or GPU-heavy generation.

**Spec:** none yet. The six-style spec is `docs/superpowers/specs/2026-12-21-threejs-stickman-design.md`. Approve this plan before a 3D spec is written.

## Honest size

This is a second engine, not a skin. About 35 files (about 1,500 dense lines) describe the flat stage today (`app/shared/stick/*`, `art/*`), plus the planner prompts and the stage schema. The 3D path needs its own scene data, rig, sets, props, camera and effects. The gates exist so the first Sculpted Line video is judged before the other seven looks are started.

## 2D and 3D kept apart

- **Creative Studio** (`app/client/creative.tsx`, the Concept card's "Artwork style"): two separate sections, each with its own heading, one-line description and grid.
  - **2D Stickman**: the six current styles, in their current order, exactly as they look today.
  - **3D Stickman**: the eight new styles, each with a thumbnail and its "good for" line.
  - Both sections fold open and closed on a phone; the section holding the chosen style starts open. The line under the grid still shows the chosen style's name and description. Choosing a style in one section clears the highlight in the other.
  - A project keeps the style it has; an old project shows its 2D style selected in the 2D section.
- **Style data** (`app/shared/rendering-styles.ts`): every entry gets `dimension:'2D'|'3D'`. The six existing entries get `'2D'` and are otherwise untouched. The picker and the planner prompts group by it.
- **Code**: everything 3D lives in new files under `app/shared/stick3d/` (`build.mjs`, `rig.mjs`, `sets/`, `props.mjs`, `camera.mjs`, `looks.mjs`, `render.ts`). The 2D files are not edited, except the one dispatch at the top of `buildStage` (Task 6).
- **Thumbnails**: `public/rendering-styles/3d/`.
- **Tests**: a 2D baseline (Task 0) proves the six flat styles render as before; a separation test proves no 2D file imports from `stick3d/` except `buildStage`'s dispatch.

## Global Constraints
- The six existing 2D styles never change, and neither do existing projects. New styles are never the default.
- Drawing is a pure function of its inputs: no `Math.random`, no clock; frames render correctly out of order and identically in preview and export.
- AI output stays validated data, never code. A 3D style is chosen by id like the others.
- Stage data is versioned. A version 1 stage (today's) opens and plays exactly as before in a 2D style. In a 3D style a version 1 stage is laid out in 3D automatically (Task 2) without changing or deleting the saved data.
- No image generation, no picture uploads, no new dependency, no paid request, no silent provider switching.
- Never delete user files or database rows. Back up the database before any migration.
- Branch `feature/3d-stickman`, a commit per task, `npm run typecheck` after every task, no merge to `main` without approval, results recorded in `PROGRESS.md`, every asynchronous action reports through the universal progress system.
- Phases, stopping for review after each: 0 = Task 0, A = Task 1, B = Tasks 2–3, C = Tasks 4–6, D = Task 7 (Sculpted Line 3D live end to end), E = Task 8 (acceptance, the main stop), F = Tasks 9–10 (the other seven looks), G = Task 11.

## Review Focus
1. WebGL unavailable or context lost: a clear error, never a black or flat video.
2. Phone performance: a character is about 25 meshes and a set hundreds; geometry and materials must be cached and instanced, not rebuilt each frame (the flat renderer disposes everything each frame today).
3. Five or more characters, a crowd, a long walk toward the camera: still plays at preview speed on a phone and never clips through the camera or the ground.
4. A character with a saved design (colors, hair, accessories, animal body types): drawn from that design in 3D, never silently replaced by the built-in figure.
5. A shot with no characters, a character with no design, a prop with no 3D version: still draws, with the same fallback rules as today.
6. Export parity: the exported MP4 frame matches the preview frame for the same time within an encoding tolerance.
7. A version 1 project switched to a 3D style and back: nothing lost, the 2D look returns exactly.

---

### Task 0: Baselines before anything changes

**Files:** Create `tests/stick-2d-baseline.test.mjs` and stored frames under `tests/baselines/stick-2d/`.

- [ ] **Step 1:** In a WebGL browser, render a fixed set of frames (each of the six styles, each of the four environments, a walking shot, a talking shot, a shot with a saved-design character, a shot with a crowd) and save them as baselines with a small pixel tolerance.
- [ ] **Step 2:** The test re-renders and compares. Run it green before any other change; every later task keeps it green.
- [ ] **Step 3: Commit.**

### Task 1: Prove a small complete 3D scene survives preview and export (gate)

**Files:** Create `app/shared/stick3d/render.ts`, `app/shared/stick3d/gate-scene.mjs`, `tests/stick3d-gate.test.mjs`.

**Interfaces:**
- Produces: `renderScene3d(ctx:CanvasRenderingContext2D,w:number,h:number,scene:Scene3d):void`, with `Scene3d={camera:{position:[number,number,number];target:[number,number,number];fov:number};light:{key:[number,number,number];fill:string;rim:string};ground:{color:string};meshes:Mesh3d[]}`; `Mesh3d` is validated data (`box|sphere|cylinder|cone|tube` with position, rotation, scale, color, edge). It copies onto the same 2D canvas as today so preview and export share one path.

- [ ] **Step 1: Test.** `one character, ground, a house, a tree, a light and a camera draw the same frame twice`; `the frame has depth (the near object is larger than the same object far away)`; `the frame changes when only the camera moves`.
- [ ] **Step 2: Run, expect FAIL.** **Step 3: Implement** with cached geometry and materials (toon material with a 3-step gradient, one key light, ambient fill, back rim light, inverted-hull edge, soft ground shadow). **Step 4: Run, expect PASS.**
- [ ] **Step 5:** Export one second of this scene through the HyperFrames path used by `tests/stick-export.test.mjs`; compare several MP4 frames with the preview frames at the same times, with a tolerance for encoding. Record the numbers and the frame time on a phone-sized canvas.
- [ ] **Step 6: Commit.**

Gate: if export and preview differ beyond tolerance, or caching leaks between frames, stop and report; the rest of the plan depends on this.

### Task 2: Versioned 3D scene data

**Files:** Create `app/shared/stick3d/stage3d.mjs` (schema and validator), `app/shared/stick3d/layout.mjs`. Modify `app/shared/stick/stage.mjs` only to export the version constant. Tests: `tests/stick3d-stage.test.mjs`.

**Interfaces:**
- Produces: `stage3dSchema` with `version:2`, `environment` (a 3D set id), `actors:[{id,position:[x,y,z],yaw,scale,color}]`, `actions` (the existing kinds, with `target:[x,z]` and `path:[[x,z]]` in place of `targetX`, plus `lookAt:actorId|propId`), `props:[{model,position,yaw,scale}]`, `camera:{mode,position,target,fov}`, `shot`. `validateStage3d(raw,ctx)` refuses impossible data naming the shot, as `validateStage` does. `layoutFromV1(stage,designs):Stage3d` is a deterministic pure conversion: `x` stays `x`, actors are spread over depth lanes by order, `targetX` becomes a path along the same lane, props and camera map across.

- [ ] **Step 1: Tests.** `a version 1 stage converts to a valid version 2 stage and the original is untouched`; `an actor behind the camera, off the ground or inside another is refused by name`; `a walk toward the camera that would pass through it is refused`; `the same input gives the same layout`.
- [ ] **Step 2–5:** red, implement, green, commit.

AI planning that writes version 2 stages directly is Task 7; until then a 3D style plays a version 1 stage through `layoutFromV1`.

### Task 3: The 3D character rig

**Files:** Create `app/shared/stick3d/rig.mjs`, `app/shared/stick3d/person.mjs`. Test: `tests/stick3d-person.test.mjs`.

**Interfaces:**
- Consumes: existing action timing and `rigPose(poseState)` for limb swings, gestures and expressions; the saved character design (colors, hair, accessories, body type).
- Produces: `rig3d(poseState,yaw,lookAt):Joints3d` and `personMeshes(joints,design,look):Mesh3d[]` (head, torso, limb tubes, hands and feet, face features, hair, accessories).

- [ ] **Step 1: Tests.** `facing the camera, away from it and sideways differ and stay connected` (every limb end meets its joint within 0.01); `walking toward the camera grows the figure smoothly and keeps its proportions`; `look-at turns the head toward the target before the body`; `a hand reaches a prop's grip point`; `sitting, lying, jumping and waving give no NaN`; `an animal body type uses its own shape`; `the same inputs give the same meshes`.
- [ ] **Step 2–5:** red, implement, green, commit.

### Task 4: 3D sets and props

**Files:** Create `app/shared/stick3d/sets/{village,room,forest,school,stage}.mjs`, `app/shared/stick3d/props.mjs`. Test: `tests/stick3d-sets.test.mjs`.

**Interfaces:** `setMeshes(environment,time,look):Mesh3d[]` and `propMeshes(model,look):Mesh3d[]`, built from validated data. Existing prop models (`app/shared/stick/art/models.mjs`, saved model designs) become simple solids (extruded outlines, boxes, cylinders); a model that cannot be converted draws as a plain box and is named in a warning, never skipped silently.

- [ ] **Step 1: Tests.** `each set draws from three camera positions without errors`; `a saved prop model appears at its grip point`; `an unconvertible model draws as a box and is reported`; `time of day changes the light, not the layout`.
- [ ] **Step 2–5:** red, implement, green, commit. Village and room first (Sculpted Line 3D needs them); forest, school and stage follow in the same task.

### Task 5: 3D camera, effects and transitions

**Files:** Create `app/shared/stick3d/camera.mjs`, `app/shared/stick3d/effects.mjs`. Test: `tests/stick3d-camera.test.mjs`.

**Interfaces:** `cameraAt(stage3d,t,aspect):Camera` maps the existing modes (`static`, `track`, `pan`, `zoom`) and shot sizes (`wide`, `medium`, `close`, `shoulder`) to a position, target and field of view that keeps the focus in frame and never enters a character. Weather, daylight and ambient motion become light and particle changes; comic marks and transitions reuse the 2D canvas overlay after the 3D frame is copied.

- [ ] **Step 1: Tests.** `track follows a walking actor without jitter`; `a shoulder shot frames the focus over the other actor's shoulder`; `the camera never ends inside a character or below the ground`; `portrait and landscape both frame the focus`.
- [ ] **Step 2–5:** red, implement, green, commit.

### Task 6: Choose the 3D path in `buildStage`, ahead of saved designs

**Files:** Modify `app/shared/stick/build.mjs` (one dispatch at the top of `buildStage`) and `app/shared/stick/draw.ts` (frame path). Test: `tests/stick3d-dispatch.test.mjs`.

**Why its own task:** in `buildStage` a character with a saved design is drawn by `GeneratedPerson` before the style is considered (`const figure=design?jsx(GeneratedPerson,…):variant?jsx(VariantPerson,…):…`). Changing only `VariantPerson` would leave every character with a saved design on the flat drawing, which is the normal case. So the style's `dimension` is checked once at the top, before any per-character choice: for `'3D'` the whole shot goes to `buildStage3d` and the 2D code is never reached.

**Interfaces:** `drawSequence`/`picture` call `renderScene3d` for a 3D style and `renderNodes` for a 2D one. Saved character designs are passed to `personMeshes`.

- [ ] **Step 1: Tests.** `a 3D style never reaches GeneratedPerson or VariantPerson`; `a character with a saved design is drawn from that design in 3D`; `every 2D style still takes the old path` (also the Task 0 baselines).
- [ ] **Step 2–5:** red, implement, green, commit.

### Task 7: Creative Studio sections and 3D planning

**Files:** Modify `app/client/creative.tsx` (two sections), `app/shared/rendering-styles.ts` (add `dimension` to every entry; add `sculpted-line-3d`, `dimension:'3D'`, category "3D Stickman"; the other seven come in Tasks 9–10), planner prompts under `app/server/creative/` (a 3D variant asking for version 2 stages), `app/shared/stick/treatment.mjs` as needed, a thumbnail. Tests: `tests/rendering-style-baseline.test.mjs`, `tests/browser-rendering-style.mjs`.

- [ ] **Step 1: Tests.** The baseline test expects the six 2D styles plus each registered 3D style, and that every creative-plan request carries its guidance; the Creative Studio browser test checks both section headings, six styles under 2D, the registered ones under 3D, one highlighted choice at a time (its selector is updated for two grids); a 3D plan request asks for version 2 stages and a 2D one does not; an old project keeps its style.
- [ ] **Step 2–5:** red, implement, green, commit. Bold Line Stickman stays the default.

### Task 8: Actual video acceptance for Sculpted Line 3D (the main stop)

**Files:** none new; record in `PROGRESS.md`.

- [ ] **Step 1:** Render a walking, talking, turning shot in a 3D village from "The Missing Remittance", in preview and as an MP4, at phone size, with narration and captions.
- [ ] **Step 2:** Check by eye and by numbers: characters and surroundings match the direction of your sample, characters turn and walk toward and away from the camera, faces and captions stay legible, no flicker, preview keeps pace on the phone, MP4 frames equal preview frames within tolerance. Run the Task 0 baseline test.
- [ ] **Step 3:** Record in `PROGRESS.md`, including anything that looks wrong. **Stop. The other seven looks start only after you say Sculpted Line 3D is the right direction.**

### Task 9: Looks that are only data: Soft Studio 3D, Graphic Novel 3D, Minimal Monochrome 3D, Neon Silhouette 3D

**Files:** Modify `app/shared/stick3d/looks.mjs`, `app/shared/stick3d/sets/*`, `rendering-styles.ts`, thumbnails. Test: `tests/stick3d-looks.test.mjs`.

**Interfaces:** each look sets only fields of the existing record. Soft Studio: matte, warm key, wide soft shadow, no edge, detailed simple rooms. Graphic Novel: thick dark edge, hard two-band shading, strong key, angular props, cinematic teal and warm palette. Minimal Monochrome: charcoal grayscale, one selective key, sparse sets. Neon Silhouette: near-black figures, two colored rim lights, dark atmospheric street set (a new set, `sets/street.mjs`), no fill.

- [ ] **Step 1: Tests.** `every look draws every set without errors`; `monochrome draws no color on the figures`; `neon figures are darker than their rim`; `the same inputs give the same frame` for each look.
- [ ] **Step 2–5:** red, implement, green, commit once per look.

### Task 10: Looks that need different geometry: Paper Model 3D, Woodcut 3D, Low Poly Storybook 3D

**Files:** Modify `render.ts`, `person.mjs`, `props.mjs`, `sets/*`, `looks.mjs`, `rendering-styles.ts`, thumbnails. Tests in `tests/stick3d-looks.test.mjs`.

**Interfaces:** `look.geometry:{segments:number;flat:boolean}` (Low Poly: about 6 segments, flat shading, subtle faceting, figures and sets); `look.surface:{grain:'none'|'wood';strength:number}` (Woodcut: a deterministic generated grain tile from a seeded generator, like the existing paper tile, never random or fetched); `look.layers:{gap:number}` (Paper Model: figures built from flat cut-out layers with small depth gaps and drop shadows between them, scenery as folded planes with visible depth).

- [ ] **Step 1: Tests.** `low poly has visible facets and a triangle budget per figure`; `woodcut grain is identical for the same frame and does not shimmer between neighbouring frames`; `paper layers keep their order when the figure turns`.
- [ ] **Step 2–5:** red, implement, green, commit once per look.

### Task 11: Actual video acceptance for all eight looks

- [ ] **Step 1:** Render the same shot in each look, preview and MP4, at phone size.
- [ ] **Step 2:** Check each against its description (for example Low Poly is subtle, not cartoony), legibility of faces and captions, no flicker, phone speed, MP4 equals preview. Run the Task 0 baseline test.
- [ ] **Step 3:** Record in `PROGRESS.md`, including any look that misses its description. Stop for review.

## Not in scope
- Importing 3D models or textures from outside, and any model or texture download (the Woodcut grain is generated).
- Per-style voices, captions or audio: unchanged.
- Physics, cloth or hair simulation; realistic rendering.
- Changing the six 2D styles in any way.

## Decisions I made (change any)
- Sculpted Line 3D first, then stop (Task 8) before the other seven.
- Existing projects can be shown in a 3D style without re-planning, through a deterministic layout from the saved 2D stage; new 3D plans are written as version 2 stages.
- Each look decides its own outline (Soft Studio none, Graphic Novel thick, Sculpted Line thin).
- New projects keep Bold Line Stickman as the default.

## Risks to know
- Size: the largest piece of work in the project. Phases B and C (data, rig, sets, camera) are most of it; Phase E shows whether the direction is right before more is spent.
- Phone speed with 3D scenery is the likeliest surprise; Task 1 measures it early and Task 8 checks it on the real device.
- The AI planner must learn to place characters in depth; until Task 7 a 3D style relies on the automatic layout.

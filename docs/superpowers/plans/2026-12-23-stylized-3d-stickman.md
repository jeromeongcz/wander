# Stylized 3D Stickman Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Status:** plan only. Nothing is built. Per `AGENTS.md`, implementation waits for explicit approval, one phase at a time, on branch `feature/stylized-3d-stickman`, with a stop for review after each phase.

**Goal:** A seventh stickman style, "Stylized 3D Stickman": the same characters, actions, voices and captions, drawn as soft, lit, rounded figures (like a clay or animated-film toy) instead of flat shapes.

**Architecture:** Today every character is built as a list of flat shapes (`Node[]`, `app/shared/stick/art/*.mjs`) from the shared pose rig (`rigPose`, `app/shared/stick/rig.mjs`), and `renderNodes` (`app/shared/stick/render.ts`) draws them with Three.js using unlit materials on an orthographic camera, then copies the result onto the 2D canvas that preview and export share. The new style reuses `rigPose` untouched, adds two lit node kinds (`tube`, `ball`) to the same renderer, and draws each character from those. Scenery stays as it is. Nothing about actions, timing, audio, captions or export changes.

**Tech Stack:** `three@0.187.0` (already installed), TypeScript, `node --test`. No new dependency, no generated images, no paid or GPU-heavy generation.

**Spec:** none yet. The six-style spec is `docs/superpowers/specs/2026-12-21-threejs-stickman-design.md`; this plan extends it with a seventh style. Approve this plan before a spec is written.

## Approaches considered

| | What it is | Cost | Verdict |
|---|---|---|---|
| A. Lit volumes in the existing scene (recommended) | Characters become spheres and tubes with toon shading, rim light, an ink-style edge and a soft ground shadow, inside the current orthographic scene | Small: one renderer addition, one character file, one style entry | Chosen. Reuses the whole pose, motion, audio and export path |
| B. Full 3D world | Perspective camera, 3D rooms and props, real depth | Very large: every environment, prop, effect and camera move rewritten | Rejected for now; A does not block it later |
| C. Fake 3D with gradients | Keep flat nodes, add gradient fills | Small, but the figure cannot turn and the look is flat | Rejected: it would not read as 3D |

Limit of A, stated up front: the pose rig is 2D (side and front poses with a facing direction), so the figure is a 3D-looking body driven by 2D joints. Turning the head and body is done by rotating the head and shoulders about the vertical axis, not by a true 3D skeleton. Walking toward or away from the camera is out of scope.

## Global Constraints
- Existing six styles must render exactly as before: a regression test compares their frames before and after.
- Drawing stays a pure function of its inputs: no `Math.random`, no clock, frames render correctly out of order (as in the six-style plan).
- AI output stays validated data, never code. The style is chosen by id like the others.
- No image generation, no picture uploads, no new dependency, no paid request.
- Never delete user files or database rows. Existing projects keep their style.
- Branch `feature/stylized-3d-stickman`, a commit per task, `npm run typecheck` after every task, no merge to `main` without approval, results recorded in `PROGRESS.md`.
- Phases, stopping for review after each: A = Task 1, B = Tasks 2–3, C = Tasks 4–5, D = Task 6.

## Review Focus
1. WebGL unavailable or context lost while a lit scene is drawn: a clear error, never a black or flat video (as for the six styles).
2. Phone performance: a character is about 25 meshes; geometry and materials must be cached, not rebuilt every frame (the renderer disposes everything each frame today).
3. A crowd or a shot with five or more characters: still plays at preview speed on a phone.
4. A shot with no characters, or a character with no design: the shot still draws and the built-in figure appears (same rules as today).
5. Export parity: the exported MP4 frame matches the preview frame for the same time (lights, edge lines and shadows included).
6. An old project and a project in another style: unchanged, and switching the style back and forth loses nothing.

---

### Task 1: Prove a lit figure survives preview and export (gate)

**Files:** Modify `app/shared/stick/render.ts`. Create `tests/stick-3d-gate.test.mjs`.

**Interfaces:**
- Produces: two `Node` kinds, `{kind:'tube';a:[number,number,number];b:[number,number,number];radius:number;color:string;edge?:number}` and `{kind:'ball';x:number;y:number;z:number;rx:number;ry:number;rz:number;color:string;edge?:number}`; and `View.light?:{key:[number,number,number];fill:string;rim:string}`. When no lit node and no `View.light` is present, the renderer takes today's code path unchanged.

- [ ] **Step 1: Test.** `lit nodes draw shaded, identical frames for the same time, and flat scenes are unchanged`: render one ball and one tube twice and assert equal pixels; assert a frame with only flat nodes equals a stored baseline from before the change; assert the lit ball has at least three distinct brightness steps (the toon bands).
- [ ] **Step 2: Run it, expect FAIL** (`tube` and `ball` unknown).
- [ ] **Step 3: Implement** in `render.ts`: `MeshToonMaterial` with a 3-step gradient map, one directional key light, one ambient fill, a rim by a back-facing light, and the edge as an inverted hull (`BackSide`, scaled by `1+edge`). Cache geometry and materials by key in module scope; dispose only on context loss.
- [ ] **Step 4: Run it, expect PASS.** Then export one frame through the HyperFrames path used by `tests/stick-export.test.mjs` and compare with the preview frame within a small tolerance.
- [ ] **Step 5: Commit.**

Gate: if export differs from preview or cached geometry leaks across frames, stop and report; the rest of the plan depends on this.

### Task 2: The character, built from the existing rig

**Files:** Create `app/shared/stick/art/stylized3d-person.mjs`. Modify `app/shared/stick/art/art-variant.mjs` (`VariantPerson` chooses it for the new style). Test: `tests/stick-3d-person.test.mjs`.

**Interfaces:**
- Consumes: `rigPose(poseState)` (unchanged) and the actor's design colors and look from `lookFor`/`headExtras`.
- Produces: `Stylized3DPerson({poseState,z})`, returning `tube` and `ball` nodes: head ball (slightly oversized, about 1.15 of the flat head), eyes and mouth as small dark balls and a tube on the face front, torso and each limb segment as tubes, hands and shoes as balls, hair and accessories as balls and tubes from the same look data.

- [ ] **Step 1: Tests.** `a walking figure keeps its joints where the rig puts them` (every tube end is within 0.01 of the matching `left`/`right`/`kneeL`/`kneeR`/`head` joint, z aside); `facing left mirrors facing right`; `sitting, lying and waving poses produce no NaN and keep the head above the hip unless lying`; `the same inputs give the same nodes`.
- [ ] **Step 2: Run, expect FAIL.** **Step 3: Implement** the signature above, reading only `poseState`; turn the head by `turn`/`face` with a y rotation of the face features. **Step 4: Run, expect PASS.** **Step 5: Commit.**

### Task 3: Soft shadow, edge line and materials per actor

**Files:** Modify `stylized3d-person.mjs`, `app/shared/stick/treatment.mjs`. Test: extend `tests/stick-3d-person.test.mjs`.

**Interfaces:** `artTreatment('Stylized 3D Stickman', region)` returns the clay palette: skin, shirt, trousers and shoe colors slightly desaturated and brightened, edge width about 0.035 world units, shadow opacity about 0.25.

- [ ] **Step 1: Tests.** `the ground shadow stays under the feet when the figure jumps` (shadow shrinks and fades with altitude); `an actor's design colors are kept, only toned`; `edge width scales with the figure`.
- [ ] **Step 2–5:** run red, implement, run green, commit. The shadow is one flat dark oval node at ground level, not a real shadow map.

### Task 4: Register the style and pick it

**Files:** Modify `app/shared/rendering-styles.ts` (new entry `stylized-3d-stickman`, name "Stylized 3D Stickman", category "Stickman", description, positive and negative wording like the others), `app/shared/stick/treatment.mjs` (`variantStyleIds`), the style thumbnail in `public/rendering-styles/`, and any list that enumerates styles for the AI planner prompts. Tests: `tests/rendering-style-baseline.test.mjs` (six becomes seven), `tests/browser-rendering-style.mjs`.

**Interfaces:** the style id travels like the six existing ones: project style setting, planner prompts, `buildStage`, `drawSequence`.

- [ ] **Step 1: Tests.** The baseline test now expects seven styles and that every creative-plan request carries the new style's guidance; the browser test selects the new style and sees its thumbnail; `an old project keeps its style`.
- [ ] **Step 2–5:** red, implement, green, commit. Bold Line Stickman stays the default.

### Task 5: Scenery that sits well with lit figures

**Files:** Modify `app/shared/stick/art/art-variant.mjs`, `treatment.mjs`. Test: `tests/stick-3d-scene.test.mjs`.

**Interfaces:** with the new style, the four environments use the Soft palette (already a muted, layered look) and a matching `View.light`, so a lit figure does not look pasted onto a flat card.

- [ ] **Step 1: Test.** `each environment draws with the new style without errors, at preview and export size, in two shots with one and with no characters`.
- [ ] **Step 2–5:** red, implement, green, commit.

### Task 6: Actual video acceptance (phase gate)

**Files:** none new; record in `PROGRESS.md`.

- [ ] **Step 1:** Render a real shot of "The Missing Remittance" in the new style, preview and exported MP4, at phone size, with narration.
- [ ] **Step 2:** Check by eye and by numbers: figures read as 3D, faces and captions stay legible, no flicker between frames, preview keeps pace on the phone, export frame equals preview frame.
- [ ] **Step 3:** Run the six-style regression test and the existing stick tests. Record results, including anything that looks wrong, in `PROGRESS.md`. Stop for review.

## Not in scope (named so they are decisions, not omissions)
- True 3D skeleton, turning toward or away from the camera, 3D rooms and props, perspective camera moves.
- Per-style voices, captions or audio: unchanged.
- A model or texture download of any kind.

## Open questions for you
1. Look: clay and matte (my pick), glossy vinyl toy, or paper-craft? It changes only the materials in Task 3.
2. Should the edge line be on (reads as stylised, matches the other stickman styles) or off (softer, more "animated film")? My pick is on, thin.
3. Default for new projects stays Bold Line Stickman unless you say otherwise.

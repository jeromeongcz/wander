# Stylized 3D Stickman Styles Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Status:** plan only. Nothing is built. Per `AGENTS.md`, implementation waits for explicit approval, one phase at a time, on branch `feature/stylized-3d-stickman`, with a stop for review after each phase.

**Goal:** A family of eight 3D stickman styles you choose between, with the same characters, actions, voices and captions, drawn as lit, rounded figures instead of flat shapes. The styles (your descriptions):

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

**Architecture (one engine, eight looks):** a style is data, not code: a *look* record (material kind, light rig, edge width and color, palette treatment, shadow, geometry detail, surface texture, scenery treatment). The figure builder and the renderer are written once. Six of the eight are pure look data on that engine; Paper Model 3D, Woodcut 3D and Low Poly Storybook 3D each add one small feature to it (layered flat cut-outs with depth gaps; a deterministic procedural grain texture; low segment counts with flat shading). Today every character is built as a list of flat shapes (`Node[]`, `app/shared/stick/art/*.mjs`) from the shared pose rig (`rigPose`, `app/shared/stick/rig.mjs`), and `renderNodes` (`app/shared/stick/render.ts`) draws them with Three.js using unlit materials on an orthographic camera, then copies the result onto the 2D canvas that preview and export share. The new styles reuse `rigPose` untouched, add two lit node kinds (`tube`, `ball`) to the same renderer, and draw each character from those, dressed by the chosen look. Scenery stays as it is. Nothing about actions, timing, audio, captions or export changes.

**Tech Stack:** `three@0.187.0` (already installed), TypeScript, `node --test`. No new dependency, no generated images, no paid or GPU-heavy generation.

**Spec:** none yet. The six-style spec is `docs/superpowers/specs/2026-12-21-threejs-stickman-design.md`; this plan extends it with a seventh style. Approve this plan before a spec is written.

## Approaches considered

| | What it is | Cost | Verdict |
|---|---|---|---|
| A. Lit volumes in the existing scene (recommended) | Characters become spheres and tubes with toon shading, rim light, an ink-style edge and a soft ground shadow, inside the current orthographic scene | Small: one renderer addition, one character file, one style entry | Chosen. Reuses the whole pose, motion, audio and export path |
| B. Full 3D world | Perspective camera, 3D rooms and props, real depth | Very large: every environment, prop, effect and camera move rewritten | Rejected for now; A does not block it later |
| C. Fake 3D with gradients | Keep flat nodes, add gradient fills | Small, but the figure cannot turn and the look is flat | Rejected: it would not read as 3D |

Limit of A, stated up front: the pose rig is 2D (side and front poses with a facing direction), so the figure is a 3D-looking body driven by 2D joints. Turning the head and body is done by rotating the head and shoulders about the vertical axis, not by a true 3D skeleton. Walking toward or away from the camera is out of scope.

## 2D and 3D kept apart

The two families are separate in the picker, the style data and the code, so neither can break the other:
- **Creative Studio** (`app/client/creative.tsx`, the Concept card's "Artwork style"): two separate sections, each with its own heading, one-line description and grid.
  - **2D Stickman**: the six current styles, in their current order, exactly as they look today.
  - **3D Stickman**: the eight new styles, each with a thumbnail and its "good for" line.
  - Both sections are folded (open/close toggles) on a phone, with the section holding the chosen style open. The line under the grid keeps showing the chosen style's name and description. Choosing a style in one section clears the highlight in the other.
  - A project keeps the style it has; opening an old project shows its 2D style selected in the 2D section.
- **Style data** (`app/shared/rendering-styles.ts`): every entry gets `dimension:'2D'|'3D'`. The six existing entries get `'2D'` and are otherwise untouched. The picker and the planner prompts group by it.
- **Code**: everything 3D lives in new files under `app/shared/stick/art/3d/` (`person.mjs`, `looks.mjs`, `scenery.mjs`) and the lit node kinds in `render.ts`. The 2D art files (`art.mjs`, `bold-art.mjs`, `person.mjs`...) are not edited. A style's `dimension` selects which folder draws it.
- **Planner and thumbnails**: the creative-plan prompt names the two families separately, and thumbnails sit in `public/rendering-styles/3d/`.
- **Tests**: a 2D regression test proves the six flat styles render byte-for-byte as before; a separation test proves no 2D art file imports anything from `art/3d/` (only the dispatcher `art-variant.mjs` does).

## Global Constraints
- Existing six styles must render exactly as before: a regression test compares their frames before and after.
- Drawing stays a pure function of its inputs: no `Math.random`, no clock, frames render correctly out of order (as in the six-style plan).
- AI output stays validated data, never code. The style is chosen by id like the others.
- No image generation, no picture uploads, no new dependency, no paid request.
- Never delete user files or database rows. Existing projects keep their style.
- Branch `feature/stylized-3d-stickman`, a commit per task, `npm run typecheck` after every task, no merge to `main` without approval, results recorded in `PROGRESS.md`.
- Phases, stopping for review after each: A = Task 1, B = Tasks 2–3, C = Tasks 4–5 (Sculpted Line 3D live end to end), D = Task 6 (acceptance for it), E = Tasks 7–8 (the other seven looks, in two groups), F = Task 9 (acceptance for all).
- Existing projects and the six flat styles never change. New styles are never the default. 2D and 3D stay separate as described above.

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

**Files:** Create `app/shared/stick/art/3d/person.mjs`. Modify `app/shared/stick/art/art-variant.mjs` (`VariantPerson` and `VariantEnvironment` choose the 3D files when the style's `dimension` is `'3D'`; this is the only edit to 2D-side code). Test: `tests/stick-3d-person.test.mjs`.

**Interfaces:**
- Consumes: `rigPose(poseState)` (unchanged) and the actor's design colors and look from `lookFor`/`headExtras`.
- Produces: `Stylized3DPerson({poseState,z})`, returning `tube` and `ball` nodes: head ball (slightly oversized, about 1.15 of the flat head), eyes and mouth as small dark balls and a tube on the face front, torso and each limb segment as tubes, hands and shoes as balls, hair and accessories as balls and tubes from the same look data.

- [ ] **Step 1: Tests.** `a walking figure keeps its joints where the rig puts them` (every tube end is within 0.01 of the matching `left`/`right`/`kneeL`/`kneeR`/`head` joint, z aside); `facing left mirrors facing right`; `sitting, lying and waving poses produce no NaN and keep the head above the hip unless lying`; `the same inputs give the same nodes`.
- [ ] **Step 2: Run, expect FAIL.** **Step 3: Implement** the signature above, reading only `poseState`; turn the head by `turn`/`face` with a y rotation of the face features. **Step 4: Run, expect PASS.** **Step 5: Commit.**

### Task 3: Soft shadow, edge line and materials per actor

**Files:** Modify `3d/person.mjs`, `app/shared/stick/treatment.mjs`. Test: extend `tests/stick-3d-person.test.mjs`.

**Interfaces:** `lookFor3d(styleId)` returns the look record; `artTreatment(styleName, region)` returns the style's palette treatment. Sculpted Line 3D: clean toon bands, thin dark-brown edge (about 0.03 world units), soft warm light, shadow opacity about 0.25.

- [ ] **Step 1: Tests.** `the ground shadow stays under the feet when the figure jumps` (shadow shrinks and fades with altitude); `an actor's design colors are kept, only toned by the look`; `edge width scales with the figure`.
- [ ] **Step 2–5:** run red, implement, run green, commit. The shadow is one flat dark oval node at ground level, not a real shadow map.

### Task 4: Register the styles and pick them

**Files:** Modify `app/client/creative.tsx` (two sections), `app/shared/rendering-styles.ts` (add `dimension` to every entry; eight new entries with ids `sculpted-line-3d`, `graphic-novel-3d`, `soft-studio-3d`, `minimal-monochrome-3d`, `paper-model-3d`, `neon-silhouette-3d`, `woodcut-3d`, `low-poly-storybook-3d`; names and descriptions as in the table above; category "3D Stickman" with `dimension:'3D'`; positive and negative wording like the others. Only Sculpted Line 3D is selectable until its look exists: the others are added to the registry in their own tasks), `app/shared/stick/treatment.mjs` (`variantStyleIds`), a thumbnail per style in `public/rendering-styles/`, and any list that enumerates styles for the AI planner prompts. Tests: `tests/rendering-style-baseline.test.mjs` (six becomes seven), `tests/browser-rendering-style.mjs`.

**Interfaces:** the picker shows two sections (2D Stickman, 3D Stickman) built from `dimension`. The style id travels like the six existing ones: project style setting, planner prompts, `buildStage`, `drawSequence`.

- [ ] **Step 1: Tests.** The baseline test now expects the six plus each registered 3D style and that every creative-plan request carries its guidance; the Creative Studio browser test checks both section headings, six styles under 2D, the registered styles under 3D, and that one choice at a time is highlighted (its selector `[aria-label="Artwork style"] img` is updated for two grids) sees the 2D section with six styles and the 3D section with the registered ones, selects Sculpted Line 3D and sees its thumbnail; `the six 2D styles still appear first and unchanged`; `an old project keeps its style`.
- [ ] **Step 2–5:** red, implement, green, commit. Bold Line Stickman stays the default.

### Task 5: Scenery that sits well with lit figures (Sculpted Line 3D)

**Files:** Modify `app/shared/stick/art/art-variant.mjs`, `treatment.mjs`. Test: `tests/stick-3d-scene.test.mjs`.

**Interfaces:** with Sculpted Line 3D the four environments use a softly lit illustrated treatment and a matching `View.light`, so a lit figure does not look pasted onto a flat card. Each later look supplies its own scenery treatment through the same hook.

- [ ] **Step 1: Test.** `each environment draws with the new style without errors, at preview and export size, in two shots with one and with no characters`.
- [ ] **Step 2–5:** red, implement, green, commit.

### Task 6: Actual video acceptance for Sculpted Line 3D (phase gate)

**Files:** none new; record in `PROGRESS.md`.

- [ ] **Step 1:** Render a real shot of "The Missing Remittance" in Sculpted Line 3D, preview and exported MP4, at phone size, with narration.
- [ ] **Step 2:** Check by eye and by numbers: figures read as 3D, faces and captions stay legible, no flicker between frames, preview keeps pace on the phone, export frame equals preview frame.
- [ ] **Step 3:** Run the six-style regression test and the existing stick tests. Record results, including anything that looks wrong, in `PROGRESS.md`. Stop for review; the remaining looks wait for your verdict on this one.

### Task 7: Looks that are only data: Soft Studio 3D, Graphic Novel 3D, Minimal Monochrome 3D, Neon Silhouette 3D

**Files:** Modify `app/shared/stick/art/3d/looks.mjs` (the look records, created in Task 3), `treatment.mjs`, `rendering-styles.ts`, thumbnails. Test: `tests/stick-3d-looks.test.mjs`.

**Interfaces:** each look sets only fields of the existing record. Soft Studio: matte, warm key, wide soft shadow, no edge. Graphic Novel: thick dark edge, hard two-band shading, strong key, angular props, cinematic teal and warm palette (reuses the existing Graphic Novel color treatment). Minimal Monochrome: charcoal grayscale, one selective key light, sparse set (reuses the Monochrome treatment). Neon Silhouette: near-black figures, two colored rim lights, dark street scenery, no fill.

- [ ] **Step 1: Tests.** `every look draws every environment without errors`; `monochrome draws no color pixels on the figures`; `neon figures are darker than their rim`; `the same inputs give the same frame` for each look.
- [ ] **Step 2–5:** red, implement, green, commit once per look so each can be reviewed alone.

### Task 8: Looks that add one feature: Paper Model 3D, Woodcut 3D, Low Poly Storybook 3D

**Files:** Modify `render.ts` (flat-shading and texture options), `3d/person.mjs` (layered cut-out mode), `3d/looks.mjs`, `rendering-styles.ts`, thumbnails. Tests in `tests/stick-3d-looks.test.mjs`.

**Interfaces:** `look.geometry:{segments:number;flat:boolean}` (Low Poly: about 6 segments, flat shaded, subtle faceting); `look.surface:{grain:'none'|'wood';strength:number}` (Woodcut: a deterministic procedural grain tile made from a seeded generator, like the existing paper tile, never random or fetched); `look.layers:{gap:number}` (Paper Model: each limb and the torso drawn as flat cut-out polygons stacked with a small depth gap and a drop shadow between layers, scenery as folded flat planes).

- [ ] **Step 1: Tests.** `low poly output has visible facets but no more than N triangles per figure`; `woodcut grain is identical for the same frame and does not shimmer between neighbouring frames`; `paper layers stay in the same order when the figure turns`.
- [ ] **Step 2–5:** red, implement, green, commit once per look.

### Task 9: Actual video acceptance for all eight looks (phase gate)

- [ ] **Step 1:** Render the same Missing Remittance shot in each look, preview and exported MP4, at phone size.
- [ ] **Step 2:** Check each against its description above (for example Low Poly is subtle, not cartoony), legibility of faces and captions, no flicker, phone speed, export equal to preview. Run the six-style regression test.
- [ ] **Step 3:** Record in `PROGRESS.md`, including any look that misses its description. Stop for review.

## Not in scope (named so they are decisions, not omissions)
- True 3D skeleton, turning toward or away from the camera, 3D rooms and props, perspective camera moves.
- Per-style voices, captions or audio: unchanged.
- A model or texture download of any kind (the Woodcut grain is generated).

## Decisions I made (change any)
- Build Sculpted Line 3D first and stop, because it is closest to your current look and proves the engine. The other seven follow only after you have seen it.
- The edge line is a per-look setting, so each style decides (Soft Studio none, Graphic Novel thick, Sculpted Line thin).
- New projects keep Bold Line Stickman as the default.
- Neon Silhouette's atmospheric streets and Paper Model's folded scenery are the two biggest scenery jobs; each is one environment treatment, not new environments.

## Risk to know
Eight looks is the part most likely to grow. Each look is data plus, for three of them, one feature, so the cost is mostly checking each against its description by eye, which Task 9 does.

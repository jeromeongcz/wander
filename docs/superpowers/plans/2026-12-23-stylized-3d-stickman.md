# 3D Stickman Styles Implementation Plan (v2: a full 3D scene)

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Status:** plan only. Nothing is built. Per `AGENTS.md`, implementation waits for explicit approval, one phase at a time, on branch `feature/3d-stickman`, with a stop for review after each phase.

**What changed in v2.4:** a fifth review asked that no code path read the saved legacy `shot.stage` while an edited version competes with it. I checked the code and it is worth more than the review said: today's 2D hand edits already live in a separate table (`sequence_stick_stages`, with a base hash) and `stagedByHand` (`app/server/sequence/production.mjs:299`) already projects the edited stage onto `shot.stage` while the shot is processed, leaving the saved original untouched. v2.4 reuses that mechanism instead of inventing new shot-record fields, and lists every reader of `shot.stage` (Task 7).

**What changed in v2.3:** a fourth review found four contradictions, all confirmed and fixed: (1) a 3D style is stored and selected by name, the id is for thumbnails and URLs; (2) `activeStage` is now a pure read, and a separate explicit `ensureStage3d` creates and saves a converted draft; (3) old shots have a `stage` field, not `stage2d`, so the resolver reads legacy `stage` as the 2D version and the first authorized save writes the new fields while keeping that original; (4) version 2 now has a field-by-field support table for everything a stage carries today. Also: the style-switch promise is "returns the untouched stored 2D stage", not a geometric round trip, and phone performance is only reported as verified when measured on the phone.

**What changed in v2.2:** a third review concerned switching styles without losing work; I checked it against the code and it holds (the project stores a style *name*, for example "Bold Line Stickman", looked up by `renderingStyleByName`; `buildStage` compares names; the registry id is only used for thumbnails). Added: a shot contract that keeps both versions (`stage2d` and `stage3d`) and an active stage resolved from the project style; one resolver used by the editor, preview and export; validation that warns instead of refusing wherever the engine can still draw; and one canonical stored style value with a single conversion at the boundary. See "Shot contract" and "Style value" below, and Tasks 2, 7 and 8.

**What changed in v2.1:** a second outside review added five implementation gaps; I checked each against the code and all are real (named in the tasks below): the gate must go through the real `drawSequence` and export path; version 2 stages must pass the three places that call `validateStage` (`app/server/creative/production.mjs:85`, `app/server/creative/staged.mjs:514`, `app/server/sequence/production.mjs:314`); the shot editor (`app/client/scene-production/stick-stage-editor.tsx`) edits only flat `x`, `targetX` and camera fields, so 3D shots need their own editor; converted old projects are approximations; and caches need an owner and a recovery rule. The critical path is now: baseline → integrated export gate → versioned data and conversion → rig, sets, camera → dispatch → planning and the 3D editor → real Sculpted Line video → your review → remaining looks.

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

## Shot contract: a shot keeps both versions

Each production shot stores up to two stages, never one overwriting the other:
- `stage2d` (a name for the 2D side, not a stored field): the valid 2D hand edit in `sequence_stick_stages`, else the planner's original `shot.stage`. Old shots have only `shot.stage`, so an untouched old project needs no change at all.
- `stage3d`: the version 2 stage: the planner's `shot.stage3d` for a shot planned in 3D, or a saved converted draft or hand edit in `sequence_stick_stages3d` (a *3D draft*).
- `origin3d`: `'planned'` (written by the planner), `'converted'` (made by `layoutFromV1`, with its warnings) or `'edited'`. A converted draft records the hash of the `stage2d` it came from.
- **Active stage** = resolved by one **pure** function, `activeStage(shot,edits,styleName)`: it only reads. A 2D style returns the valid 2D hand edit, else the original `shot.stage`. A 3D style returns `stage3d` when there is one; when there is none it returns the stage that would be converted, `layoutFromV1(stage2d)` computed in memory and marked `{draft:false,unsaved:true}`, so preview can show it without writing anything. Reading a shot never writes project data. Preview, export, the editor and validation all call this function and nothing else decides which stage is used.
- **Saving a converted draft is a separate, explicit operation:** `ensureStage3d(shotId)` converts and saves `stage3d` (`origin3d:'converted'`, hash of its source) after an explicit user action: opening the 3D editor on that shot, pressing "Make a 3D draft", or starting an export, which first lists the shots it will convert and asks. Preview alone never calls it.
- **Editing never crosses over:** editing the 3D draft writes only `stage3d`; editing in the 2D editor writes only `stage2d`. A project switched from 2D to 3D and back, any number of times, with edits on either side, keeps each side's edits.
- **A shot planned only in 3D** (no `stage2d`) switched to a 2D style: the shot shows a clearly labelled notice, "This shot was planned in 3D and has no 2D version". The user chooses "Make a 2D version" (a new 2D plan for that shot through the normal planner, shown as progress) or "Use a flat approximation" (`layoutTo2d(stage3d)`: x is kept, depth is dropped, props and camera flattened; saved as `stage2d` with `origin2d:'approximated'` and its warnings). Until one is chosen the shot is not exported, and nothing is deleted.
- If the 2D plan for a shot changes after a 3D draft was converted from it, the draft is flagged "the 2D version changed" and the user decides to rebuild the draft or keep it. It is never replaced silently.
- **Storage follows what exists today** (this replaces the earlier "new fields on the shot record"): the planner's original 2D stage stays in the creative draft as `shot.stage`, never rewritten. 2D hand edits stay in `sequence_stick_stages` (valid while their base hash matches the original). `stage2d` is therefore *not a stored field*: it means "the valid hand edit, else `shot.stage`". The 3D side mirrors it: a planner-written 3D stage is saved in the draft as `shot.stage3d`, and 3D hand edits and saved converted drafts go in a new table `sequence_stick_stages3d(project_id, shot_id, origin, base, stage, warnings)` with the same base-hash rule. The new table is created by the existing `CREATE TABLE IF NOT EXISTS` path with the database backed up first. Nothing existing is rewritten.

## Style value: one canonical form

- The stored value stays what it is today: the style **name** (for example "Sculpted Line 3D"), because every existing project, prompt and test already stores names. The registry **id** (`sculpted-line-3d`) is used only for thumbnails and URLs.
- One function, `dimensionOf(styleName):'2D'|'3D'` in `app/shared/rendering-styles.ts`, reads the registry. It is the only place that turns a style into a renderer choice. The planner prompt, `activeStage`, `drawSequence`, the export and the Creative Studio all call it with the stored name. An unknown name is treated as 2D and reported, never guessed as 3D.
- Test: the same project drawn through planning, preview and export selects the 3D renderer for "Sculpted Line 3D" and the 2D renderer for every existing name; passing an id is refused at the boundary with a clear error.

## Global Constraints
- The six existing 2D styles never change, and neither do existing projects. New styles are never the default.
- Drawing is a pure function of its inputs: no `Math.random`, no clock; frames render correctly out of order and identically in preview and export.
- AI output stays validated data, never code. A style is stored and selected by name; the id is only for thumbnails and URLs.
- Stage data is versioned. A version 1 stage (today's) opens and plays exactly as before in a 2D style. In a 3D style a version 1 stage is laid out in 3D automatically (Task 2) without changing or deleting the saved data.
- No image generation, no picture uploads, no new dependency, no paid request, no silent provider switching.
- Never delete user files or database rows. Back up the database before any migration.
- Branch `feature/3d-stickman`, a commit per task, `npm run typecheck` after every task, no merge to `main` without approval, results recorded in `PROGRESS.md`, every asynchronous action reports through the universal progress system.
- Phases, stopping for review after each: 0 = Task 0, A = Task 1, B = Tasks 2–3, C = Tasks 4–6, D = Tasks 7–8 (planning, saving and the 3D editor: Sculpted Line 3D live end to end), E = Task 9 (acceptance, the main stop), F = Tasks 10–11 (the other seven looks), G = Task 12.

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

### Task 1: Prove a small complete 3D scene survives the real preview and export path (gate)

**Files:** Create `app/shared/stick3d/render.ts`, `app/shared/stick3d/gate-scene.mjs`, `app/shared/stick3d/cache.mjs`, `tests/stick3d-gate.test.mjs`. Modify `app/shared/stick/draw.ts` (the 3D dispatch hook only, see below).

**Interfaces:**
- Produces: `renderScene3d(ctx:CanvasRenderingContext2D,w:number,h:number,scene:Scene3d):void`, with `Scene3d={camera:{position:[number,number,number];target:[number,number,number];fov:number};light:{key:[number,number,number];fill:string;rim:string};ground:{color:string};meshes:Mesh3d[]}`; `Mesh3d` is validated data (`box|sphere|cylinder|cone|tube` with position, rotation, scale, color, edge).
- **Temporary test adapter:** today `drawSequence` (`app/shared/sequence-frame.ts:94`) calls `drawStage`, which calls `picture` and the 2D `buildStage`. For the gate, `drawStage` gets one hook: when a shot's `stick.style` is the reserved test id `__gate3d`, it calls `renderScene3d` with the gate scene instead. The test and the export both go through `drawSequence`, so the gate proves the real integration. The hook and the reserved id are deleted in Task 6, which replaces them with the real dispatch.
- **Cache ownership** (`cache.mjs`): one module owns every geometry and material cache. Entries are keyed by shape and look, created on first use, never created per frame, and released together by `releaseCaches()` when the renderer is disposed or the WebGL context is lost. On `webglcontextlost` the renderer is marked unusable and drawing throws "WebGL was lost" (never a black frame); on `webglcontextrestored` (or the next draw) it creates a new renderer and rebuilds the caches lazily.

- [ ] **Step 1: Tests.** `the gate scene (one character, ground, a house, a tree, a light and a camera) drawn through drawSequence is identical twice`; `near objects are larger than the same object far away`; `moving only the camera changes the frame`; `after a simulated context loss and restore the same frame is produced again`; `releaseCaches empties every cache`.
- [ ] **Step 2: Run, expect FAIL.** **Step 3: Implement** (toon material with a 3-step gradient, one key light, ambient fill, back rim light, inverted-hull edge, soft ground shadow) with the cache rules above. **Step 4: Run, expect PASS.**
- [ ] **Step 5: Export through the real path.** Export the gate scene as a ten-second MP4 through the same HyperFrames path as `tests/stick-export.test.mjs` (not a separate script). Compare several MP4 frames with the `drawSequence` frames at the same times, with a tolerance for encoding.
- [ ] **Step 6: Measure and record.** Frame time (mean and 95th percentile) at phone size in preview; total heap and GPU-resource counts (`renderer.info.memory`, `renderer.info.render`) sampled every 100 frames across a 60-second render: they must plateau, not grow; frame time at a phone-sized canvas in a desktop browser. **These are desktop measurements and are reported as such, not as phone performance.** The real phone check (preview playing the gate scene for one minute on your phone through its normal page) is an explicit acceptance step done when you have the running preview open on the phone, and its frame rate is reported only from that device.
- [ ] **Step 7: Commit.**

Gate: stop and report if MP4 and preview differ beyond tolerance, if resource counts keep growing over the 60-second run, if recovery from context loss fails, or if the desktop phone-sized measurement is below about 30 frames per second (the phone check follows when available); the rest of the plan depends on this.

### Task 2: Versioned 3D scene data

**Files:** Create `app/shared/stick3d/stage3d.mjs` (schema and validator), `app/shared/stick3d/layout.mjs`. Modify `app/shared/stick/stage.mjs` only to export the version constant. Tests: `tests/stick3d-stage.test.mjs`.

**Interfaces:**
- Produces: `stage3dSchema` with `version:2`, `environment` (a 3D set id), `actors:[{id,position:[x,y,z],yaw,scale,color}]`, `actions` (the existing kinds, with `target:[x,z]` and `path:[[x,z]]` in place of `targetX`, plus `lookAt:actorId|propId`), `props:[{model,position,yaw,scale,front,motion,holder}]`, `objects:[{id,model,position,yaw,scale,riders:[{actor,seat}]}]`, `camera:{mode,position,target,fov}`, `shot`, `focus`, `over`, `time`, `life`, `transition`, `effect`, `comic`, `crowd`, `place`.

**Field-by-field coverage (every field a stage carries today).** `tests/stick3d-stage.test.mjs` reads the keys of today's `stageSchema` and fails if any key has no row here, so a new 2D field cannot be forgotten.

| Today's field | First 3D release |
|---|---|
| `environment` | Supported: village, room, forest, school, stage as 3D sets (Task 4) |
| `place` (designed location) | Approximated: its model shapes become simple solids placed as a set backdrop; warning "designed location simplified" |
| `actors`, `actions`, `focus`, `over` | Supported (Task 3, Task 5 for `over`/shoulder framing) |
| `props` (with `front`, `motion`, `holder`) | Supported as 3D solids (approximated from the model); motion kinds bob, sway, move, flicker, appear supported |
| `objects` and `riders` (vehicles) | Supported: drawn as solids, `drive`, `sail`, `path` and `fly` move them along a path, riders sit at their seat offsets; riding poses reuse the sitting pose |
| `camera`, `shot` | Supported (Task 5) |
| `time`, `life` | Supported as light colour and ambient motion |
| `effect` (weather and similar) | Supported for the effect names the 2D engine has, as particles and fog; an unknown name gives warning "effect X not drawn in 3D" |
| `transition` | Supported through the 2D overlay after the 3D frame is copied |
| `comic` marks | Supported through the 2D overlay (speech, emphasis and similar marks are drawn on the canvas, as today) |
| `crowd` | Supported as simple instanced figures; count capped for phone speed with a warning when capped |

Any field or value the 3D engine cannot draw is never dropped silently: it is returned as a warning naming the field, listed on the shot, and listed again before export. `validateStage3d(raw,ctx)` refuses impossible data naming the shot, as `validateStage` does. Position rules are checked over the timed action, not on the starting position alone (see tests). `layoutFromV1(stage,designs):Stage3d` is a deterministic pure conversion: `x` stays `x`, actors are spread over depth lanes by order, `targetX` becomes a path along the same lane, props and camera map across.

- [ ] **Step 1: Tests.** `a version 1 stage converts to a valid version 2 stage and the original is untouched`; `validation separates refusals from warnings`: **refuse** only invalid values (NaN, out of range, unknown actor, prop or set), unsupported actions, and paths that cause a definite technical failure (a path through the exact camera position or below the ground, a non-finite or zero-length camera frame); **warn** (the shot still draws, the warning is listed on the shot) for an actor offscreen for the whole shot (an offscreen speaker heard before appearing is valid storytelling), actors overlapping for any reason (hug, handoff, boarding a vehicle, passing in perspective), an actor above the ground without a jump, fly or sit action, and a camera that comes close to an actor; `camera and actor are compared over time`: a moving camera and a moving actor are sampled across the shot at the frame rate, so a camera that passes an actor and is clear again is fine and a brief overlap is only a warning; `the same input gives the same layout`; `switching to a 3D style and back returns the stored 2D stage (or legacy stage) byte for byte, with all its fields and edits`; `every key of today's stageSchema has a coverage row`.
- [ ] **Step 2–5:** red, implement, green, commit.

**Contract:** conversion makes a separate 3D draft (`stage3d`, `origin3d:'converted'`); it never writes `stage2d`. See "Shot contract".

**What conversion can and cannot do (the promise to users, shown in the app):** `layoutFromV1` gives a deterministic starting layout. A flat stage does not say how deep anyone stands, what the back of a character looks like, or the full shape of a prop, so depth lanes are a guess, props are approximated as simple solids, and saved designs lose detail they cannot express. Every such loss is returned as a warning list (`layout.warnings`) and shown on the shot. The converted layout is a preview the user can edit (Task 8); the original version 1 stage stays untouched and returns exactly when the user switches back to a 2D style.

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

**Interfaces:** `drawSequence`/`picture` call `renderScene3d` for a 3D style and `renderNodes` for a 2D one. Saved character designs are passed to `personMeshes`. This task deletes Task 1's temporary `__gate3d` hook and moves the gate test onto the real dispatch.

- [ ] **Step 1: Tests.** `a 3D style never reaches GeneratedPerson or VariantPerson`; `a character with a saved design is drawn from that design in 3D`; `every 2D style still takes the old path` (also the Task 0 baselines).
- [ ] **Step 2–5:** red, implement, green, commit.

### Task 7: Creative Studio sections, 3D planning, validation, saving and playback

**Files:** Modify `app/client/creative.tsx` (two sections), `app/shared/rendering-styles.ts` (add `dimension` to every entry; add `sculpted-line-3d`, `dimension:'3D'`, category "3D Stickman"; the other seven come in Tasks 10–11), planner prompts under `app/server/creative/` (a 3D variant asking for version 2 stages), `app/server/creative/production.mjs` (line 85), `app/server/creative/staged.mjs` (line 514), `app/server/sequence/production.mjs` (line 314), the shot save and compile path, `app/shared/stick/draw.ts` and `app/shared/sequence-frame.ts` (carrying the stage version), a thumbnail. Tests: `tests/rendering-style-baseline.test.mjs`, `tests/browser-rendering-style.mjs`, `tests/stick3d-pipeline.test.mjs`.

**One integration rule: nothing reads the saved `shot.stage` directly.** Every consumer of a shot's stage either calls `activeStage` or receives a temporary *active-stage projection*: a copy of the shot, made while it is processed, whose `stage` holds the active stage (plus `stageVersion` and `stageEdited`), while the saved legacy field and the draft are never modified. The projection is made at one place: `stagedByHand` (`app/server/sequence/production.mjs:299`, which already does this for 2D hand edits) becomes `withActiveStage(id,draft,styleName)`, and every loader that feeds production, preview, export and the sheet goes through it. A search test (`tests/stick3d-no-direct-stage.test.mjs`) fails if code outside the projection reads `shot.stage` and is not on the allowed list below.

Readers of `shot.stage` found today, each to be handled by Task 7:
- *Production side (read the projected shot):* `app/server/sequence/production.mjs` lines 303–316 (hand edits: becomes the projection and the save path, validating through `validateAnyStage`), 402 (sheet shots), 1146 and 1149 (sound and stick sheet), 2155 and 2386 (the "does this scene have staged shots" checks), `app/server/sequence/assemble.mjs` 35, 44 and 177 (assembly and camera capability), `app/server/sequence/artwork-recovery.mjs` 18.
- *Planner side (read the planner's field for the project's style, never the projection):* `app/server/creative/staged.mjs` 259, 503, 510, 514, 764–770 (script and refinement; they read `shot.stage` for a 2D style and `shot.stage3d` for a 3D style), `app/server/creative/production.mjs` 85.
- Anything the search test finds that is not listed here is added to the list before Task 7 can finish.

**Base hash of each 3D edit** (the `base` column of `sequence_stick_stages3d`): for a shot *planned in 3D* it is the hash of the planner's `shot.stage3d`; for a *converted draft* it is the hash of the effective 2D stage it was converted from (the valid 2D hand edit if there is one, else `shot.stage`). A 3D edit is shown only while its base matches. On a mismatch (the planner's 3D stage changed, or the 2D version was edited or replanned after the draft was made) the saved 3D work is kept, not deleted or replaced, the shot is flagged \"the source changed, review this 3D version\", and the user chooses to keep it or rebuild it. Tests: `a planned 3D shot whose planner stage changes keeps its 3D edit and is flagged`; `a converted draft whose 2D hand edit changes keeps the draft and is flagged`; `a matching base shows the edit without a flag`.

**Interfaces:** `validateAnyStage(raw,ctx)` picks `validateStage` for `version` absent or `1` and `validateStage3d` for `2`, and every one of the three call sites above uses it. A stage keeps its `version` when saved, compiled into a shot, sent to preview, and sent to export. Shots are saved under the shot contract above (`stage2d`, `stage3d`, `origin3d`), the planner writes the field that matches the project's style, and `activeStage(shot,styleName)` is the only place that chooses which one is drawn. The style value follows "Style value" above.

- [ ] **Step 1: Tests.** `activeStage never writes: preview and export of an untouched old project leave the database unchanged`; `an untouched old project (legacy stage only) plays in preview, exports, and survives switching to a 3D style and back`; `ensureStage3d writes the draft once and only after an explicit action`; `a 2D edit is written only to sequence_stick_stages and shot.stage is unchanged`. The baseline test expects the six 2D styles plus each registered 3D style, and that every creative-plan request carries its guidance; the Creative Studio browser test checks both section headings, six styles under 2D, the registered ones under 3D, one highlighted choice at a time (its selector is updated for two grids); a 3D plan request asks for version 2 stages and a 2D one does not; **a version 2 stage returned by the planner is validated, saved with its version, compiled into the shot, drawn in preview and exported**; **a version 2 stage with an impossible walk is refused naming the shot, through each of the three call sites**; an old project keeps its style; **a legacy shot whose 2D version was edited is previewed and exported in the 2D style with the edited stage and in the 3D style from the edited stage converted, never from the stale original, and the saved `shot.stage` is unchanged afterwards**; **switching a project 2D → 3D → 2D → 3D with an edit on each side keeps every edit** (both directions, repeated); **a shot planned only in 3D switched to a 2D style is not exported until the user picks "Make a 2D version" or "Use a flat approximation", and nothing is deleted**; a changed 2D plan flags the converted draft instead of replacing it; `dimensionOf` selects the 3D renderer for "Sculpted Line 3D" in planning, preview and export and 2D for all six existing names; an id is refused at the boundary.
- [ ] **Step 2–5:** red, implement, green, commit. Bold Line Stickman stays the default.

### Task 8: The 3D shot editor

**Files:** Create `app/client/scene-production/stage3d-editor.tsx`; modify `app/client/scene-production/stick-production.tsx` to choose the editor from the **active stage**: it calls `activeStage(shot,projectStyleName)` and opens the 3D editor when that stage is version 2 and the old editor when it is version 1. It does not look at which versions are merely saved, so a converted old shot viewed in a 3D style gets the 3D editor and the same shot viewed in a 2D style gets the old one. The existing `stick-stage-editor.tsx` is unchanged. Preview and export use the same `activeStage` result. Tests: `tests/browser-stage3d-editor.mjs`.

**Interfaces:** the editor reads and writes a version 2 stage through the same save call as today and shows the same universal progress. It lets the user correct, for each actor: position (x, depth), facing (yaw), and look-at target; for each action: its path points and end point; for props: position, facing, scale; for the camera: mode, position, target, field of view, and shot size. It shows the validator's refusals by name, shows the conversion warnings from Task 2, offers "Start from the 2D layout" for a converted shot, and never edits `stage2d`.

- [ ] **Step 1: Tests (browser).** `moving an actor in depth changes the preview frame`; `a path edit that passes through the camera is refused with the shot named`; `a converted shot shows its warnings and can be edited`; `switching the style back to 2D restores the original shot exactly, and switching to 3D again shows the earlier 3D edits`; `a converted old shot opens the 3D editor in a 3D style and the old editor in a 2D style`; `a shot with both stages opens the editor that matches the style, and editing one never changes the other`; `a 3D-only shot in a 2D style shows the labelled notice and its two choices`; the editor fits a 390 px phone screen without sideways scrolling.
- [ ] **Step 2–5:** red, implement, green, commit.

### Task 9: Actual video acceptance for Sculpted Line 3D (the main stop)

**Files:** none new; record in `PROGRESS.md`.

- [ ] **Step 1:** Plan a walking, talking, turning shot in a 3D village from "The Missing Remittance" through Wander (not by hand), render it in preview and as an MP4, at phone size, with narration and captions.
- [ ] **Step 2:** Check by eye and by numbers: characters and surroundings match the direction of your sample, characters turn and walk toward and away from the camera, faces and captions stay legible, no flicker, preview keeps pace on the phone, MP4 frames equal preview frames within tolerance. Run the Task 0 baseline test.
- [ ] **Step 2b (explicit phone acceptance):** with the running preview open on your phone, play the shot for one minute and report its measured frame rate and any stutter, from that device. If the phone is not available the item is reported as "phone not checked", never as verified from the desktop.
- [ ] **Step 3:** Record in `PROGRESS.md`, including anything that looks wrong. **Stop. The other seven looks start only after you say Sculpted Line 3D is the right direction.** Include one correction made in the 3D editor (move a character in depth and fix a path), then re-render, to prove the shot can be fixed inside Wander.

### Task 10: Looks that are only data: Soft Studio 3D, Graphic Novel 3D, Minimal Monochrome 3D, Neon Silhouette 3D

**Files:** Modify `app/shared/stick3d/looks.mjs`, `app/shared/stick3d/sets/*`, `rendering-styles.ts`, thumbnails. Test: `tests/stick3d-looks.test.mjs`.

**Interfaces:** each look sets only fields of the existing record. Soft Studio: matte, warm key, wide soft shadow, no edge, detailed simple rooms. Graphic Novel: thick dark edge, hard two-band shading, strong key, angular props, cinematic teal and warm palette. Minimal Monochrome: charcoal grayscale, one selective key, sparse sets. Neon Silhouette: near-black figures, two colored rim lights, dark atmospheric street set (a new set, `sets/street.mjs`), no fill.

- [ ] **Step 1: Tests.** `every look draws every set without errors`; `monochrome draws no color on the figures`; `neon figures are darker than their rim`; `the same inputs give the same frame` for each look.
- [ ] **Step 2–5:** red, implement, green, commit once per look.

### Task 11: Looks that need different geometry: Paper Model 3D, Woodcut 3D, Low Poly Storybook 3D

**Files:** Modify `render.ts`, `person.mjs`, `props.mjs`, `sets/*`, `looks.mjs`, `rendering-styles.ts`, thumbnails. Tests in `tests/stick3d-looks.test.mjs`.

**Interfaces:** `look.geometry:{segments:number;flat:boolean}` (Low Poly: about 6 segments, flat shading, subtle faceting, figures and sets); `look.surface:{grain:'none'|'wood';strength:number}` (Woodcut: a deterministic generated grain tile from a seeded generator, like the existing paper tile, never random or fetched); `look.layers:{gap:number}` (Paper Model: figures built from flat cut-out layers with small depth gaps and drop shadows between them, scenery as folded planes with visible depth).

- [ ] **Step 1: Tests.** `low poly has visible facets and a triangle budget per figure`; `woodcut grain is identical for the same frame and does not shimmer between neighbouring frames`; `paper layers keep their order when the figure turns`.
- [ ] **Step 2–5:** red, implement, green, commit once per look.

### Task 12: Actual video acceptance for all eight looks

- [ ] **Step 1:** Render the same shot in each look, preview and MP4, at phone size.
- [ ] **Step 2:** Check each against its description (for example Low Poly is subtle, not cartoony), legibility of faces and captions, no flicker, phone speed, MP4 equals preview. Run the Task 0 baseline test.
- [ ] **Step 3:** Record in `PROGRESS.md`, including any look that misses its description. Stop for review.

## Not in scope
- Importing 3D models or textures from outside, and any model or texture download (the Woodcut grain is generated).
- Per-style voices, captions or audio: unchanged.
- Physics, cloth or hair simulation; realistic rendering.
- Changing the six 2D styles in any way.

## Decisions I made (change any)
- Sculpted Line 3D first, then stop (Task 9) before the other seven.
- Existing projects can be shown in a 3D style without re-planning, through a deterministic layout from the saved 2D stage; new 3D plans are written as version 2 stages.
- Each look decides its own outline (Soft Studio none, Graphic Novel thick, Sculpted Line thin).
- New projects keep Bold Line Stickman as the default.

## Risks to know
- Size: the largest piece of work in the project. Phases B and C (data, rig, sets, camera) are most of it; Phase E shows whether the direction is right before more is spent.
- Phone speed with 3D scenery is the likeliest surprise; Task 1 measures it on a desktop browser at phone size (reported as desktop numbers), and Task 9 Step 2b checks it on your phone.
- The AI planner must learn to place characters in depth; until Task 7 a 3D style relies on the automatic layout, which is an approximation and says so.
- Old 2D projects in a 3D style are a convenience preview, not a faithful conversion (Task 2 states this in the app).

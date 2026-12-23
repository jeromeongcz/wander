# 3D Worlds for Stickman Videos Implementation Plan (v3.1: flat characters in a 3D world, chosen separately)

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Status:** plan only. Nothing is built. Per `AGENTS.md`, implementation waits for explicit approval, one phase at a time, on branch `feature/3d-stickman`, with a stop for review after each phase.

**What changed in v3.1:** the character style and the 3D world are now two separate choices. "Character artwork" is the existing 2D style (six choices, default Bold Line Stickman); "3D world" is Off (the default) or one of eight 3D looks. With the world Off the video is drawn exactly as today. A look no longer carries its own figure style: the cut-out always uses the character style you chose, so Hand-Drawn Stickman + Paper Model 3D or Bold Line Stickman + Graphic Novel 3D both work. Old projects need no migration (their style stays, the world is Off). This replaces v3's two competing artwork sections and the fixed look-to-figure pairing.

**What changed in v3 (and why):** you looked at three samples (look sample v2 of the village and cart, a fully 3D character, and a flat stickman standing in the 3D village) and said: keep the 3D object and environment, drop the 3D character, use a **2D character in a 3D world**. v1 and v2 (six outside reviews) assumed a 3D character with a 3D rig and a second stage format. v3 removes that: characters stay the flat stickmen the app already draws, stood up as cut-outs inside a real 3D world. Consequences:
- The 3D rig, 3D person meshes and the version 2 stage format are gone. The existing figure drawing, saved character designs, poses, expressions and action timing are reused as they are.
- One stage serves both dimensions: today's stage plus optional depth and camera fields that are ignored when the 3D world is Off. The shot contract of v2.2–v2.4 (two stored stages, `activeStage`, `ensureStage3d`, a new table, base-hash rules) is no longer needed, because turning the 3D world on or off cannot lose anything when nothing is converted. Hand edits keep using `sequence_stick_stages`.
- The separate 3D editor becomes extra controls (depth, camera) in the existing shot editor.
- What the cut-out cannot do, and the plan accepts: a character cannot turn to face a new direction in depth (it keeps its flat left/right facing and mirrors, as today), and from a steep camera angle it looks thin (the camera is limited to a modest angle, Task 5).
- What stays from v2: the integrated export gate, cache ownership and context-loss recovery, one canonical style value (the name), refusals vs warnings, a field-by-field coverage table, the baseline, desktop numbers reported as desktop numbers.

**Goal:** Eight 3D worlds you choose between, independently of the character style: the world (sets, props, lighting, camera, depth, shadows) is real 3D; the characters are the existing flat stickmen standing in it, casting shadows and moving in depth. Voices, captions, timing and the export workflow are unchanged. The styles:

| 3D world | What the world looks like | Good for |
|---|---|---|
| Sculpted Line 3D | Softly lit illustrated 3D sets with toon shading and thin outlines (the look of your village and cart sample). Build first | General |
| Graphic Novel 3D | Dark outlines, angular props, strong shadows, cinematic color | Mystery, horror |
| Soft Studio 3D | Smooth matte surfaces, warm lighting, gentle depth, detailed but simple rooms | Emotional stories |
| Minimal Monochrome 3D | Charcoal figures, sparse sets, selective light and shadow | Suspense |
| Paper Model 3D | Layered paper-like figures and folded scenery with visible depth | Folklore |
| Neon Silhouette 3D | Dark figures with restrained colored rim lights, atmospheric streets | Urban stories |
| Woodcut 3D | Carved-looking shapes, textured matte surfaces, earthy colors | Legends, historical |
| Low Poly Storybook 3D | Faceted scenery, simplified figures, controlled color; subtle, not overly cartoony | Storybook |

**Architecture:** a new 3D world renderer, `renderWorld3d`, beside the flat one.
- `buildWorld3d(stage,…)` turns a validated stage into a Three.js scene: perspective camera, lights, ground, a 3D set, 3D props, and one **cut-out** per character.
- A cut-out is a textured plane. Its texture is the flat figure drawn by the existing 2D code in the **project's chosen character style** (`GeneratedPerson` for a saved design, `VariantPerson` or the style's person otherwise, in that style's pose for that frame), drawn on its own transparent canvas and uploaded as a texture. The plane stands upright, faces the camera (a billboard that turns only about the vertical axis), is anchored at the feet, scales with perspective, and casts a shadow on the ground using its own alpha.
- A **look** is a data record (light rig, material kind, outline, palette, shadow softness, surface treatment of the set, and an optional material treatment of the cut-out such as a tint or a rim light; it never chooses the figure style). Five looks are only data; Paper Model, Woodcut and Low Poly also need extra treatment (Tasks 11–12).
- The finished 3D frame is copied onto the same 2D canvas the flat renderer uses, so captions, comic marks, transitions, the preview player and the export path are shared.
- **Reference code:** the throwaway prototype behind your samples is saved at `docs/superpowers/samples/3d-look/` (`entry2.js` village, cart, lighting and outline; `entry4.js` the cut-out in the world). It is a visual reference, not production code (it has no validation, caching or determinism guarantees).

**Tech Stack:** `three@0.187.0` (already installed), TypeScript, `node --test`, a browser with WebGL for visual checks. No new dependency, no image generation, no paid or GPU-heavy generation.

**Spec:** `docs/superpowers/specs/2026-12-23-3d-stickman-design.md` (updated to v3 with this plan).

## Honest size

Much smaller than v2 (no rig, no second stage format, no second editor) but still new work: a 3D world engine, 3D sets and props, a camera, cut-out rendering, planning and editor changes. The biggest unknown is speed: every moving character needs a fresh texture every frame. Task 1 measures that first, before anything else is built on it.

## 2D and 3D kept apart

- **Creative Studio** (`app/client/creative.tsx`, the Concept card): two separate selectors replace the single "Artwork style" grid.
  - **Character artwork**: the six existing 2D stickman styles in their current order, unchanged. Default Bold Line Stickman. Meaning and storage unchanged (the style name).
  - **3D world**: **Off** (default) or one of the eight looks. The section is labelled **3D + 2D Character** in the picker and its one-line description says "3D world, flat stickman characters". Off draws exactly as today and hides depth and camera controls everywhere; switching the world back to Off keeps the character style.
  - Thumbnails show the **selected combination**: each world tile is a small preview of the current character style in that world (Task 7 renders them with the same renderer, one at a time and cached, so the page never opens eight WebGL views at once). Changing the character style refreshes them.
  - Both selectors fold open and closed on a phone; the one last changed stays open. An old project shows its existing style under Character artwork and 3D world Off.
- **Style data**: `app/shared/rendering-styles.ts` is **not changed** (the six 2D styles stay as they are, with no `dimension` field). The eight 3D looks are a separate list in `app/shared/stick3d/looks.mjs` with their own names and ids.
- **Code**: all 3D world code lives in new files under `app/shared/stick3d/` (`world.mjs`, `cutout.mjs`, `sets/`, `props.mjs`, `camera.mjs`, `looks.mjs`, `render.ts`, `cache.mjs`). The existing 2D files change only where the plan says (one dispatch, an optional-fields schema extension, the editor controls).
- **Thumbnails**: `public/rendering-styles/3d/`.
- **Tests**: the Task 0 baseline proves the six flat styles render as before; a separation test proves no 2D file imports from `stick3d/` except the dispatch.

## One stage for both dimensions

- A stage keeps every field it has today. 3D adds **optional** fields, ignored when the 3D world is Off:
  - actors: `depth` (a number, 0 = the street line, larger = farther from the camera; default derived by `layout3d`)
  - actions: `targetDepth` (walk toward or away from the camera; default: keep the depth)
  - props and objects: `depth`
  - stage level: `view3d` (`{angle, height, distance, fov}`, all optional, with the camera mode and shot size still choosing the framing)
- `layout3d(stage):Layout3d` is a pure, in-memory function that fills every default (actors spread over depth lanes by order, camera from the shot size, set from `environment`). Reading a shot never writes anything; the 3D style works on an untouched old project with no conversion step.
- A 3D hand edit (the user drags a character in depth) writes the optional fields into the same hand-edit row (`sequence_stick_stages`) as a 2D edit does today, under the same base-hash rule. A 2D style ignores those fields; switching 2D→3D→2D changes nothing in the stored stage except what the user edited.
- The planner's strict schema (`app/shared/stick/stage.mjs:16` marks every property required and `additionalProperties:false`) is extended with the new fields as **nullable**: a 2D plan sets them null, a 3D plan fills them. `validateStage` accepts the new fields, checks ranges, and ignores them for 2D drawing.

## Two settings, stored separately

- **Character style**: the stored value stays the existing 2D style **name** (for example "Bold Line Stickman"), where and how it is stored today.
- **3D world**: a new project setting `world3d`, stored beside the artwork style in the same project record (Task 7 finds the exact place), holding a look **name** (for example "Sculpted Line 3D") or absent/`null` for Off. Absent means Off, so every existing project is unchanged and needs no migration. The registry **id** (`sculpted-line-3d`) is for thumbnails and URLs only.
- `worldOf(name:string|null|undefined):Look|null` in `app/shared/stick3d/looks.mjs` is the only place that turns a world name into a renderer choice: absent or `null` = the 2D renderer exactly as today; a look name = the 3D renderer. It takes the **name carried by the shot**, not the project record: `drawSequence` receives a compiled shot whose `stick` data (`StickData` in `app/shared/stick/draw.ts:9`: `stage`, `designs`, `style`, `speech`, `previous`) has no project, so the world is resolved once at compile time (Task 7) and travels in the shot. The planner prompt and the Creative Studio call it with the project setting; `drawStage`, preview and native export call it with `stick.world3d`. An unknown world name is treated as Off and reported; an id is refused at the boundary with a clear error.
- The character style never depends on the world: the cut-out is drawn in the project's character style for every look. A look may only apply a material treatment to the cut-out (a tint, desaturation, darkening or rim light; Tasks 10–11).

## Global Constraints
- The six existing 2D styles never change, and neither do existing projects. The 3D world is never on by default.
- Drawing is a pure function of its inputs: no `Math.random`, no clock; frames render correctly out of order and identically in preview and export.
- AI output stays validated data, never code. Style selected by name.
- With the 3D world Off, all 3D fields are ignored; with a world on, none are required (defaults come from `layout3d`).
- No image generation, no picture uploads, no new dependency, no paid request, no silent provider switching.
- Never delete user files or database rows. No schema change to the database is planned; if one becomes necessary, back up first.
- Branch `feature/3d-stickman`, a commit per task, `npm run typecheck` after every task, no merge to `main` without approval, results in `PROGRESS.md`, every asynchronous action reports through the universal progress system.
- Phases, stopping for review after each: 0 = Task 0 (done), A = Task 1 (the speed gate), B = Tasks 2–3 (data and cut-outs), C = Tasks 4–6 (sets, camera, dispatch), D = Tasks 7–8 (planning, saving and the editor: Sculpted Line 3D live end to end), E = Task 9 (acceptance, the main stop), F = Tasks 10–11 (the other seven looks), G = Task 12.

## Review Focus
1. WebGL unavailable or context lost: a clear error, never a black or flat video.
2. Speed: one texture upload per moving character per frame; a crowd or five characters must not make the phone stutter. Textures are cached per figure and pose; geometry and materials are never rebuilt per frame.
3. A character with a saved design, an animal body type or a variant style: drawn from that design as a cut-out, never silently replaced.
4. A shot with no characters, a character with no design, a prop with no 3D version: still draws (a prop with no 3D model is drawn as a flat cut-out of its 2D picture, never skipped).
5. Edges of the cut-out: no halo or white fringe, no shimmer when the figure moves or scales, readable at the smallest size.
6. Export parity: the exported MP4 frame matches the preview frame for the same time within an encoding tolerance.
7. A project switched 2D → 3D → 2D: the 2D frames come back identical; saved stages are unchanged.
8. A character walking toward the camera: grows smoothly, never clips through the camera or the ground, feet stay on the ground.

---

### Task 0: Baselines before anything changes (done)

Committed as `8badc94`: `tests/stick-2d-baseline.test.mjs`, `tests/helpers/stick-frames.mjs`, 14 images in `tests/baselines/stick-2d/`. Every later task keeps it green.

### Task 1: Prove a 3D world with cut-out characters survives the real preview and export path (the gate)

**Files:** Create `app/shared/stick3d/render.ts`, `app/shared/stick3d/cutout.mjs`, `app/shared/stick3d/gate-scene.mjs`, `app/shared/stick3d/cache.mjs`, `tests/stick3d-gate.test.mjs`. Modify `app/shared/stick/draw.ts` (the temporary dispatch hook only).

**Interfaces:**
- Produces: `renderWorld3d(ctx,w,h,world:World3d):void` with `World3d={camera:{position,target,fov},light:{key,fill,rim},ground:{color},solids:Solid3d[],cutouts:Cutout3d[]}`; `Cutout3d={id,position:[x,y,z],height,flip:boolean,canvas:HTMLCanvasElement|OffscreenCanvas,key:string}` where `key` identifies the drawn pose so an unchanged pose reuses its texture; `Solid3d` is validated data (`box|sphere|cylinder|cone|tube` with position, rotation, scale, color, edge).
- `drawFigure(actorState,design,characterStyle,size):canvas`: draws one character alone on a transparent canvas by building the same nodes the 2D stage builder builds for that character (`buildStage` in `app/shared/stick/build.mjs:92`, the `figure=` choice among `GeneratedPerson`, `VariantPerson` and the style's person) and drawing them with `renderNodes`. If the 2D builder cannot isolate one figure without a larger refactor, **this is the first thing the gate reports**.
- **Temporary test adapter:** `drawStage` gets one hook: when the project's `world3d` is the reserved test value `__gate3d`, it calls `renderWorld3d` with the gate scene; deleted in Task 6.
- **Cache ownership** (`cache.mjs`): one module owns every geometry, material and texture cache, keyed by shape/look or by figure key; entries are created on first use, never per frame, evicted by a size cap, and released together by `releaseCaches()` when the renderer is disposed or the WebGL context is lost. On `webglcontextlost` drawing throws "WebGL was lost" (never a black frame); on restore a new renderer is created and caches rebuild lazily.

- [ ] **Step 1: Tests.** `a cut-out is drawn in the character style carried by the shot (the same gate shot with stick.style "Bold Line Stickman" and with "Hand-Drawn Stickman" gives different cut-out pixels and the same world pixels)`; `the gate scene (the sample village street, the cart, one cut-out character, a light and a camera) drawn through drawSequence is identical twice`; `a character nearer the camera is larger than the same one far away and its feet stay on the ground`; `a character's shadow falls on the ground and follows it`; `a moving pose changes the frame; an unchanged pose reuses its texture (upload count does not grow)`; `after a simulated context loss and restore the same frame is produced again`; `releaseCaches empties every cache`; `no white fringe: the cut-out edge pixels blend with the background, not with white`.
- [ ] **Step 2: Run, expect FAIL.** **Step 3: Implement** the toon material with a 3-step gradient, key light, ambient fill, back rim light, inverted-hull edge, soft ground shadow; texture upload with premultiplied alpha and mipmaps as needed to avoid fringing. **Step 4: Run, expect PASS.**
- [ ] **Step 5: Export through the real path.** Export the gate scene as a ten-second MP4 through the same HyperFrames path as `tests/stick-export.test.mjs`; compare several MP4 frames with the `drawSequence` frames at the same times, with a tolerance for encoding.
- [ ] **Step 6: Measure and record, in four cases:** one walking character; three characters talking; five characters; a crowd. Frame time (mean and 95th percentile) at a phone-sized canvas in a desktop browser; texture uploads per frame; `renderer.info.memory` sampled every 100 frames over a 60-second run, which must plateau. **These are desktop measurements and are reported as such.** The real phone check (preview playing the gate scene for one minute on your phone) is an explicit acceptance step in Task 9.
- [ ] **Step 7: Commit.**

Gate: stop and report if the 2D builder cannot draw one figure alone, if MP4 and preview differ beyond tolerance, if resource counts keep growing, if context-loss recovery fails, or if the five-character case is below about 30 frames per second at phone size on the desktop. The rest depends on this. If speed is the failure, the fallbacks to discuss with you are a lower texture size, redrawing a figure every second frame, or caching a walk cycle as a set of frames.

### Task 2: Optional 3D stage fields, validation and the default layout

**Files:** Modify `app/shared/stick/stage.mjs` (schema, validator, exported version constant unchanged), planner schema consumers as listed in Task 7. Create `app/shared/stick3d/layout.mjs`. Tests: `tests/stick3d-stage.test.mjs`.

**Interfaces:**
- Produces: the optional fields in "One stage for both dimensions"; `layout3d(stage,designs):Layout3d` (pure; every default filled; also returns `warnings:string[]`).
- `validateStage` refuses impossible values (NaN, out of range, an unknown actor, prop or set, a definite technical failure such as a path through the exact camera position or below the ground, a zero-length camera frame) and **warns** (the shot still draws; the warning is listed on the shot and again before export) for an offscreen speaker, overlapping actors, a character close to the camera, an actor above the ground without a jump, fly or sit action, an effect with no 3D version. Camera and actors are compared over time at the frame rate, so a camera that passes a character and is clear again is fine.

**Coverage table (every field a stage carries today).** `tests/stick3d-stage.test.mjs` reads the keys of today's `stageSchema` and fails if a key has no row.

| Today's field | With a 3D world on |
|---|---|
| `environment` | The matching 3D set (Task 4) |
| `place` (designed location) | Approximated as a simple backdrop from its shapes; warning "designed location simplified" |
| `actors`, `actions`, `focus`, `over` | Supported: the same poses and timing; `depth` and `targetDepth` add movement in depth |
| `props` (with `front`, `motion`, `holder`) | A 3D model when one exists, else a flat cut-out of the 2D picture; bob, sway, move, flicker, appear supported |
| `objects` and `riders` | A 3D model when one exists, else a flat cut-out; `drive`, `sail`, `path`, `fly` move along a path; riders drawn as cut-outs at their seat offsets |
| `camera`, `shot` | Supported (Task 5) |
| `time`, `life` | Light colour and ambient motion |
| `effect` | The effect names the 2D engine has, as particles and fog; an unknown name warns "effect X not drawn in 3D" |
| `transition`, `comic` | The 2D overlay after the 3D frame is copied, as today |
| `crowd` | Cut-outs from a few cached figures; count capped for phone speed with a warning when capped |

Any field or value the 3D engine cannot draw is never dropped silently.

- [ ] **Step 1: Tests.** `an old stage validates unchanged and draws identically with the world Off`; `the same stage with optional 3D fields draws identically with the world Off`; `layout3d of an old stage is the same every time and writes nothing`; `validation separates refusals from warnings` (the cases above); `camera and actor are compared over time`; `the planner schema accepts the nullable fields and a 2D plan leaves them null`; `every key of today's stageSchema has a coverage row`.
- [ ] **Step 2–5:** red, implement, green, commit.

### Task 3: Cut-out characters in the world

**Files:** Modify `app/shared/stick3d/cutout.mjs`, `app/shared/stick3d/world.mjs` (new). Test: `tests/stick3d-cutout.test.mjs`.

**Interfaces:** `cutoutsAt(layout,t,look,designs):Cutout3d[]` produces one cut-out per visible character with its position (x, depth), height from the design, `flip` from the flat facing, the drawn canvas from `drawFigure`, and `key`. Billboards turn only about the vertical axis toward the camera. A character walking in depth uses the walk pose; the figure's flat left/right facing is preserved. Look treatments (tint, darken, rim) are applied in the material, never by redrawing.

- [ ] **Step 1: Tests.** `a walking actor moves in depth with a walking pose and its feet follow the ground`; `facing left and right mirror the cut-out`; `a character with a saved design uses GeneratedPerson, an animal body type its own shape`; `two actors in depth overlap in the right order`; `the same inputs give the same cut-outs`; `a character is never taller than the set allows and never clips the camera`.
- [ ] **Step 2–5:** red, implement, green, commit.

### Task 4: 3D sets and props

**Files:** Create `app/shared/stick3d/sets/{village,room,forest,school,stage}.mjs`, `app/shared/stick3d/props.mjs`. Test: `tests/stick3d-sets.test.mjs`.

**Interfaces:** `setSolids(environment,time,look):Solid3d[]` and `propSolids(model,look):Solid3d[]`, built from validated data using the sample's building blocks (houses with roofs, windows and awnings, trees, bushes, lamp, fence, road, hills, clouds, the push cart). A prop or vehicle with no 3D model draws as a flat cut-out of its 2D picture and is named in a warning, never skipped. Village and room first (Sculpted Line 3D needs them); forest, school and stage follow in the same task.

- [ ] **Step 1: Tests.** `each set draws from three camera positions without errors`; `a prop with no 3D model appears as a flat cut-out at its position and is reported`; `a prop with a holder follows the holder's hand`; `time of day changes the light, not the layout`; `solid counts per set stay under the phone budget set in Task 1`.
- [ ] **Step 2–5:** red, implement, green, commit.

### Task 5: Camera, effects and transitions

**Files:** Create `app/shared/stick3d/camera.mjs`, `app/shared/stick3d/effects.mjs`. Test: `tests/stick3d-camera.test.mjs`.

**Interfaces:** `cameraAt(layout,t,aspect):Camera` maps the existing modes (`static`, `track`, `pan`, `zoom`) and shot sizes (`wide`, `medium`, `close`, `shoulder`) to a position, target and field of view that keeps the focus in frame. **The camera angle is limited** (a modest horizontal and vertical offset from straight-on) so cut-outs never turn into slivers; `view3d` can change it only inside that limit. The camera never ends inside a character, below the ground or behind a set wall. Weather, daylight and ambient motion become light and particle changes.

- [ ] **Step 1: Tests.** `track follows a walking actor without jitter`; `a shoulder shot frames the focus over the other actor's shoulder`; `the camera never ends inside a character, below the ground or outside the set`; `view3d beyond the angle limit is clamped and warned`; `portrait and landscape both frame the focus`.
- [ ] **Step 2–5:** red, implement, green, commit.

### Task 6: Choose the 3D path in `drawSequence`

**Files:** Modify `app/shared/stick/draw.ts` and, if needed, `app/shared/stick/build.mjs` (one dispatch). Test: `tests/stick3d-dispatch.test.mjs`.

**Interfaces:** `StickData` gets one optional field, `world3d?:string|null` (a look name; absent or `null` = Off), and its `previous` shot, used for transitions, carries its own. When `worldOf(stick.world3d)` is a look, `drawStage`/`picture` calls `buildWorld3d` + `renderWorld3d` (figures through `drawFigure` with `stick.style`, the character style); when it is `null` the 2D path runs exactly as today. Deletes Task 1's temporary `__gate3d` hook and moves the gate test onto the real dispatch.

- [ ] **Step 1: Tests.** `with the 3D world on, the 2D scene path is never taken`; `with the world Off every 2D style takes the old path` (and the Task 0 baselines stay green); `the same project drawn through planning, preview and export selects the 3D renderer for "Sculpted Line 3D" and the 2D renderer when the world is Off`; `any of the six character styles combined with any look draws its figures in that character style`; `a shot with no world3d, with world3d null and with an unknown name (reported) behaves as Off`; `an id passed as a world is refused`.
- [ ] **Step 2–5:** red, implement, green, commit.

### Task 7: Creative Studio sections, 3D planning, saving and playback

**Files:** Modify `app/client/creative.tsx` (the two selectors and the combination thumbnails), the project settings record and its save path (add `world3d`, absent = Off), `app/shared/stick3d/looks.mjs` (register `Sculpted Line 3D`; the other seven come in Tasks 10–11), planner prompts under `app/server/creative/` (a 3D variant asking for the optional depth and view fields), the three `validateStage` call sites (`app/server/creative/production.mjs:85`, `app/server/creative/staged.mjs:514`, `app/server/sequence/production.mjs:314`), the shot save and compile path, a thumbnail. Tests: `tests/rendering-style-baseline.test.mjs`, `tests/browser-rendering-style.mjs`, `tests/stick3d-pipeline.test.mjs`.

**Interfaces:** no new stage table and no new resolver; `world3d` is saved in the existing project settings mechanism, beside the artwork style. The stage keeps its shape, so every reader of `shot.stage` keeps working; stages may now carry the optional fields, kept through save, compile, preview and export. **The world is carried into each compiled shot:** where shots are compiled for preview and export (the shot assembly path under `app/server/sequence/`, which builds `shot.stick`), the saved `world3d` is resolved once and written into `stick.world3d` (and into `stick.previous.world3d`), with Off written as absent or `null`. Preview and the native HyperFrames export receive the same compiled value, so they cannot disagree.

- [ ] **Step 1: Tests.** The baseline test expects the six 2D styles unchanged and that every creative-plan request carries its guidance; the Creative Studio browser test checks the "Character artwork" selector (six styles, Bold Line default) and the "3D world" selector (Off default plus the registered looks, labelled "3D + 2D Character"), that changing one never changes the other (changing the character style changes the cut-out and leaves the selected world as it was; changing the world leaves the character style as it was), that world tiles preview the chosen character style, and that an old project shows its style with the world Off; a plan request with a world on asks for depth and view fields and one with the world Off does not; **a stage with depth returned by the planner is validated, saved, compiled into the shot, drawn in preview and exported**; **an impossible walk is refused naming the shot, through each of the three call sites**; **a compiled shot carries `stick.world3d` (and `previous.world3d`) from the saved setting, and the preview frame and the exported MP4 frame for the same shot both use it, with Off carried as absent or null**; **preview and export of an untouched old project in a 3D style leave the database unchanged**; **turning the world on and off again leaves every stored stage, hand edit and the character style unchanged, and the Off frames identical to before**; a hand edit made with the world Off is shown in the world at the same x and a default depth.
- [ ] **Step 2–5:** red, implement, green, commit. Bold Line Stickman stays the default.

### Task 8: Depth and camera controls in the shot editor

**Files:** Modify `app/client/scene-production/stick-stage-editor.tsx` (and `stick-production.tsx` only to pass the project's style). Tests: `tests/browser-stage3d-editor.mjs`.

**Interfaces:** when the project's 3D world is on, the same editor shows extra controls: per character and prop a **depth** slider and, per walking action, an end depth; for the camera, mode, shot size and, within the Task 5 limit, angle, height, distance and field of view. It shows the validator's refusals by name and the layout warnings. It saves through the same call and the same progress as today and writes only the optional fields. With the world Off the editor looks exactly as today.

- [ ] **Step 1: Tests (browser).** `moving a character in depth changes the preview frame`; `a walk whose end depth puts it through the camera is refused with the shot named`; `layout warnings are shown on the shot`; `with the world Off the editor is unchanged`; `a 2D edit and a depth edit on the same shot both survive turning the world on and off`; the controls fit a 390 px phone screen without sideways scrolling.
- [ ] **Step 2–5:** red, implement, green, commit.

### Task 9: Actual video acceptance for Sculpted Line 3D (the main stop)

**Files:** none new; record in `PROGRESS.md`.

- [ ] **Step 1:** Plan a walking, talking, toward-the-camera shot in the 3D village from "The Missing Remittance" through Wander (not by hand), render it in preview and as an MP4, at phone size, with narration and captions.
- [ ] **Step 2:** Check by eye and by numbers: figures and surroundings match your sample, characters walk toward and away from the camera with feet on the ground and soft shadows, faces and captions stay legible, no edge fringe or shimmer, no flicker, MP4 frames equal preview frames within tolerance. Run the Task 0 baseline test.
- [ ] **Step 2b (explicit phone acceptance):** with the running preview open on your phone, play the shot for one minute and report its measured frame rate and any stutter, from that device. If the phone is not available the item is reported as "phone not checked", never as verified from the desktop.
- [ ] **Step 3:** Include one correction made in the shot editor (move a character in depth, fix a walk), re-render, to prove a shot can be fixed inside Wander. Record in `PROGRESS.md`, including anything that looks wrong. **Stop. The other seven looks start only after you say Sculpted Line 3D is the right direction.**

### Task 10: Looks that are only data: Soft Studio 3D, Graphic Novel 3D, Minimal Monochrome 3D, Neon Silhouette 3D

**Files:** Modify `app/shared/stick3d/looks.mjs`, `app/shared/stick3d/sets/*`, `rendering-styles.ts`, thumbnails. Test: `tests/stick3d-looks.test.mjs`.

**Interfaces:** each look sets only fields of the look record (no figure style). Soft Studio: matte, warm key, wide soft shadow, no edge, detailed simple rooms. Graphic Novel: thick dark edge, hard two-band shading, strong key, angular props, cinematic teal and warm palette. Minimal Monochrome: charcoal grayscale, one selective key, sparse sets. Neon Silhouette: near-black figures (whatever the character style, the cut-out is darkened in its material), two colored rim lights, a dark atmospheric street set (a new set, `sets/street.mjs`), no fill.

- [ ] **Step 1: Tests.** `every look draws every set without errors`; `monochrome draws no color on figures or sets`; `neon figures are darker than their rim`; `the same inputs give the same frame` for each look.
- [ ] **Step 2–5:** red, implement, green, commit once per look.

### Task 11: Looks that need extra treatment: Paper Model 3D, Woodcut 3D, Low Poly Storybook 3D

**Files:** Modify `render.ts`, `cutout.mjs`, `props.mjs`, `sets/*`, `looks.mjs`, `rendering-styles.ts`, thumbnails. Tests in `tests/stick3d-looks.test.mjs`.

**Interfaces:** `look.geometry:{segments:number;flat:boolean}` (Low Poly: scenery with about 6 segments, flat shading, subtle faceting; the figures are the chosen character style, optionally with a posterize pass in the material); `look.surface:{grain:'none'|'wood';strength:number}` (Woodcut: a deterministic generated grain tile from a seeded generator, never random or fetched, applied to set solids and the cut-out material); `look.layers:{gap:number}` (Paper Model: scenery as folded planes with visible depth and drop shadows between layers; the figure cut-out gets a thin paper edge and a slight gap shadow). **Known limit:** the cut-out figures are flat drawings in every look; "faceted figures" for Low Poly and "layered figures" for Paper Model are approximated by the material treatments above. If that does not satisfy the description, Task 12 says so and we decide, rather than building 3D figures.

- [ ] **Step 1: Tests.** `low poly scenery has visible facets and a triangle budget`; `woodcut grain is identical for the same frame and does not shimmer between neighbouring frames`; `paper layers keep their order when the camera moves`.
- [ ] **Step 2–5:** red, implement, green, commit once per look.

### Task 12: Actual video acceptance for all eight looks

- [ ] **Step 1:** Render the same shot in each look, preview and MP4, at phone size.
- [ ] **Step 2:** Check each against its description (for example Low Poly is subtle, not cartoony), legibility of faces and captions, no flicker, phone speed, MP4 equals preview. Run the Task 0 baseline test.
- [ ] **Step 3:** Record in `PROGRESS.md`, including any look that misses its description. Stop for review.

## Not in scope
- 3D characters, a 3D rig, or turning a character in depth (dropped in v3 at your request).
- Importing 3D models or textures from outside, and any model or texture download (the Woodcut grain is generated).
- Per-style voices, captions or audio: unchanged.
- Physics, cloth or hair simulation; realistic rendering.
- Changing the six 2D styles in any way.
- Reuse Wander's existing native HyperFrames MP4 export; add no separate export engine and no server-side MP4 renderer.

## Decisions I made (change any)
- Sculpted Line 3D first, then stop (Task 9) before the other seven.
- One stage with optional depth and view fields serves both dimensions; no second stage format.
- The character style and the 3D world are separate settings; any of the six character styles works with any world, so a saved character design works in 3D with no extra work. The world defaults to Off.
- Camera angle is limited so cut-outs never look like slivers.
- New projects keep Bold Line Stickman as the default.
- The edge line is on for Sculpted Line 3D (thin).

## Risks to know
- **Speed is the main unknown.** Every moving character needs a new texture per frame; Task 1 measures it before anything else is built, and has fallbacks ready (smaller textures, every second frame, cached walk cycles).
- Whether the 2D builder can draw one figure alone: expected yes (the person components are separate), but unproven until Task 1.
- Flat figures in a 3D world can look pasted on if the shadows, scale or feet-on-ground are slightly off; the Task 1 tests target exactly that, and your sample is the visual bar.
- Paper Model and Low Poly "figures" are approximations (see Task 11).
- The AI planner must learn to place characters in depth; until Task 7 a 3D world uses the automatic layout, which is an approximation and says so.

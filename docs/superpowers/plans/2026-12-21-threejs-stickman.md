# Three.js Stickman Production Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Every shot is planned by AI and drawn by Three.js in one of six stickman styles, with no keyframes or uploaded pictures.

**Architecture:** Each production shot carries a `stage` record (cast, actions, location, camera, effect). Pure functions turn `(stage, designs, style, time)` into a list of flat shapes; a small Three.js renderer draws that list and copies it onto the 2D canvas that preview and export already share (`drawSequence` in `app/shared/sequence-frame.ts`). Timing, captions, audio, approvals and export stay as they are.

**Tech Stack:** Node 24+, TypeScript, React, plain `three@0.187.0` (no React Three Fiber, no Remotion), HyperFrames 0.10.4, `node --test`.

**Spec:** `docs/superpowers/specs/2026-12-21-threejs-stickman-design.md`

**Source to port:** `../wanderer` (read only, never modify): `engine/*`, `app/shared/{movements,models,art-styles}.mjs`, `remotion/film.jsx`.

## Global Constraints
- Styles, exactly: Bold Line Stickman (default), Soft Illustrated Stickman, Minimal Line Stickman, Hand-Drawn Stickman, Graphic Novel Stickman, Monochrome Stickman. Use the descriptions in the spec.
- AI output is validated data, never code.
- Drawing is a pure function of its inputs: no `Math.random`, no clock. Frames render correctly out of order.
- Never delete user files or database rows. Back up the database before any migration.
- Branch `feature/threejs-stickman`. Commit per task. No merge to `main` without approval.
- After every task: `npm run typecheck` passes.
- From `AGENTS.md`: every new asynchronous action reports through the universal progress system; no paid requests or silent provider switching; record results in `PROGRESS.md`.
- Phases, stopping for review after each: A = Task 1, B = Tasks 2–4 (with 3B to 3L), C = Tasks 5–6C, D = Tasks 7–8B, E = Task 9.

## Review Focus
1. A shot with no characters (establishing shot): draws the location, camera does not break (Task 3).
2. A character the AI gave no design: built-in stickman appears, never an empty spot (Task 3).
3. An impossible action from the AI (walk too short, unknown actor): rejected with the shot named (Task 5).
4. An old project with picture-based shots: opens, says to regenerate the scene, keeps all files (Task 9).
5. WebGL unavailable or context lost: a clear error, never a black video (Task 4).

---

### Task 1: Prove Three.js survives preview and export (gate)

**Files:** Create `app/shared/stick/render.ts`, `tests/stick-export.test.mjs`. Modify `app/shared/sequence-frame.ts` (`drawSequence`), `package.json`.

**Interfaces:**
- Produces: `type Node = {kind:'oval',x:number,y:number,rx:number,ry:number,color:string,z:number,rot?:number,opacity?:number} | {kind:'poly',points:[number,number][],color:string,z:number,opacity?:number} | {kind:'capsule',a:[number,number],b:[number,number],width:number,color:string,z:number} | {kind:'group',x:number,y:number,rot:number,scale:number,z:number,children:Node[]}`
- Produces: `renderNodes(ctx:CanvasRenderingContext2D,w:number,h:number,view:{x:number;y:number;zoom:number;background:string},nodes:Node[]):void`

- [ ] **Step 1:** `npm install --save-exact three@0.187.0` and `npm install --save-exact -D @types/three`.
- [ ] **Step 2:** Write `renderNodes`: one cached offscreen `WebGLRenderer` (`preserveDrawingBuffer:true`, orthographic), meshes rebuilt and disposed each call, then `ctx.drawImage`. Temporarily have `drawSequence` draw a circle that moves with `time` when `(shot as any).stage` is set.
- [ ] **Step 3:** Write `tests/stick-export.test.mjs`: export a 1s, 30fps shot with `stage:{}` through `renderNative`, using the setup in `tests/smoke-render.test.mjs`. Assert 30 frames, and that frames 0 and 29, extracted with ffmpeg, are not one colour and differ from each other.
- [ ] **Step 4:** Run `node --test tests/stick-export.test.mjs`. Expected: PASS. Export runs with `--no-browser-gpu`, so this proves software WebGL.
- [ ] **Step 5:** Open the same shot in the app preview and confirm the circle moves.
- [ ] **Step 6:** Commit. **If export cannot draw WebGL, stop and report; do not continue.**

### Task 2: Port the movement engine

**Files:** Create `app/shared/stick/{motion,rig,camera,movements,treatment,models}.mjs`, `tests/stick-engine.test.mjs`.

**Interfaces:**
- Produces, unchanged from wanderer: `actorPose(actor,scene,t,movements)`, `rigPose(pose)`, `cameraPose(scene,t,width,height)`, `cleanCharacters`, `cleanModels`, `cleanProps`, `cleanMovements`, `charactersSchema`, `modelsSchema`, `characterRules`, `shapeRules`, `artTreatment(style,region)`, `greyTreatment`, `silhouetteTreatment`, `sketchRadius`.

- [ ] **Step 1:** Write tests:

```js
test('a walk ends on target with planted feet',()=>{
  const actor={id:'a',x:-2,scale:1,seed:1},scene={duration:4,actors:[actor],cues:[],actions:[{subject:'a',kind:'walk',start:0,duration:3,targetX:2}]};
  const end=actorPose(actor,scene,3.5);
  assert.equal(end.x,2); assert.ok(end.feet.every(f=>f.y===.17));
});
test('same time gives the same pose',()=>assert.deepEqual(actorPose(actor,scene,1.2),actorPose(actor,scene,1.2)));
```
- [ ] **Step 2:** `node --test tests/stick-engine.test.mjs`. Expected: FAIL, module not found.
- [ ] **Step 3:** Copy the files, changing only import paths. `art-styles` ids become the six style names above.
- [ ] **Step 4:** Run again. Expected: PASS. Commit.

### Task 3: Art and the six styles as shape lists

**Files:** Create `app/shared/stick/{figures,scenery,build}.ts`, `tests/stick-build.test.mjs`.

**Interfaces:**
- Consumes: `Node` (Task 1), engine functions (Task 2).
- Produces: `type Stage={environment:'village'|'room'|'forest'|'school'|'stage';effect:string /* 'none', a built-in effect kind, or an effect design id */;camera:'static'|'track'|'pan'|'zoom';actors:{id:string;x:number;face:1|-1;scale:number;color:string}[];actions:{subject:string;kind:string;start:number;duration:number;targetX?:number;direction?:'left'|'right';movement?:string}[];props:object[]}`
- Produces: `type Designs={characters:object[];models:object[];movements:object[];effects:object[]}`
- Produces: `buildStage(stage:Stage,designs:Designs,style:string,t:number,seconds:number,cues:{speaker:string;start:number;duration:number}[],w:number,h:number):{view:{x:number;y:number;zoom:number;background:string};nodes:Node[]}`

- [ ] **Step 1:** Write tests: for each of the six styles `nodes.length>0` and the six JSON outputs all differ; `actors:[]` returns a finite `view` and scenery nodes; an actor with no design produces more nodes than no actor; 12 actors all have `x` inside the visible width; two calls with equal inputs are `deepEqual`.
- [ ] **Step 2:** Run, expect FAIL.
- [ ] **Step 3:** Rewrite wanderer's `art.jsx`, `bold-art.jsx`, `person.jsx`, `animal.jsx`, `models.jsx` and `art-variant.jsx` as functions returning `Node[]`. Numbers and colours stay identical; React context becomes a `treatment` argument. `Stage` in `film.jsx` is the model for `buildStage`. Add `Node` kinds `rect` and `path` if the art needs them, and support them in `renderNodes`.
- [ ] **Step 4:** Run, expect PASS. Commit.

### Task 3B: Bird flight and animal movements

**Files:** Modify `app/shared/stick/{motion.mjs,camera.mjs,figures.ts,build.ts}`. Test `tests/stick-animals.test.mjs`.

**Interfaces:**
- Produces: action kinds `fly` (`targetX`, `height` 0.5–4, `land?:boolean`), `jump` (`height` 0.2–2, `targetX?`), `lie`; `sit` and `stand` work for animals. `actorPose` returns `altitude:number`, `flap:number`, `lying:number` (0–1).
- Allowed by type: `fly` bird only; `jump`, `sit`, `stand`, `lie` quadruped and bird; fish and legless none of these.

- [ ] **Step 1:** Tests: a flying bird has `altitude>0` mid-action with wing rotation that changes with `t` and legs tucked; after `land:true` it is at `altitude` 0 with feet down, without `land` it stays airborne and keeps flapping; a jumping dog leaves the ground and returns to it; sitting and lying lower the body and `stand` restores it; the camera keeps a bird at `height` 4 in frame; equal `t` gives equal nodes.
- [ ] **Step 2:** Run, expect FAIL.
- [ ] **Step 3:** Pose the existing animal parts: wings are the bird's `hairFront` rotating about the body centre, altitude offsets the whole figure (the ground shadow stays and shrinks), and `sceneBounds` includes `height` in `top`.
- [ ] **Step 4:** Run, expect PASS. Commit.

### Task 3C: Vehicles and moving objects

**Files:** Create `app/shared/stick/objects.ts`, `tests/stick-objects.test.mjs`. Modify `app/shared/stick/{models.mjs,camera.mjs,build.ts}`.

**Interfaces:**
- Produces: object model design gains `category:'object'|'land'|'water'|'air'`, `parts?:{shapes:object[];pivot:[number,number];spin:'wheel'|'propeller'}[]`, `seats?:[number,number][]`.
- Produces: `Stage.objects:{id:string;model:string;x:number;y:number;scale:number;face:1|-1;riders?:{actor:string;seat:number}[]}[]`; actions with `subject` = object id: `drive` (`targetX`), `sail` (`targetX`), `fly` (`targetX`, `height` 0–6, `land?`), `path` (`points:[number,number][]`, 2–8, `spin?`); `objectPose(object,model,actions,t):{x:number;y:number;rot:number;partAngles:number[]}`.
- Allowed by category: `drive` land, `sail` water, `fly` air, `path` any.

- [ ] **Step 1:** Tests: wheel angle grows with distance driven and is still when parked; a boat bobs and rolls while idle and travels on `sail`; a plane climbs, cruises and with `land:true` returns to its start height; a propeller turns while airborne; `path` passes through each point; a rider stays on its seat at every `t`; `drive` on a boat is rejected; the camera keeps a flying plane in frame; equal `t` gives equal nodes.
- [ ] **Step 2:** Run, expect FAIL.
- [ ] **Step 3:** Poses come from `t` only. Wheel angle = distance / wheel radius. `sceneBounds` includes object routes and heights. Water vehicles draw in front of a water band. Existing `props` stay for still and held items. Designs go through `cleanModels` (extended) and Task 6 approval.
- [ ] **Step 4:** Run, expect PASS. Commit.

### Task 3D: Living environments

**Files:** Create `app/shared/stick/ambient.ts`, `tests/stick-ambient.test.mjs`. Modify `app/shared/stick/{scenery.ts,build.ts,models.mjs}`.

**Interfaces:**
- Produces: shape gains `ambient?:'sway'|'ripple'|'drift'|'flicker'|'smoke'|'spin'|'bob'` and `depth?:number` (0 near – 1 far); `Stage.life:'still'|'gentle'|'lively'` (default `gentle`); `ambientNodes(nodes,t,{life,wind,seed},view):Node[]`.

- [ ] **Step 1:** Tests: in each of the five built-in settings, `gentle` nodes differ between `t=0` and `t=1.3` and `still` nodes do not; `lively` moves more than `gentle`; a `depth` 1 shape shifts less than a `depth` 0 shape when the camera pans; characters' feet and ground shapes never move; background life stays behind characters; equal `t` and seed give equal nodes.
- [ ] **Step 2:** Run, expect FAIL.
- [ ] **Step 3:** Tag the built-in scenery (trees sway, clouds drift, water ripples, lamps flicker) and let `shapeRules` tell the AI to tag its own locations. Motion comes from `t` and the shape's index. `rain` and `wind` effects raise sway strength.
- [ ] **Step 4:** Run, expect PASS. Commit.

### Task 3E: Shot sizes

**Files:** Modify `app/shared/stick/{camera.mjs,build.ts}`. Test `tests/stick-framing.test.mjs`.

**Interfaces:** `Stage.shot:'wide'|'medium'|'close'|'shoulder'` (default `wide`), `Stage.focus?:string` (actor or object id), `Stage.over?:string` (the foreground actor for `shoulder`).

- [ ] **Step 1:** Tests: `wide` keeps every actor in frame; `medium` frames the focus from the hips up; `close` fills most of the height with the focus's head, including animals; `shoulder` draws `over` from behind in the near foreground facing `focus`; a walking focus stays framed; missing `focus` falls back to the first actor, and no actors to `wide`.
- [ ] **Step 2:** Run, expect FAIL.
- [ ] **Step 3:** `cameraPose` picks its target box from the shot size; `static|track|pan|zoom` then apply within it.
- [ ] **Step 4:** Run, expect PASS. Commit.

### Task 3F: More expressions

**Files:** Modify `app/shared/stick/{motion.mjs,figures.ts}`. Test `tests/stick-expressions.test.mjs`.

**Interfaces:** new action kinds `angry surprised cry laugh think confused` beside `smile sad fear`, each with `intensity` 0–1.

- [ ] **Step 1:** Tests: in all six styles each expression draws a face different from neutral and from the others; `cry` tears and `laugh` shoulders change with `t`; intensity 0 equals neutral; animals show them too.
- [ ] **Step 2:** Run, expect FAIL.
- [ ] **Step 3:** Brow, eye and mouth shapes in the shared face drawing, plus small arm poses for `think` and `confused`.
- [ ] **Step 4:** Run, expect PASS. Commit.

### Task 3G: Lip movement from audio

**Files:** Create `app/server/audio/envelope.mjs`, `tests/stick-lipsync.test.mjs`. Modify `app/server/sequence/production.mjs` (the cue mapping), `app/shared/stick/motion.mjs`.

**Interfaces:** `loudness(path,{trimStart,duration}):Promise<number[]>` (0–1, 20 per second, via FFmpeg, cached by asset); compiled cues gain `speakerId` and `envelope`.

- [ ] **Step 1:** Tests: audio that is silent, then a tone, then silent gives a closed, open, closed mouth at those times; only the speaker's mouth moves; trim and offset are respected; no recording falls back to the line's window; an unreadable file is a named error.
- [ ] **Step 2:** Run, expect FAIL.
- [ ] **Step 3:** Reuse `actorPose`'s existing `cue.envelope` input.
- [ ] **Step 4:** Run, expect PASS. Commit.

### Task 3H: Character interactions

**Files:** Modify `app/shared/stick/{motion.mjs,rig.mjs,build.ts}`. Test `tests/stick-interactions.test.mjs`.

**Interfaces:** action kinds `give` (`with`, `object`), `hug` (`with`), `holdhands` (`with`), `push` (`with`, `distance`), `look` (`at`).

- [ ] **Step 1:** Tests: `give` moves the object from one hand to the other and it stays with the receiver; hands meet for `holdhands`; `hug` closes the gap and overlaps arms; `push` moves the target only after contact; `look` turns head and eyes toward the target, including a moving one; partners too far apart or unknown are rejected.
- [ ] **Step 2:** Run, expect FAIL.
- [ ] **Step 3:** Aim hands with two-bone reach (as `kneeFor` does for legs). `give`, `hug`, `holdhands` and `push` are for people; `look` works for all.
- [ ] **Step 4:** Run, expect PASS. Commit.

### Task 3I: Time of day

**Files:** Modify `app/shared/stick/{treatment.mjs,scenery.ts,build.ts}`. Test `tests/stick-daylight.test.mjs`.

**Interfaces:** `Stage.time:'morning'|'day'|'sunset'|'night'` (default `day`).

- [ ] **Step 1:** Tests: the four times differ in all six styles; `night` darkens scenery, adds moon and stars outdoors and lights lamps and windows; characters stay readable (face-to-background contrast above a fixed minimum) at night; `day` matches the output before this task.
- [ ] **Step 2:** Run, expect FAIL.
- [ ] **Step 3:** A colour treatment applied after the style treatment.
- [ ] **Step 4:** Run, expect PASS. Commit.

### Task 3J: Scene transitions

**Files:** Create `app/shared/stick/transitions.ts`, `tests/stick-transitions.test.mjs`. Modify `app/shared/sequence-frame.ts`.

**Interfaces:** shot transition `'Cut'|'Fade'|'Dip to black'|'Wipe left'|'Wipe right'`, applied at the start of the shot within its own duration; `drawTransition(ctx,w,h,kind,progress,previousFrame):void`.

- [ ] **Step 1:** Tests: each kind gives the expected pixels at progress 0, .5 and 1; total video length and speech timing are unchanged; the first shot has no previous frame and fades from black; scrubbing straight into a transition matches playing into it.
- [ ] **Step 2:** Run, expect FAIL.
- [ ] **Step 3:** Render the previous shot's last frame on demand. Keep the existing `Dip to black` behaviour.
- [ ] **Step 4:** Run, expect PASS. Commit.

### Task 3K: Comic effects

**Files:** Create `app/shared/stick/comic.ts`, `tests/stick-comic.test.mjs`.

**Interfaces:** `Stage.comic:{kind:'speedlines'|'impact'|'sweat'|'exclaim'|'question';subject?:string;start:number;duration:number}[]`; `comicNodes(items,poses,t,style):Node[]`.

- [ ] **Step 1:** Tests: marks follow their subject's head; nothing shows outside `start`..`start+duration`; marks stay inside the frame in a close-up; `monochrome` output has no colour outside amber; unknown subject is rejected.
- [ ] **Step 2:** Run, expect FAIL.
- [ ] **Step 3:** Flat shapes in the style's line weight.
- [ ] **Step 4:** Run, expect PASS. Commit.

### Task 3L: Crowds

**Files:** Create `app/shared/stick/crowd.ts`, `tests/stick-crowd.test.mjs`.

**Interfaces:** `Stage.crowd?:{count:number;activity:'stand'|'walk'|'cheer'}` (`count` 1–30); `crowdNodes(crowd,t,seed,style):Node[]`.

- [ ] **Step 1:** Tests: figures stay behind the cast and smaller; they differ from each other and move out of step; equal seed and `t` give equal nodes; `count` above 30 is clamped; a 30-person 10s export finishes within twice the time of the same shot with no crowd.
- [ ] **Step 2:** Run, expect FAIL.
- [ ] **Step 3:** Reuse the built-in figure with varied colours and timing offsets.
- [ ] **Step 4:** Run, expect PASS. Commit.

### Task 4: Draw real shots in preview and export

**Files:** Modify `app/shared/stick/render.ts`, `app/shared/sequence-frame.ts`, `app/server/sequence/assemble.mjs`, `app/shared/sequence-readiness.ts`, `app/server/sequence/production.mjs` (cue mapping near line 2079). Test `tests/stick-compile.test.mjs`, extend `tests/stick-export.test.mjs`.

**Interfaces:**
- Produces on compiled shots: `stick:{stage:Stage;designs:Designs;style:string}`; each caption cue gains `speakerId` (from `a.subjectId`).
- Produces: `drawStage(ctx,w,h,shot,time):void` = `buildStage` + `renderNodes` + weather, paper grain (Hand-Drawn, seeded as in `PaperGrain`) and vignette from `film.jsx`.

- [ ] **Step 1:** Tests: `compileShots` on a draft whose shot has `stage` and `sequences:[]` succeeds and returns `stick`; `sequenceReadiness` returns `[]` for it; a `drawStage` with a context factory returning null throws `/WebGL/`; export test now uses a two-actor walking shot and asserts frames differ.
- [ ] **Step 2:** Run, expect FAIL.
- [ ] **Step 3:** In `drawSequence`, replace the Task 1 circle with `if(shot.stick)` → `drawStage`, keeping visual effects and the dip-to-black that follow. A saved camera adjustment (`cameraPresets`: pan, tilt, zoom, shake) and the camera easing apply on top of `stage.camera`. In `compileShots`, skip the `hasBackgroundCoverage` check for shots with `stage` and attach `stick` from `shot.stage`, `draft.stickDesigns` (only ids in the shot) and the project's rendering style.
- [ ] **Step 4:** Tests pass, then compare one preview frame and the same export frame by eye for all six styles. Commit.

### Task 5: AI plans shots as stages

**Files:** Create `app/shared/stick/stage.mjs`, `tests/stick-planning.test.mjs`. Modify `app/server/creative/staged.mjs` (`scenePlanningSchema`, `scenePlanningPrompt`, `compileScene`, `plannedShotRefinement`), `production.mjs` (`validateShot` must keep `stage`; no sequence requirement for stage shots), `schema.mjs`.

**Interfaces:**
- Produces: `stageSchema` (strict JSON schema of `Stage`), `validateStage(raw,{characterIds,characterTypes,seconds,modelIds,title}):Stage`.
- Action kinds: `idle walk run turn wave point nod shrug talk blink smile sad fear sit stand fly jump lie custom`. A `custom` action names a movement; the same planning answer returns new `movements` (`cleanMovements`), saved to `draft.stickDesigns.movements`. A test covers a custom movement changing the figure's pose.
- Rules: actor ids must be in `characterIds`; `x` in −5..5; `start>=0`, `start+duration<=seconds`; minimum durations `walk .45, run .35, turn .30, sit .4, stand .4, wave .25, point .2, shrug .2, nod .2`; `walk`/`run` need `targetX` and must not overlap each other or a sit for one actor. `fly`, `jump` and `lie` follow the body-type rules from Task 3B, `drive`, `sail` and `path` the category rules from Task 3C (`Stage.objects` is part of the schema). The schema, prompt and shot panel (Task 8) also carry `shot`, `focus`, `over`, `time`, `life`, the expressions from Task 3F, the interactions from Task 3H, `comic`, `crowd` and the scene transition, and `Stage` actions carry `height?` and `land?`. Errors read `Shot <title>: <reason>`.

- [ ] **Step 1:** Tests: a valid stage round-trips; 0.1s walk, unknown actor, and action past the shot end each throw with the shot title; a `compileScene` answer with `stage` per shot yields shots with `stage` and `sequences:[]` while narration and dialogue are still preserved verbatim.
- [ ] **Step 2:** Run, expect FAIL.
- [ ] **Step 3:** In the shot schema replace `states` and `movements` with `stage`. In the prompt replace picture-state instructions with the stage vocabulary and rules above. Keep speech assignment and timing code unchanged.
- [ ] **Step 4:** Run these and `node --test tests/staged-creative.test.mjs`; update expectations that asserted visual states. Commit.

### Task 6: Three.js references: characters, objects and locations

**Files:** Modify `app/server/creative/{staged,engine,production}.mjs`, the design step UI in `app/client/creative-identity-v2.tsx`. Test `tests/stick-design.test.mjs`.

**Interfaces:**
- Produces: staged request `'stick-design'`; `draft.stickDesigns:Designs`. Character design `id` = character identity id; object model id = prop id; location model id = `place-<environment identity id>`, drawn as a backdrop over the `stage` environment.

- [ ] **Step 1:** Tests: `compileStickDesigns` drops invalid shapes (`cleanCharacters`/`cleanModels`) and keeps valid ones; `stickDesigns` survives `validatePlan` and a save/reload; regenerating one design leaves the others unchanged.
- [ ] **Step 2:** Run, expect FAIL.
- [ ] **Step 3:** Add the stage next to `script-missing` everywhere engine.mjs branches on stage names (request, fingerprint, recovery, compile). Prompt with `characterRules` and `shapeRules`. Show each design as a reference rendered by `drawStage` in the project style, with Regenerate, Refine and Approve. These replace picture references: nothing is uploaded or generated as an image. Editing a design clears its approval; a shot using an unapproved one cannot be approved (tested).
- [ ] **Step 4:** Run, expect PASS. Commit.

### Task 6B: Atmosphere effect references and the asset library

**Files:** Create `app/shared/stick/effects.ts`, `app/server/stick/library.mjs`, `app/client/stick-library.tsx`, `tests/stick-effects.test.mjs`, `tests/stick-library.test.mjs`. Modify `app/shared/stick/{build,models.mjs}`, `app/server/index.mjs`, the design step from Task 6.

**Interfaces:**
- Produces: `type EffectDesign={id:string;name:string;kind:'rain'|'snow'|'fog'|'smoke'|'wind'|'water'|'fire'|'embers'|'clouds';color:string;density:number;size:number;speed:number;angle:number;opacity:number}` (`density`, `opacity` 0–1; `speed` .25–2; `angle` 0–359); `cleanEffects(input):EffectDesign[]`; `effectNodes(design,t,view):Node[]`.
- Produces: additive table `stick_library(id,kind,name,data,created)`, `kind` = `character|object|location|effect`; routes `GET /api/stick-library`, `POST /api/stick-library` (save from a project), `POST /api/stick-library/:id/use` (copy into a project), `DELETE /api/stick-library/:id`.

- [ ] **Step 1:** Tests: every kind, including snow, returns nodes that move with `t` and repeat identically for the same `t`; `cleanEffects` clamps the ranges above and drops unknown kinds; a saved character or effect can be used in a second project; editing that copy leaves the library item unchanged; deleting a library item leaves projects intact; invalid `data` is rejected on save.
- [ ] **Step 2:** Run, expect FAIL.
- [ ] **Step 3:** Particle positions come from the index and `t` only. `effectNodes` replaces the weather overlay in `drawStage`; the shot planner's prompt lists every kind, snow included. Each reference gets "Save to library"; the library screen offers "Add to project". The added copy needs approval in that project. This library is separate from the picture library in `app/server/artwork/`, which Task 9 removes.
- [ ] **Step 4:** Run, expect PASS. Commit.

### Task 6C: Automatic sound effects

**Files:** Create `app/shared/stick/sound-events.ts`, `tests/stick-sound.test.mjs`. Modify `app/server/sequence/production.mjs`, `app/client/scene-production/audio-effects-panel.tsx`.

**Interfaces:** `soundEvents(stage,designs,seconds):{id:string;kind:'footstep'|'engine'|'rain';start:number;duration:number;subject?:string}[]`; a per-project choice of one audio library asset per kind; the events become ordinary `sound` tracks on the compiled shot.

- [ ] **Step 1:** Tests: footsteps fall on the frames where a foot lands; engine sound lasts exactly while a powered vehicle moves; rain lasts while the rain effect shows; a kind with no chosen sound adds no track and does not block approval; mute and volume survive reload; preview and export carry the same tracks.
- [ ] **Step 2:** Run, expect FAIL.
- [ ] **Step 3:** Derive events from the same pose functions that draw them. Choose sounds from the existing audio library with its licence record; ship and download none.
- [ ] **Step 4:** Run, expect PASS. Commit.

### Task 7: Creative Studio: no Genre or Visual theme, six styles

**Files:** Modify `app/client/creative.tsx` (~lines 940–975), `app/client/concept-samples.tsx`, `app/shared/rendering-styles.ts`, `app/shared/creative.ts`, `app/server/creative/{schema,staged,style-directive}.mjs`. Thumbnails: copy `../wanderer/public/stick/art-*.jpg` to `public/rendering-styles/`. Tests `tests/stick-settings.test.mjs`.

- [ ] **Step 1:** Tests: `renderingStyles` equals the six names in order; any old stored style resolves to `Bold Line Stickman`; `buildPrompt`/`narrativePrompt` contain neither a stored `genre` nor `visualTheme` value, and contain `Take genre and mood from the idea notes; if the notes do not say, choose them.`
- [ ] **Step 2:** Run, expect FAIL.
- [ ] **Step 3:** Delete `MotionPlanningSettings` and its picture budget from Creative Studio (stored `motionPlanning` is accepted, unused). Delete the Genre grid, Visual theme grid and Visual atmosphere input. "Rendering Style" becomes "Artwork style" showing all six (no suggested/View all toggle). Stored `genre`/`visualTheme` are still accepted but unused. Story Discovery is untouched.
- [ ] **Step 4:** Run tests and `tests/browser-rendering-style.mjs` (rewrite it for six cards). Commit.

### Task 8: Scene Production without keyframes

**Files:** Modify `app/client/sequence-production.tsx`, `app/client/scene-production/{scene-editor,use-production,playback-workspace}.tsx|ts`; create `app/client/scene-production/shot-stage-panel.tsx`. Test `tests/browser-stick-scene.mjs`.

**Interfaces:** Consumes the scene planning and refinement requests (Task 5) and design previews (Task 6).

- [ ] **Step 1:** Browser test: tabs are Plan, References, Motion & Animation, Audio & Effects, Approval; a camera preset and a rain effect change the canvas; approval requires confirming the motion review; no "keyframe" or "upload" text; Generate shots yields a playing canvas; changing a shot's location or camera changes the canvas and persists after reload.
- [ ] **Step 2:** Run, expect FAIL.
- [ ] **Step 3:** Replace the artwork and keyframe tabs. In `motion-animation-panel.tsx` keep the camera presets, `motion-effects-panel.tsx` (drop `subject.*` presets) and `motion-review.tsx` (confirm only, no coverage counts); remove `subject-motion-controls.tsx` and Advanced motion settings. The shot panel edits location, camera, effect, cast position and actions, saves through `validateStage`, and offers "Refine with instruction".
- [ ] **Step 4:** Run, expect PASS. Commit.

### Task 8B: Thumbnail maker

**Files:** Create `app/client/thumbnail-maker.tsx`, `tests/browser-stick-thumbnail.mjs`. Modify `app/client/publish.tsx`.

**Interfaces:** Consumes `drawStage` (Task 4) and `drawTitleCard` text styling; output is a PNG at the project's export size.

- [ ] **Step 1:** Browser test: pick a shot and a moment, type a title, choose top, middle or bottom, download a PNG of the right dimensions; a long title wraps inside the frame; without a title the picture is clean.
- [ ] **Step 2:** Run, expect FAIL.
- [ ] **Step 3:** Draw on a canvas in the browser; `toBlob` for the download. No server route.
- [ ] **Step 4:** Run, expect PASS. Commit.

### Task 9: Remove the picture pipeline

**Files:** Delete `app/server/{references,images,artwork}/`, `app/client/motion-planning-{settings,readout}.tsx`, the `motion-{coverage,planning,planning-policy,scene-planning,visibility}.ts` and `subject-*.ts` modules in `app/shared/`, SAM2 and landmark files in `app/server/sequence/`, `app/client/{artwork*,batch-image-upload,external-*,reference-*,shot-prompt-dialog}.tsx`, the keyframe, artwork, upload and SAM2 modules in `app/client/scene-production/`, and their tests. Modify `app/server/index.mjs`, `app/server/sequence/production.mjs`, `AGENTS.md`, `README.md`, `ARCHITECTURE.md`, `WORKFLOW.md`, `package.json` (`test:browser` list).

- [ ] **Step 1:** Test `tests/stick-legacy.test.mjs`: a saved project with picture-based shots opens; preview returns 409 with `Regenerate this scene to draw it as stickman.`; asset rows and files are unchanged.
- [ ] **Step 2:** Run, expect FAIL.
- [ ] **Step 3:** Delete in groups (uploads, prompts, SAM2, clips), running `npm run typecheck && npm test` after each. Keep audio upload and transfer of old assets. Leave database tables in place.
- [ ] **Step 4:** Update the docs that forbid Three.js or describe uploads.
- [ ] **Step 5:** `npm run typecheck && npm test && npm run build && npm run test:browser`. Expected: all pass.
- [ ] **Step 6:** Make one 60-second video end to end, watch it, record the result in `PROGRESS.md`. Commit and open a PR.

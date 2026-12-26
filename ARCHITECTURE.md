# Architecture

## Stickman drawing (2026-12-21) — current

Sections below that describe uploaded artwork, keyframes, SAM 2 or picture prompts are history.

- The AI returns data: designs (`app/shared/stick/designs.mjs`) and one stage per shot (`stage.mjs`), both validated. It never returns code.
- `app/shared/stick/draw.ts` draws a frame from a stage and a time. It is pure and shared by preview, export, reference previews, style thumbnails and the thumbnail maker.
- A place design may hold `views` (`views.mjs`): the same place seen from one reference viewpoint, as shapes, walls, floor and standing spots in picture units. A stage with `matchView` is drawn from it by `matched.mjs`, called at the top of `buildStage`, for 2D and 3D worlds alike. `viewAsked` marks a shot that needs a side no view shows.
- Scene Production is `app/client/scene-production/stick-production.tsx` over `use-production.ts`; Automatic composition is `app/client/sequence-production.tsx`.
- `app/server/creative/reference-photos.mjs` finds free photos (Wikimedia Commons, then Wikipedia, then Openverse) for one object or environment. Only the typed words are sent. Table `reference_photos` keeps links and credits, not the photos. The chosen photo goes to the AI from a temporary folder that is deleted afterwards; the hidden page (`page-checker.mjs`) then draws the design so the AI can compare it with the photo once.
- A shot without a stage was planned with pictures. Preview and approval answer 409 and ask for the scene to be regenerated; its files and database rows are kept.

## Scene Production V3 (2026-12-15)

- Client: `app/client/scene-production/` holds one module per workspace and editor tab over `use-production.ts`; the shared player is `sequence-player.tsx`.
- Shared by preview and export: `app/shared/caption-look.ts` (caption appearance), `camera-presets.ts` (presets over the existing camera adjustment), `audio-prompt.ts`.
- Captions: tables `caption_styles` (project, scene, shot levels) and `caption_edits` (per recording), both with revision checks. The resolved look is stored in the compiled shot, so approvals and approved versions cover it.
- No new camera engine, mixer or renderer.

## Scene Production V2 target amendment (2026-12-10)

See [V2 design contract](docs/SCENE-PRODUCTION-REDESIGN.md) for exclusive Creative Studio planning ownership, five execution workspaces, scoped dependency invalidation, immutable approved versions and pinned scene handoff. Reuse existing authoritative planners, lifecycles and renderer. Audit current persistence and server gates before implementation; any missing version support requires a separately reviewed additive migration. No parallel engine. These are approved design targets, not verified implementation.

Proposed stack: React/Vite/TypeScript frontend, CSS design tokens, Node.js/TypeScript orchestrator, SQLite project/job metadata, local filesystem assets, server-sent events for progress, Vitest/Playwright tests. Use supported Codex/Claude Code integrations and OpenRouter Free API; no assumption that ChatGPT subscription exposes an image API.
Creative AI → structured scene specification → artwork/character/animation/effects/audio engines → HTML composition → HyperFrames → Chromium/FFmpeg → MP4.
V6 Phase 2 is in progress. New projects are full-frame-only, and saved projects configured for the legacy scene/layer workflow are routed to an archive notice. Legacy-only server routes, state and modules still exist in source and have not been retired. The source baseline is preserved on `backup/legacy-production`; the authorized project-data cleanup could not run because no project workspace is mounted.
Use the existing raster PNG/JPEG/WebP artwork pipeline, sequence planner, shared timing evaluator, preview and native HyperFrames integration. New standard shots may use one opaque complete full-frame background sequence (`fullFrame`) for a Still Shot or ordered complete states for an Animated Shot. `hasBackgroundCoverage`, `sequenceReadiness`, the authoritative asset planner and `compileShots` remain the existing planning/readiness/assembly path. Procedural effects do not count as image coverage. Legacy layered shots retain their separate background requirement and execution path. Preview, scrubbing and export reuse the same sequence/action evaluators. Full-frame prompts inherit relevant shot, identity, reference and continuity information; that mechanism does not guarantee artistic consistency. No competing asset planner, movement registry, animation engine or renderer was introduced.
Scene schema: character/environment asset IDs, duration, action, expression, motion intensity, camera target/preset, effect preset/intensity, dialogue/audio timing, captions. Validate structured output; local engine interprets presets rather than generating large code each scene. Creative direction is open-ended; concrete generation parameters, assets, sequence timing and renderer support remain technically validated. Creative plan approval does not imply artwork, animation or export readiness.
Artwork modes: automatic, dedicated image provider (optional), manual ChatGPT import, procedural, asset-based, hybrid. Pause for missing manual imports. SVG optional import only. Pose sheets are reference/assets, not proof of smooth motion.
Audio candidates Piper/Kokoro and Rhubarb or compatible alternatives; test English/Filipino/Cebuano/Taglish pronunciation and support. FFmpeg mix, duck, normalize, synchronize. Licensed assets only.
Isolate generated HTML/JS from credentials, filesystem and network; validate paths, schemas and inputs. Persist jobs and assets, atomic writes, dependency-aware invalidation, cancellation and recovery. No advanced infrastructure project.
Logical folders: app/client, app/server, app/shared; engines/{creative,artwork,characters,animation,effects,audio,composition,hyperframes,quality}; libraries/{characters,environments,motions,effects,audio,templates}; workspace/{projects,series,assets,cache,exports}; benchmarks, tests, docs. Create modules only when needed.

Provider routing and usage status: see AI-PROVIDERS.md. Do not infer provider availability or usage where the configured integration has not reported it. Local rendering, timing, effects and export do not need a language-model request.

## V5.1 implementation evidence

Implemented on `feature/super-simple`: full-frame coverage through the existing sequence readiness and assembly path; explicit full-frame prompts and references; open-ended creative movement directions; separate creative approval from unverified downstream production; shot summaries with advanced production details collapsed by default. Fixture tests cover full-frame and legacy coverage, timing, missing assets and prompt inheritance. Technical checks do not establish artistic character/environment consistency. Mac project restore and human artistic acceptance are unavailable/deferred. See `PROGRESS.md` for current test results and remaining work.


### Shot-aware full-frame reference selection (2026-12-07)

Full-frame generation ranks available approved references using derived shot framing and visible identity information, respecting character and environment consistency independently. Explicit inspector selections take precedence. The inspector displays selection/omission reasons and the current single-identity-image workflow limitation; new results retain that decision. This technical selection behavior does not guarantee artistic consistency. See ROADMAP-VISUAL-PRODUCTION-V3.md for remaining structured compiler, opening-frame approval and workflow metadata requirements.

## Rendering Style Library & Visual Selector — 2026-12-07

The authoritative registry is app/shared/rendering-styles.ts (version 1). All six legacy names are preserved and twelve new names are accepted by the existing config validator. It defines stable IDs, categories, local preview assets, concise positive/negative guidance, initial model-family recommendations, prompt-format preference and use cases.

Creative Studio reuses SampleGrid: six featured styles, View all 18, grouped categories, current selection retained when collapsed. Technique, genre, visual theme and quality remain distinct settings. Local SVG previews are original, schematic technique illustrations and are not examples of generated pictures. They require no runtime AI or external image URLs.

Style guidance is included in creative planning, reference prompts and full-frame prompts. An existing reference with a recorded style that differs from the current explicit style becomes outdated without deleting its versions. Uploaded pictures record no style, so a style change does not mark them outdated.

Verification: 48 focused Creative V2/image-generation tests passed; typecheck and production build passed. A focused browser check at 1440×900 and 390×844 verified six featured styles, expansion to 18, selectable cards, local thumbnail decoding and no horizontal overflow. All 18 thumbnail files and server config/style compilation values are covered by regression checks. The build retains its existing bundle advisory.

Limitations: the artistic output of the newer techniques has not been verified. Schematic thumbnails are not photorealistic samples.

## Visual Production V5 — resolved specifications and occurrence identity

The existing sequence timeline remains authoritative for playback. Full-frame visual states use sequence-scoped persistent occurrence IDs; AI output uses ordered state indices, which the local validator resolves to IDs. Explicit manual edits preserve those IDs. Historical plans remain readable, and old approved positional artwork keys are reusable only when retained snapshots and the current recipe prove compatibility.

The visual-spec resolver applies structured state overrides before compiling the prompt that the user copies. Pictures are never generated here: `app/server/references/` keeps reference requirements and uploaded pictures, shot artwork arrives by upload, and every upload is reviewed and approved before use. The `imagegen_results`, `imagegen_reference_versions` and `imagegen_identity_migration` tables keep their old names so existing projects and history stay readable. `app/server/retire-generation.mjs` backs up the database to `db-backups/` and removes the old queue tables once (`user_version` 6).

Artistic consistency and motion still need human judgement.

## Adaptive Motion V3 — Phase 1 settings (2026-12-11)

Research & Ideas offers optional Motion & Animation preferences in the existing versioned creative configuration. They guide future scene/shot/movement planning requests while preserving advanced text and existing scripts, scene approvals and artwork. Image quality and state planning remain distinct. A read-only saved-artwork budget check reuses the existing planner before approval; generation remains approval-gated. Adaptive state-count policy is deferred to Phase 2. See [implementation, precedence and verification](docs/ADAPTIVE-MOTION-V3-SETTINGS.md).

## Adaptive Motion V3 — Phase 2 advisory policy (2026-12-11)

The shared [motion-planning policy](docs/ADAPTIVE-MOTION-V3-POLICY.md) recommends meaningful ranges/phases using explicit movement context, current native capabilities, timing capacity and planner-supplied reuse/budget evidence. Desired coverage, feasibility, cost and artistic review remain separate. The policy is not yet called by scene planning, generation or approval; integration is Phase 3. No existing project is rewritten.

## Adaptive Motion V3 — Phase 3 integration (2026-12-11)

Configured scene planning, regeneration and scoped refinement/repair now use the shared advisory motion policy within existing requests. Optional per-subject phase/face visibility and movement hints remain in the authoritative shot/state records. Scene & Shot Planning exposes a collapsed motion readout and actual saved-shot artwork estimates; recommendations do not establish artistic acceptance. Existing speech, timing, compatible artwork and protected directions are preserved. See [scope, verification and limitations](docs/ADAPTIVE-MOTION-V3-SCENE-PLANNING.md). Broader adequacy validation and expansion controls remain later phases.

## Adaptive Motion V3 — Phase 4 coverage (2026-12-11)

The existing coverage system distinguishes technical validity, planned adequacy and artistic verification. Scene/shot readouts and review group actionable progression, phase, framing, interaction and budget findings. Advisory ranges alone do not block a shot; invalid required execution still does. No project, artwork approval or human visual review is rewritten. See [implementation and verification](docs/ADAPTIVE-MOTION-V3-COVERAGE.md). Targeted expansion controls remain Phase 5.

## Story Discovery — 2026-12-15

Separate from projects. `app/server/discovery/` holds conversations, replies (prompt and answer reading), jobs, outside import and the saved library; `discovery_` tables have no foreign key to projects, so deleting a project cannot reach them. Conversations are read through `/api/discovery/*` and are not part of `/api/state`, which carries only Discovery's jobs and notices. One Discovery request runs at a time, independent of the planning job. See [the decisions](ROADMAP-STORY-DISCOVERY.md).

## Scene Editor V5 (2026-12-15)

One codebase and one native HyperFrames pipeline on macOS and Windows. Platform differences sit in `app/server/platform.mjs` (clean environment, Python, lock folder, open and stop commands) and in the voice adapters (`audio/macos-voice.mjs`, `audio/windows-voice.mjs`, shared pace and pause helpers in `audio/delivery.mjs`). A recording is identified by its words, speaker, language, voice and, when changed, pace and pauses; a recording made another way waits as a pending take until accepted or discarded. Project-wide sound levels per kind (`sequence_audio_levels`) are applied where shots are compiled, so preview and export match. Captions are drawn by one function (`drawCaptionAt` in `app/shared/caption-look.ts`) for the preview and the export; word times come from `app/shared/caption-words.ts` (engine times when they match the text, else a labelled estimate). Windows is checked by the non-blocking `windows` CI job only; it has not been run by hand.

## Audio prompts (2026-12-15)

`audio-plan.mjs` turns the plan into scenes, shots and speech cues on the project timeline (silence, overlaps, sentence continuity); `audioPrompts` and `cuePrompt` in `app/shared/audio-prompt.ts` write the text. Profile text and per-cue direction are stored in `sequence_voice_delivery` (extra columns) and `sequence_cue_direction`; neither is part of a recording's key.

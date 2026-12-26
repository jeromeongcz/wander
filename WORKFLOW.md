# Four-step production workflow

## Current workflow (2026-12-21)

Sections below that describe uploaded artwork, keyframes or picture prompts are history.

1. **Creative Studio**: idea notes, one of three artwork styles, script, scenes and shots, and the drawn designs, which you approve. Genre, mood and kind of video come from the notes.
2. **Scene Production**: Plan, References, Motion & Animation (staging by hand), Audio & Effects, Approval. Watch a shot, confirm its motion, approve it.
3. **Video Production**: assembles the approved shots with music and title cards. A teaser, one finished shot picked by the AI on a tap or by hand, can play first.
4. **Publish & Export**: render, publishing kit and thumbnail maker.

## Scene Production V3 — editing and review (2026-12-15)

References → Keyframes → Scene Editor (motion, audio and effects, captions; any order) → Scene Preview → approve. A change to camera, cue mix, effects or captions changes the shot's fingerprint, so that shot needs review and approval again; other shots and saved approved versions are untouched. Captions corrections never rewrite the approved script. Embedded, subtitle-file or no captions is still chosen at export.

## Scene Production V2 — approved target (2026-12-10)

The [V2 specification](docs/SCENE-PRODUCTION-REDESIGN.md) supersedes conflicting target workflows below. Creative Studio exclusively owns scene/shot planning and speech timing, including individual scene planning. Scene Production executes approved plans through Reference Artwork → Artwork & Keyframes → Motion & Animation → Audio & Effects → Scene Preview & Approval. Scenes remain independently producible; blocked dependencies affect only relevant actions. Video Production assembles pinned approved scene versions and project-wide music; Publish & Export owns final delivery. Existing implementation descriptions below are historical/current-state evidence, not V2 completion claims. Application migration and tests are pending.

Creative Studio → Scene Production → Video Production → Publish & Export. The stepper shows exactly these four steps. Internal tabs are separate from the stepper and keep their unsaved state while you switch between them.

## V6 target and current transition

V6 Phase 2 is in progress. Create Video no longer exposes a legacy production selector and always starts full-frame shot production, even if old browser settings are present. Saved projects configured for the retired scene/layer workflow now open an archive notice rather than its editor. Legacy-only server and data paths have not yet been removed; see the phase status in `ROADMAP-PRODUCTION-SIMPLIFICATION.md`.

## Create Video
Create Video opens Creative Studio with an unsaved draft, using the default **9:16** aspect ratio, **Storytime Stickman** artwork style and **Original short story** content type. Confirm **Generate Creative Plan** to save the project and start generation. Edit those choices in the brief. The optional **Project title** is above Concept. A blank title follows the creative plan until you save a custom title. **Use plan title** restores automatic naming. **Story and production notes** sit in the second column on wider screens.
Modes (Workflow mode in the brief): Automatic, Guided (approval gates), Manual. Genres, styles, language (English/Filipino/Cebuano/Taglish), quality, length and dialogue/caption toggles live in the Creative Studio brief.

## V5.1 shot production model

New projects use the full-frame sequence-production path. A Still Shot is a complete opaque illustration held across the shot. An Animated Shot uses complete images for its scheduled visual states. New manually added scenes and shots start with a complete still-image requirement. Saved legacy scene/layer projects are currently archived from editing in this app and have not been migrated or cleaned up. Full-frame use does not prove visual consistency: approved references and inherited continuity instructions are technical mechanisms, while artistic consistency remains unverified absent human review. Creative approval is distinct from image-generation, animation and export readiness.

## 1 Creative Studio
One confirmed **Generate Creative Plan** request saves a versioned narrative and script. Plan scenes and shots separately after script approval. The plan is editable without AI. Targeted AI refinement uses only the selected narration, scene, shot or visual specification.
- **Research & Ideas**: production brief, reusable presets, saved concept, optional AI source suggestions and manually checked references.
- **Script Writing**: start a **Manual draft** in a saved project, then edit story progression, scene narration and dialogue, speech timing estimates, scene operations, undo/redo and saved plan history. In staged projects, approve the saved script before entering Visual Identity, Scene & Shot Planning, or Review & Approval. Speech & Timing remains accessible before approval.
  If you choose to generate over unsaved script edits, confirm **Replace draft with AI**. The editor keeps the working draft while generation runs and loads the replacement when the new script is saved. Saved plan versions, project media and artwork history remain available.
- **Scene & Shot Planning**: scene-level specifications and editable shot lists, cumulative timing, composition, cast and props, camera/effects/audio, motion and asset requirements. Plan a scene when it is ready; shots are per scene. Legacy single-shot scenes are represented as an existing Main shot. Creative approval does not require every scene to be planned; open scenes are finished in Scene Production.
- **Visual Identity**: character, environment and prop bibles, project art direction, references, locks and targeted historical restore. Scene and shot overrides inherit unchanged style properties. References are designed and approved in **Scene Production, References**, after the plan is approved; changes there save at once and keep the plan approved.
- **Review & Approval**: production readiness, asset dependencies, local resource estimates and version-specific approval. **Approve & Continue to Scene Production** is server-gated: it needs the approved script and scene outlines, not every scene's shots. The approved script stays locked until it is explicitly unlocked.
Output: approved creative plan and shot production instructions. Full-frame sequence generation, readiness, timing, preview and native rendering use the existing sequence production path. See the [V2 roadmap and evidence](ROADMAP-CREATIVE-STUDIO-V2.md) and V6 roadmap.

## 2 Scene Production

A scene navigator sits on the left: every scene with its shot count and length, and the shots of the selected scene. Selecting a scene or shot sets the same selection as the Scene and Shot fields. Shot reordering, duration editing and duplication still live in Creative Studio.
The active full-frame workspace is organized around References, Artwork, Animation and Scene Preview, with sequence/action details available as advanced production controls. The old scene-picture editor, layer Motion Editor, scene timeline and related client components have been removed. Legacy server handlers and stored formats remain under dependency review; old-format saved projects are archived from editing.
- **References**: character, environment and object identities, approved guides and reusable artwork.
- **Artwork**: complete still illustrations and ordered full-frame states organized by scene and shot. Copy the prompt, make the picture in an outside tool, upload it, review and approve it. Earlier versions stay in history.
- **Animation**: shared sequence preview, timing, state ordering, camera controls, procedural effects, and audio preparation.
- **Scene Preview**: assembled scene playback and shot readiness with direct links back to the selected shot or state.

Do not label camera-only motion or parallax full character animation. Local presets are preferred over AI requests. HyperFrames composition and rendering are reused as built.

## 3 Video Production
Composition uses the approved shot order, sequence preview and existing HyperFrames preparation. Technical readiness checks saved timing, assets, narration, captions and render freshness; they do not rate visual consistency, character continuity or story quality. The old scene-based multitrack editor is not mounted for active projects. Never regenerate unaffected assets.

## 4 Publish & Export
- **Final render**: 720p/1080p, or 144p/240p/360p for testing (never posted), 24/30 fps, quality (draft/cinematic/high), captions (embed/separate SRT/off), scene cuts, whole project or one scene; native HyperFrames pipeline, real progress, cancel/retry/queue in Jobs, playable result with duration, resolution, fps, audio and file size, technical output checks, MP4 and SRT download. No AI call.
- **Publishing kit** (stored per project, versioned): title, description and hashtags (filled in from the plan until something is saved), SRT/MP4 links, and YouTube/TikTok/Facebook/Instagram text with each platform’s length limit shown; that text follows the main text until someone writes their own. The cover comes from the Thumbnail maker. *Fill from plan* and *Build from description and hashtags* are deterministic and local. *Write with AI* suggests the text through the “Publishing metadata” AI route, on a click.
- **Facebook**: connect the owner’s Page, then post the finished video or Reel after a final check, as a draft or in public. Never started by Autopilot. Other platforms stay manual. Statistics, comments, scheduled comments, auto-reply and sharing to other Pages are on the **Socials** page. See [the posting plan](docs/FACEBOOK-POSTING-PLAN.md) and [the Socials plan](docs/SOCIALS-PLAN.md); not yet confirmed on the real Facebook.

## Series
Series Bible: characters/relationships/appearance, powers/limitations/progression, magic rules/consequences, geography/history/cultures, factions, creatures, artifacts, chronology, season/character arcs, unresolved conflicts, visual identity and voices/themes. Retrieve relevant context, detect conflicts, update canon after approval, reuse assets across episodes.

## AI routing
Resolve provider/model/reasoning per actual AI process using global defaults and overrides; unified creative plan remains one call unless explicitly split. Local rendering, effects, TTS and deterministic corrections do not invoke AI. See AI-PROVIDERS.md.

## Project migration (versioned, idempotent)
Schema version 2 (`PRAGMA user_version`) converts the stored step of every existing project once: old Create (0) and Creative Studio (1) → **0** Creative Studio; old Scene Production (2) → **1**; old Video Production (3) → **2**; old Export (4) → **3**. Titles, notes, plans, artwork, motion, audio, timelines, jobs and exports are untouched. Existing project titles are marked as customised so a later plan cannot rename them. Opening a migrated database again does nothing (tested).

## Implementation status
| Area | Existing and reused | New in this change | Pending |
|---|---|---|---|
| Stepper/navigation | stored per-project step | four steps, real completion marks (approved plan, every scene has media, assembled timeline, finished full render), free backward navigation, mobile layout | per-step approval gates enforced by the server in Guided mode |
| Creative Studio | unified plan, brief, sources, scene refinement, approval | four internal tabs, script/scene editing split | separate AI brainstorming suggestions; richer fictional vs factual workflows |
| Scene Production | artwork, motion editor, effects, sound | six workspaces, undo/redo and duplicate in motion editor, character-capability panel, scene readiness | keyframes, drag-and-drop clips, rotation/opacity controls, easing, show/hide per animation, facial/body/hair animation |
| Video Production | timeline editor, versions, undo/redo | timeline strip, local quality review | multitrack video/audio/caption/overlay tracks, split clips, transitions per cut, timeline zoom, audio mixing at composition level, natural-language edits |
| Publish & Export | local export, queue, SRT, quality checks, thumbnails, post text with AI | Facebook posting and Socials (real Page not confirmed) | YouTube, TikTok and Instagram publishing |
| Progress/AI | global progress, jobs, notifications, AI switcher | “Publishing metadata” process route | live provider verification (not authorized) |


### Shot-aware full-frame reference selection (2026-12-07)

Full-frame generation ranks available approved references using derived shot framing and visible identity information, respecting character and environment consistency independently. Explicit inspector selections take precedence. The inspector displays selection/omission reasons and the current single-identity-image workflow limitation; new results retain that decision. This technical selection behavior does not guarantee artistic consistency. See ROADMAP-VISUAL-PRODUCTION-V3.md for remaining structured compiler, opening-frame approval and workflow metadata requirements.

## Rendering Style Library & Visual Selector — 2026-12-07

The authoritative registry is app/shared/rendering-styles.ts (version 1). All six legacy names are preserved and twelve new names are accepted by the existing config validator. It defines stable IDs, categories, local preview assets, concise positive/negative guidance, initial model-family recommendations, prompt-format preference and use cases.

Creative Studio reuses SampleGrid: six featured styles, View all 18, grouped categories, current selection retained when collapsed. Technique, genre, visual theme and quality remain distinct settings. Local SVG previews are original, schematic technique illustrations and are not examples of generated pictures. They require no runtime AI or external image URLs.

Style guidance is included in creative planning, reference prompts and full-frame prompts. An existing reference with a recorded style that differs from the current explicit style becomes outdated without deleting its versions. Uploaded pictures record no style, so a style change does not mark them outdated.

Verification: 48 focused Creative V2/image-generation tests passed; typecheck and production build passed. A focused browser check at 1440×900 and 390×844 verified six featured styles, expansion to 18, selectable cards, local thumbnail decoding and no horizontal overflow. All 18 thumbnail files and server config/style compilation values are covered by regression checks. The build retains its existing bundle advisory.

Limitations: the artistic output of the newer techniques has not been verified. Schematic thumbnails are not photorealistic samples.

## Visual Production V5 — normal production flow

Approve creative intent in Creative Studio, then open Scene Production. Add the required reference pictures first. Copy each shot's prompt, make the opening frame outside WanderHub, upload and approve it, then do the same for the dependent states.

In Scene Assets, use visual-review, correction and outdated filters separately from technical approval. Keep old versions and replace only the affected state. Compare the approved artwork through preview, scrubbing and native HyperFrames export. A successful render is not proof of the intended physical action.

## Adaptive Motion V3 — Phase 1 settings (2026-12-11)

Research & Ideas offers optional Motion & Animation preferences in the existing versioned creative configuration. They guide future scene/shot/movement planning requests while preserving advanced text and existing scripts, scene approvals and artwork. Image quality and state planning remain distinct. A read-only saved-artwork budget check reuses the existing planner before approval; generation remains approval-gated. Adaptive state-count policy is deferred to Phase 2. See [implementation, precedence and verification](docs/ADAPTIVE-MOTION-V3-SETTINGS.md).

## Adaptive Motion V3 — Phase 2 advisory policy (2026-12-11)

The shared [motion-planning policy](docs/ADAPTIVE-MOTION-V3-POLICY.md) recommends meaningful ranges/phases using explicit movement context, current native capabilities, timing capacity and planner-supplied reuse/budget evidence. Desired coverage, feasibility, cost and artistic review remain separate. The policy is not yet called by scene planning, generation or approval; integration is Phase 3. No existing project is rewritten.

## Adaptive Motion V3 — Phase 3 integration (2026-12-11)

Configured scene planning, regeneration and scoped refinement/repair now use the shared advisory motion policy within existing requests. Optional per-subject phase/face visibility and movement hints remain in the authoritative shot/state records. Scene & Shot Planning exposes a collapsed motion readout and actual saved-shot artwork estimates; recommendations do not establish artistic acceptance. Existing speech, timing, compatible artwork and protected directions are preserved. See [scope, verification and limitations](docs/ADAPTIVE-MOTION-V3-SCENE-PLANNING.md). Broader adequacy validation and expansion controls remain later phases.

## Adaptive Motion V3 — Phase 4 coverage (2026-12-11)

The existing coverage system distinguishes technical validity, planned adequacy and artistic verification. Scene/shot readouts and review group actionable progression, phase, framing, interaction and budget findings. Advisory ranges alone do not block a shot; invalid required execution still does. No project, artwork approval or human visual review is rewritten. See [implementation and verification](docs/ADAPTIVE-MOTION-V3-COVERAGE.md). Targeted expansion controls remain Phase 5.

## Scene Editor V5 — voices, sound and captions (2026-12-15)

1. Choose the narrator voice, pace and pauses in Audio & Effects and play a sample; save when happy.
2. Prepare timed audio, or upload a recording for a cue; a new recording waits for acceptance and earlier ones stay in the cue's history.
3. Set sound levels per kind, preview the scene mix, and review affected shots again.
4. Pick a caption style and how words show; Word by Word and Karaoke follow the voice's word times when it gives them, else an estimate.

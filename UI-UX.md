# Simplified UI/UX

## Unified Prompt & Upload UI/UX V1 (2026-12-17)

Source changes on the dedicated feature branch follow [the seven-screen design contract](ROADMAP-UNIFIED-PROMPT-UPLOAD-UI-V1.md). Whole-shot and individual prompt dialogs share metadata, reference and generation panels, tabs, and footer; individual editable prompts open in Full Prompt. Keyframe Copy Prompt directly opens the dialog, with video choices inside. Upload dialogs share drop-area and footer styling; supported media offer Upload or Upload & Approve against the new candidate, without bypassing review gates or activating video. Artwork Actions retains batch preparation/approval without a duplicate opening upload button. Keyframe rows have full-row hover, independent controls and focus indication. Audio and Effects headers show live creative-plan summaries separately from cue readiness. Runtime verification and comparison to the approved screenshots remain pending.

## Scene Production V3 — editor tabs and review (2026-12-15)

- **Motion & Animation:** shot name, actual motion source, planned movement, camera presets and intensity, motion review. Exact settings are behind Advanced motion settings.
- **Audio & Effects:** six compact groups; each cue has its words, readiness, recording, upload, volume, mute (not for speech), history and Copy Audio Prompt. Cue timing and the waveform are folded away.
- **Caption & Style:** six presets, size, position, on/off, inherited Project → Scene → Shot; caption text and timing per recording; advanced styling folded.
- **Scene Preview:** this shot, whole scene or all scenes, then one review card per shot with its blocker, a fix button and correction links.
- An unsaved choice previews on the shared player and is sent only when saved.

## Scene Production V3 — workspaces (2026-12-15)

Scene Production has exactly four workspaces: Scene References, Scene Keyframes, Scene Editor and Scene Preview. Scene Editor has three tabs below one shared preview: Motion & Animation, Audio & Effects, and Caption & Style. This replaces the workspace lists further down; the rest of the V2 visual rules still apply.

Scene Keyframes and Scene Editor share one preview and keyframe panel with a Display Layout selector (4:8, 6:6, 8:4, 12:0). Keyframes are compact rows with status, Preview, Copy Prompt, Upload and History. Review and approval steps sit in the Preview popup.

## Scene Production V2 — approved visual baseline (2026-12-10)

Use the [V2 design contract](docs/SCENE-PRODUCTION-REDESIGN.md) and [interactive responsive wireframes](docs/design/scene-production-v2/index.html) as the authoritative target for Scene Production. Five workspaces, artwork-first galleries, persistent scene/shot selection, contextual settings, on-demand motion/audio editors, desktop scene sidebar, mobile scene selector and sticky primary action. No duplicate planning workspace or permanent right inspector. Retain the existing theme and global progress/header. The six-step layout and prior target instructions below are superseded where conflicting; they describe historical/current behavior until implementation is verified.


## Simplicity revision (2026-12-10): design standard

Simple by default. Powerful when needed. Artwork and the actual video come before technical configuration. This revision is documented here and in `SCENE-FIRST-PRODUCTION.md` (Phase 10). It is not yet implemented; implementation waits for that phase's approval.

**Gallery standard: Artwork & Keyframes.** The approved gallery layout (Scene Assets gallery in the app) is the look for every gallery:
- Large artwork thumbnails, each with its timestamp and approval status.
- A clearly visible scene and shot selection above the gallery.
- Shot Selection offers copy prompt, upload and review actions; keyframes follow an approved opening frame.
- Visible generation progress, and progressive display: each finished image appears as it completes.
- Click a thumbnail for a full-size preview.

**Progressive disclosure.** Prompts, identity settings, conditioning, seeds, AI reviews and history open from the image's contextual dialog or from an expandable section. They are not permanent panels. Advanced motion editing and the timeline editor open on demand.

**Scene Production.** One sequential workspace for the selected scene, in six steps:
1. Scene & Shot Planning
2. Reference Artwork
3. Artwork & Keyframes
4. Motion & Animation
5. Audio & Effects
6. Preview & Approval

The scene navigator stays on the left. The permanent right-hand inspector and the bottom timeline are removed from the layout and return as on-demand panels.

**Video Production.** A traditional timeline editor for order, trim, transitions, music, captions and titles. Professional controls that do not serve these edits are not added.

**Reuse.** Existing components, the theme system and the architecture are kept. Existing functions are retained behind progressive disclosure, not removed.
V6 target: full-frame-only project creation and shot-focused artwork/animation, with legacy layer controls removed from the active app after Phase 2. Current V5.1 controls remain in the source until that retirement phase is implemented.

Use approved simple visual direction: video-first workspace, not technical animation dashboard. Navigation Home, Create Video, Projects, Story Discovery, Assets, Series, Audio Production, Socials, Settings. Create Video opens an unsaved full-frame shot draft in Creative Studio; production mode is not selectable. Confirming Generate Creative Plan saves the project and starts generation. The optional title sits above Concept, with story and production notes alongside on wide screens. The project stepper has exactly four steps: Creative Studio → Visuals & Animation → Compose and Refine → Export & Publish. Creative Studio retains Research & Ideas, Script Writing, Scene & Shot Planning, Visual Identity and Review & Approval. The active Visuals & Animation path is shot-first: References, Artwork, Animation and Scene Preview. Legacy scene/layer projects display an archive notice instead of legacy editing controls. Large preview; scene strip; simple controls and collapsible advanced settings. Global notifications and job queue visible across pages. Responsive layout.

## V5.1 production simplification status

Creative Studio shot cards now summarize whether the shot uses a Still Shot, Animated Shot or existing production representation; they surface full-frame image count, cast, environment, objects, movement, light/atmosphere and sound. Required movement is shown directly. Sequence plans, actions, visual states, style overrides and shot-specific asset controls are grouped under collapsed **Advanced Production Details**. The Visuals & Animation page now has References, Artwork, Animation and Scene Preview as its four primary workspaces. Secondary artwork preparation, history and approval controls sit inside a collapsed tools disclosure; advanced action and sequence tools remain reachable.
## Stepper
The active step is highlighted. A step shows a check only when it is actually complete (plan approved; every scene has media; timeline assembled; full render finished). Any step can be opened at any time and work is kept. On mobile the four steps stay on one row with wrapped labels; tab bars wrap. No horizontal scrolling at 375px (checked).
## Universal appearance
Default violet (#9560f5). Dark/light/system, ocean blue, emerald, crimson, amber gold, rose, cyan, monochrome, custom picker and HEX input. Central CSS design tokens; instant persistent changes across buttons, stepper, progress, notifications, editor; compact/comfortable layout, collapsible sidebar, reduced motion, restore defaults. Semantic success/warning/error colors remain; theme never changes rendered artwork.
## Notifications
Completion/failure, approval required, budget/provider limits, export ready. Unread count, expandable details, link to affected task. Persistent global progress, inline action progress, scene/asset progress, queue controls. See PROGRESS-SYSTEM.md.
## Settings
AI Switcher per process, supported provider/model/reasoning, capability detection, artwork source, budgets, language/voice, appearance. No silent provider fallback. Show usage only when available.

## Global AI header
Header order: Local workspace indicator, Jobs, AI status chip, appearance, notifications. Jobs stays beside Local. Jobs and Notifications open as dropdown panels under the header (outside click or Escape closes); no browser alert/confirm dialogs. Persistent indicator near theme switcher and notifications: active provider, model, reasoning, current process, status and progress. Idle shows configured default labeled Idle; multiple jobs show count and expandable per-job details. Click to open AI Switcher or job details. Settings → AI Providers contains global defaults, per-process overrides, capability-aware model/reasoning controls, connection tests and free-only OpenRouter catalog. See AI-PROVIDERS.md.


### Shot-aware full-frame reference selection (2026-12-07)

Full-frame generation ranks available approved references using derived shot framing and visible identity information, respecting character and environment consistency independently. Explicit inspector selections take precedence. The inspector displays selection/omission reasons and the current single-identity-image workflow limitation; new results retain that decision. This technical selection behavior does not guarantee artistic consistency. See ROADMAP-VISUAL-PRODUCTION-V3.md for remaining structured compiler, opening-frame approval and workflow metadata requirements.

## Rendering Style Library & Visual Selector — 2026-12-07

The authoritative registry is app/shared/rendering-styles.ts (version 1). All six legacy names are preserved and twelve new names are accepted by the existing config validator. It defines stable IDs, categories, local preview assets, concise positive/negative guidance, initial model-family recommendations, prompt-format preference and use cases.

Creative Studio reuses SampleGrid: six featured styles, View all 18, grouped categories, current selection retained when collapsed. Technique, genre, visual theme and quality remain distinct settings. Local SVG previews are original, schematic technique illustrations and are not examples of generated pictures. They require no runtime AI or external image URLs.

Style guidance is included in creative planning, reference prompts and full-frame prompts. An existing reference with a recorded style that differs from the current explicit style becomes outdated without deleting its versions. Uploaded pictures record no style, so a style change does not mark them outdated.

Verification: 48 focused Creative V2/image-generation tests passed; typecheck and production build passed. A focused browser check at 1440×900 and 390×844 verified six featured styles, expansion to 18, selectable cards, local thumbnail decoding and no horizontal overflow. All 18 thumbnail files and server config/style compilation values are covered by regression checks. The build retains its existing bundle advisory.

Limitations: the artistic output of the newer techniques has not been verified. Schematic thumbnails are not photorealistic samples.

## Visual Production V5 — production review controls

Keep the existing four stages and responsive workspaces. Creative Studio edits visual-state occurrences individually, including timed repeated appearances, without losing their identifiers. Per-state overrides cover composition, visibility, framing, lighting, atmosphere, camera direction, perspective and continuity. The preflight panel exposes scoped problems, local capability checks, resource records and image budget. Inspect artwork requirements through the affected frame rather than a nonexistent image.

Scene Assets distinguishes technical approval, visual acceptance, correction and outdated status. Filters wrap on narrow screens, and all thumbnails continue to open the exact saved artwork. Existing job progress and notifications remain in place. Actual mobile regression results must be recorded before sign-off.

## Control system — Creative Studio and Visuals (2026-12-08)

Both stages use the same defaults, at the end of app/client/studio.css:

- Radius: controls 10px, cards 12px, sections 14px. Control height 38px; small 32px (pill filters, text buttons).
- Buttons, inputs and selects use 13px text however deeply they are nested.
- Workspace tabs (Creative Studio tabs and the four Visuals workspaces): one tray with a filled selected tab. Section tabs and status filters: small pills.
- Disclosures: boxed row with a chevron on the right.
- On/off settings: switches, which remain real checkboxes. Other checkboxes sit on one line with their label.
- Fieldsets have no browser border or padding unless a component adds one. Only the planner's direct children are inset.

New controls should rely on these defaults rather than add their own sizes.

## Reference inspection and text on artwork (2026-12-08)

- Reference generation always opens **Check reference prompts** first: the exact prompts, seed, model, size and sampling, editable for that one generation. "Confirm generation" is unavailable after an edit until the inspection is updated.
- Saved versions of a complete shot offer **Add text** / **Edit text**. The dialog shows the wording the plan requires, a live picture with draggable boxes, and number fields for the same positions so it works without dragging. Saving shows progress and creates a new, unapproved version.
- Both dialogs fit a 390px screen and scroll vertically.

## Project card menu (2026-12-08)

On Projects, each card has a three-dot menu with **Edit** (name, content type, aspect ratio; the last two are locked while the plan is approved) and **Delete** (same confirmation as before).

## Keep or lengthen (2026-12-08)

When shots have more speech than time, Speech & Timing and the rebalance popup offer **Keep** the current length (approve with warnings) or **Lengthen** the video so every shot fits. Lengthening changes no words, uses no AI, keeps scene plans, and asks for the script to be approved again.

Each applied timing change or plan restore adds a notification saying what changed and that no AI was used. Previews add none.

## AI calls
Every button that sends something to an AI provider shows the sparkle mark (`AiMark`) and asks for confirmation before sending. Copying a prompt, uploading a picture and local repairs do not carry it.

## Adaptive Motion V3 — Phase 1 settings (2026-12-11)

Research & Ideas offers optional Motion & Animation preferences in the existing versioned creative configuration. They guide future scene/shot/movement planning requests while preserving advanced text and existing scripts, scene approvals and artwork. Image quality and state planning remain distinct. A read-only saved-artwork budget check reuses the existing planner before approval; generation remains approval-gated. Adaptive state-count policy is deferred to Phase 2. See [implementation, precedence and verification](docs/ADAPTIVE-MOTION-V3-SETTINGS.md).

## Adaptive Motion V3 — Phase 3 integration (2026-12-11)

Configured scene planning, regeneration and scoped refinement/repair now use the shared advisory motion policy within existing requests. Optional per-subject phase/face visibility and movement hints remain in the authoritative shot/state records. Scene & Shot Planning exposes a collapsed motion readout and actual saved-shot artwork estimates; recommendations do not establish artistic acceptance. Existing speech, timing, compatible artwork and protected directions are preserved. See [scope, verification and limitations](docs/ADAPTIVE-MOTION-V3-SCENE-PLANNING.md). Broader adequacy validation and expansion controls remain later phases.

## Adaptive Motion V3 — Phase 4 coverage (2026-12-11)

The existing coverage system distinguishes technical validity, planned adequacy and artistic verification. Scene/shot readouts and review group actionable progression, phase, framing, interaction and budget findings. Advisory ranges alone do not block a shot; invalid required execution still does. No project, artwork approval or human visual review is rewritten. See [implementation and verification](docs/ADAPTIVE-MOTION-V3-COVERAGE.md). Targeted expansion controls remain Phase 5.

## Story Discovery (2026-12-15)
Navigation also has **Story Discovery** after Projects ("Discover" below 1100px; phone labels may wrap). It is separate from the four production steps. Conversations sit in a list beside the open one; below 870px the list opens from a **Conversations** button and takes the screen until one is chosen. The message box stays in view. See ROADMAP-STORY-DISCOVERY.md.

Replies show as story cards. **Send** carries the sparkle mark; confirmation is asked once per conversation and again when the provider or model changes, an approved exception to the rule under AI calls.

Research findings appear above the story cards, each labelled Fact, Folklore, Speculation or Unverified, with its links. The message box is not pinned on small or short screens.

## Scene Editor V5 (2026-12-15)

The preview stays pinned above the editor tabs while editing (compact below the nav row on phones). Audio & Effects opens with the **Narrator voice** card (voice grouped Premium, Enhanced, Standard; pace 60–140%; pauses; a sample that saves nothing), then **Sound levels** per kind of sound, then only the groups that have cues. Camera presets show a moving demonstration. Caption styles gain **Show words**: Full sentence, Word by Word, Karaoke, with a note when timing is estimated. A second recording for a cue waits to be accepted, and a recording longer than its speaking time is flagged and blocks preview, approval and export until fixed.

## Audio prompts and voice direction (2026-12-15)

Audio & Effects gains a **Prompt for an outside audio tool** card: choose all scenes or some, choose one prompt or parts, copy, or review the text first. **Voice profiles** (description, style, default emotion, pronunciations) are one per speaker. Each speech cue has an optional **Voice direction** (emotion, emphasis, delivery notes). All of it is advice for an outside tool and never changes the approved script or a recording.

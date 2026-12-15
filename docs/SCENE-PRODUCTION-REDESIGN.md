# Scene Production redesign V2 — approved design baseline

> Workspace navigation is superseded by Scene Production V3 (2026-12-15): four workspaces (Scene References, Scene Keyframes, Scene Editor, Scene Preview), with Motion & Animation, Audio & Effects and Captions & Caption Styles as tabs in Scene Editor. See UI-UX.md.

Status: user approved the V2 direction and illustrative layouts on 2026-12-10 and requested implementation. This PR is the documentation/design phase; application implementation and runtime acceptance are pending. Work on separate phase branches from approved main, with one PR and review stop per phase, per AGENTS.md. No merge to main without explicit authorization. No unauthorized live generation or resource-heavy operations.

## 1. Responsibilities and workflow

Creative Studio → Scene Production → Video Production → Publish & Export.

- Creative Studio owns Research & Ideas, Script Writing, Visual Identity, Scene & Shot Planning, Speech & Timing, Review & Approval. Plan each scene individually to control AI context size. Preserve approved wording. No duplicate planning workspace in Scene Production.
- Scene Production executes a selected approved scene/shot plan: references, artwork, motion, audio, preview and scene approval. Show read-only plan context and an Edit Shot Plan deep link back to Creative Studio. Unplanned or invalid scenes can be inspected but not executed past actual dependency gates; other scenes remain independent. Preserve return selection and drafts.
- Video Production assembles pinned approved scene versions, master timeline, transitions, global background music, audio mixing, captions and final preview. Do not regenerate scene audio there.
- Publish & Export owns final native HyperFrames rendering, validation, downloads and publishing kit. No export workspace in Scene Production.

This V2 supersedes the six-step Scene Production layout and the four-workspace proposal in the original PR #49, subject to merge. Historical documentation is not evidence of implemented behavior.

## 2. Approved visual reference

[Interactive responsive design reference](design/scene-production-v2/index.html). Use it as a visual implementation contract, not optional inspiration. Illustrative data, placeholders and controls are not production functionality. Reuse existing tokens and theme; the reference is layout-focused. Preserve large artwork and playback, status labels, progressive disclosure, one contextual primary action and a persistent selection. No permanent right inspector or bottom timeline. Motion/audio timelines belong in their focused workspaces or on-demand editors.

Desktop: persistent collapsible scene navigator with status, duration and requirement counts; wide stage area; selected shot control above gallery; context actions and inline errors; no permanent inspector. Mobile: safe-area-aware sticky primary action, compact scene selector (dropdown/bottom sheet), scrollable stage bar, one/two-column gallery, full-screen inspectors/editors, no page-wide horizontal overflow. Test 375/390/430/768/1280/1440 px; target 390 px first. Touch targets >=44 CSS px on mobile. Accessible names, keyboard navigation, text plus icon status, focus management, reduced motion, actual project aspect ratio. Keep global header with Local, Jobs, active provider/model, theme and notifications.

## 3. Five production workspaces

| Workspace | Primary experience | Readiness |
|---|---|---|
| Reference Artwork | scene-required character/environment/object gallery, reusable project-wide approved references; category/all/missing counts, inspect prompt, generate another, history, explicit approval | required references or explicitly accepted valid alternative source |
| Artwork & Keyframes | large shot/keyframe galleries, timestamp, status, Generate All/Missing at scene and shot scopes, per-frame Generate/Another/Replace, progressive candidates, exact full-size preview and version history | required current artwork approved; imported/procedural paths use their real requirements |
| Motion & Animation | shot playback, scrubber, visual keyframe timeline, camera/timing/easing/subject motion controls; advanced action editor on demand | valid timing and human review of intended action; intentional still is valid, camera-only movement/crossfade never proves subject motion |
| Audio & Effects | narration/dialogue/ambience/SFX tracks; optional scene music, timed captions; preview, fades, volume, mute, trim, selective generation and synchronization | required audio available and synchronized; optional absence not a blocker; speech overflow directs back to Creative Studio without rewriting wording |
| Scene Preview & Approval | full scene playback, shot list, technical checklist, separate artistic review, precise blockers with links, explicit version approval | current required dependencies and review passed; no automatic approval |

All stages are navigable for inspection; disable only actions whose dependencies are unmet, with adjacent reason/fix. Server and UI must agree. Existing functionality must remain discoverable, including text overlay, AI assessment, import, history, reference conditioning and scoped repair through the correct owner. Preserve selected scene, shot, stage, unsaved work, and jobs when switching; stable IDs instead of array indexes. No hidden generation on navigation.

## 4. Approval, versions and dependencies

Use existing asset planner, lifecycle, timing and sequence models; no parallel data model/renderer. Approved versions remain immutable and available. Edits create drafts; invalidate only affected dependency versions, not other scenes. Reference replacement affects only dependent artwork; keyframe change affects its shot motion and scene preview; camera change affects shot preview; audio change affects scene audio/preview; timing edits affect timing-dependent assets; script changes affect speech/timing/captions, never silently rewrite approved script. Theme changes invalidate nothing. Master composition stays pinned to previously approved scene versions until replacement explicitly accepted. If existing storage cannot represent this safely, report the gap and propose an additive, idempotent migration before implementation. Legacy data preserved; backups before authorized migration. No destructive cleanup.

Progress is derived from real completed requirements, no fake percentages. Separate queued/running/failed/cancelled, technical readiness, artistic review and approval. Stage status and scene status must share authoritative dependency calculations; do not equate screen visits with completion.

## 5. Generation and reliability

Every asynchronous operation uses existing universal progress from first implementation. Preview scope and exact affected IDs/counts, model/provider and applicable budget, request size, actual or labelled estimated usage, reference/approval impact, before confirmation. Preflight every batch; oversized requests offer safe splits, never silently send. Revalidate stale confirmations server-side; prevent duplicates. No silent provider fallback, paid requests, automatic model downloads or new mandatory AI services. ComfyUI optional, one job at a time, respect memory warning stop and mutual exclusion with video rendering. No live generation or heavy jobs without separate explicit authorization. Display each completed candidate as it arrives, latest candidate if none approved; never silently replace approvals. Inline progress/error beside the originating action and persistent Jobs, targeted retry, cancel where supported, recovery after refresh. No fabricated ETA; unavailable usage stays unavailable.

## 6. Component reuse and relocation map (initial source inspection)

| Existing code | Intended role |
|---|---|
| app/client/sequence-production.tsx (SequenceProduction, SequencePlayer, workspaceSteps) | retain orchestration, playback, production actions; remove Planning tab only after Creative Studio deep link and route ownership verified; group advanced tools under Motion |
| app/client/creative.tsx (CreativePlanner), creative-story-v2.tsx, speech-timing-workspace.tsx | sole editable creative/shot/timing owner; scene-specific planning and approval; link back to selected scene |
| app/client/scene-navigator.tsx, remember.ts | stable scene/shot selection and responsive navigation |
| app/client/imagegen-inspector.tsx (ReferenceWorkspace, ImagePromptInspector), reference-inspect.tsx | reference and prompt workflows |
| app/client/frame-viewer.tsx (FrameViewer, ArtworkThumbnail), artwork-review.tsx, visual-review.tsx, text-overlay.tsx | gallery and contextual artwork dialogs |
| app/client/sequence-composition.tsx (SequenceComposition), music-panel.tsx | reuse audio/playback controls at correct scene/master scope; audit ownership before moving |
| app/client/ai-confirm.tsx (ComputeConfirmDialog), progress.tsx, action-lifecycle.ts, popup.tsx | confirmation, accessible dialogs, progress/error feedback |
| app/shared/artwork-lifecycle.ts, reference-batch.ts, sequence-frame.ts, keyframe-time.ts | existing lifecycle, counts and playback; verify shared readiness |
| app/server/sequence/*, audio/*, export/native.mjs, existing imagegen and creative routes | preserve authoritative existing engines; inspect actual server routes and gate behavior before changes |

Source inspection verified named client imports and workspace definitions; complete handler/control inventory, persistence and server-route mapping remain pending in an authenticated checkout. No source change or behavior verification yet.

## 7. Phased delivery

0. Documentation and architecture: this spec, responsive design reference, authoritative workflow and component map. Gate: review complete route/handler inventory and dependencies before application edits.
1. Workspace foundation: five stages, remove duplicate planning UI only when scoped Creative Studio navigation works, preserve selection/drafts and existing functions. Gate: existing projects open; navigation and server behavior regression.
2. Responsive shell: desktop/mobile layout, responsive galleries, dialogs, sticky primary action. Gate: responsive browser tests at all target widths, keyboard/focus/overflow and existing theme checks.
3. Reference workspace: required scope, reuse, category batch counts, histories and approval. Gate: no cross-project dispatch or silent replacement.
4. Artwork workspace: scoped generation, progressive galleries, exact full-size viewer, prompts/history/review. Gate: scene/shot/frame counts and retries correct.
5. Motion workspace: actual preview, timeline, advanced controls, intentional still, import support where existing. Gate: actual intended subject motion demonstrated with approved fixture/import assets; preview/scrub/render parity.
6. Audio workspace: scene audio timeline, selective generation, sync and controls. Gate: speech remains verbatim and no overflows accepted silently.
7. Scene preview and approval: unified playback, separate quality review, version-specific approval and pinned handoff. Gate: unaffected scenes and master composition retain approved versions.
8. Reliability consolidation: confirm every existing asynchronous action uses universal progress, preflight, scope, errors, cancellation and recovery. Gate: failure/refresh/duplicate/partial batch tests.
9. End-to-end: authorized fixture video and native HyperFrames output, responsive phone/desktop checks, measured actual time/usage/resources and human review. Gate: reviewed playable output, actual intended motion, verified timing and output integrity. No unapproved live image generation.

Each phase: own branch from approved main, targeted tests and documented actual results in PROGRESS.md, PR, stop for review, no merge without explicit approval. Keep original Wanderer and Wander Studio untouched. Integrate progress in Phase 1 onward, not deferred to Phase 8.

## 8. Acceptance checklist

- All five workspaces reachable and no duplicate planning workspace.
- No action/control lost; ownership map and deep links verified.
- Existing approved projects and assets preserved; independent scene production and targeted invalidation tested.
- Layout matches the approved reference at specified widths and actual aspect ratios.
- Every batch scoped and preflighted; no silent costs, fallbacks, replacements or script rewrites.
- Preview and export use same timing and playback logic; actual movement and sound verified separately from technical readiness.
- No completion claim without recorded evidence.

Implementation remains pending. No app code, database, local machine, generation, renderer or main branch modified by this documentation phase.

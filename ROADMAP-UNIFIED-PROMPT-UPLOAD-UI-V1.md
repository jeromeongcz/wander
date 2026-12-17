# Unified Prompt & Upload UI/UX Enhancement V1

Status: Phases 1–5 source changes committed; Phase 6 regression test updates and documentation committed, runtime and visual acceptance outstanding. Baseline main: `0618f3bd0cd73687127efad4b26b94588a84a4e0`. Follow AGENTS.md; work only on this dedicated feature branch in an isolated checkout. Never modify the other agent's worktree or branch. Merge only after explicit user approval and integration review.

## Authoritative visual contract

The seven screenshots supplied in the conversation are the design authority. They are not new artwork requirements. The screenshots are not stored in this repository by this review; obtain the original references before visual acceptance. Preserve the existing theme tokens, density, alignment, icons, responsive behavior and interaction conventions.

1. Copy Entire Shot (Image): title/context, compact metadata chips, two columns (required references / generation prompt), reference preview/download/copy, Overview / Full Prompt / Raw Text, scoped request selection when applicable, how-it-works strip, Cancel and Copy footer. Use this layout for all image/video copy popups, including reference prompts, opening and keyframe prompts, and whole-shot/scene image prompts. Context-specific controls and metadata only; preserve prompt variants, editing, generator profiles, appearance selections, validation, clipboard behavior and reference roles. On narrow screens stack columns, keep actions accessible.
2. Upload Video to This Shot: title, close, relevant coverage/target controls, drag/drop and Browse Files, preview/validation/progress as appropriate, footer with Cancel, Upload, and Upload & Approve for assets with existing approval semantics. Retain video timing/trim/speed/keep-audio and saved coverage workflows; retain ZIP mapping and per-file outcomes. Upload saves a candidate; combined approval targets only the new candidate, uses current server gates and reports partial success without losing the candidate. Approval must not activate video coverage or change production automatically. No artificial approvals for other asset types.
3. Keyframe Copy Prompt: one direct control, no intermediate prompt-type dropdown. Default to the image prompt and retain all available types inside the popup. Preserve user-gesture clipboard handling and temporary edit confirmation.
4. Prompt-type selection stays inside popup; only valid choices for the selected frame/shot.
5. Artwork Actions: remove redundant Upload Opening Frame CTA, keep row upload, Prepare All Artwork and Approve All Artworks. Update help; retain opening-frame gate and batch upload accessibility.
6. .shot-state-link: transparent background, no border/shadow; full .keyframe-row hover using existing theme tokens. Preserve keyboard focus, selected/disabled states and separate actions (preview/copy/upload/history). Do not make nested interactive actions trigger row selection.
7. Narration scene/shot headers: show live creative duration/status/movement/state counts; scene sums all of its planned shots (not just those with visible audio cues), shot shows its own type. Keep audio readiness independent. Reuse existing summary utility and authoritative creative approval data, not production or audio readiness. Examples: `15s · Draft · 3 shots · 5 movements · 8 visual states`, `5s · Draft · Animated shot · 1 movement · 2 visual states`. Do not hardcode sample counts.

## Phase 0 — source review findings

Reviewed AGENTS.md and the required project documentation (AI-PROVIDERS, ROADMAP, ARCHITECTURE, WORKFLOW, UI-UX, PROGRESS-SYSTEM, BENCHMARKS, PROGRESS) plus relevant client/shared source at baseline. No runtime code modified in Phase 0.

| Existing source | Reuse / changes |
| --- | --- |
| app/client/shot-prompt-dialog.tsx | Existing authoritative whole-shot/scene layout; extract presentation/shared shell without rewriting batch image logic. |
| app/client/external-prompt-workspace.tsx | Existing per-frame/video/reference prompt workspace, prompt-type selector, profiles, appearance selection, warnings, editing, clipboard. Move into common shell, preserve all controls and async loading. |
| app/client/reference-prompt-dialog.tsx; reference-workspace.tsx | Reference batch/single entry points and scope selection; use same layout, omit irrelevant metadata rather than invent references. |
| app/client/scene-production/use-production.ts; sequence-production.tsx; production-dialogs.tsx | Prompt state and routing already exist; reuse viewPrompt and promptTypes. Keep timed external-video compilation unchanged (latest main includes Adaptive Motion Phase 1). |
| app/client/upload-dialogs.tsx | ImageUploadDialog and VideoUploadDialog already share drag/drop, browse, progress and validation patterns. Single-image currently uploads candidate only. Extract common shell and preserve media-specific controls. |
| app/client/batch-image-upload.tsx; app/shared/approve-uploaded.ts | Already implements batch candidate approval (references, opening then keyframes) with prepare-job progress and per-item outcomes. Reuse for single image/reference if exact candidate ID is available. |
| app/client/scene-production/opening-videos.tsx; production-dialogs.tsx | Video approval is already distinct from using/activating source or interval. Use same approval path for newly uploaded candidate; verify candidate ID and timing before enabling combined action. Saved coverage edit is not a new upload. |
| app/client/scene-production/keyframe-panel.tsx; frame-actions.tsx; artwork-gallery.tsx | Existing promptOptions menu duplicates viewPrompt's selector. Remove only redundant menus; preserve upload menu and all valid prompt choices. |
| app/client/scene-production/use-production.ts; bulk-artwork.tsx | Opening upload is returned as a primary action; locate its Artwork Actions consumer and remove that duplicate only, not the underlying gate or row uploader. |
| app/client/studio.css | Existing .shot-state-link, .keyframe-row and external dialog styles. Use scoped CSS and theme tokens. |
| app/client/scene-production/audio-effects-panel.tsx; app/shared/motion-coverage.ts | Folded cue scene/shot headers currently show cue-filtered shot count and readiness. Use full scene plan and existing motionSummaryLabel/shotMotionSummary; distinguish creative approval from shot production approval. |

Other upload entry points must be inventoried in Phase 2; do not assume all file pickers are asset approval workflows. Keep any non-artwork upload's existing semantics. No unrelated audio or workspace restore changes.

## Implementation phases

- [x] Phase 0: source review and roadmap, user authorized Phase 1. No runtime implementation/test claims.
- [ ] Phase 1: shared prompt layout and responsive styles; source implementation committed for whole-shot/scene, individual image/video, and batch/single reference prompts. Pending typecheck, browser and screenshot verification before marking complete.
- [x] Phase 2 (source implementation; runtime verification pending): common upload layout; route supported single/batch image/reference/video Upload & Approve through existing validation, progress, candidate identity and approval actions. Keep plain upload. Retain saved coverage, trim and ZIP controls.
- [x] Phase 3 (source implementation; runtime verification pending): simplify direct Copy Prompt and redundant opening upload CTA; update help and preserve gates.
- [x] Phase 4 (source implementation; runtime verification pending): keyframe row visual styling and accessibility.
- [x] Phase 5 (source implementation; runtime verification pending): shared live scene/shot header summary for audio/effects grouping and equivalent headers where relevant.
- [ ] Phase 6: targeted regression tests, visual comparison at desktop/mobile sizes and light/dark themes; macOS/Windows verification where available; update UI-UX.md and PROGRESS.md.

Stop at each phase boundary unless the user explicitly changes the execution instruction. Before integration, synchronize with latest main and preserve Claude's independent changes. No merge without approval.

## Phase 1 implementation notes

- `prompt-dialog-layout.tsx` shares the approved whole-shot header, metadata, columns, tabs, instructions and footer across the existing prompt surfaces. Existing whole-shot and scene request selection/behavior remains in its original component.
- Individual prompts retain Full Prompt as the default (existing editable text opens immediately); batch reference prompts retain immediate read-only text in Full Prompt. Overview and Raw Text are available without recompilation. Whole-shot/scene retain their existing Overview default.
- The left column shows available reference attachments with preview, downloads and ZIP actions. Reference-prompt copying is enabled only when a usable authored library prompt is available; shot-picture attachments are not treated as library IDs.
- Existing prompt types, target generator profiles, appearance state, validation, clipboard behavior, and scoped reference generation are retained. No compiler or motion policy changes. CSS uses the original whole-shot layout and theme, with mobile stacking.
- Source-only review and commits via GitHub. Added focused browser assertions; CI and actual visual comparison are not yet confirmed. No merge; later phases are recorded below.

## Phases 2–6 implementation notes

- Single image/reference and video dialogs expose Upload and Upload & Approve. The image route uses existing prepare/approval requests against the returned candidate ID, the reference route approves the returned reference candidate, and video approval targets the uploaded or retimed candidate. Approval failures leave the saved candidate available for review; video activation remains separate.
- Batch upload retains its existing mapping and per-file results and uses the common drop area and footer styling. Saved coverage retains its distinct switch action. Non-artwork uploads are unchanged.
- Gallery and keyframe Copy Prompt directly open the image prompt; valid video choices are inside the selector. The redundant opening-frame upload CTA is removed from Artwork Actions, not the keyframe row.
- Keyframe row hover uses theme tokens with separate accessible controls. Audio and effects scene headers count all planned shots; shot headers use authored motion/state counts and creative scene-plan approval, separate from audio readiness.
- Regression assertions updated for direct prompt entry, selector options, and disabled combined upload actions without files. Existing prompt synchronization and responsive tests are retained. No local test run or actual screenshot comparison was possible through the GitHub-only editing session. GitHub CI was queued at the time of inspection. Phase 6 remains open until execution and visual acceptance.

## Phase 6 verification checkpoint (2026-12-17)

- Integrated main through `376b82d` into the feature branch. Only `PROGRESS.md` overlapped; both additive histories were preserved. Adaptive-motion source and tests were taken unchanged from the corresponding main snapshot. Main was not modified.
- Fixed image upload retry behavior and stale image-preview results; failed combined approval continues to preserve the saved candidate and prohibit duplicate submission.
- Added browser assertions for exact uploaded candidate identity after a refused approval, the server gate remaining closed, and scene/shot summary counts. Added fresh desktop/mobile/light-theme prompt, upload and audio-summary screenshot capture to CI artifact `unified-prompt-upload-ui`.
- Reviewed the original seven supplied screenshots and relevant source layout. No running application screenshot comparison has been performed. The GitHub Linux and Windows jobs remained queued during inspection; no passing build, typecheck or test result is asserted for this branch. No executable checkout or dependencies were available locally in this session. Phase 6 remains open until actual CI results and visual acceptance are available. Recheck main divergence before any future merge.

## Verification

Use relevant existing suites: tests/browser-external-prompts.mjs, tests/browser-external-prompt-v2.1.1.mjs, tests/browser-prompt-copy-sync.mjs, tests/browser-shot-video-prompt.mjs, tests/shot-batch-prompt.test.mjs, tests/interactive-copy-prompt.test.mjs, tests/browser-frame-upload-picker.mjs, tests/browser-reference-upload.mjs, tests/batch-upload.test.mjs, tests/approve-uploaded.test.mjs, tests/opening-upload-copy.test.mjs, tests/shot-video-activation.test.mjs, tests/browser-shot-source.mjs, tests/browser-audio-narration.mjs, tests/scene-shot-approval.test.mjs. Extend targeted tests for unified layouts and new approval controls; verify failed approvals leave candidates, duplicate submissions are blocked, existing approval/video activation gates are not bypassed, correct relative coverage/timing and prompt contents, single direct prompt entry, row action independence, scene totals including silent shots, and live summary changes. Run typecheck and applicable browser checks. Capture actual comparison screenshots and report unverified platforms. Do not alter motion policy or prompt compiler to satisfy a layout test.

## Scope and risks

No schema redesign, new module/workflow, generation engine, provider call, unrelated refactoring, approval invalidation or new dependency. Current review uses GitHub source access only, not a running app or the user's local Mac worktree. Runtime/browser verification requires an isolated executable checkout; it has not been performed. The screenshots are visible in the conversation, not attached to this branch. Combined upload/approve must not bypass required artwork visual checks, opening prerequisites, video review or approval gates. Phase 2 must confirm exact returned IDs and existing supported server actions before wiring. Potential overlap with concurrent work: PROGRESS.md, studio.css, use-production.ts, prompt workspace; latest main already includes timed external video prompt changes. Keep prompt compiler and motion planning untouched.

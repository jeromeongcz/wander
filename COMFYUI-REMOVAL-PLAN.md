# WanderHub: complete ComfyUI removal plan

Status: **Phase 3 done, waiting for review. The screens no longer generate pictures; the backend is still there until Phase 4.** Written against `main` at `68ce1d5` (2026-12-14). No code was changed to write it.

## 1. Goal

Remove ComfyUI and all native diffusion image generation. Pictures are made outside WanderHub from a copied prompt, then uploaded, reviewed and approved. Planning, prompts, uploads, motion, native HyperFrames, export and the Codex, Claude Code and OpenRouter integrations stay.

Not in scope: a replacement image engine, new features, uninstalling ComfyUI or deleting model files on the Mac, Wander Studio or other repositories.

## 2. Decisions this plan makes

| # | Decision | Why |
|---|---|---|
| D1 | **Keep the tables** `imagegen_results`, `asset_requirements`, `imagegen_reference_versions`, `imagegen_identity_migration`. No renaming. | Uploaded pictures and imported frames are stored there. Renaming adds risk and gives users nothing. |
| D2 | **Move first, delete second.** Provider-independent code leaves `app/server/imagegen/` before anything is removed. | The app works after every phase. |
| D3 | **Leave the planning-side prompt compilers unchanged** (`sequence/visual-spec.mjs`, `compileImagePrompt`, the external compilers). | Frame IDs are hashes that include their text. Keeping them means approved frames stay linked. You allowed losing links, but this plan does not need to. |
| D4 | Database cleanup comes **after** the backend is gone, and only drops queue tables. | Dropping tables earlier breaks the running code and the startup recovery query. |
| D5 | Old projects with saved generation settings still open and save. The settings are accepted and ignored. | `creative/schema.mjs` validates them today. |
| D6 | One branch (`feature/remove-comfyui`) in a **separate worktree**, one draft pull request, a stop for review after each phase. Nothing merges to `main` without your approval. | Your running app uses the main folder. Checking out a branch there changes what it serves. |

## 3. Inventory

### 3.1 Server: `app/server/imagegen/`

| File | Lines | Action |
|---|---|---|
| `engine.mjs` | 1556 | **Split.** Keep the parts listed in 3.2, delete the rest. |
| `requirements.mjs` | 330 | **Move** to `references/`. Drop its use of `comfyui.mjs` (error class) and `workflow.mjs` (model ids). |
| `reference-upload.mjs` | 101 | **Move** to `references/`. Replace the ComfyUI error class. |
| `png.mjs`, `inspection.mjs` | 85 | **Move** to `images/`. |
| `matte.mjs` | 111 | **Split.** Keep PNG decoding (used by `sequence/prepare.mjs` and inspection). Delete background removal. |
| `comfyui.mjs`, `workflow.mjs`, `registry.mjs`, `installer.mjs`, `setup.mjs` | 594 | **Delete.** |
| `subject-mask.mjs`, `vision-mask.swift`, `erase-mask.mjs` | 108 | **Delete.** Cutout routes already answer 410. |

### 3.2 What survives from `engine.mjs`

| Kept function | New home |
|---|---|
| `referenceCompatibility`, `resolveFrameReference`, project style policy | `references/resolve.mjs` |
| `results`, `referenceResults`, `stateResults`, `use`, `unuse`, `discard`, `restore` | `references/results.mjs` |
| `externalPrompt` (also needs `dimensions` from `workflow.mjs`, so move that function too) | `references/external-prompt.mjs` |
| `generationRevision` (detects that inputs changed) | `sequence/revision.mjs` |

Deleted: ComfyUI status and settings, model install and delete, prompt dispatch, `generate`, `batch`, `planBatch`, `inspectSequences`, `generateSequences`, `actualComfyPrompt`, retries, seeds, the job runner, progress socket, unresolved-job watcher and restart reattach.

### 3.3 HTTP routes (`app/server/index.mjs`)

- **Delete:** `/api/imagegen/status`, `/settings`, `/models/*`, `/checkpoints/delete`; `scenes/*/imagegen/(prompt|generate)`; `projects/*/imagegen/(plan|batch)`; `asset-list/*/actual-comfyui-prompt`; `jobs/*/image-retry`; `sequences/inspect-generation`; generation through `POST /sequences` and `/production-assets`.
- **Keep:** `asset-list` (add, sync, upload, update, delete, approve, adopt, face, external-prompt), `imagegen/results/*/(use|unuse|discard|restore)` (path kept so old clients do not break), frame import, prepare, approve-frames, `style-impact`, `production-assets` for listing required references only.

### 3.4 Other server code that depends on it

- `sequence/production.mjs`: the generation entry points, inspection, recipe history query on `imagegen_jobs`, "local resizing, not ComfyUI" lock query.
- `index.mjs`: startup recovery excludes `imagegen_jobs` in SQL; state bootstrap reads image job ids, targets, styles, retries and settings.
- `creative/artwork-review.mjs`: uses `referenceResults` (moves).
- `heavy-lock.mjs`, `export/engine.mjs`: keep the lock for export, audio, landmarks and preparation. Remove the `model-management` kind and ComfyUI wording.

### 3.5 Client

| Area | Change |
|---|---|
| `imagegen.tsx` (Settings → Image Generation) | Delete the file and its settings tab. A saved "images" tab choice falls back to Appearance. |
| `imagegen-inspector.tsx` | **Rename to `reference-workspace.tsx`.** Keep reference cards, review, approve, upload, copy prompt. Delete the prompt inspector, correction controls, Generate buttons and the ComfyUI prompt viewer. |
| `reference-inspect.tsx` | Delete (pre-generation batch dialog). |
| `recipe-details.tsx` | Keep, read-only: shows how older pictures were made. |
| `artwork-review.tsx`, `sequence-production.tsx` | Replace "Generate…" and "Regenerate" with Copy prompt, Upload, Review. Remove model pickers, per-frame model overrides, batch plan calls, generation confirmations and queue waiting states. |
| `studio.tsx` | Remove "ComfyUI" job labels and "Retry unfinished images". Old image jobs stay visible as finished history. |
| `creative.tsx` | Remove the local image check, checkpoint override, seed and other generation controls, checkpoint wording. Keep rendering style, consistency and opening-frame approval. |

### 3.6 Shared modules

- **Keep:** `image-generation-v2.ts` (planning imports it widely), `rendering-styles`, `style-compatibility`, `style-conflicts`, `reference-prompt`, `animagine-prompt` (used by `reference-prompt`), `external-prompts/*`, `reference-eligibility`, `motion-visibility`.
- **Trim inside `image-generation-v2.ts`:** quality presets, generation method selection, IP-Adapter conditioning, time estimates.
- **Delete after the backend:** `reuse-settings.ts`, `protected-style.ts`; `native-prompt-limits.ts` once its last users are gone.
- `model.ts`: remove the settings, status and batch plan types; keep result and requirement types.

### 3.7 Database

| Table | Holds | Action |
|---|---|---|
| `imagegen_results` | Reference uploads, frame imports and generated pictures | Keep |
| `asset_requirements`, `imagegen_reference_versions` | References and their versions | Keep |
| `imagegen_identity_migration` | A one-off migration marker | Keep |
| `jobs` (image jobs) | Job history | Keep |
| `imagegen_jobs`, `imagegen_image_tasks`, `imagegen_dispatch_evidence`, `imagegen_inspections`, `imagegen_job_retries`, `imagegen_unresolved`, `imagegen_settings` | The generation queue and its settings | Drop in Phase 5 |

Media files are not touched.

### 3.8 Tests

Sorted by a text search, so expect some to move between groups:

| Group | Files | Action |
|---|---|---|
| Use the mock server or generation routes | 39 | Delete the generation-only ones. Rewrite those that test approvals, readiness or exports to seed pictures by upload. |
| Import a removed module | 7 | Delete, after moving any planning assertions. |
| Only use the test helper | 69 | Keep. Point them at a helper without `mockComfy`. |
| Mention only | 5 | Reword. |

### 3.9 Docs and other files

- Update: `AGENTS.md` (it still allows ComfyUI), `README.md`, `ARCHITECTURE.md`, `WORKFLOW.md`, `UI-UX.md`, `AI-PROVIDERS.md`, `BENCHMARKS.md`, `PROGRESS.md`.
- Delete: `IMAGE-GENERATION.md`, `benchmarks/image-generation-v2/`, the dispatch capture scripts in `benchmarks/`.
- Keep as history: `ROADMAP-*.md` and old `PROGRESS.md` entries.
- `package.json`: no dependency is specific to ComfyUI, so none to remove. No ComfyUI environment variables.

## 4. Phases

Each phase ends with typecheck, build, unit tests, the named browser tests, a `PROGRESS.md` entry and a stop for your review.

### Phase 0: safe baseline
1. Create the worktree and branch.
2. Fix the six failing unit tests on `main`, or delete the ones that only test generation. CI stops at these today, so **it never runs the browser tests**.
   - `imagegen-assets`: batch plan groups images by model
   - `reference-generation`: object prompt name; field left out whole
   - `reference-upload`: copied prompt is deterministic
   - `rendering-style-baseline`: stored shot prompts unchanged (the guard for D3, so find out why it fails before trusting it)
   - `visual-quality-v3-baseline`: benchmark scenarios
3. Add a script that records every frame ID and approved picture for each project in a database copy, to compare after each phase.
4. Update `AGENTS.md`.

**Done when:** CI is green on the branch, including browser tests or with a written list of the ones that still fail and why.

### Phase 1: move the surviving code
Create `app/server/images/` and `app/server/references/`, move the functions in 3.1 and 3.2, and have `engine.mjs` call them. Split the test helper. No behaviour change.

**Done when:** tests pass unchanged in number, and frame IDs match the Phase 0 record.

### Phase 2: make the external workflow complete on its own
Before removing any button, confirm each thing that can be generated today has a copy-prompt and upload path: opening frame, keyframe, background, character, object, face reference, scene picture. Add what is missing. Face references already have an external prompt (`face-reference` in `externalPrompt`).

**Done when:** a new browser test takes a project from plan to approved artwork using uploads only, with no ComfyUI setting touched.

### Phase 3: replace the screens
Apply 3.5. Screen by screen: references, scene production, artwork review, creative settings, job list, settings. Check at 1280 and 390 px.

**Done when:** no screen offers generation or mentions ComfyUI, and the browser tests pass.

### Phase 4: remove the backend
Delete the routes, `engine.mjs` and the files marked Delete. Rewrite the startup recovery and bootstrap queries. Mark any queued or running image job as interrupted. Delete or rewrite the group A and B tests.

**Done when:** the server starts on your database copy, old projects open, and nothing imports a removed file.

### Phase 5: database cleanup
1. At startup, if the queue tables exist, write a backup to `workspace/db-backups/` with the existing `store.backup`.
2. In one transaction drop the seven queue tables and set the new `user_version`.
3. Running it twice does nothing.

**Done when:** a test covers upgrade, second start, a failed migration leaving the database unchanged, and restore from backup.

### Phase 6: clean up
Trim shared modules and types, rename leftover "generation" wording, remove dead CSS, delete and update docs.

**Done when:** `grep -rniE "comfy|checkpoint|ip-?adapter|controlnet|animagine" app` shows only the read-only history fields and the files kept on purpose in 3.6, and each hit is listed in `PROGRESS.md`.

### Phase 7: acceptance
- Fresh data folder on a Mac with ComfyUI stopped: plan → references → frames → motion → export. Watch the finished video.
- Copy of your project: opens, artwork and approvals present, preview and export work.
- One upgrade and one rollback rehearsal on a copy.
- Phone check by you on the real app.

### Phase 8: deploy (only on your approval)
Stop the app, copy the whole `workspace/` folder, merge, `git pull`, build, start, open two projects.

## 5. Risks

| Risk | Guard |
|---|---|
| Approved frames come loose | D3, and the ID comparison after every phase |
| Uploads lost in cleanup | D1, backup, upgrade test on a copy |
| Coverage lost with deleted tests | Rewrite to uploads before deleting (Phases 2 and 4) |
| A feature has no external path | Phase 2 comes before screens are removed |
| Long branch drifts from `main` | Merge `main` into the branch at each phase start |

## 6. Rollback

Before Phase 8: discard the branch. After deploy: stop the app, restore the copied `workspace/`, check out the previous commit, build and start. **Work done after the deploy is lost by restoring**, so decide quickly.

## 7. What you give up

Generating pictures inside WanderHub, regenerating with corrections, seeds, model choice, reference conditioning and pose guides. All of it becomes: copy the prompt, make the picture elsewhere, upload it.

## 8. Changes from your sequence

Your database migration step moves after backend removal (D4). A baseline phase is added for the failing tests. "Extract services", "reference management", "external workflow", "Scene Production", "backend", "types and UI", "validation and jobs", "cleanup", "testing" and "deploy" are all still here, grouped into Phases 1 to 8.

## Phase 0 results (2026-12-14)

**The six failing tests.** One was a real bug, five were tests left behind by deliberate prompt changes.

| Test | Cause | Fix |
|---|---|---|
| copied prompt is deterministic | Bug: a reference that does not exist answered 500, not 404 | Fixed in `requirements.mjs` |
| batch plan | #159 adds "no people" only for places the plan says are empty | Test updated |
| object prompt name | #166 changed the Animagine tag order | Test updated |
| field left out whole | #167 removed word budgets, so nothing is left out | Test rewritten: a long field is kept whole |
| stored shot prompts | #161 resolves authored lighting | Stored prompts regenerated |
| benchmark scenarios | #161, same | `captured.json` regenerated |

**Frame links.** `scripts/snapshot-frame-links.mjs` records approval records, frame and reference links from a temporary copy, and compares them after a change.

**Found on a copy of a real workspace:** there are frame approval records that are **not attached to any frame in the current plans**, on `main` as it is. Some came apart with #167; the rest are not attached under the code before #158 either, and their cause has not been investigated. The records are all still in the database. Approved references are attached. The Phase 7 check therefore compares against this record, not against "approvals present".

**Browser tests.** The suite gives the same result on unmodified `main` and on this branch: 59 pass, 16 fail, and `tests/browser.mjs` times out (line 200). So Phase 0 adds no failure, but CI stays red and, because `browser.mjs` runs first, CI runs none of the other browser tests.

| Test file | Failing | First error |
|---|---|---|
| `browser-sequence-controls` | 4 | Click times out |
| `browser-scene-navigator` | 2 | Click times out |
| `browser-artwork-scope` | 2 | Shot list differs from expected |
| `browser-scene-production-v2` | 1 | Preview differs from expected |
| `browser-simple-steps`, `browser-text-overlay` | 1 each | Element action times out |
| `browser-video-thumbnail-player` | 1 | Wait times out |
| `browser-speech-approval` | 1 | Test setup refused: scene needs a whole-second duration |
| `browser-speech-warnings` | 1 | Save refused: speech longer than the scene |
| `browser-speech-rebalance`, `browser-speech-timing` | 1 each | Unexpected value |

These causes are not yet investigated. Fix them, or delete the ones that only test generation, before Phase 3 changes the screens.

## Phase 1 results

Moved to `app/server/images/` (`png`, `codec`, `dimensions`, `inspection`) and `app/server/references/` (`requirements`, `reference-upload`, `resolve`, `results`, `external-prompt`, `error`), with `sequence/revision.mjs`. `engine.mjs` now calls them. Test helpers that need no generator are in `tests/helpers/app-fixtures.mjs`.

Unit tests: 1091 pass, 0 fail, 3 skipped, as before. Browser tests: the same 59 pass and 16 fail as `main`, and `browser.mjs` still times out. Frame links on a copy of a real workspace are unchanged.

Left for later phases: `requirements.mjs` still reads model ids from `imagegen/workflow.mjs`, and `revision.mjs` still takes the ComfyUI settings into its hash.

## Phase 2 results

`tests/browser-uploads-only.mjs` takes a planned project to approved references, face reference and frames using uploads only, at 1280 and 390 px, and checks that no generation is requested.

It found two paths that only generation could complete, both fixed:

- A face reference prompt did not attach the approved character picture it is made from.
- Layer frames (separate character pictures) had no Upload Image or Copy Prompt button.

Layer pictures are approved one at a time on their cards; there is no shot upload for them. Scene pictures use the existing media upload and were not part of the new test.

`browser-external-prompts.mjs` read the prompt box before its text loaded and failed on `main` too; it now waits.

## Browser tests fixed (2026-12-14)

Everything CI runs now passes: 1092 unit tests (2 skipped), `browser.mjs` and 76 browser tests.

- Two app bugs: the Add text button (lettering) could not be reached on any screen since `6bc4e6c`; it is back on the frame cards. (The face and layer gaps are under Phase 2.)
- The rest were tests behind the app: the frame panel removed from Artwork & Keyframes, newer button labels, the save check for speech that does not fit, the clipboard fallback, and headless Chrome refusing fullscreen.

**Still hidden since `6bc4e6c`, to settle in Phase 3:** the Sequence and Image model filters, Compare versions and the per-picture look review.

## Phase 3 results

The screens now offer copy prompt, upload and review only. The server still has its generation routes until Phase 4, but no screen calls them.

- Removed: Settings → Image Generation, every Generate and Regenerate button, reference batches, the prompt check and correction dialogs, model pickers, the local image capability check, checkpoint, seed, pose and conditioning settings, "Retry unfinished images" and the ComfyUI job labels.
- Replaced: the header action and shot action now copy prompts or upload. AI review suggestions and look review corrections can be copied instead of regenerated.
- Restored: "Review look" on keyframe cards and "Compare versions" inside Version history, both hidden since `6bc4e6c`.
- Not restored: the Sequence and Image model filters, and the preceding-state comparison, which lived in the same unreachable panel.
- Deleted beyond 3.5: `recipe-details.tsx` and `job-engine.ts`, which only showed settings for a picture about to be generated.
- Also removed from the screens: the "Local generation time preference" brief field and its warning, the review screen's "Local Draft generation estimate", and the time estimate in motion planning. Saved values are kept.
- Tests: generation-only browser tests were removed (scope confirmation, image budget blocker, model management, frame generation error, job engine labels); others now upload instead of generating. Some still call the server's generation routes to set up data; Phase 4 rewrites them.
- Verified: typecheck, build, 1091 unit tests (2 skipped), `browser.mjs` and 67 browser tests; both screens fit at 1280 and 390 px; saved frame and reference links unchanged.
- Kept: the record of how older pictures were made (Generation Evidence), saved projects' old settings (accepted and ignored) and the server code.

## Phase 4 results

- Engine, routes, recovery and settings deleted; nothing imports a removed file.
- Also removed: the generation reference gate and time estimates in `sequence/production.mjs`, generation capture scripts and `benchmarks/image-generation-v2/`.
- Found and fixed while testing: preparing artwork and reading a sequence sheet still referred to removed code, which gave a server error.
- Checked on a copy of the saved workspace: both projects open as on `main`; no frame or reference link changed.

## Phase 5 results

- `app/server/retire-generation.mjs` backs up, then drops the queue tables in one transaction (`user_version` 6).
- Upgrade, second start, failed migration and restore are covered by `tests/retire-generation.test.mjs` and were checked on a copy of the saved workspace.
- Rollback: stop the server, restore the file from `workspace/db-backups/`, remove the `-wal` and `-shm` files, run the previous version.

## Phase 6 results

Done. Generation-only code, tests, styles and documents are removed; the remaining search hits are listed in `PROGRESS.md`. The planning-side prompt compilers produce the same text as before.

Phase 7 was skipped at the user's request.

## 9. Not yet verified

- Line-by-line behaviour of `engine.mjs` and `production.mjs`; the split in 3.2 may gain a function or two.
- That the face reference prompt reads well in an external generator (the code path exists; not tried).
- The test grouping in 3.8.
- Why some approval records are detached, and why the browser tests fail.
- Nothing was run against ComfyUI, and no live project was modified.

# Background music: Phase 0 architecture verification and plan

> Since 2026-12-24 the controls are in Scene Production, Audio, Audio Mixing (`app/client/scene-production/background-music.tsx`), not in Video Production. The server, the schedule and the export are as described below.

Status: Phase 0 only (verification and planning). No code has been changed. Phase 1 starts after review.
Base: `origin/main` at 7c85897 (includes Phase 10; does not include the stabilization branches, PR #13 to #23).
Governing rules: AGENTS.md (documentation only until implementation is authorized; one phase at a time; stop at each review gate; no merge to main without approval; no paid APIs; no live rendering while memory pressure is at warning or critical).

## 1. Verified facts (origin/main)

- **Migrations.** `app/server/store.mjs` runs versioned, idempotent migrations keyed by `PRAGMA user_version` (v2 at line ~39, v3 at line ~50). A new migration (v4) can add a table without touching existing rows.
- **Sequence tables.** Sequence and composition tables are created with `CREATE TABLE IF NOT EXISTS` inside `app/server/sequence/production.mjs` (lines ~28 to 76), not through the store migrations. The music table should follow the store migration pattern, as you asked.
- **Media files.** Uploads are written to `join(dir,'media')` under a random UUID (`app/server/index.mjs` lines ~84, ~187), served by `rangeResponse` (~262), and removed with `rm(join(media,id),{force:true})` (~365, ~664). The music file should use the same folder and naming.
- **Assets.** The `assets` table requires `scene_id NOT NULL REFERENCES scenes(id)` (`store.mjs` line ~18). A project-level music file cannot be an asset row without a scene. This is why music gets its own table.
- **Sequence exports drop scene sound.** `app/server/sequence/production.mjs` line ~1146 sets `sound:null` on every shot in the sequence export snapshot. Scene sound (sound effects, beds, voice) is read only by the legacy export path (`app/server/export/engine.mjs` line ~69, `sound.read(scene.id)`).
- **Sequence audio is carried.** Narration and dialogue cues reach the export as `shot.sequence.audio` (`app/server/export/native.mjs` lines ~125 to 126 and ~230 to 231). This part works.
- **Existing ducking rule.** `app/server/audio/native-track.mjs` lowers a bed to 36% of its gain while the voice plays (`gain*.36` between the voice start and end). The music ducking in the request uses the same 36% figure, so the rule can be reused.
- **Section name.** There is no "Compose & Refine" section on `main` or on the review branches. The closest is the Video Production step (`app/client/studio.tsx`, step 2), which contains the master timeline ("Multitrack timeline", `app/client/sequence-composition.tsx`). See decision D1.

## 2. Gap to resolve (requested in item 4)

Narration and dialogue already reach the master export. Scene sound effects and beds do not, because the sequence snapshot sets `sound:null`. Fixing this means defining how a scene's timed sound maps onto the master timeline, since scene sound is timed against the scene and sequence shots are timed against the shot list. This is a design decision (D3), not a one-line change.

## 3. Proposed architecture

**Storage (Phase 1).** Migration v4 adds `project_music`:
- `id TEXT PRIMARY KEY` (also the media file name), `project_id`, `name`, `mime`, `bytes`, `duration REAL`, `created`.
- Settings columns: `gain REAL DEFAULT 0.25`, `loop INTEGER DEFAULT 1`, `duck INTEGER DEFAULT 1`, `fade_in REAL DEFAULT 1`, `fade_out REAL DEFAULT 2`.
- No unique key on `project_id`, so more tracks can be added later. Phase 1 enforces one track per project in application code.
- Additive only. Existing tables, assets and media files are not changed. Rollback means ignoring the table.

**Upload and validation (Phase 1).** `POST /projects/:id/music` accepts `audio/wav` or `audio/mpeg`, up to the existing 128 MB limit. It validates the file's header and reads its duration with the existing `ffprobe` helper (`app/server/export/native.mjs`, `probe`). It rejects files with no readable audio or zero duration. Replacing the track writes the new file first, then removes the old one.

**Settings (Phase 1).** `PATCH /projects/:id/music` validates `gain` (0 to 1), `loop`, `duck`, `fadeIn` and `fadeOut` (0 to 10 seconds each).

**Schedule (Phase 2, pure and tested).** `musicSchedule(videoSeconds, track, speechIntervals)` returns segments with start, end, gain, fades and media offset. It handles:
- looping when the track is shorter than the video, with no loop when disabled;
- trimming when the track is longer;
- ducking to 36% of the configured gain during speech, with smooth ramps at each edge;
- overlapping speech intervals merged into one duck;
- clipping to `[0, videoSeconds]`, so nothing runs past the end.

**Export (Phase 3).** The sequence export snapshot gains a `music` entry. `native.mjs` emits one `<audio>` element per segment, using the same timing and volume values as the preview. Continuity across scene transitions comes from one track spanning the whole video, not one per shot.

**Preview (Phase 4).** The player plays the same schedule with the same gain, fades and ducking.

**UI (Phase 4).** An Audio panel with upload progress, replace, remove, preview, volume, loop, ducking, fade-in and fade-out controls, the track name and duration, and a timeline that shows narration, dialogue, sound effects and music.

## 4. Phases and gates

| Phase | Scope | Verification | Gate |
|---|---|---|---|
| 0 | This document | Read-only checks | Review (this step) |
| 1 | Migration v4, storage, upload validation, settings persistence | Node tests: migration on a v3 database, upload validation, persistence | Review |
| 2 | Schedule function (loop, trim, ducking, fades, overlaps, clipping) | Node tests | Review |
| 3 | Export manifest and native audio elements; sound propagation gap | Node tests on the generated markup; render validation pending | Review |
| 4 | Audio panel, preview, timeline | Typecheck; browser checks pending | Review |

Rendering and browser validation wait until memory pressure is at normal.

## 5. Decisions needed before Phase 1

- **D1. Section name and place.** No "Compose & Refine" section exists. Proposal: an "Audio" panel inside the Video Production step, next to the master timeline. Confirm, or name the section you want.
- **D2. Branch base.** This branch is cut from `main`, as requested. The review fixes (PR #13 to #23) are not on `main`. The music work touches the master timeline, which those fixes changed (pinned approved master, CR-008). Options: keep this branch on `main` and rebase after the review PRs merge, or stack it on PR #23 now.
- **D3. Scene sound in the master export.** Confirm that scene sound effects and beds should appear in the master video, and how they are timed: against their scene's position on the timeline, with the scene's start as the reference.
- **D4. Dialogue intervals.** Ducking uses narration and dialogue cue times. Confirm that sound effects should not trigger ducking.

## 6. Risks

- The export renderer cannot be checked while memory is at warning. Phase 3 is validated by tests on the generated markup only, until a render is possible.
- Single-track storage is simple to start, but the schedule assumes one track; multi-track needs a separate decision.
- Loop and trim must produce the same sound in preview and export. The schedule function is the single source for both.

## 7. Phase 1: storage and upload foundation (implemented)

Branch `feature/background-music`, based on `main` (7c85897). Decisions applied: D1 (Audio panel in Video Production, UI in Phase 4), D2 (branch from main; stabilization fixes must be merged and the branch rebased before master timeline integration), D3 and D4 (applied from Phase 2 onward).

**Migration v4** (`app/server/store.mjs`). Additive: creates `project_music` and its index, then sets `user_version` to 4. No existing table, row or media file is changed. A test upgrades a version 3 database that holds a project and confirms the project survives; running the migration again changes nothing.

**Table** `project_music`: `id` (also the media file name), `project_id` (references `projects`), `name`, `mime`, `bytes`, `duration`, and settings columns `gain` (default 0.25), `loop` (1), `duck` (1), `fade_in` (1), `fade_out` (2), plus `created` and `updated`. No unique key on `project_id`, so more tracks can be added later; one track is enforced in code.

**Module** `app/server/music.mjs`:
- `sniffMusic` checks the first bytes (RIFF/WAVE, ID3, or an MPEG frame sync).
- `validateSettings` accepts gain 0 to 1, booleans for loop and duck, fades 0 to 10 seconds, and refuses unknown keys.
- `upload` requires a declared WAV or MP3 content type, streams the body to a temporary file (up to 128 MB), checks the bytes, reads the duration with the existing `ffprobe` helper, and refuses files without a readable audio stream. A successful upload replaces the previous track and keeps its saved settings. A refused upload removes its temporary file, and uploads to the same project run one at a time.
- `remove` deletes the row and then the file.
- `fileIdsFor` and `removeFiles` let the project-delete handler remove the music file. The existing cascade already deletes the row through its foreign key.

**Routes** (`app/server/index.mjs`):
- `GET /api/projects/:id/music`: metadata and settings, or `null`.
- `GET /api/projects/:id/music/file`: the audio, with range support.
- `POST /api/projects/:id/music`: upload (raw body, `x-file-name`).
- `PATCH /api/projects/:id/music`: settings.
- `DELETE /api/projects/:id/music`: remove.
- `DELETE /api/projects/:id`: now also removes the music file, after the database change commits.

Changes beyond the plan, found during testing:
- Uploads are refused when the declared content type is not WAV or MP3, not only when the bytes are wrong.
- A refused upload drains its request body. Without this, the connection stayed open and the test process did not exit.

**Tests** (`tests/background-music.test.mjs`): migration on a version 3 database with data; sniffing; default settings and validation; upload validation, duration and refusals (including the temporary-file check); unknown project; persistence across a restart; replacement that keeps settings and removes the old file; removal; project isolation; project deletion removing the file.

**Not in Phase 1:** the schedule (loop, trim, fades, ducking) is Phase 2. Export and the scene-sound propagation are Phase 3. The panel, preview and timeline are Phase 4. The `DUCK_LEVEL` constant (0.36) is defined now and used from Phase 2.

**Validation status.** `tests/background-music.test.mjs`: 10 of 10 pass and the process exits. Existing store, project and API files (`api`, `artwork-review`, `creative-v2`, `image-generation-v2`, `imagegen`, `workflow`): 117 of 117 pass. Rendering and browser checks are pending, because memory pressure was at warning level. Nothing in Phase 1 renders video.

Test-harness note: `app().restart()` starts a new server without stopping the old one, so a test that restarts must call `stop()` first. The first run of the new file did not exit for this reason, not because of the server code.

**Gate before Phase 3 (D2).** The master timeline and its export are changed by the stabilization fixes (PR #13 to #23, not on `main`). Master timeline integration must wait until those fixes are merged to `main` and this branch is rebased. If the rebase conflicts, the work stops and is reported.

## 8. Phase 2: schedule (implemented)

`app/shared/music-schedule.ts` (pure; shared by the preview and the native export, so timing and volume are computed once):
- **Looping and trimming.** A track shorter than the video loops to fill it, and the last copy is cut at the video end. With loop off, the track plays once and stops. A track longer than the video is trimmed to it. Copies never overlap.
- **Fades.** The fade-in starts at the beginning of the music. The fade-out ends at the end of the music (the video end, or the end of a track that stops early).
- **Ducking (D4).** Only narration and dialogue cues count as speech. Sound effects and beds never trigger it. The music drops to 36% of its configured volume during speech, ramps down over 0.2 s before speech and back up over 0.5 s after it, and speech closer than 0.3 s is merged into one interval so the music does not rise and fall between lines. Turning ducking off keeps the music at its volume.
- **Bounds.** Speech is clipped to the video. Clips and the envelope stay inside `[0, video length]`, in order.

Tests: `tests/music-schedule.test.mjs`, 12 of 12 pass. Typecheck passes.

## 9. Phase 4 (part 1): Audio panel, without timeline or preview

`app/client/music-panel.tsx`, placed in the Video Production step above the master timeline. It covers upload (with progress), replace, remove, an audio preview of the file, volume, loop, ducking, and fade-in and fade-out, all saved through the Phase 1 API. The ducking and fade controls say that they apply to the export once it is connected, because the export does not use them yet.

Not built yet, and waiting for Phase 3: the audio timeline strip (narration, dialogue, sound effects, music), the preview with ducking and fades, and visible progress for the export. Typecheck passes. The browser check is pending memory recovery and a client rebuild.

## 10. Phase 3: export (not started, blocked by D2)

Changing the master timeline or its export depends on the stabilization fixes being merged to `main` and this branch being rebased onto them. Those merges have not been approved, so Phase 3 has not started. Scene sound effects and beds reaching the master video (D3) also belong to Phase 3. The narration and dialogue that already reach the master export stay as they are until then.

## 11. Phase 3 preparation (pure functions, not wired into the export)

Done without touching the master timeline or the export, so they do not depend on the D2 merges:
- `app/shared/music-markup.ts`: `musicSegments` turns the Phase 2 schedule into short audio segments, each with a constant volume taken at its midpoint. HyperFrames mixes each element at a fixed volume, so this is how smooth fades and ducking are built; GSAP volume tweens are not used. Flat stretches are joined, so a flat track is one element. `musicAudioMarkup` writes the audio elements, using the same attributes as the existing native audio.
- `app/shared/scene-sound-timing.ts`: `placeSceneSound` places a scene's sound effects and beds on the master timeline (D3). A cue keeps its authored start, offset by its scene's position. It is cut only at the scene or video edge; overlaps are kept as authored.
- Tests: `tests/music-markup.test.mjs` (5 pass), `tests/scene-sound-timing.test.mjs` (5 pass). Typecheck passes.

## 12. Phases 3 and 4 part 2: waiting for approval

Still not done, because they change the master export and the master timeline:
- Phase 3: wire `musicSegments` into the sequence export snapshot and the native composition, and carry scene sound into the master export using `placeSceneSound`. This is the propagation fix (item 4 of the request).
- Phase 4 part 2: the audio timeline strip, and the preview with the same schedule.

Both need the stabilization PRs (#13 to #23) merged to `main` and this branch rebased onto them (D2). Merging to `main` needs explicit approval, which has not been given. Browser and render checks remain pending memory recovery.

## 13. Phase 3 (implemented: export wiring) and Phase 4 part 2 (audio lanes)

Gate: the stabilization PRs (#13 to #18 and #20 to #23) were merged to `main` with approval. PR #19 (the postponed procedural CR-007 code) was left unmerged. This branch was rebased onto the updated `main`. Two conflicts came up and were resolved as instructed: the server entry point kept both the CR-002 lock line and the music instance line; the Video Production panel kept both the scene library and the music panel. Both are noted in the PR.

**Export (full-project exports only).** `app/server/sequence/production.mjs` adds `masterSound` to the snapshot: scene sound per planning scene (beds and effects with their spec gains; voice excluded) and the project's background music (file id, duration, settings). Each timeline entry now carries its planning scene id. `app/server/export/native.mjs` stages those files, places scene sound on the master timeline (D3), builds the music segments from the same schedule as the preview would (D4: only narration and dialogue duck the music), and writes the audio elements on mixer tracks 3 (scene sound) and 5 (music). The music file is part of the snapshot, so changing the music changes the export fingerprint and the cache is not reused by mistake.

**Audio lanes (Phase 4 part 2).** The composition response includes `audio`: speech, sound effects, scene sound and music on the master timeline, computed with the export's rules. The composition editor shows them as read-only lanes under the timeline strip.

**Tests.** `tests/master-audio.test.mjs` (4 pass): speech selection, scene-sound grouping and clipping, no ducking from sound effects, and mixer track markup. Regression set (composition, sequence, approvals, workflow and music files): 65 pass, 1 voice skip. Typecheck passes.

**Not verified.** No render has run, so the rendered audio (levels, sync, and that the master video contains the music and scene sound) is unchecked. The browser checks for the lanes and the panel are pending. Memory was at warning, so nothing was rendered.

**Still open.**
- Preview playback of the schedule in the player: the preview does not play the music or scene sound yet. The lanes show the timing; the preview needs its own playback path.
- Scene sound in single-scene exports: only full-project exports carry master audio.
- Timeline editing of the music (dragging loops or trims) is not part of Phase 4 part 2; the controls are in the panel.

## 14. Preview playback and single-scene scene sound

- **One plan for preview and export.** `app/server/export/master-audio.mjs` `masterAudioPlan()` computes scene sound cues and music segments. The export and the browser preview both call it, so the preview hears what the export mixes.
- **Preview.** The whole-project preview (`all: true`) and the scene preview return `master` (scene cues and music, on the whole-project clock). The browser plays them on the same clock as the shots. Shot-level previews carry no master audio, as before.
- **Single-scene export.** Scene sound (beds and effects) is now carried by single-scene exports. Background music is still only in full-project exports, because it is project-level.
- **Not changed.** Music timeline editing (dragging loops or trims) is not part of Phase 4 and is not built.

**Tests.** `tests/master-audio.test.mjs` now has 5 tests, all passing; the shared plan test covers scene cues with their assets, music on and off, and ducking under narration. Regression set (composition, sequence, approvals, workflow, music): 61 pass, 1 voice skip. Typecheck passes.

**Not verified.**
- The preview's `master` response has not been requested from a running server, and the browser preview has not been played.
- No render has run, so levels, sync, and the presence of the music and scene sound in a rendered file are unchecked.
- Memory was at warning, so I did not run a client build, a browser check, or a render.

**Known small difference.** The preview uses unrounded scene times, while the export rounds each scene to whole frames. The difference is under one frame per scene.

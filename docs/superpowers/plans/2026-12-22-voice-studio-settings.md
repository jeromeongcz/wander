# Voice Studio in Settings Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The **Audio Production** page is cut down to two tabs, **Voice Cloning** and **Voice Profiles**. In Voice Cloning you upload a video or audio file (mp3, wav, mp4, mov…), review what was heard, and get a cloned voice profile in WanderHub, with the uploaded file never saved.

**Architecture:** The server streams the upload to a temp folder, extracts and cleans one speech sample (about 18 s) with FFmpeg, keeps only that sample in memory, deletes the temp folder at once, and transcribes the sample through the running VoiceStudio. After you confirm the transcript, language and permission, the sample is sent to VoiceStudio to create its voice profile, and WanderHub records a voice profile + version that points at it. Nothing from the upload is written to the audio library, the media folder or the database.

**Tech Stack:** Node 24 server (`app/server/audio-production`), React + TS client (`app/client`), local VoiceStudio API on `127.0.0.1` (OmniVoice engine), FFmpeg/FFprobe, `node --test`.

**Spec:** This conversation (no separate spec file). Evidence it works: on this PC the manual flow (extract 18 s → VoiceStudio `/v1/audio/transcriptions` → `/profiles` → `/v1/audio/speech`) produced English and Tagalog clones. Cloned speech took about 5 minutes for a 4 s line on this CPU-only PC; transcribing 18 s took about 65 s.

## Global Constraints

- Uploaded files are never saved: not in `workspace` media, the audio library (`audioLibrary`), `assets`, or SQLite. Temp files are deleted in a `finally`. Only the cleaned sample (≤ 18 s, ≤ ~1 MB) lives in memory, for at most 15 minutes.
- VoiceStudio keeps its own copy of the sample inside the profile it creates. WanderHub cannot prevent that, so the screen must say so.
- Permission is required: a checkbox plus a consent statement (≤ 500 characters) stored with the version, exactly like `profiles.addVersion` requires today.
- No downloads, installs or paid requests. Nothing is installed in VoiceStudio. The OmniVoice licence must already be accepted in VoiceStudio (`license_acceptance.accepted`); WanderHub never accepts it.
- Every async action uses the universal progress pattern (`runLifecycle` + `<Progress>`). Failures say what to do next.
- Never delete user files or database rows. This feature adds no delete of voices.
- Work on branch `feature/voice-studio-settings`. One commit per task. No merge to main without approval. `npm run typecheck` passes.
- Commit messages end with `Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>`.

## Decisions I made (change any of them before we start)

1. **No listening test before approval.** The existing guided clone makes you hear test clips first, but on this PC each clip takes about 5 minutes. The new tab approves the voice straight away with an honest note: "Added in Settings → Voice Studio; not listened to yet." A **Play test line** button per voice lets you hear it later.
2. **Transcript is reviewed by you.** A wrong transcript makes a worse clone, so the tab pauses after transcription and lets you edit it.
3. **Languages offered:** English and Tagalog (what WanderHub's router can speak today). Others are out of scope.
4. **Upload cap:** 500 MB. A file with no speech, no audio track, or under 6 s of speech is refused with a plain reason.

## Review Focus

- VoiceStudio is closed, still starting, or its OmniVoice model is not installed or its licence not accepted → a clear message and nothing created.
- The file has no audio track, is silent, or has under 6 s of speech → refused, temp folder removed.
- Upload dropped halfway, cancelled, or the server restarted during a draft → no leftover temp files or memory drafts.
- Transcript is empty or edited to nothing; two drafts at once; draft expired after 15 minutes → refused or rebuilt cleanly, no duplicate voice.
- VoiceStudio creates its profile but WanderHub's record fails (or the reverse) → no half-made voice is shown as usable.

## File Structure

- Create `app/server/audio-production/voice-studio-intake.mjs`: sample picking, extraction, in-memory drafts, creation.
- Modify `app/server/audio-production/engines/voicestudio/connection.mjs`: add `transcribe`.
- Modify `app/server/index.mjs`: three routes and wiring.
- Create `app/client/voice-studio-clone.tsx` (+ `.css`): the Voice Cloning tab. Create `app/client/voice-profile-list.tsx`: the Voice Profiles tab (list of cloned voices, playable).
- Modify `app/client/audio-production.tsx`: keep only the Voice Cloning and Voice Profiles tabs (Overview, My Voices, Narration Studio and Audio Library screens are no longer reachable from the page; their data and code stay).
- Modify any code that assumes a voice version has a library sample (found in Task 3).
- Tests: `tests/voice-studio-intake.test.mjs`, `tests/voice-studio-transcribe.test.mjs`, `tests/browser-voice-studio-settings.mjs`.
- Modify `PROGRESS.md`.

---

### Task 1: VoiceStudio speech-to-text call

**Files:**
- Modify: `app/server/audio-production/engines/voicestudio/connection.mjs`
- Test: `tests/voice-studio-transcribe.test.mjs`

**Interfaces:**
- Consumes: the existing `request()` inside `createVoiceStudioConnection` (path allow-list, bounded JSON).
- Produces: `connection.transcribe({ audio: Buffer, filename?: string, language?: 'en' | 'tl', signal?: AbortSignal }) -> Promise<{ text: string }>`; adapter in `adapter.mjs` exposes the same name.

- [ ] **Step 1: Write the failing test** `transcribe sends the sample to /v1/audio/transcriptions and returns trimmed text`: fake `fetchFn` records the URL, method, and that the body is `FormData` with `file`, `model=whisper-1`, `language`; returns `{"text":" Hello. "}` as JSON; assert result `{ text: 'Hello.' }`. Second test `transcribe refuses an empty sample` (empty Buffer → `TypeError`). Third `transcribe rejects when VoiceStudio returns no text`.
- [ ] **Step 2: Run** `node --test tests/voice-studio-transcribe.test.mjs`. Expected: FAIL, `transcribe is not a function`.
- [ ] **Step 3: Implement** `transcribe` and add `v1\/audio\/transcriptions` to the `fixed` path regex in `request`. Timeout 300 000 ms. Cap the audio at `MAX_AUDIO_BYTES`. Add it to `adapter.mjs`.
- [ ] **Step 4: Run** the same command. Expected: PASS (3 tests).
- [ ] **Step 5: Commit** `git commit -m "voicestudio: transcribe a sample"`.

### Task 2: Sample intake (pick, clean, hold in memory, never save)

**Files:**
- Create: `app/server/audio-production/voice-studio-intake.mjs`
- Test: `tests/voice-studio-intake.test.mjs`

**Interfaces:**
- Consumes: Task 1 `voiceStudio.transcribe`; `operation(bin,args,{signal})` and `probe(path,signal)` from `app/server/export/native.mjs`.
- Produces:
  - `pickWindow(silences: {start:number,end:number}[], duration: number, { max = 18, min = 6 } = {}) -> { start: number, length: number } | null` (pure: the longest stretch between silences, trimmed to `max`; `null` if the best stretch is under `min`).
  - `createVoiceStudioIntake({ voiceStudio, tmpRoot = os.tmpdir(), ttlMs = 15*60_000, now = Date.now, maxBytes = 500*1024*1024 })` returning `{ prepare, discard, sample, sweep }`.
  - `prepare(stream: Readable, { name: string, size: number, signal?: AbortSignal }) -> Promise<{ draftId: string, seconds: number, transcript: string, language: 'en'|'tl'|'unknown', expiresAt: number }>`
  - `sample(draftId) -> Buffer | null` (the in-memory WAV) · `discard(draftId) -> void` · `sweep() -> void` (drops expired drafts and any `voice-studio-intake-*` folder in `tmpRoot` left by a crash).

- [ ] **Step 1: Write failing tests**
  - `pickWindow takes the longest speech run and caps it at 18 s` (silences leave a 30 s run → length 18; runs of 5 s and 4 s → `null`).
  - `prepare keeps nothing on disk`: stream a synthetic 20 s tone/speech WAV (helper `tests/helpers/synthetic-recording.mjs` `wavOf`) with a fake `voiceStudio.transcribe`; after resolve assert `tmpRoot` has no `voice-studio-intake-*` folder and `sample(draftId)` is a Buffer under 1.2 MB.
  - `prepare removes its temp folder when the file has no audio` (an mp4 from lavfi `color` with no audio track → rejects with "no audio") and `when transcription fails`.
  - `prepare refuses a file over maxBytes` (maxBytes 1 000) and `a file with under 6 s of speech`.
  - `drafts expire`: with `now` advanced past `ttlMs`, `sample(draftId)` is `null`.
  - `sweep removes a leftover intake folder`.
- [ ] **Step 2: Run** `node --test tests/voice-studio-intake.test.mjs`. Expected: FAIL, module not found.
- [ ] **Step 3: Implement.** Stream to `<tmpRoot>/voice-studio-intake-<uuid>/input` counting bytes (abort and remove past `maxBytes`). FFmpeg: `-vn -ac 1 -ar 24000` to WAV, `silencedetect=noise=-35dB:d=0.5` to get silences, then cut the picked window with `loudnorm=I=-20:TP=-2`, read it into a Buffer. The temp folder is removed in `finally` before transcription starts. Language is `unknown` unless the transcript is detected by VoiceStudio (leave the user to choose). Drafts live in a `Map`.
- [ ] **Step 4: Run** the same command. Expected: PASS.
- [ ] **Step 5: Commit** `git commit -m "voice studio: sample intake that never saves the upload"`.

### Task 3: Create the voice (VoiceStudio profile + WanderHub record)

**Files:**
- Modify: `app/server/audio-production/voice-studio-intake.mjs`, `app/server/audio-production/profiles.mjs` only if a guard is needed
- Modify: code found by `grep -rn "source_asset_ids\|sourceAssetIds\|referenceOf\|JSON.parse(.*source_asset" app/server app/client` that dereferences `[0]` without a null check
- Test: `tests/voice-studio-intake.test.mjs`

**Interfaces:**
- Consumes: `voiceStudio.createProfile`, `voiceStudio.deleteProfile`, `voiceStudio.modelCatalog()`, `voiceStudio.assertModelActive({repoId,engineId})`; `profiles.create({name,language})`, `profiles.addVersion(...)` (with `sourceAssetIds: []`), `profiles.approve(versionId,{override:true,reason})`.
- Produces: `create(draftId, { name: string, language: 'en'|'tl', transcript: string, consent: { confirmed: true, statement: string } }) -> Promise<VoiceProfile>` (the approved profile as `profiles.list()` shows it).

- [ ] **Step 1: Write failing tests** (fake `voiceStudio` + real in-memory store via `tests/helpers/app-fixtures.mjs`):
  - `create makes a VoiceStudio profile, a WanderHub profile and an approved version, and saves no file`: assert `createProfile` got the WAV buffer, the profile lists with `engine: 'voicestudio'`, `externalProfileId` set, `settings.transcript` equal to the edited text, `assets` and `audio_library` row counts unchanged.
  - `create refuses without confirmed permission` (400) and `an empty transcript` (400), `an expired draft` (404 with "Upload it again").
  - `create leaves nothing usable when WanderHub's record fails`: make `profiles.addVersion` throw; assert `voiceStudio.deleteProfile` was called for the profile it just made and the draft is kept so you can retry.
  - `create refuses when the OmniVoice model is missing or its licence is not accepted` (no profile created).
  - `creating the same draft twice makes one voice`.
- [ ] **Step 2: Run** `node --test tests/voice-studio-intake.test.mjs`. Expected: new tests FAIL.
- [ ] **Step 3: Implement `create`.** Model: the installed catalog entry whose `engines` includes the active TTS engine; use its `repo_id`, `runtime_revision`, engine id as `modelId`, `modelVersion`, `settings.modelEngine`; require `license_acceptance.accepted`. Settings stored: `{ modelEngine, transcript, profileName, language }` (same shape the guided clone uses so the voice router accepts it). Approve with override reason `Added in Settings → Voice Studio from a recording; not listened to yet.` Discard the draft on success. Add null-sample guards found by the grep so a version with `sourceAssetIds: []` does not crash lists, **Improve voice**, or tests.
- [ ] **Step 4: Run** the same command. Expected: PASS.
- [ ] **Step 5: Run** `node --test tests/voice-clone-guided.test.mjs tests/voice-clone-video.test.mjs tests/voice-clone-overrides.test.mjs`. Expected: PASS (unchanged guided clone).
- [ ] **Step 6: Commit** `git commit -m "voice studio: create a voice from a reviewed sample"`.

### Task 4: Routes and progress

**Files:**
- Modify: `app/server/index.mjs` (next to the other `/api/audio-production/…` routes, about line 546)
- Test: `tests/voice-studio-intake.test.mjs` (HTTP level)

**Interfaces:**
- Produces:
  - `POST /api/audio-production/voice-studio/intake` — body is the raw file, headers `x-file-name` (URI-encoded), `content-length`; `202 {jobId}`; the job result carries the `prepare` output. Uses `createGlobalJobs` so the client shows progress (Reading the file → Picking a sample → Listening).
  - `POST /api/audio-production/voice-studio/intake/:draftId/create` — JSON `{name,language,transcript,consent}` → `201` voice profile.
  - `DELETE /api/audio-production/voice-studio/intake/:draftId` → `200 {removed}`.
  - Not limited to the local computer (you use this from your phone); same `x-wanderer` header rule as the other audio routes.
  - Server start calls `intake.sweep()`; a timer sweeps every 5 minutes.

- [ ] **Step 1: Write failing HTTP tests:** `intake returns a job and the draft after it settles`, `create returns 201 and the voice appears in /profiles`, `delete discards the draft`, `a refused upload drains and returns a plain error`, `restart sweep removes a leftover temp folder`.
- [ ] **Step 2: Run** `node --test tests/voice-studio-intake.test.mjs`. Expected: new tests FAIL (404).
- [ ] **Step 3: Implement** the routes with the streaming/draining pattern used by `/api/audio-production/library` upload; `jsonBody(req, 8_000)` for create.
- [ ] **Step 4: Run** the same command plus `npm run typecheck`. Expected: PASS, 0 errors.
- [ ] **Step 5: Commit** `git commit -m "voice studio: intake routes"`.

### Task 5: Audio Production becomes Voice Cloning + Voice Profiles

*Changed after the plan was approved: you asked to reuse the Audio Production page instead of adding a Settings tab. Answers given: two tabs only; Voice Cloning is the new upload flow replacing the library-based one; Voice Profiles is the list of cloned voices and each one is playable.*

**Files:**
- Create: `app/client/voice-studio-clone.tsx`, `app/client/voice-profile-list.tsx`, `app/client/voice-studio-clone.css`
- Modify: `app/client/audio-production.tsx` (tabs array reduced to `['cloning','Voice Cloning']` and `['voices','Voice Profiles']`; the page opens on Voice Cloning; remove the Overview/Narration/Library panels, the summary tiles that count library files and the old `MyVoices` clone panel)
- Modify: `app/client/studio.tsx` only where it passes `initialNarrationVoice` to `AudioProduction` (the prop is dropped; scene-editor narration is unaffected)
- Modify: `app/server/index.mjs`: `GET /api/audio-production/voice-studio/profiles/:id/sample` streams the voice's reference sample from VoiceStudio (`/profiles/<id>/audio`)
- Test: `tests/browser-voice-studio-settings.mjs` (renamed content: Audio Production page); update or remove browser tests that open the removed tabs (listed in `package.json` `test:browser`), each change ledgered

**Interfaces:**
- Consumes: Task 4 routes; `request`, `runLifecycle`, `<Progress>`; `GET /api/audio-production/profiles`.
- Produces: `VoiceStudioClone({ jobs, onChange })`, `VoiceProfileList({ jobs, onChange })`.

Voice Cloning tab: status line (VoiceStudio connected or not, **Find local VoiceStudio**, the speed note), upload button (`audio/*,video/*`, "Your file is not saved. VoiceStudio keeps a short sample inside the voice."), then review (sample length, editable transcript, language English/Tagalog, voice name, permission checkbox + statement, OmniVoice non-commercial licence line, **Create voice**, **Cancel**).

Voice Profiles tab: every voice as a compact card (name, language, engine, status, created) with **Play sample** (instant, plays the stored reference clip) and **Speak a test line** (minutes on this PC, shown with the universal progress). Existing voices made earlier keep working; those with a library sample play it from the library.

- [ ] **Step 1: Write the failing browser test:** open Audio Production; assert exactly two tabs (Voice Cloning, Voice Profiles); upload a small wav against a fake VoiceStudio, see the transcript, tick permission, create, switch to Voice Profiles, see the voice, press Play sample and see audio loaded; audio library list unchanged; second test `no VoiceStudio shows the setup message and a disabled upload`.
- [ ] **Step 2: Run** `node tests/browser-voice-studio-settings.mjs` with `WANDERER_BROWSER` set to Chrome. Expected: FAIL.
- [ ] **Step 3: Implement** the page and components using the existing styles (toggles, 44 px controls).
- [ ] **Step 4: Run** the browser test, `npm run typecheck`, `npm run build`. Expected: PASS, 0 errors, build OK.
- [ ] **Step 5: Commit** `git commit -m "audio production: Voice Cloning and Voice Profiles only"`.

### Task 6: Use the voice and record the result

**Files:**
- Modify: `PROGRESS.md`
- Test: `tests/voice-studio-intake.test.mjs`

- [ ] **Step 1: Write the failing test** `a voice made in Settings can narrate through the voice router`: use the existing router test harness with the fake VoiceStudio; the created version passes `validate(versionId)` and `speakLines` returns audio.
- [ ] **Step 2: Run** `node --test tests/voice-studio-intake.test.mjs`. Expected: FAIL only if the router rejects a version with no library sample; fix the guard found there.
- [ ] **Step 3: Real check on this PC** (needs VoiceStudio open): upload `export_1797335859684.mov`, create the voice, confirm the library shows no new file and no `voice-studio-intake-*` folder in the temp folder; then Play test line once and listen.
- [ ] **Step 4: Run** `npm test` and list failures by name; compare with the 34 known pre-existing failures (model path, symbolic link, EBUSY). Any new failure is fixed.
- [ ] **Step 5: Add a PROGRESS.md entry** (what works, what was checked, what was not) and commit `git commit -m "voice studio: record the result"`.

## Not in this plan

Deleting a voice (also from VoiceStudio), other languages, choosing the sample window by hand, installing models or VoiceStudio itself, and speeding up generation (a GPU or a smaller model).
